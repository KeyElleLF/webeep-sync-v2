# WeBeep Sync

**[Read in English](README.md)**

App desktop **non ufficiale** che tiene una copia locale del materiale dei corsi di
[WeBeep](https://webeep.polimi.it), il Moodle del Politecnico di Milano.

> Progetto non ufficiale, non affiliato al Politecnico di Milano.

![Oggi](docs/screenshots/today-it.jpg)

## Cosa fa

- **Si apre su «Oggi»:** cosa è arrivato negli ultimi 7 giorni, giorno per giorno (i file di ogni
  sync, gli avvisi, i link aggiunti dai docenti) e le scadenze dei prossimi 14 giorni. Ciò che è
  arrivato dopo l'ultima apertura ha un pallino blu; da ogni voce mostri il file nella sua
  cartella, la cartella del corso, l'avviso o il link.
- **Scarica il materiale dei tuoi corsi**, cartelle comprese: cartelle annidate, file dentro le
  pagine, allegati delle consegne, ZIP salvati con l'estensione giusta.
- **Non sovrascrive mai il tuo lavoro.** Se annoti delle slide e il docente le aggiorna, la nuova
  versione viene salvata accanto alla tua (`… (WeBeep aggiornato AAAA-MM-GG).pdf`). I file rimossi
  dal docente vengono solo segnalati, mai cancellati.
- **Corsi dell'anno accademico in corso, divisi per semestre:** questo semestre, prossimo
  semestre, esami in sospeso. Importando il piano di studi ogni corso prende da solo il semestre
  giusto.
- **Una pagina per ogni corso:** la sua cartella a un clic, com'è andato l'ultimo sync e i link
  che i docenti pubblicano al posto dei file (cartelle OneDrive, registrazioni delle lezioni,
  repository), divisi per tipo e con i nuovi in evidenza. Sotto, le impostazioni del corso: sync,
  semestre, nome della cartella.
- **Bacheca degli avvisi e scadenze** (consegne e quiz dei prossimi 14 giorni), con notifiche di
  sistema.
- **Corsi superati:** segni un corso come superato e l'app propone di spostare i file nel
  Cestino (solo quelli che ha scaricato lei, mai quelli che hai modificato o aggiunto tu).
- **Riusa la cartella di WeBeep Sync v1:** i file già presenti e identici non vengono riscaricati.
- Interfaccia in **italiano e inglese**, sempre scura. Da tastiera: Ctrl+R o F5 sincronizza,
  Ctrl+1…Ctrl+5 cambiano scheda (sul Mac ⌘R e ⌘1…⌘5).

L'app lavora solo mentre la finestra è aperta: chiudendola si chiude tutto.

![Corsi](docs/screenshots/courses-it.jpg)

![Bacheca](docs/screenshots/announcements-it.jpg)

## Installazione

Scarica il file per il tuo sistema dall'[ultima release](https://github.com/KeyElleLF/webeep-sync-v2/releases/latest).

### Windows

1. Scarica `WeBeep.Sync_x.y.z_x64-setup.exe` e avvialo. Non servono permessi di amministratore.
2. Windows potrebbe mostrare **«Windows ha protetto il PC»** (SmartScreen): succede con tutte le
   app non firmate con un certificato a pagamento. Clicca **«Ulteriori informazioni» → «Esegui
   comunque»**.
3. Apri **WeBeep Sync** dal menu Start.

### macOS (12 Monterey o successivo, Apple Silicon e Intel)

1. Scarica `WeBeep.Sync_x.y.z_universal.dmg`, aprilo e trascina **WeBeep Sync** in
   **Applicazioni** (l'app deve stare lì per aggiornarsi da sola).
2. L'app non è autenticata da Apple (servirebbe un account sviluppatore a pagamento), quindi la
   prima volta macOS si rifiuta di aprirla. Aprila una volta, chiudi il messaggio, poi vai in
   **Impostazioni di Sistema → Privacy e sicurezza** e clicca **«Apri comunque»** accanto a
   WeBeep Sync. Sui macOS recenti il tasto destro → Apri non basta più. In alternativa, dal
   Terminale: `xattr -dr com.apple.quarantine "/Applications/WeBeep Sync.app"`.
3. Il token di accesso è salvato nel Portachiavi. Dopo ogni aggiornamento macOS chiede di nuovo se
   WeBeep Sync può usarlo: inserisci la password del Mac e scegli **«Consenti sempre»**. macOS può
   chiedere anche, una volta, l'accesso alla cartella in cui sincronizzi (ad esempio Scrivania o
   Documenti).

### Linux (x86_64)

- **AppImage** (qualsiasi distribuzione recente): scarica `WeBeep.Sync_x.y.z_amd64.AppImage`,
  rendilo eseguibile (`chmod +x WeBeep.Sync_*.AppImage`) e avvialo. Su Ubuntu 22.04 e successivi le
  AppImage hanno bisogno di FUSE 2: `sudo apt install libfuse2` (`libfuse2t64` dalla 24.04).
- **.deb** (Debian, Ubuntu, Mint…): `sudo apt install ./WeBeep.Sync_x.y.z_amd64.deb`, poi apri
  WeBeep Sync dal menu delle applicazioni.
- Il token di accesso è salvato nel portachiavi di sistema (Secret Service: GNOME Keyring o
  KWallet, già presenti su GNOME e KDE). Senza portachiavi l'app funziona lo stesso, ma tiene il
  token solo in memoria: dovrai accedere a ogni avvio.

Disinstallando l'app, i file scaricati restano dove sono.

**Gli aggiornamenti sono automatici** (dalla versione 0.2.0): quando esce una versione nuova
l'app mostra un avviso; «Aggiorna ora» la scarica, ne verifica la firma, la installa e riavvia.
Account, impostazioni e file restano. Su Linux l'AppImage si sostituisce da sola; il .deb chiede
la password di amministratore. Hai una versione per Windows precedente alla 0.2.0? Installa una
volta a mano la 0.2.0.

## Primo avvio

1. **Accedi a WeBeep** con il tuo account Polimi: si apre la pagina di login ufficiale del
   Politecnico, in una finestra dedicata.
2. **Scegli la cartella** dove salvare i corsi (va bene anche quella di WeBeep Sync v1).
3. Controlla i corsi selezionati e premi **«Sincronizza ora»**: il bottone si riempie man mano che
   il sync avanza. Dall'avvio successivo l'app si apre su «Oggi».

### Piano di studi (facoltativo, consigliato)

Corsi → **Importa piano di studi** (in alto a destra) legge dal tuo piano se ogni insegnamento
è del 1° o del 2° semestre. Puoi usare:

- la **ricevuta del piano degli studi** (PDF), se l'hai conservata;
- la pagina **Servizi Online → «Carriera didattica» → «Piano degli studi»** salvata in PDF
  (Ctrl+P, o ⌘P sul Mac → Salva come PDF);
- oppure la **tabella** di quella pagina, selezionata con il mouse, copiata e incollata nell'app.

Si tengono solo codici, nomi e semestri degli insegnamenti: nessun dato personale. Per lasciare
fuori dal PDF i tuoi dati, seleziona prima la tabella e scegli «Solo selezione» nella finestra di
stampa.

## Privacy

- Nessun server e nessuna telemetria: l'app parla solo con `webeep.polimi.it`.
- Accedi sulla pagina ufficiale del Politecnico, in una finestra privata dedicata. L'app non vede
  mai la tua password.
- Il token di accesso è salvato solo nel portachiavi di sistema (Gestione credenziali di Windows,
  Portachiavi di macOS, Secret Service su Linux) e non viene mai scritto nei log. Se non c'è un
  portachiavi utilizzabile resta in memoria finché l'app è aperta: non viene mai scritto in un file.

## Domande frequenti

- **Dove sono i file?** Nella cartella che hai scelto, una sottocartella per corso. La cartella di
  un corso si rinomina in Corsi: scegli il corso, poi «Rinomina…».
- **Come segno un corso come superato?** In Corsi, scegli il corso e poi «Segna come superato». Vale
  per tutti i corsi dello stesso insegnamento, anche degli anni precedenti.
- **L'app può scaricare le cartelle OneDrive?** No: serve il login Microsoft del Politecnico. La
  pagina del corso ti dà il link; quello che scarichi mettilo nella cartella del corso («Apri cartella
  del corso»), l'app non lo tocca mai.
- **Dove sono i log?** Una settimana di log, in `%LOCALAPPDATA%\it.webeepsync.app\logs` su
  Windows, `~/Library/Logs/it.webeepsync.app` su macOS e `~/.local/share/it.webeepsync.app/logs` su
  Linux. Non contengono né la password né il token di accesso.
- **Su Linux la finestra resta bianca.** Alcuni driver grafici (spesso NVIDIA con Wayland) hanno
  bisogno di `WEBKIT_DISABLE_DMABUF_RENDERER=1` prima del comando che avvia l'app.

## Segnalare un problema

Nell'app: **Impostazioni → Problemi e segnalazioni → Segnala un problema**. Si apre una
segnalazione su GitHub con versione e sistema già compilati; allega il file di diagnostica
(«Esporta diagnostica»), che nasconde cartelle personali, token ed email. Puoi scrivere in
italiano o in inglese.

## Sviluppo

Vedi [CONTRIBUTING.md](CONTRIBUTING.md) per compilare e testare l'app e
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) per come funziona (in inglese). Le note di progetto
complete sono in [CLAUDE.md](CLAUDE.md).

## Crediti

Riscrittura in Rust + Tauri 2 ispirata a [WeBeep Sync](https://github.com/toto04/webeep-sync) di
**toto04** (GPL-3.0), usato come riferimento per capire le API di WeBeep.

## Licenza

[GPL-3.0](LICENSE): puoi usare, studiare, modificare e condividere l'app; le versioni che
condividi devono restare con la stessa licenza e con il loro codice sorgente.
