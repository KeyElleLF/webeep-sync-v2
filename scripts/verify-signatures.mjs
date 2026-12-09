// Checks that the updater files of a release are signed with the key whose public half installed
// apps carry (plugins.updater.pubkey in tauri.conf.json). `tauri build` signs with whatever private
// key is in TAURI_SIGNING_PRIVATE_KEY and never compares it with the configured public key: a wrong
// secret would publish updates that no installed copy accepts. Fails on the first such file, before
// latest.json is uploaded or the release is created; the key IDs are printed as annotations, which
// can be read on the run page without a GitHub login.
//
// Formats (minisign, as written by Tauri's signer):
//   pubkey = base64 of a .pub file: "untrusted comment: ...", base64("Ed" + key ID (8) + key (32))
//   .sig   = base64 of a signature file: "untrusted comment: ...",
//            base64(algorithm (2) + key ID (8) + signature (64)), "trusted comment: ...",
//            base64(global signature (64))
// "ED" (what Tauri writes) signs the BLAKE2b-512 hash of the file, legacy "Ed" the file itself; the
// global signature covers the signature followed by the trusted comment. Both are checked, as
// minisign and the updater (minisign-verify) do. Ed25519 and BLAKE2b are Node's (OpenSSL).
//
// Usage: node scripts/verify-signatures.mjs --dir <release files> [--config src-tauri/tauri.conf.json]
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { PLATFORMS } from "./updater-json.mjs";

const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
const ALGORITHMS = { Ed: "Ed (legacy, whole file)", ED: "ED (BLAKE2b-512 prehashed)" };

function base64Bytes(text, what, length) {
  if (!BASE64.test(text)) throw new Error(`${what} is not base64`);
  const bytes = Buffer.from(text, "base64");
  if (bytes.length !== length) throw new Error(`${what} has ${bytes.length} bytes, not ${length}`);
  return bytes;
}

/** Lines of a base64-wrapped minisign file, without CRs and empty lines. */
function wrappedLines(wrapped, what) {
  const text = wrapped.trim();
  if (!BASE64.test(text)) throw new Error(`${what} is not base64`);
  return Buffer.from(text, "base64")
    .toString("utf8")
    .split("\n")
    .map((line) => line.replace(/\r$/, ""))
    .filter((line) => line !== "");
}

/** minisign prints the 8 key ID bytes as a little-endian 64-bit number in hex. */
function keyIdOf(bytes) {
  return Buffer.from(bytes).reverse().toString("hex").toUpperCase();
}

/** The updater public key (base64 of a minisign .pub file, as in tauri.conf.json). */
export function parsePublicKey(pubkey) {
  const lines = wrappedLines(pubkey, "public key");
  if (lines.length !== 2 || !lines[0].startsWith("untrusted comment:")) {
    throw new Error("public key is not a minisign .pub file");
  }
  const bytes = base64Bytes(lines[1], "public key", 42);
  if (bytes.subarray(0, 2).toString("latin1") !== "Ed") {
    throw new Error("public key is not an Ed25519 minisign key");
  }
  return { keyId: keyIdOf(bytes.subarray(2, 10)), key: bytes.subarray(10) };
}

/** A Tauri .sig file (base64 of a minisign signature file). */
export function parseSignature(sig) {
  const lines = wrappedLines(sig, "signature");
  if (
    lines.length !== 4 ||
    !lines[0].startsWith("untrusted comment:") ||
    !lines[2].startsWith("trusted comment: ")
  ) {
    throw new Error("not a minisign signature file");
  }
  const bytes = base64Bytes(lines[1], "signature", 74);
  const algorithm = bytes.subarray(0, 2).toString("latin1");
  if (!(algorithm in ALGORITHMS)) throw new Error(`unknown signature algorithm "${algorithm}"`);
  return {
    algorithm,
    keyId: keyIdOf(bytes.subarray(2, 10)),
    signature: bytes.subarray(10),
    trustedComment: lines[2].slice("trusted comment: ".length),
    globalSignature: base64Bytes(lines[3], "global signature", 64),
  };
}

function ed25519Verify(key, message, signature) {
  const publicKey = crypto.createPublicKey({
    key: { kty: "OKP", crv: "Ed25519", x: key.toString("base64url") },
    format: "jwk",
  });
  return crypto.verify(null, message, publicKey, signature);
}

/**
 * Checks one file against its parsed signature. Returns null if it verifies, otherwise the reason.
 * A matching key ID alone is not enough: both signatures must verify with the key.
 */
