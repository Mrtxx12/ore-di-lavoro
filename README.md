# Ore di Lavoro

App personale per registrare le ore di lavoro: turni, luoghi, persone, straordinari ed export PDF.
È una **PWA**: si installa su Android da Chrome, funziona **completamente offline** e salva i dati
**solo sul telefono** (IndexedDB). Niente account, niente server.

- Vista per mese, giorni raggruppati in settimane (lun–dom), totale del mese in alto
- Più turni al giorno, con pausa, luogo, persone e nota; i turni oltre la mezzanotte sono gestiti
- Suggerimenti automatici per luoghi e persone; rinomina ed elimina dalle Impostazioni
- Ore ordinarie e straordinarie con regole configurabili
- Export PDF del mese e backup JSON, condivisi con il menu di Android (WhatsApp, mail, Drive…)

---

## Avvio in locale

Serve **Node.js 20 o più recente** (`node -v` per controllare).

```bash
npm install
npm run dev        # http://localhost:5173 (anche dal telefono sulla stessa rete: vedi l'indirizzo "Network")
npm test           # test delle funzioni di calcolo (Vitest)
npm run build      # build di produzione in dist/
npm run preview    # prova la build (service worker incluso) su http://localhost:4173
```

In `npm run dev` il service worker è spento: per provare offline e aggiornamenti usa `build` + `preview`.
Dal telefono via `http://192.168.x.x` la condivisione file e l'installazione non sono disponibili
(richiedono HTTPS): il PDF verrà semplicemente scaricato.

Per rigenerare le icone dopo aver cambiato `public/icon.svg`: `npm run icons`.

## Pubblicazione (GitHub Pages, gratis)

Il workflow `.github/workflows/deploy.yml` a ogni push su `main` esegue i test, fa il build e pubblica
su GitHub Pages. Il *base path* (`/<nome-repo>/`) è calcolato in automatico dal nome del repository.

Prima volta:

1. Crea un repository su GitHub (anche privato va bene se il tuo piano include Pages per i privati;
   altrimenti pubblico: il codice è pubblico, **i tuoi dati no**, restano sul telefono).
2. Carica il codice:
   ```bash
   git init -b main
   git add .
   git commit -m "Prima versione"
   git remote add origin https://github.com/<utente>/<repo>.git
   git push -u origin main
   ```
3. Su GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Nella scheda **Actions** attendi che “Deploy su GitHub Pages” diventi verde. L'app sarà su
   `https://<utente>.github.io/<repo>/`.

Aggiornamenti: modifica, `git commit`, `git push` → dopo un paio di minuti la nuova versione è online.

## Installazione su Android

1. Apri il link `https://<utente>.github.io/<repo>/` in **Chrome**.
2. Menu **⋮** in alto a destra → **Installa app** (o “Aggiungi a schermata Home” → Installa).
3. L'icona “Ore di Lavoro” compare tra le app e si apre a tutto schermo, anche senza internet.

Dopo il primo avvio l'app è salvata sul telefono e funziona offline.

### Aggiornamenti dell'app

Quando pubblichi una nuova versione, all'apertura successiva (o al ritorno sull'app, con internet)
compare **“Nuova versione disponibile – Aggiorna”**. Toccando *Aggiorna* l'app si ricarica con la
nuova versione. **I dati non vengono toccati**: il service worker aggiorna solo i file dell'app, mentre
i turni stanno in IndexedDB. Eventuali cambi futuri della struttura dati vanno fatti con le migrazioni
di Dexie (`db.version(n+1)...upgrade()` in `src/db.ts`), mai cancellando il database.

> Non cambiare il nome del repository (o il dominio): l'indirizzo dell'app cambierebbe e Chrome la
> tratterebbe come un'app diversa, **con i dati vuoti**. In quel caso: backup dalla vecchia, importa
> nella nuova.

## I tuoi dati e il backup

- I dati esistono **solo su questo telefono, dentro Chrome**. All'avvio l'app chiede l'archiviazione
  persistente (`navigator.storage.persist()`), così Chrome non li cancella per liberare spazio
  (lo stato è visibile in Impostazioni).
