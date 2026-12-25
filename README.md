# Kratima

Repository privat pentru **Kratima**, aplicația de transcriere și diortosire psaltică a lui Stefan, corpusul normativ din *Theoreticon Mega* (Hrisant din Madytos, Trieste 1832), corpusul din cărțile încărcate la 25 decembrie 2026 și pachetul de antrenare a modelului local.

## Conținut

- `aplicatie/` — codul sursă curent al aplicației: editor tip Neanes (semne simple/compuse, căsuțe, gorgon sus, spațiere 2 mm, justify, capăt de rând), toolbar separat, Chat cu profil Administrator/Student și fila Dezvoltator (subagenți de analiză, sintaxă neumatică, red flag, analiză video a corecturilor), martirii/scări/figurine din Theoreticon, istoric de învățare și preseturi, articole vii despre documente, pipeline local pentru Windows fără Ollama (motor llama.cpp inclus, model Qwen3-VL descărcat la prima pornire), corpus normativ instalat ca bază de verificare.
- `studiu-theoreticon-mega/` — studiul cărții și corpusul normativ structurat: `STUDIU.md`, `corpus-normativ.json` (1.664 de reguli), `reguli.csv`, `glosar-teorie.csv` (794 de termeni) și `acoperire.md`.
- `corpus-incarcari-2026-12-25/` — extracțiile din cele 4 cărți încărcate de Stefan (Konstantinou, Ionașcu, Tabele psaltice, partituri grecești Luca): 189 de reguli noi cu pagina sursă, 26 de tabele structurate, 102 tipare de sintaxă neumatică, exemple de antrenare și articolele vii ale documentelor. Fără PDF-urile cărților.
- `antrenare/` — pachetul de antrenare a modelului local: 2.637 de exemple cu sursă, 245 de exemple-test separate, analiza Axionului Stanitsas (24 de sugestii), scripturi QLoRA/evaluare/export GGUF. Imaginile de referință nu sunt incluse (vezi mai jos); structura `.byzx` a Axionului este inclusă.

## Ce NU este inclus și de ce

Ruta de urcare (snapshot) acceptă doar fișiere text UTF-8, deci sunt excluse:

- PDF-urile cărților (Theoreticon Mega, Konstantinou, Ionașcu, Tabele psaltice, partiturile grecești) — rămân la Stefan; în repo sunt doar regulile/tabelele parafrazate cu pagina sursă.
- Baza de date locală (`app.db`, WAL/SHM), build-urile (`dist/`), auditurile și `node_modules`.
- Fișierele binare de font `.otf` (fonturile folosite sunt încorporate ca subseturi woff2 în `aplicatie/client/src/fonts.css`).
- Imaginile binare: figurinele JPG decupate din Theoreticon (în aplicație sunt încorporate ca date în `aplicatie/client/src/figurineImages.ts`) și imaginile de referință din pachetul de antrenare.
- Metadatele de sincronizare GitHub (rămân local).
