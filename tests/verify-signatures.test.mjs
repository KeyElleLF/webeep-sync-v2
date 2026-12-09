// Unit tests of the updater signature check run before a release is published: `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import {
  annotation,
  parsePublicKey,
  parseSignature,
  verifyRelease,
  verifySignature,
} from "../scripts/verify-signatures.mjs";

// Made by the real Tauri signer (`tauri signer generate` with a throwaway key, since deleted, then
// `tauri signer sign` on TAURI_PAYLOAD): the format the release builds produce.
const TAURI_PAYLOAD = Buffer.from("WeBeep Sync test payload\n", "utf8");
const TAURI_PUBKEY =
  "dW50cnVzdGVkIGNvbW1lbnQ6IG1pbmlzaWduIHB1YmxpYyBrZXk6IDJDMTFBMDM3OTIxQkIyMDMKUldRRHNodVNONkFSTEl4d294T2FGVVpuTEc1U0FoS3pTU1k2OXRzYng0Ulp6UkZFa1RxL1lTQ1QK";
const TAURI_SIG =
  "dW50cnVzdGVkIGNvbW1lbnQ6IHNpZ25hdHVyZSBmcm9tIHRhdXJpIHNlY3JldCBrZXkKUlVRRHNodVNONkFSTEdUUmlnejd1Ui9nbG1sam9EbVY5RVY0dUpZZXBDd2JoWmdPaU1sOU5vVkFHc3Rsazh3enlVcGtDZWprYnQ1L0FqaDA4TDZCdThFUWx3amVhbnRVTlFnPQp0cnVzdGVkIGNvbW1lbnQ6IHRpbWVzdGFtcDoxNzk2ODI4MDIwCWZpbGU6V2VCZWVwLlN5bmNfMC4wLjFfeDY0LXNldHVwLmV4ZQp0YjZ4TTNsclh4V3FheTh6dVRlKzcxR29jbjE2eTMyRk1RMkt6eGo1bEc4dWV4ZGNaYSsySzZVWEUyQWxVK2JHMFRSMDFydFVvOFk4OS9GbzJQdjhDZz09Cg==";

const wrap = (text) => Buffer.from(text, "utf8").toString("base64");

/** A throwaway minisign keypair; `keyId` is 8 bytes, random unless given. */
function keyPair(keyId = crypto.randomBytes(8)) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ed25519");
  const raw = Buffer.from(publicKey.export({ format: "jwk" }).x, "base64url");
  const id = Buffer.from(keyId).reverse().toString("hex").toUpperCase();
  const pubLine = Buffer.concat([Buffer.from("Ed"), keyId, raw]).toString("base64");
  const pubkey = wrap(`untrusted comment: minisign public key: ${id}\n${pubLine}\n`);
  /** A Tauri-style .sig of `data`, "ED" (prehashed) unless legacy. */
  function sign(data, { legacy = false, comment = "timestamp:1796828020\tfile:app.exe" } = {}) {
    const message = legacy ? data : crypto.createHash("blake2b512").update(data).digest();
    const signature = crypto.sign(null, message, privateKey);
    const global = crypto.sign(null, Buffer.concat([signature, Buffer.from(comment)]), privateKey);
    const sigLine = Buffer.concat([Buffer.from(legacy ? "Ed" : "ED"), keyId, signature]);
    return wrap(
      "untrusted comment: signature from tauri secret key\n" +
        `${sigLine.toString("base64")}\ntrusted comment: ${comment}\n${global.toString("base64")}\n`,
    );
  }
  return { id, pubkey, sign };
}

test("a signature made by the Tauri signer verifies against its public key", () => {
  const publicKey = parsePublicKey(TAURI_PUBKEY);
  const signature = parseSignature(TAURI_SIG);
  assert.equal(publicKey.keyId, "2C11A037921BB203");
  assert.equal(signature.keyId, "2C11A037921BB203");
  assert.equal(signature.algorithm, "ED");
  assert.equal(signature.trustedComment, "timestamp:1796828020\tfile:WeBeep.Sync_0.0.1_x64-setup.exe");
  assert.equal(verifySignature(publicKey, signature, TAURI_PAYLOAD), null);
});

test("a changed file or another key is rejected", () => {
  const signature = parseSignature(TAURI_SIG);
  const changed = Buffer.from("WeBeep Sync test payload!\n", "utf8");
  assert.match(
    verifySignature(parsePublicKey(TAURI_PUBKEY), signature, changed),
    /does not match the file/,
  );
  const other = keyPair();
  assert.equal(
    verifySignature(parsePublicKey(other.pubkey), signature, TAURI_PAYLOAD),
    `signed with key 2C11A037921BB203, but tauri.conf.json has key ${other.id}`,
  );
});

