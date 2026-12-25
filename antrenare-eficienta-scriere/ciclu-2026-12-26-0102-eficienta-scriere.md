# Ciclu orar Kratima — 26 decembrie 2026, 01:02 (Europe/Bucharest)

## Starea găsită
- Artifactul `aplicatie-transcriere-psaltica` avea deja o editare în curs din conversația principală (agent `d17f400b-8667-4b22-8620-da6286c55a3c`, rula de ~20 min la verificarea ciclului). Nu am pornit o a doua editare peste ea — ar fi intrat în conflict.
- De aceea ciclul a făcut lucrul fără conflict, pe prioritatea 1 a lui Stefan (eficiența scrierii): măsurarea frecvențelor reale din cele 7 fișiere Neanes ale lui, ca paleta și scurtăturile să fie ordonate după cum scrie el, nu după inventar.

## Măsurătoarea (8.814 note, 7 fișiere)
Script: `analiza-frecventa-scriere-2026-12-26.py`, date: `analiza-frecventa-scriere-2026-12-26.json` (același folder).

- 70 de neume cantitative distincte, dar concentrare mare: apostrofos 28,6%, ison 18,5%, oligon 14,9% — primele 3 = 62,0% din tot ce scrie Stefan; primele 5 = 70,6%; primele 10 = 82,5%; primele 15 = 89,0%.
- 49,4% dintre note au cel puțin un semn auxiliar; în medie 0,678 auxiliare/notă. Cele mai dese: gorgon sus, klasma sus, vareia, psifiston, digorgon, apli, antikenoma, heteron.
- Repetarea aceleiași neume: 1.507 din 8.807 tranziții = 17,1%. Cea mai frecventă secvență: apostrofos→apostrofos (743).
- Predicția următoarei neume după cea curentă (bigramă): top-1 34,2%, top-3 65,9% — plafon optimist, antrenat și măsurat pe același corpus; pe partitură nouă va fi mai mic.
- Gorgon: sus 1.219 + digorgon sus 364, jos 242 + digorgon jos 84. Jos apare mai ales pe kentimata/kentemata (71+43, practic mereu jos), apoi yporroi, apostrofos, oligon, ison — consistent cu regula lui Stefan (sus, jos doar fără sprijin dedesubt), cu excepția kentimata unde jos e norma în fișierele lui.
- Model de apăsări pe compoziția corpusului: 1/neumă + 1/auxiliar + literele silabei + Enter/silabă = 4,31 apăsări/notă, adică ~34,5 pentru o frază de 8 note cu compoziție medie. (Proba constructorului de ~26 apăsări a fost pe o frază anume, mai simplă; cele două cifre nu sunt direct comparabile.)

## Specificația pentru ciclul următor (de aplicat în artifact, după ce editarea curentă se termină)
1. Primul rând al paletei, mereu vizibil fără scroll, în ordinea măsurată: apostrofos, ison, oligon, yporroi, oligon+kentima jos, kentimata, oligon+kentimata sus, petasti, elafron alergător, elafron. Acoperă 82,5% din scrierea lui Stefan dintr-o apăsare, fără căutare.
2. Tastă/buton „Repetă" (aceeași neumă ca precedenta) la o apăsare — acoperă 17,1% din tranziții fără căutare în paletă.
3. Chip-uri de predicție: după inserare, primele 3 neume probabile (bigramă din corpusul lui) ca butoane mici deasupra paletei; acceptare = 1 apăsare. Plafon măsurat 65,9% top-3 pe corpus; de verificat pe text nou.
4. Continuarea contextuală (temporale/auxiliare) ordonată după frecvență: gorgon sus, klasma sus, vareia, psifiston, digorgon, apli, antikenoma, heteron, klasma jos, dipli.
5. Gorgon implicit sus; pe kentimata implicit jos (cum scrie Stefan); sub oligon doar fără sprijin dedesubt — regula lui, confirmată de date.
6. Fără regresie: Chat curat, sugestii galbene, flag-uri doar în fereastra de sugestii deschisă; chip-urile de predicție nu adaugă butoane în Chat.

## Rămas deschis
- Aplicarea specificației în artifact + proba de apăsări pe aceeași frază de 8 neume ca înainte (țintă: sub 26, măsurat, nu presupus).
- Verificarea lui Stefan pe telefon/desktop rămâne decisivă.
