// Unit tests of the release scripts (latest.json and release file names): `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildLatestJson } from "../scripts/updater-json.mjs";
import { releaseName } from "../scripts/collect-bundles.mjs";

const BASE = "https://github.com/KeyElleLF/webeep-sync-v2/releases/download/v0.5.0";
const FILES = [
  "WeBeep.Sync_0.5.0_x64-setup.exe",
  "WeBeep.Sync_0.5.0_universal.dmg",
  "WeBeep.Sync_0.5.0_universal.app.tar.gz",
  "WeBeep.Sync_0.5.0_amd64.AppImage",
  "WeBeep.Sync_0.5.0_amd64.deb",
];

function signaturesOf(files) {
  return Object.fromEntries(
    files.filter((f) => !f.endsWith(".dmg")).map((f) => [`${f}.sig`, `sig-of-${f}\n`]),
  );
}

function build(files = FILES, signatures = signaturesOf(files), version = "0.5.0") {
  return buildLatestJson({
    version,
    notes: "notes",
    pubDate: "2026-12-09T09:00:00.000Z",
    files,
    signatures,
    baseUrl: BASE,
  });
}

test("every platform the updater looks for is listed", () => {
  const latest = build();
  assert.deepEqual(Object.keys(latest.platforms).sort(), [
    "darwin-aarch64",
    "darwin-aarch64-app",
    "darwin-x86_64",
    "darwin-x86_64-app",
    "linux-x86_64",
    "linux-x86_64-appimage",
    "linux-x86_64-deb",
    "windows-x86_64",
    "windows-x86_64-nsis",
  ]);
  assert.equal(latest.version, "0.5.0");
  assert.equal(latest.notes, "notes");
  assert.equal(latest.pub_date, "2026-12-09T09:00:00.000Z");
});

test("Windows keys are the same as in the releases up to 0.4.1", () => {
  const { platforms } = build();
  const exe = {
    signature: "sig-of-WeBeep.Sync_0.5.0_x64-setup.exe",
    url: `${BASE}/WeBeep.Sync_0.5.0_x64-setup.exe`,
  };
  assert.deepEqual(platforms["windows-x86_64"], exe);
  assert.deepEqual(platforms["windows-x86_64-nsis"], exe);
});

test("both Mac architectures get the universal archive; deb and AppImage stay apart", () => {
  const { platforms } = build();
  assert.equal(platforms["darwin-aarch64"].url, `${BASE}/WeBeep.Sync_0.5.0_universal.app.tar.gz`);
  assert.equal(platforms["darwin-x86_64"].url, platforms["darwin-aarch64"].url);
  assert.equal(platforms["linux-x86_64"].url, `${BASE}/WeBeep.Sync_0.5.0_amd64.AppImage`);
  assert.equal(platforms["linux-x86_64-deb"].url, `${BASE}/WeBeep.Sync_0.5.0_amd64.deb`);
});

test("a missing platform, signature or version mismatch stops the release", () => {
  assert.throws(() => build(FILES.filter((f) => !f.endsWith(".deb"))), /deb.*found 0/);
  const unsigned = signaturesOf(FILES);
  delete unsigned["WeBeep.Sync_0.5.0_amd64.AppImage.sig"];
  assert.throws(() => build(FILES, unsigned), /missing signature/);
  assert.throws(() => build(FILES, signaturesOf(FILES), "0.5.1"), /is not version 0\.5\.1/);
  assert.throws(() => build([...FILES, "WeBeep.Sync_0.4.9_x64-setup.exe"]), /found 2/);
});

test("release names have no spaces and a versioned Mac archive", () => {
  assert.equal(releaseName("WeBeep Sync_0.5.0_x64-setup.exe", "0.5.0"), "WeBeep.Sync_0.5.0_x64-setup.exe");
  assert.equal(
    releaseName("WeBeep Sync.app.tar.gz.sig", "0.5.0"),
    "WeBeep.Sync_0.5.0_universal.app.tar.gz.sig",
  );
  assert.equal(releaseName("WeBeep Sync_0.5.0_amd64.AppImage", "0.5.0"), "WeBeep.Sync_0.5.0_amd64.AppImage");
  assert.equal(releaseName("WeBeep Sync_0.5.0_universal.dmg", "0.5.0"), "WeBeep.Sync_0.5.0_universal.dmg");
  assert.equal(releaseName("webeep-sync", "0.5.0"), null);
  assert.equal(releaseName("bundle_dmg.sh", "0.5.0"), null);
});