test("the key ID alone is not trusted: same ID, different key fails", () => {
  const id = crypto.randomBytes(8);
  const real = keyPair(id);
  const impostor = keyPair(id);
  const data = Buffer.from("installer bytes");
  const signature = parseSignature(impostor.sign(data));
  assert.equal(signature.keyId, real.id);
  assert.match(verifySignature(parsePublicKey(real.pubkey), signature, data), /does not match/);
});

test("legacy Ed signatures verify; an altered trusted comment does not", () => {
  const keys = keyPair();
  const publicKey = parsePublicKey(keys.pubkey);
  const data = Buffer.from("installer bytes");
  const legacy = parseSignature(keys.sign(data, { legacy: true }));
  assert.equal(legacy.algorithm, "Ed");
  assert.equal(verifySignature(publicKey, legacy, data), null);
  const altered = { ...parseSignature(keys.sign(data)), trustedComment: "timestamp:0\tfile:x" };
  assert.match(verifySignature(publicKey, altered, data), /trusted comment/);
});

test("malformed keys and signatures are refused", () => {
  assert.throws(() => parsePublicKey("not base64!"), /not base64/);
  assert.throws(() => parsePublicKey(wrap("hello\n")), /not a minisign \.pub file/);
  assert.throws(() => parseSignature(TAURI_PUBKEY), /not a minisign signature file/);
  const bad = wrap(
    "untrusted comment: x\n" +
      `${Buffer.concat([Buffer.from("XX"), Buffer.alloc(72)]).toString("base64")}\n` +
      `trusted comment: x\n${Buffer.alloc(64).toString("base64")}\n`,
  );
  assert.throws(() => parseSignature(bad), /unknown signature algorithm "XX"/);
});

test("the configured updater key is a valid minisign key with the ID its comment states", () => {
  const { pubkey } = JSON.parse(fs.readFileSync("src-tauri/tauri.conf.json", "utf8")).plugins.updater;
  const comment = Buffer.from(pubkey, "base64").toString("utf8").split("\n")[0];
  assert.equal(comment, `untrusted comment: minisign public key: ${parsePublicKey(pubkey).keyId}`);
});

const RELEASE = [
  "WeBeep.Sync_0.5.0_x64-setup.exe",
  "WeBeep.Sync_0.5.0_universal.dmg",
  "WeBeep.Sync_0.5.0_universal.app.tar.gz",
  "WeBeep.Sync_0.5.0_amd64.AppImage",
  "WeBeep.Sync_0.5.0_amd64.deb",
];

/** A release folder in memory, every updater file signed by `signer`. */
function release(keys, signer = keys) {
  const files = new Map(RELEASE.map((name) => [name, Buffer.from(`bytes of ${name}`)]));
  for (const name of RELEASE.filter((n) => !n.endsWith(".dmg"))) {
    files.set(`${name}.sig`, Buffer.from(signer.sign(files.get(name))));
  }
  return files;
}

function check(pubkey, files) {
  return verifyRelease({ pubkey, names: [...files.keys()], read: (name) => files.get(name) });
}

test("a release signed with the configured key passes", () => {
  const keys = keyPair();
  const { keyId, results, problems } = check(keys.pubkey, release(keys));
  assert.equal(keyId, keys.id);
  assert.deepEqual(problems, []);
  assert.equal(results.length, 4);
  assert.ok(results.every((r) => r.keyId === keys.id && r.algorithm === "ED" && !r.error));
});

test("a release signed with another key is stopped, with both key IDs", () => {
  const keys = keyPair();
  const wrong = keyPair();
  const { problems } = check(keys.pubkey, release(keys, wrong));
  assert.equal(problems.length, 4);
  assert.ok(problems.every((p) => p.includes(wrong.id) && p.includes(keys.id)));
});

test("missing or orphan signatures and unsigned releases are stopped", () => {
  const keys = keyPair();
  const files = release(keys);
  files.delete("WeBeep.Sync_0.5.0_amd64.AppImage.sig");
  files.set("stray.zip.sig", Buffer.from(keys.sign(Buffer.from("x"))));
  assert.deepEqual(check(keys.pubkey, files).problems, [
    "WeBeep.Sync_0.5.0_amd64.AppImage has no signature",
    "stray.zip: stray.zip.sig has no file stray.zip",
  ]);
  const unsigned = new Map(RELEASE.map((name) => [name, Buffer.from(name)]));
  assert.match(check(keys.pubkey, unsigned).problems[0], /no \.sig file found/);
});

test("annotations escape what GitHub would misread", () => {
  assert.equal(
    annotation("notice", "Signature verified: a,b", "50%\nnext"),
    "::notice title=Signature verified%3A a%2Cb::50%25%0Anext",
  );
});
