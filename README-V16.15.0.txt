Orario Docente 16.15.0

Accessi scuola
- La scelta della scuola e il codice identificano l'istituto e non autorizzano da soli l'accesso.
- Il portale scuola permette di autorizzare email in elenco Excel, CSV o testo, inviare un invito singolo e bloccare l'accesso automatico.
- L'account deve avere l'email confermata in Netlify Identity.
- Il pannello amministratore piattaforma permette di associare un dominio esclusivo a una scuola dopo verifica esterna della titolarità. Domini condivisi come istruzione.it non sono accettati.
- Gli utenti precedentemente collegati con autoassociazione devono essere autorizzati con elenco o dominio verificato. Le assegnazioni esplicite dei gestori restano valide. Prima del rilascio, preparare gli elenchi e informare i referenti.
- Bloccare un'email impedisce l'accesso automatico. Per rimuovere un ruolo o un collegamento gestito esplicitamente usare anche la revoca nel portale scuola.

Importazione
- Excel, PDF, Word DOCX/DOC, immagini PNG/JPEG/WebP.
- PDF con testo: parser geometrico esistente. Pagine senza testo e immagini: OCR Tesseract nel browser, con risorse scaricate dalla rete.
- DOCX: tabelle e testo letti nel browser. DOC legacy: estrazione tramite funzione autenticata sul server, massimo 4 MB.
- Per una scuola sono supportate le griglie riconoscibili e le tabelle con colonne Giorno, Ora, Docente, Classe ed eventualmente Materia.
- Le scansioni complesse possono richiedere un file più nitido o una tabella strutturata. Verificare sempre l'anteprima prima della pubblicazione.
- La pubblicazione sostituisce l'orario condiviso. Annullando l'anteprima non viene pubblicato nulla.

Verifica locale
npm ci
npm test
npm run build:identity
npm run build:word

Il service worker non conserva risposte Identity o delle funzioni cloud. La nuova cache elimina le vecchie cache all'attivazione.
