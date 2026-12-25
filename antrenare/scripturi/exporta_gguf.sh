#!/usr/bin/env bash
# Export adaptor LoRA -> model unit -> GGUF pentru llama.cpp (Kratima local)
set -euo pipefail
ADAPTOR="${1:-model-kratima-lora}"
UNIT="model-kratima-unit"
echo "1) Unesc adaptorul LoRA cu modelul de bază Qwen3-VL-4B-Instruct..."
python3 - <<PY
import torch
from transformers import AutoModelForImageTextToText, AutoProcessor
from peft import PeftModel
base = AutoModelForImageTextToText.from_pretrained(
    'Qwen/Qwen3-VL-4B-Instruct', dtype=torch.bfloat16, device_map='cpu')
model = PeftModel.from_pretrained(base, '$ADAPTOR').merge_and_unload()
model.save_pretrained('$UNIT')
AutoProcessor.from_pretrained('Qwen/Qwen3-VL-4B-Instruct').save_pretrained('$UNIT')
print('Model unit salvat în $UNIT/')
PY
echo "2) Convertesc la GGUF (cere llama.cpp clonat alături)..."
# git clone https://github.com/ggml-org/llama.cpp && pip install -r llama.cpp/requirements.txt
python3 llama.cpp/convert_hf_to_gguf.py "$UNIT" --outfile kratima-qwen3vl4b-f16.gguf
./llama.cpp/build/bin/llama-quantize kratima-qwen3vl4b-f16.gguf kratima-qwen3vl4b-Q4_K_M.gguf Q4_K_M
echo "3) Gata: kratima-qwen3vl4b-Q4_K_M.gguf + proiectorul vizual (mmproj) din modelul oficial."
echo "   Copiază GGUF-ul în Kratima-Workspace/model/ pe PC-ul lui Stefan, înlocuind modelul vechi"
echo "   DOAR după evaluare mai bună pe setul-test (scripturi/evalueaza.py)."
