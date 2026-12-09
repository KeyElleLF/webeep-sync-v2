// Unit tests of the operating system detection: `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { platformFrom, shortcutLabel } from "../src/lib/platform.ts";

const WEBVIEW2 =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) " +
  "Chrome/157.0.0.0 Safari/537.36 Edg/157.0.0.0";
const WKWEBVIEW =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)";
const WEBKITGTK =
  "Mozilla/5.0 (X11; Ubuntu; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) " +
  "Version/17.0 Safari/605.1.15";

test("each webview is recognised", () => {
  assert.equal(platformFrom(WEBVIEW2), "windows");
  assert.equal(platformFrom(WKWEBVIEW), "macos");
  assert.equal(platformFrom(WEBKITGTK), "linux");
});

test("anything else is Linux, the only other system the app is built for", () => {
  assert.equal(platformFrom(""), "linux");
});

test("shortcuts are written the way each system does", () => {
  assert.equal(shortcutLabel("R", "windows"), "Ctrl+R");
  assert.equal(shortcutLabel("1", "linux"), "Ctrl+1");
  assert.equal(shortcutLabel("R", "macos"), "⌘R");
});
