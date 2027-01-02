#!/usr/bin/env python3
"""Evaluare integrală a unui candidat LoRA pe testele neatinse (80 programare
+ 245 psaltice), identică cu evaluarea din continua_noapte.py. Folosit când
procesul de antrenare e întrerupt după salvare, înainte de evaluarea DUPĂ."""
import argparse, json, math, os, re, time
import torch
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer

BASE = os.path.expanduser("~/workspace/kratima-antrenare")
OUT = os.path.join(BASE, "qwen-direct")
MODEL = os.path.join(OUT, "model-qwen3-0.6b")
torch.set_num_threads(4)

ap = argparse.ArgumentParser()
ap.add_argument("--adapter", required=True)
ap.add_argument("--result", required=True)
args = ap.parse_args()

def load(p):
    return [json.loads(l) for l in open(os.path.join(BASE, p), encoding="utf-8")]

test_prog = load("programare/test-programare.jsonl")
test_ps = load("test/test.jsonl")[:245]
tok = AutoTokenizer.from_pretrained(MODEL)
MAXLEN = 320

def encode(ex):
    msgs = ex["messages"]
    prompt = tok.apply_chat_template(msgs[:-1], tokenize=False,
                                     add_generation_prompt=True, enable_thinking=False)
    full = prompt + msgs[-1]["content"] + "<|im_end|>\n"
    p = tok(prompt, add_special_tokens=False)["input_ids"]
    f = tok(full, add_special_tokens=False)["input_ids"][:MAXLEN]
    labels = [-100] * min(len(p), len(f)) + f[len(p):]
    return {"input_ids": f, "labels": labels}

prog_enc = [encode(e) for e in test_prog]
ps_enc = [encode(e) for e in test_ps]

def batchify(data):
    L = max(len(d["input_ids"]) for d in data)
    ids = torch.full((len(data), L), 151643, dtype=torch.long)
    lab = torch.full((len(data), L), -100, dtype=torch.long)
    att = torch.zeros((len(data), L), dtype=torch.long)
    for i, d in enumerate(data):
        n = len(d["input_ids"])
        ids[i, :n] = torch.tensor(d["input_ids"]); lab[i, :n] = torch.tensor(d["labels"]); att[i, :n] = 1
    return ids, lab, att

def sparse_loss(m, ids, lab, att):
    causal = m.base_model.model if hasattr(m, "peft_config") else m
    h = causal.model(input_ids=ids, attention_mask=att).last_hidden_state
    shift = lab[:, 1:]; mask = shift != -100
    logits = causal.lm_head(h[:, :-1][mask]).float()
    return torch.nn.functional.cross_entropy(logits, shift[mask]), int(mask.sum())

@torch.no_grad()
def eval_loss(m, data):
    m.eval(); tot, ntok = 0.0, 0
    data = sorted(data, key=lambda d: len(d["input_ids"]))
    for i in range(0, len(data), 4):
        ids, lab, att = batchify(data[i:i + 4])
        loss, n = sparse_loss(m, ids, lab, att)
        tot += loss.item() * n; ntok += n
    return tot / ntok

@torch.no_grad()
def generate(m, ex, max_new=40):
    m.eval()
    prompt = tok.apply_chat_template(ex["messages"][:-1], tokenize=False,
                                     add_generation_prompt=True, enable_thinking=False)
    ids = tok(prompt, return_tensors="pt").input_ids
    out = m.generate(ids, max_new_tokens=max_new, do_sample=False, pad_token_id=tok.eos_token_id)
    return tok.decode(out[0][ids.shape[1]:], skip_special_tokens=True).strip()

model = AutoModelForCausalLM.from_pretrained(MODEL, dtype=torch.bfloat16)
model.config.use_cache = False
model = PeftModel.from_pretrained(model, args.adapter)

t0 = time.time()
loss = {"programare": eval_loss(model, prog_enc), "psaltic": eval_loss(model, ps_enc)}
idx = [("programare", test_prog[i]) for i in (0, 40)] + \
      [("psaltic", test_ps[i]) for i in (0, 120)]
samples = []
for lot, e in idx:
    gen = generate(model, e)
    exp = e["messages"][-1]["content"]
    cit_gen = re.findall(r"TM-[0-9A-Za-z-]+", gen)
    cit_exp = set(re.findall(r"TM-[0-9A-Za-z-]+", exp))
    samples.append({"lot": lot, "intrebare": e["messages"][-2]["content"],
                    "asteptat": exp, "generat": gen,
                    "citari_generate": cit_gen,
                    "citari_inventate": [c for c in cit_gen if c not in cit_exp]})
res = {"adaptor": args.adapter, "test_programare_evaluat": len(prog_enc),
       "test_psaltic_evaluat": len(ps_enc),
       "loss": {k: round(v, 4) for k, v in loss.items()},
       "ppl": {k: round(math.exp(v), 2) for k, v in loss.items()},
       "citari_inventate": sum(len(x["citari_inventate"]) for x in samples),
       "secunde": round(time.time() - t0), "esantioane": samples}
json.dump(res, open(args.result, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print(json.dumps({k: v for k, v in res.items() if k != "esantioane"},
                 ensure_ascii=False, indent=2), flush=True)
