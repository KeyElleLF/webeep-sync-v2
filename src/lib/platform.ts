// The operating system the app runs on, read from the webview's user agent: WebView2 on Windows,
// WKWebView on macOS, WebKitGTK on Linux. Used for the few texts and habits that differ (the
// ⌘ key, Finder, the Trash); everything else behaves the same everywhere.

export type Platform = "windows" | "macos" | "linux";

export function platformFrom(userAgent: string): Platform {
  if (/Windows/i.test(userAgent)) return "windows";
  if (/Macintosh|Mac OS X/i.test(userAgent)) return "macos";
  return "linux";
}

export const PLATFORM: Platform = platformFrom(
  typeof navigator === "undefined" ? "" : navigator.userAgent,
);

/** Prefix of a keyboard shortcut: "⌘" on macOS ("⌘R"), "Ctrl+" elsewhere ("Ctrl+R"). */
export function modifierPrefix(platform: Platform = PLATFORM): string {
  return platform === "macos" ? "⌘" : "Ctrl+";
}

/** A shortcut as the system writes it: `shortcutLabel("R")` → "Ctrl+R" or "⌘R". */
export function shortcutLabel(key: string, platform: Platform = PLATFORM): string {
  return `${modifierPrefix(platform)}${key}`;
}
