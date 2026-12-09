# WeBeep Sync

**[Leggi in italiano](README.it.md)**

An unofficial desktop app that keeps a local copy of the course material of
[WeBeep](https://webeep.polimi.it), the Moodle site of Politecnico di Milano.

> Unofficial project, not affiliated with Politecnico di Milano.

![Today](docs/screenshots/today-en.png)

## What it does

- **Opens on "Today":** what arrived in the last 7 days, day by day (the files of each sync,
  announcements, links added by teachers) and the deadlines of the next 14 days. What came in
  since you last opened the app has a blue dot; each item shows the file in the file manager, the
  course folder, the announcement or the link.
- **Downloads the material of your courses**, folders included: nested folders, files inside
  pages, assignment attachments, ZIP files saved with the right extension.
- **Never overwrites your work.** If you annotate some slides and the teacher updates them, the
  new version is saved next to yours (`… (WeBeep aggiornato YYYY-MM-DD).pdf`). Files removed by the
  teacher are only reported, never deleted.
- **Courses of the current academic year, split by semester:** this semester, next semester,
  exams pending. Import your study plan and every course gets the right semester automatically.
- **A page for each course:** its folder one click away, how its last sync went, and the links
  that teachers post instead of files (OneDrive folders, lesson recordings, repositories), grouped
  by kind with the new ones highlighted. Below them, the course's settings: sync, semester,
  folder name.
- **Announcements and deadlines** (assignments and quizzes of the next 14 days), with system
  notifications.
- **Passed courses:** mark a course as passed and the app offers to move its files to the
  Recycle Bin or Trash (only the files it downloaded, never the ones you changed or added).
- **Takes over a WeBeep Sync v1 folder:** files already there and identical are not downloaded
  again.
- **Italian and English** interface, always dark. Keyboard: Ctrl+R or F5 syncs, Ctrl+1 to Ctrl+5
  switch tabs (⌘R and ⌘1 to ⌘5 on a Mac).

The app works only while its window is open: closing it quits everything.

![Courses](docs/screenshots/courses-en.png)

![Announcements](docs/screenshots/announcements-en.png)

## Install

Download the file for your system from the
[latest release](https://github.com/KeyElleLF/webeep-sync-v2/releases/latest).

### Windows

1. Download `WeBeep.Sync_x.y.z_x64-setup.exe` and run it. No administrator rights needed.
2. Windows may show **"Windows protected your PC"** (SmartScreen): it happens with every app that
   is not signed with a paid certificate. Click **"More info" → "Run anyway"**.
3. Open **WeBeep Sync** from the Start menu.

### macOS (12 Monterey or newer, Apple Silicon and Intel)

1. Download `WeBeep.Sync_x.y.z_universal.dmg`, open it and drag **WeBeep Sync** into
   **Applications** (the app must be there to update itself).
2. The app is not notarized by Apple (that needs a paid Apple developer account), so the first
   time macOS refuses to open it. Open it once, close the message, then go to **System Settings →
   Privacy & Security** and click **"Open Anyway"** next to WeBeep Sync. Right-click → Open no
   longer works on recent macOS. Alternative, in Terminal:
   `xattr -dr com.apple.quarantine "/Applications/WeBeep Sync.app"`.
3. The access token is saved in the Keychain. After each update macOS asks again whether WeBeep
   Sync may use it: enter your Mac password and choose **"Always Allow"**. macOS may also ask
   once for access to the folder you sync into (e.g. Desktop or Documents).

### Linux (x86_64)

- **AppImage** (any recent distribution): download `WeBeep.Sync_x.y.z_amd64.AppImage`, make it
  executable (`chmod +x WeBeep.Sync_*.AppImage`) and run it. On Ubuntu 22.04 and newer AppImages
  need FUSE 2: `sudo apt install libfuse2` (`libfuse2t64` on 24.04 and newer).
- **.deb** (Debian, Ubuntu, Mint…): `sudo apt install ./WeBeep.Sync_x.y.z_amd64.deb`, then open
  WeBeep Sync from the applications menu.
- The access token is saved in the system keyring (Secret Service: GNOME Keyring or KWallet,
  already there on GNOME and KDE). Without one the app still works, but keeps the token only in
  memory: you sign in at every start.

Uninstalling the app leaves your downloaded files where they are.

**Updates are automatic** (from version 0.2.0): when a new version is out the app shows a
notice; "Update now" downloads it, checks its signature, installs it and restarts. Your account,
settings and files stay. On Linux the AppImage replaces itself; the .deb asks for your
administrator password. Coming from a Windows version older than 0.2.0? Install 0.2.0 once by
hand.

## First run

1. **Log in to WeBeep** with your Polimi account: the official Polimi login page opens in a
   dedicated window.
2. **Choose the folder** where courses are saved (the WeBeep Sync v1 folder works too).
3. Check the selected courses and press **"Sync now"**: the button fills up as the sync goes on.
   From the next start the app opens on "Today".

### Study plan (optional, recommended)

Courses → **Import study plan** (top right) reads from your study plan whether each subject is
in the 1st or 2nd semester. You can use:

- the **study plan receipt** (PDF), if you kept it;
- the page **Servizi Online → "Carriera didattica" → "Piano degli studi"** saved as PDF
  (Ctrl+P, or ⌘P on a Mac → Save as PDF);
- or the **table** of that page, selected with the mouse, copied and pasted into the app.

Only codes, names and semesters of the subjects are kept: no personal data. To leave your
personal data out of the PDF, select the table first and choose "Selection only" in the print
dialog.

## Privacy

- No server and no telemetry: the app talks only to `webeep.polimi.it`.
- You log in on the official Polimi page, in a dedicated private window. The app never sees
  your password.
- The access token is stored only in the system keychain (Windows Credential Manager, macOS
  Keychain, Secret Service on Linux) and is never written to the logs. If there is no usable
  keychain it stays in memory until the app closes: it is never written to a file.

## FAQ

- **Where are my files?** In the folder you chose, one subfolder per course. A course folder can
  be renamed in Courses: pick the course, then "Rename…".
- **How do I mark a course as passed?** In Courses, pick the course, then "Mark as passed". It
  applies to every course of the same subject, previous years included.
- **Why are some folder names in Italian when the app is in English?** Folder names come from
  WeBeep, which the app always reads in Italian, so that they never change and your files never
  move.
- **Can the app download OneDrive folders?** No: they need the Polimi Microsoft login. The course
  page gives you the link; put what you download in the course folder ("Open course folder"),
  the app never touches it.
- **Where are the logs?** One week of logs, in `%LOCALAPPDATA%\it.webeepsync.app\logs` on
  Windows, `~/Library/Logs/it.webeepsync.app` on macOS and `~/.local/share/it.webeepsync.app/logs`
  on Linux. They contain neither your password nor the access token.
- **The window stays blank on Linux.** Some graphics drivers (often NVIDIA on Wayland) need
  `WEBKIT_DISABLE_DMABUF_RENDERER=1` before the command that starts the app.

## Reporting a problem

In the app: **Settings → Problems and reports → Report a problem**. A GitHub issue opens with
version and system already filled in; attach the diagnostics file ("Export diagnostics"), which
hides personal folders, tokens and emails. You can write in English or Italian.

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md) to build and test the app, and
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how it works. The full design notes (in Italian)
are in [CLAUDE.md](CLAUDE.md).

## Credits

A rewrite in Rust + Tauri 2 inspired by [WeBeep Sync](https://github.com/toto04/webeep-sync) by
**toto04** (GPL-3.0), used as a reference to understand the WeBeep APIs.

## License

[GPL-3.0](LICENSE): you can use, study, change and share the app; versions you share must stay
under the same license, with their source code.
