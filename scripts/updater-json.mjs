// Writes latest.json, the file installed apps read to update themselves, from the files of a
// release (as named by collect-bundles.mjs) and their .sig signatures. Fails if a platform is
// missing, so a release never goes out with an updater file that leaves some users behind.
//
// The updater looks for "<os>-<arch>-<installer>" first, then "<os>-<arch>"
// (tauri-plugin-updater), so each file is listed under both. The Windows keys are the same as in
// the releases made by tauri-action up to 0.4.1.
//
// Usage: node scripts/updater-json.mjs --dir <release files> --base-url <download url>
//          [--version X.Y.Z] [--notes-file notes.md] [--out latest.json]
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

export const PLATFORMS = [
  { keys: ["windows-x86_64", "windows-x86_64-nsis"], pattern: /_x64-setup\.exe$/ },
  {
    keys: ["darwin-aarch64", "darwin-x86_64", "darwin-aarch64-app", "darwin-x86_64-app"],
    pattern: /_universal\.app\.tar\.gz$/,
  },
  { keys: ["linux-x86_64", "linux-x86_64-appimage"], pattern: /_amd64\.AppImage$/ },
  { keys: ["linux-x86_64-deb"], pattern: /_amd64\.deb$/ },
];

/**
 * The latest.json content. `files` are release file names, `signatures` maps a ".sig" file name
 * to its content. Throws if a platform has no file, several files, a wrong version or no
 * signature.
 */
export function buildLatestJson({ version, notes, pubDate, files, signatures, baseUrl }) {
  const platforms = {};
  for (const { keys, pattern } of PLATFORMS) {
    const matches = files.filter((file) => pattern.test(file));
    if (matches.length !== 1) {
      throw new Error(`expected one file matching ${pattern}, found ${matches.length}`);
    }
    const [file] = matches;
    if (!file.includes(`_${version}_`)) {
      throw new Error(`${file} is not version ${version}`);
    }
    const signature = signatures[`${file}.sig`]?.trim();
    if (!signature) throw new Error(`missing signature ${file}.sig`);
    const url = `${baseUrl.replace(/\/+$/, "")}/${encodeURIComponent(file)}`;
    for (const key of keys) platforms[key] = { signature, url };
  }
  return { version, notes, pub_date: pubDate, platforms };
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
  if (!opts.dir || !opts["base-url"]) throw new Error("--dir and --base-url are required");
  const version =
    opts.version ?? JSON.parse(fs.readFileSync("src-tauri/tauri.conf.json", "utf8")).version;
  const files = fs.readdirSync(opts.dir).filter((name) => !name.endsWith(".sig"));
  const signatures = Object.fromEntries(
    fs
      .readdirSync(opts.dir)
      .filter((name) => name.endsWith(".sig"))
      .map((name) => [name, fs.readFileSync(path.join(opts.dir, name), "utf8")]),
  );
  const notes = opts["notes-file"] ? fs.readFileSync(opts["notes-file"], "utf8").trim() : "";
  const latest = buildLatestJson({
    version,
    notes,
    pubDate: new Date().toISOString(),
    files,
    signatures,
    baseUrl: opts["base-url"],
  });
  const text = JSON.stringify(latest, null, 2) + "\n";
  if (opts.out) fs.writeFileSync(opts.out, text);
  else process.stdout.write(text);
  console.error(`latest.json: ${Object.keys(latest.platforms).join(", ")}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    console.error(`updater-json: ${err instanceof Error ? err.message : err}`);
    process.exit(1);
  }
}
