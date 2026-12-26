# Ciclu orar Kratima — 26 decembrie 2026, 02:02 (Europe/Bucharest)

## Pasul ciclului
Aplicarea specificației măsurate în ciclul 01:02 (frecvențe din cele 7 fișiere Neanes ale lui Stefan, 8.814 note) în artifactul `aplicatie-transcriere-psaltica`, pe prioritatea 1: eficiența scrierii ca în Neanes.

## Validare nouă înainte de implementare
- Tabelul de tranziții top-3 pentru primele 15 neume a fost calculat integral din corpus (`tranzitii-predictie-2026-12-26.json`, același folder).
- Predicția top-3 validată leave-one-file-out (antrenat pe 6 fișiere, testat pe al 7-lea, pe rând): 57,2% din 8.807 tranziții — cifra cinstită pentru text nou, sub plafonul de 65,9% măsurat pe același corpus.

## Implementat și verificat tehnic (constructor)
- Primul rând al paletei mereu vizibil, ordinea măsurată: apostrofos, ison, oligon, yporroi, oligonKentimaBelow, kentimata, oligonKentimataAbove, petasti, runningElafron, elafron = 82,5% din scriere dintr-o apăsare.
- Buton „Repetă” cu tasta Q (17,1% din tranziții sunt repetări).
- Cel mult 3 chip-uri de predicție bigramă deasupra paletei (nu în Chat), doar după inserare, dispar la selecție manuală; varianta distinctă oligonKentimataBelow păstrată la paletă/import/export.
- Continuare contextuală în ordinea măsurată: gorgon sus, klasma sus, vareia, psifiston, digorgon, apli, antikenoma, heteron, klasma jos, dipli.
- Gorgon implicit sus, pe kentimata jos, sub oligon doar fără sprijin dedesubt; 2 mm și justify neschimbate.
- Probă desktop: frază de 8 neume (oligon, apostrof, apostrof prin Repetă, ison, ison, kentimata cu gorgon jos, ison, elafron cu klasma sus) din 10 clicuri; 12 apăsări cu silaba și Enter — față de ~26 în proba anterioară. Audit desktop + telefon curat, fără erori de consolă sau overflow; pe telefon rândul de acțiuni al paletei derulează lateral (582px în 356px, comportament existent, intenționat ca banda să nu acopere partitura). Datele de probă au rămas în sandbox.

## Rămas deschis
- Verificarea lui Stefan pe telefon/PC: senzația de scriere cu chip-uri/Repetă și fidelitatea Neanes (nu e declarată 100%).
- Commit automat pe GitHub după sincronizarea sursei în staging; SHA-ul se adaugă aici după citirea înapoi a head-ului.