- ⚠️ **Disinstallare l'app** o cancellare i dati del sito da Chrome (“Cookie e dati dei siti”)
  **cancella tutto**.
- **Esporta backup** (Impostazioni): crea un file con tutti i turni e le impostazioni e apre il menu di
  condivisione (Drive, mail, WhatsApp a te stesso…). Chrome su Android non condivide file `.json`,
  quindi il backup viene condiviso come `.txt`: il contenuto è lo stesso e l'importazione accetta entrambi.
- **Importa backup**: scegli il file → vedi quanti turni contiene → confermi → i dati attuali vengono sostituiti.
- Se non fai un backup da più di 30 giorni compare un promemoria nella vista del mese.

## Come si calcolano ore e straordinari

**Ore del turno** = fine − inizio − pausa. Se la fine è prima dell'inizio (es. 22:00–02:00) il turno
finisce il giorno dopo: le ore contano **tutte sul giorno in cui il turno inizia**. Inizio = fine vale 0.
Se due turni dello stesso giorno si sovrappongono l'app lo segnala (ma conta entrambi).

**Settimane**: da lunedì a domenica. Nella vista del mese e nel PDF le settimane a cavallo di due mesi
mostrano e sommano **solo i giorni del mese**.

**Straordinari** — tre regole, attivabili singolarmente in Impostazioni:

| Regola | Effetto |
| --- | --- |
| Soglia giornaliera (es. 8h) | le ore del giorno oltre la soglia sono straordinarie |
| Soglia settimanale (es. 40h) | le ore ordinarie della settimana oltre la soglia sono straordinarie |
| Weekend tutto straordinario | sabato e domenica sono interamente straordinari |

Ogni minuto viene classificato **una sola volta**, in quest'ordine, giorno per giorno da lunedì a domenica:

1. **Weekend**: se la regola è attiva, sabato e domenica vanno tutti in straordinario e **non** contano
   per la soglia settimanale.
2. **Soglia giornaliera**: la parte oltre la soglia va in straordinario.
3. **Soglia settimanale**: le ore rimaste ordinarie si sommano; quando la somma supera la soglia,
   l'eccedenza diventa straordinaria (quindi lo straordinario settimanale cade sugli ultimi giorni lavorati).
   Le ore già straordinarie per le regole 1 o 2 non vengono contate di nuovo.

La soglia settimanale considera sempre **la settimana intera**, anche quando è a cavallo di due mesi:
se lunedì 30 novembre hai lavorato 10h, quelle ore contano per la soglia della settimana 30/11–6/12,
anche se il totale di dicembre somma solo i giorni dall'1 al 6.

Esempi (soglia giornaliera 8h + settimanale 40h):

- Lun–ven 10h al giorno → 2h/giorno straordinarie (giornaliera) = 10h; le ordinarie sono 5×8h = 40h,
  quindi la settimanale non aggiunge nulla. Totale: 40h ordinarie + 10h straordinarie (non 20h).
- Lun–ven 8h + sabato 4h → le 4h di sabato sono straordinarie (soglia settimanale già raggiunta).

## Struttura del codice

```
src/
  lib/            logica pura, testata con Vitest
    time.ts         orari, durata, mezzanotte, sovrapposizioni, input orari
    dates.ts        date locali, settimane lun–dom, settimane a cavallo dei mesi
    overtime.ts     ordinarie / straordinarie
    month.ts        modello del mese (vista e PDF)
    suggest.ts      suggerimenti luoghi/persone, rinomina
    backupFormat.ts formato e validazione del backup
    format.ts       formati italiani (7h 30m / 7,50, "Lun 7", mesi)
  db.ts           IndexedDB (Dexie)
  pdf.ts          export PDF (jsPDF + autotable)
  share.ts        condivisione con navigator.share o download
  backup.ts       esporta/importa backup
  hooks/          tasto Indietro (history), suggerimenti, installazione
  components/     schermate e componenti
```
