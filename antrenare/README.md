# Pachetul de antrenare Kratima (Qwen3-VL 4B)

Pregătit la cererea lui Stefan, 25 decembrie 2026. **Nu s-a antrenat nimic aici** —
computerul Muse nu are placă video. Pachetul e gata de rulat pe un GPU închiriat,
când datele verificate sunt destule.

## Ce conține (cifre reale, numărate din fișiere)

| Fișier | Conținut |
|---|---|
| `date/antrenare.jsonl` | **2.637 exemple** conversaționale (instrucțiune → răspuns, cu sursa) |
| `test/test.jsonl` | **245 exemple de test**, separate, niciodată la antrenare |
| `date/imagine-structura.jsonl` | **3 perechi** imagine → structură .byzx (Axionul Stanitsas) |
| `date/imagini/` | 5 imagini de referință (3 Axion Stanitsas + 2 fragmente Heruvic glas 3) |
| `scripturi/genereaza_date.py` | regenerează datele din surse, oricând |
| `scripturi/antreneaza_lora.py` | antrenare QLoRA pe GPU |
| `scripturi/evalueaza.py` | evaluare obiectivă pe setul-test |
| `scripturi/exporta_gguf.sh` | export pentru llama.cpp (Kratima local) |
| `raport-acoperire.json` | cifrele pe categorii |

Exemplele de antrenare, pe categorii: reguli Theoreticon Mega 1.498 (martirii 69,
glasuri 108, scări/genera 137, intervale 132, semne cantitative 89, calitative 48,
fthore 63, cadențe 70, ison 41, așezare/ortografie 29, timp/ritm 188, restul teorie/istorie),
verificare în editor 414, glosar 715, așezare (regulile lui Stefan) 5, diortosire 5.

## Ce lipsește — cinstit

- **Imagine → transcriere**: doar 3 perechi, și acelea versiune de lucru neverificată
  psaltic. Pentru ca modelul să învețe citirea partiturilor trebuie **cel puțin 100–300
  de pagini verificate de Stefan** (imagine + căsuțe corecte). Ele se adună singure din
  Kratima: fiecare document analizat și corectat de Stefan devine exemplu.
- **Diortosire**: doar 5 perechi de fraze. Trebuie **200+ perechi** greacă–română
  aliniate pe frază melodică, din corpusul lui Stefan.
- **Corecții greșeală → corect**: încă puține; vin din istoricul de învățare Kratima.
- Regulile și glosarul sunt acoperite bine chiar de acum.

Concluzie: antrenarea acum ar învăța teoria, nu citirea partiturii. Merită rulată
după ce Kratima adună exemplele verificate de mai sus.

## Cum se rulează pe GPU închiriat

1. Închiriază o mașină cu GPU ≥ 16 GB VRAM (24 GB confortabil), imagine PyTorch/CUDA.
2. Copiază folderul `kratima-antrenare/` pe mașină.
3. `pip install -r requirements.txt`
4. `python3 scripturi/antreneaza_lora.py` (3 epoci, QLoRA r=16, lr 1e-4 — rezonabil de pornire)
5. `bash scripturi/exporta_gguf.sh` → `kratima-qwen3vl4b-Q4_K_M.gguf`

**Cost estimativ (estimare, nu ofertă verificată):** la prețuri obișnuite de GPU
închiriat, o rulare de câteva ore ar costa orientativ **5–30 €**, în funcție de
furnizor și de mărimea datelor de atunci.

## Evaluare și instalare — doar dacă e mai bun

1. Generează răspunsurile modelului nou și ale celui vechi pe `test/test.jsonl`.
2. `python3 scripturi/evalueaza.py --raspunsuri raspunsuri-noi.jsonl`
3. Compară totalul și categoriile (reguli, martirii, glosar/diortosire).
4. **Instalează în Kratima local doar dacă modelul nou e mai bun** — copiezi GGUF-ul
   în `Kratima-Workspace/model/`, păstrând modelul vechi pentru revenire.
5. Notează versiunea și scorul în istoricul de evoluție din Kratima.
