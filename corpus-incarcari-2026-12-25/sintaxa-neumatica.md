# Sintaxă neumatică pentru Kratima — rezumat

Fișier de date: `sintaxa-neumatica.json` — **102 tipare** formule_fraza_cadenta: 24, succesiuni_frecvente: 43, silaba_neuma: 6, reguli_succesiune_teorie: 29.

Statut: teoria avizată academic intră automat (decizia lui Stefan, 25.12.2026); încrederea = doar siguranța citirii. Fiecare tipar: context → sugestii ordonate, cu sursă (document + pagină/paragraf) și încredere a citirii.

## Eșantioane numărate (nu inventate)

- **Stanitsas .byzx** (Axionul Nașterii, glas 1 argos, transcriere de lucru de verificat psaltic): 223 note corp principal (+12 linie alternativă excluse), 222 bigrame, 221 trigrame, 98 silabe noi, 125 note de melismă, 12 segmente între mărturii ({'Thi': 5, 'Pa': 7}).
- **Texte .txt românești**: 4287 glife PUA nemapate în 5 fișiere (Heruvic 3/4, Axion 2×2, Evloghitarii pl.1) — 0 succesiuni numărate din ele; Axion glas 1 Siaperopoulos .txt e gol.
- **Antologia Luca (812 pag.)**: neume PUA nemapate — folosită doar pentru reguli de structură (prosomie, variante, proveniență).
- **Ionașcu (04)**: nu a apărut încă în `parti/`.

## Ce conține, pe categorii

1. **Formule frază/cadență (24)** — ținte imperfectă/perfectă/finală pe glasuri din Hrisant §322-372 (inclusiv variante pe ison/gen la glas 4, plagal 1, varis), apihime de deschidere pe 8 glasuri (Konstantinou p.85,371), regula punctuație→cadență (§414), plus deschideri/încheieri de segment observate în Stanitsas (înainte de mărturie Thi/Pa).
2. **Succesiuni frecvente (43)** — după fiecare neumă cantitativă, neumele următoare ordonate cu frecvență/procent; contexte de 2 neume cu ≥3 apariții; ajutătoare tipice (gorgon, expresie, temporal, stavros) pe ce neume stau. Top bigrame: apostrof (epistrof)→oligon 23/222; oligon→apostrof (epistrof) 20/222; apostrof (epistrof)→apostrof (epistrof) 17/222; iporoi→apostrof (epistrof) 11/222; oligon→oligon 10/222. Top trigrame: oligon→apostrof (epistrof)→apostrof (epistrof) 9; apostrof (epistrof)→oligon→apostrof (epistrof) 7; apostrof (epistrof)→apostrof (epistrof)→oligon 6.
3. **Silabă–neumă (6)** — distribuții numărate: silabă nouă / melismă / accentuată / neaccentuată / onset consonantic / vocalic, legate de regulile din tabele (petasti pe consoană, chendime+iporoi pe prelungire de vocală).
4. **Reguli de succesiune din teorie (29)** — petasti→descendent, citirea chendimelor, anularea cantității, înlănțuiri, gorgon pe al doilea sunet, argon doar pe oligon+chendime, omalon/psifiston/antichenoma/eteron, mărturii, ftora, oxia, prosomie, variante de stil — fiecare cu pagină/paragraf.

## Contradicții semnalate (detalii în JSON)

- **numărul semnelor vocalice**: Konstantinou: 11 cu oxia adăugată celor 10 ale celor Trei Dascăli (p.33-34,67); Tabele: oxia eliminată de sistima nouă, dar listată ca variantă roșie (p.1-5,7). Modelare: oxia = variantă istorică distinctă, nu semn curent implicit.
- **petasti numai pe consoană vs eșantion**: Tabele p.1: petasti numai pe consoană. În Stanitsas .byzx, din 17 petasti cu silabă nouă, 11 au onset consonantic și 6 vocalic. Ori regula e de tendință în stilul argos, ori transcrierea de lucru are erori — de verificat psaltic înainte de a o face constrângere tare în Kratima.
- **cadență finală pe treapta I (general) vs ținte pe glas**: Konstantinou KON-63 p.82: finală pe treapta I. Hrisant: glas 2 final pe di, glas 3 pe ga, varis pe ga/zo etc. Nu e contradicție propriu-zisă: formula generală e simplificare didactică; la sugestii primează ținta pe glas/gen din Hrisant.
- **glas 1 imperfect: ga vs di**: Hrisant §322: imperfecte glas 1 pe ga; exemplul irmologic §§425-426: nedepline pe di, depline pe pa, uneori nedeplină pe ga ca prevestire. Depinde de gen — contextul trebuie să includă genul cântării.
- **terminologie chendime**: Tabele: 'două chendime' +1, 'chendima' +2 sprijinită. Konstantinou: chendime (pereche) +1, o chendimă +2 comasat. Aceeași realitate, numire diferită — în Kratima folosește numele Neanes (Kentemata / Kentima) + denumirea românească.
- **ortografii**: Epstrof (Tabele p.1) vs epistrof/apostrof; iporoi/ipodroe/hyporoe; 'Srijinite' typo p.2. Normalizare la ingestie, fără impact normativ.

## Limite oneste

- O singură secvență neumică reală numărabilă (Stanitsas, glas 1 argos, 223 note) — frecvențele NU se generalizează la alte glasuri/genuri; pentru alte glasuri există doar ținte de cadență și reguli de teorie.
- Antologia grecească (812 pag.) și textele românești .txt au neume PUA nemapate: 0 succesiuni numărate din ele.
- Konstantinou citit eșantionat 68/404 pag.; exemplele muzicale pe glasuri (cap. IV-XI) nu sunt transcrise neumă-cu-neumă în extracție.
- 04-ionascu lipsește încă din parti/.
- Formulele de cadență din Hrisant dau sunetul-țintă, nu succesiunea neumică a formulei; succesiunile observate vin doar din eșantionul Stanitsas.
- Suma netă a intervalelor din .byzx nu revine exact pe mărturiile scrise (derivă), deci cadențele nu sunt deduse din înălțimi calculate din acel fișier.
