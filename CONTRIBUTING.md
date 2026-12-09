# Contributing

Thanks for helping! Bug reports, fixes and improvements are welcome. Start from
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for an overview of the code.

## Reporting a bug

Use **Settings → Report a problem** in the app: it opens a pre-filled GitHub issue. Attach the
diagnostic file the app can export (it contains logs without your token or personal paths;
check it before attaching).

## Development setup

Requirements: Rust stable and Node 20 or newer, plus the system prerequisites of Tauri 2
(https://v2.tauri.app/start/prerequisites/):

- **Windows:** the MSVC toolchain and the Visual Studio Build Tools with the C++ workload;
  WebView2 is already on Windows 11.
- **macOS:** the Xcode Command Line Tools (`xcode-select --install`).
- **Linux (Debian/Ubuntu):** `sudo apt install libwebkit2gtk-4.1-dev build-essential curl wget
  file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev`.

```sh
npm install
npm run tauri dev          # run the app in development mode
```

Checks to run before every commit (CI runs them too):

```sh
cd src-tauri
cargo fmt
cargo clippy --all-targets -- -D warnings
cargo test
cd ..
npm run check
npm test                   # pure frontend functions and the release scripts
```

CI runs clippy and the Rust tests on Windows, macOS and Linux (`.github/workflows/ci.yml`).

Build the app with `npm run build:installer` (not `npm run tauri build` alone: the script keeps
your home folder out of the binary). It builds what the system you are on ships, in
`src-tauri/target/release/bundle/`: the NSIS installer on Windows, the `.app` and `.dmg` on
macOS (`npm run build:installer -- --target universal-apple-darwin` for Apple Silicon and Intel
at once, after `rustup target add aarch64-apple-darwin x86_64-apple-darwin`), the AppImage and
`.deb` on Linux. The per-system settings are in `src-tauri/tauri.macos.conf.json` (ad-hoc
signature, needed for Apple Silicon; macOS 12 or newer) and `src-tauri/tauri.linux.conf.json`.

Every push to `main` that touches the app also builds the three systems on GitHub
(`.github/workflows/bundle.yml`, artifacts of the run in the Actions tab) and checks that the
Mac and Linux builds start. These builds are not signed for the updater: the private key is used
only by releases and by manual runs.

**Release dry run** (before tagging, e.g. after changing the workflows): on GitHub open
**Actions → Bundles → Run workflow** on `main`, with "sign" checked. It builds and signs the three
systems like a release and adds a `latest-json` artifact with the `latest.json` a release would
publish, without publishing anything.

## Releasing a version

```sh
npm run release -- 0.2.1 "What changed, shown to users in the update notice"
```

The script sets the version in every manifest, commits, tags `v0.2.1` and pushes. The tag
starts the **Release** workflow (`.github/workflows/release.yml`): it builds the app for
Windows, macOS (universal) and Linux with `bundle.yml`, signs the updates with the private key
stored in the repository secrets (`TAURI_SIGNING_PRIVATE_KEY`,
`TAURI_SIGNING_PRIVATE_KEY_PASSWORD`) and, once every build succeeded, publishes one GitHub
release with all the files and a `latest.json` for every platform
(`scripts/updater-json.mjs`, which fails if a platform is missing). Installed apps check that file and update themselves. The matching
public key is in `src-tauri/tauri.conf.json` (`plugins.updater.pubkey`). If the private key is
lost, installed apps cannot be updated any more: keep a backup of it.

## Rules of the codebase

- **Test first** for the pure logic (`sync/`, `courses/`, `notify/`): write the failing test, then
  the code. Tests use redacted real responses in `fixtures/`.
- **Never commit personal data.** Raw responses of the site go in `fixtures/raw/` (ignored by
  git); redact them with `scripts/redact-fixtures.mjs` / `scripts/redact-phase3.mjs`, which fail
  if a name, username or email is left. No tokens, names, student numbers, grades or personal
  paths in code, tests, fixtures or commits.
- **No `unwrap()`/`expect()` in production code**; typed errors with `thiserror` and clear
  messages for the user.
- **Database migrations are append-only** (see the architecture document).
- **Destructive operations** (anything that moves or deletes the student's files) need tests and
  must keep the rules: only files downloaded by the app, never locally modified ones without
  asking, always to the Recycle Bin.
- Small functions and files, organized by domain; identifiers and comments in English, user
  interface and user documentation in Italian and English.
- Conventional commits: `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`, `build:`.

## License

By contributing you agree that your contribution is licensed under the
[GPL-3.0](LICENSE), like the rest of the project.
