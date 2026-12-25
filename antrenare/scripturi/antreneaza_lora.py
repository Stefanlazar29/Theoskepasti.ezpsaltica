#!/usr/bin/env python3
"""Antrenare QLoRA pentru Qwen3-VL-4B-Instruct pe datele Kratima.
Rulează pe GPU (minim ~16 GB VRAM recomandat; 24 GB confortabil).
Nu rulează pe CPU — verifică și oprește-te cu mesaj clar."""
import argparse, json, os, sys

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--date', default='date/antrenare.jsonl')
    ap.add_argument('--model', default='Qwen/Qwen3-VL-4B-Instruct')
    ap.add_argument('--iesire', default='model-kratima-lora')
    ap.add_argument('--epoci', type=float, default=3.0)
    ap.add_argument('--lr', type=float, default=1e-4)
    ap.add_argument('--lora-r', type=int, default=16)
    args = ap.parse_args()

    import torch
    if not torch.cuda.is_available():
        sys.exit('EROARE: nu există GPU CUDA. Antrenarea QLoRA cere GPU; vezi README (GPU închiriat).')

    from datasets import load_dataset
    from transformers import (AutoModelForImageTextToText, AutoProcessor,
                              BitsAndBytesConfig, TrainingArguments)
    from peft import LoraConfig, get_peft_model
    from trl import SFTTrainer

    ds = load_dataset('json', data_files=args.date, split='train')
    print(f'Exemple de antrenare: {len(ds)}')

    bnb = BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type='nf4',
                             bnb_4bit_compute_dtype=torch.bfloat16,
                             bnb_4bit_use_double_quant=True)
    model = AutoModelForImageTextToText.from_pretrained(
        args.model, quantization_config=bnb, dtype=torch.bfloat16,
        attn_implementation='flash_attention_2', device_map='auto')
    processor = AutoProcessor.from_pretrained(args.model)
    model.config.use_cache = False

    lora = LoraConfig(r=args.lora_r, lora_alpha=32, lora_dropout=0.05,
                      target_modules=['q_proj', 'k_proj', 'v_proj', 'o_proj',
                                      'gate_proj', 'up_proj', 'down_proj'],
                      task_type='CAUSAL_LM')
    model = get_peft_model(model, lora)
    model.print_trainable_parameters()

    def format_ex(ex):
        return {'text': processor.apply_chat_template(
            ex['messages'], tokenize=False, add_generation_prompt=False)}
    ds = ds.map(format_ex, remove_columns=ds.column_names)

    targs = TrainingArguments(
        output_dir=args.iesire, num_train_epochs=args.epoci,
        per_device_train_batch_size=2, gradient_accumulation_steps=8,
        learning_rate=args.lr, lr_scheduler_type='cosine', warmup_ratio=0.03,
        logging_steps=10, save_strategy='epoch', bf16=True,
        optim='paged_adamw_8bit', report_to=[])
    trainer = SFTTrainer(model=model, args=targs, train_dataset=ds,
                         processing_class=processor.tokenizer)
    trainer.train()
    trainer.save_model(args.iesire)
    processor.save_pretrained(args.iesire)
    print(f'Gata. Adaptor LoRA salvat în {args.iesire}/')
    print('Pasul următor: scripturi/exporta_gguf.sh pentru llama.cpp, apoi evaluare pe test/.')

if __name__ == '__main__':
    main()