export function verifySignature(publicKey, signature, data) {
  if (signature.keyId !== publicKey.keyId) {
    return `signed with key ${signature.keyId}, but tauri.conf.json has key ${publicKey.keyId}`;
  }
  const message =
    signature.algorithm === "ED" ? crypto.createHash("blake2b512").update(data).digest() : data;
  if (!ed25519Verify(publicKey.key, message, signature.signature)) {
    return `the signature does not match the file (key ${publicKey.keyId})`;
  }
  const global = Buffer.concat([signature.signature, Buffer.from(signature.trustedComment, "utf8")]);
  if (!ed25519Verify(publicKey.key, global, signature.globalSignature)) {
    return "the trusted comment does not match its signature";
  }
  return null;
}

/**
 * Checks the release files: every .sig must verify against `pubkey` and every updater file (the
 * ones latest.json lists) must have one. `names` lists the folder, `read(name)` gives a file's
 * bytes. Returns the public key ID, one entry per signature and the problems found (none = good).
 */
export function verifyRelease({ pubkey, names, read }) {
  const publicKey = parsePublicKey(pubkey);
  const sigs = names.filter((name) => name.endsWith(".sig")).sort();
  const problems = [];
  if (sigs.length === 0) problems.push("no .sig file found: the updater files were not signed");
  for (const { pattern } of PLATFORMS) {
    for (const file of names.filter((name) => pattern.test(name))) {
      if (!names.includes(`${file}.sig`)) problems.push(`${file} has no signature`);
    }
  }
  const results = sigs.map((sigName) => {
    const file = sigName.slice(0, -".sig".length);
    const result = { file, keyId: null, algorithm: null, trustedComment: null, error: null };
    try {
      if (!names.includes(file)) throw new Error(`${sigName} has no file ${file}`);
      const signature = parseSignature(read(sigName).toString("utf8"));
      Object.assign(result, {
        keyId: signature.keyId,
        algorithm: signature.algorithm,
        trustedComment: signature.trustedComment,
      });
      result.error = verifySignature(publicKey, signature, read(file));
    } catch (err) {
      result.error = err instanceof Error ? err.message : String(err);
    }
    if (result.error) problems.push(`${file}: ${result.error}`);
    return result;
  });
  return { keyId: publicKey.keyId, results, problems };
}

/** GitHub workflow command, e.g. `::notice title=...::message`. */
export function annotation(level, title, message) {
  const data = (text) => text.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
  const property = (text) => data(text).replace(/:/g, "%3A").replace(/,/g, "%2C");
  return `::${level} title=${property(title)}::${data(message)}`;
}

function options(args) {
  const found = {};
  for (let i = 0; i < args.length; i += 2) {
    if (!args[i].startsWith("--") || args[i + 1] === undefined) {
      throw new Error(`unexpected argument ${args[i]}`);
    }
    found[args[i].slice(2)] = args[i + 1];
  }
  return found;
}

function main(args) {
  const opts = options(args);
  if (!opts.dir) throw new Error("--dir is required");
  const config = opts.config ?? "src-tauri/tauri.conf.json";
  const pubkey = JSON.parse(fs.readFileSync(config, "utf8")).plugins?.updater?.pubkey;
  if (!pubkey) throw new Error(`no plugins.updater.pubkey in ${config}`);
  const { keyId, results, problems } = verifyRelease({
    pubkey,
    names: fs.readdirSync(opts.dir),
    read: (name) => fs.readFileSync(path.join(opts.dir, name)),
  });
  console.log(annotation("notice", "Updater public key", `key ID ${keyId} (${config})`));
  for (const r of results) {
    const found = r.keyId ? `key ID ${r.keyId}, algorithm ${ALGORITHMS[r.algorithm]}` : "unreadable";
    const comment = r.trustedComment ? `; ${r.trustedComment.replace(/\t/g, ", ")}` : "";
    if (r.error) console.log(annotation("error", `Signature rejected: ${r.file}`, r.error));
    else console.log(annotation("notice", `Signature verified: ${r.file}`, `${found}${comment}`));
  }
  if (problems.length > 0) {
    const text =
      `${problems.length} problem(s), nothing is published. If the key IDs differ, the ` +
      "TAURI_SIGNING_PRIVATE_KEY secret is not the private half of the public key in " +
      `${config}.\n${problems.join("\n")}`;
    console.log(annotation("error", "Updater signatures", text));
    process.exit(1);
  }
  console.log(`verify-signatures: ${results.length} signature(s) verified with key ${keyId}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.log(annotation("error", "Updater signatures", message));
    process.exit(1);
  }
}
