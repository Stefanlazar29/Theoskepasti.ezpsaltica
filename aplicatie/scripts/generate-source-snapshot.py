#!/usr/bin/env python3
"""Regenerează client/src/sourceSnapshot.ts din codul sursă curent.

Instantaneul e folosit de panoul „Workspace local" ca să pună codul
sursă în pachetul .zip pentru desktop (bundlerul nu acceptă import de
text pentru .ts/.tsx). Tot aici călătoresc FONTS_CSS și THEME_SOURCE:
importul de text pentru .css e ignorat de bundler (default-ul ajunge
obiect gol, {}), ceea ce a lăsat editorul local fără @font-face și
neumele ca pătrățele pe Windows (25 dec 2026) — de aceea textul
fonturilor încorporate intră în pachet ca șir din acest instantaneu.
Rulează-l după orice modificare de cod sau de fonts.css/theme.css,
înainte de build:  python3 scripts/generate-source-snapshot.py
"""
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
FILES = {
    "APP_SOURCE": "client/src/App.tsx",
    "NEUMES_SOURCE": "client/src/neumes.ts",
    "NEUME_ANCHORS_SOURCE": "client/src/neumeAnchors.ts",
    "PDF_EXPORT_SOURCE": "client/src/pdfExport.ts",
    "NEANES_KEYBOARD_SOURCE": "client/src/neanesKeyboard.ts",
    "LOCAL_WORKSPACE_SOURCE": "client/src/localWorkspace.ts",
    "THEORY_PANEL_SOURCE": "client/src/TheoryPanel.tsx",
    "MODES_SOURCE": "client/src/modes.ts",
    "FIGURINES_SOURCE": "client/src/figurines.ts",
    "MODES_PANEL_SOURCE": "client/src/ModesPanel.tsx",
    "THEORY_VERIFY_SOURCE": "client/src/theoryVerify.ts",
    "CORPUS_PLACEMENT_SOURCE": "client/src/corpusPlacement.ts",
    "AI_ADMIN_SOURCE": "client/src/aiAdmin.ts",
    "ANALYSIS_SOURCE": "client/src/analysis.ts",
    "PROGRESS_SOURCE": "client/src/progress.tsx",
    "TRAINING_PANEL_SOURCE": "client/src/TrainingPanel.tsx",
    "TASK_SIDEBAR_SOURCE": "client/src/TaskSidebar.tsx",
    "SIGN_BOARD_SOURCE": "client/src/SignBoard.tsx",
    "DIEZ_SOURCE": "client/src/diez.ts",
    "SYNTAX_SUGGEST_SOURCE": "client/src/syntaxSuggest.ts",
    "NEANES_DIFF_SOURCE": "client/src/neanesDiff.ts",
    "ACTIONS_SOURCE": "server/src/actions.ts",
    "TRAINING_SOURCE": "server/src/training.ts",
    "THEORY_SOURCE": "server/src/theory.ts",
    "SCHEMA_SOURCE": "server/src/schema.ts",
    "FONTS_CSS": "client/src/fonts.css",
    "THEME_SOURCE": "client/src/theme.css",
}

header = """// GENERAT — nu edita manual. Instantaneu al codului sursă, pus în
// pachetul „Workspace local" (folderul dezvoltare/) de
// localWorkspace.ts. Bundlerul aplicației nu acceptă import de text
// pentru .ts/.tsx, de aceea sursele călătoresc ca șiruri aici.
// După orice modificare de cod, regenerează înainte de build:
//   python3 scripts/generate-source-snapshot.py
"""

parts = [header]
for name, rel in FILES.items():
    text = (ROOT / rel).read_text(encoding="utf-8")
    parts.append(f"export const {name}: string = {json.dumps(text, ensure_ascii=False)};\n")

out = ROOT / "client/src/sourceSnapshot.ts"
out.write_text("\n".join(parts), encoding="utf-8")
print(f"scris {out} ({out.stat().st_size} bytes)")
