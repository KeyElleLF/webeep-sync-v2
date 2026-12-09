// Copies the files to publish from a `tauri build` bundle folder into one flat folder, under the
// names they get in the GitHub release: spaces become dots (as GitHub would rename them, so the
// URLs in latest.json are known in advance) and the macOS update archive gets the version and
// "universal" (Tauri calls it just "WeBeep Sync.app.tar.gz").
//
// Usage: node scripts/collect-bundles.mjs <bundle dir> <out dir>
//        e.g. node scripts/collect-bundles.mjs src-tauri/target/release/bundle dist
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** Installers, packages and update archives, with their signatures. */
const PUBLISHED = [
  /-setup\.exe(\.sig)?$/,
  /\.dmg$/,
  /\.app\.tar\.gz(\.sig)?$/,
  /\.AppImage(\.sig)?$/,
  /\.deb(\.sig)?$/,
];

/** Name of `file` in the release, or null if it is not published. */
export function releaseName(file, version) {
  if (!PUBLISHED.some((re) => re.test(file))) return null;
  let name = file;
  const mac = /^(.*)\.app\.tar\.gz(\.sig)?$/.exec(file);
  if (mac && !mac[1].includes(`_${version}_`)) {
    name = `${mac[1]}_${version}_universal.app.tar.gz${mac[2] ?? ""}`;
  }
  return name.replaceAll(" ", ".");
}

/** Files one level below `bundleDir` (nsis/, macos/, dmg/, appimage/, deb/). */
function bundleFiles(bundleDir) {
  return fs
    .readdirSync(bundleDir, { withFileTypes: true })
    .filter((kind) => kind.isDirectory())
    .flatMap((kind) =>
      fs
        .readdirSync(path.join(bundleDir, kind.name), { withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => path.join(bundleDir, kind.name, entry.name)),
    );
}

function main([bundleDir, outDir]) {
  if (!bundleDir || !outDir) {
    console.error("usage: node scripts/collect-bundles.mjs <bundle dir> <out dir>");
    process.exit(1);
  }
  const { version } = JSON.parse(fs.readFileSync("src-tauri/tauri.conf.json", "utf8"));
  fs.mkdirSync(outDir, { recursive: true });
  let copied = 0;
  for (const file of bundleFiles(bundleDir)) {
    const name = releaseName(path.basename(file), version);
    if (!name) continue;
    fs.copyFileSync(file, path.join(outDir, name));
    console.log(`${name} (${fs.statSync(file).size} bytes)`);
    copied++;
  }
  if (copied === 0) {
    console.error(`collect-bundles: nothing to publish in ${bundleDir}`);
    process.exit(1);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main(process.argv.slice(2));
