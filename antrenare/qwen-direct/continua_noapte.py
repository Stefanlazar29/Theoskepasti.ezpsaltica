#!/usr/bin/env python3
"""Continuare antrenare Qwen3-0.6B LoRA pe CPU, în subseturi de noapte, supervizat.

- Pornește de la adaptorul bun existent (nu-l suprascrie niciodată).
- Antrenează candidatul într-un director separat, salvat frecvent.
- Evaluează înainte/după pe testul neatins de programare (80, integral)
  și pe testul psaltic neatins (245, integral), ca să prindă uitarea.
- Promovarea candidatului se face manual, după citirea rezultatelor.
"""
import argparse, collections, datetime, json, math, os, random, re, resource, time
import torch
from peft import PeftModel
from transformers import AutoModelForCausalLM, AutoTokenizer

BASE = os.path.expanduser("~/workspace/kratima-antrenare")
OUT = os.path.join(BASE, "qwen-direct")
MODEL = os.path.join(OUT, "model-qwen3-0.6b")
torch.set_num_threads(4)

ap = argparse.ArgumentParser()
ap.add_argument("--lot", choices=["programare", "psaltic"], default="programare")
ap.add_argument("--lot-file", default="", help="JSONL propriu (ex. lot cod+gândire); înlocuiește pool-ul")
ap.add_argument("--offset", type=int, default=0, help="subsetul următor (exemple sărite, stratificat)")
ap.add_argument("--subset", type=int, default=160)
ap.add_argument("--lr", type=float, default=8e-5)
ap.add_argument("--adapter-in", default=os.path.join(OUT, "adaptor-lora-partial"))
ap.add_argument("--candidate", required=True)
ap.add_argument("--result", required=True)
ap.add_argument("--eval-psaltic", type=int, default=245)
ap.add_argument("--replay-programare", type=int, default=0,
                help="exemple de programare deja antrenate, reluate contra uitării")
ap.add_argument("--replay-psaltic", type=int, default=0,
                help="exemple psaltice deja antrenate (subsetul 2026-12-28), reluate contra uitării")
ap.add_argument("--categorii", default="",
                help="lot programare: doar aceste categorii (ex. python,typescript), "
                     "ordinea de amestec pe grup rămâne cea istorică")
ap.add_argument("--start-per-grup", type=int, default=None,
                help="index de start în fiecare grup (înlocuiește offset//grupuri)")
ap.add_argument("--per-grup", type=int, default=None,
                help="exemple per grup (înlocuiește subset//grupuri)")
ap.add_argument("--fara-glosar-concatenat", action="store_true",
                help="lot psaltic: scoate glosarul cu definiții concatenate și "
                     "înlocuiește din exemplele următoare, păstrând subsetul")
ap.add_argument("--replay-categorii", default="",
                help="replay programare: doar aceste categorii (ex. python,typescript)")
ap.add_argument("--replay-indici-max", type=int, default=16,
                help="replay programare: indicii deja antrenați per grup (0..max)")
args = ap.parse_args()

def load(p):
    return [json.loads(l) for l in open(os.path.join(BASE, p), encoding="utf-8")]

def lang_key(ex):
    c = ex.get("meta", {}).get("categorie", "?")
    return "bash-powershell" if c in ("bash", "powershell") else c

if args.lot_file:
    train = [json.loads(l) for l in open(args.lot_file, encoding="utf-8")]
    random.Random(20261231).shuffle(train)
elif args.lot == "programare":
    pool = load("programare/antrenare-programare.jsonl")
    groups = collections.defaultdict(list)
    for ex in pool:
        groups[lang_key(ex)].append(ex)
    rng = random.Random(20261227)
    per = args.per_grup if args.per_grup is not None else args.subset // len(groups)
    start = args.start_per_grup if args.start_per_grup is not None else args.offset // len(groups)
    dorite = {c.strip() for c in args.categorii.split(",") if c.strip()}
    train = []
    for k in sorted(groups):
        g = groups[k][:]
        rng.shuffle(g)  # amestecul tuturor grupurilor păstrează indicii istorici
        if dorite and k not in dorite:
            continue
        train += g[start: start + per]
    rng.shuffle(train)
else:
    pool = load("date/antrenare.jsonl")
    rng = random.Random(20261228)
    rng.shuffle(pool)
    train = pool[args.offset: args.offset + args.subset]
    if args.fara_glosar_concatenat:
        # Corecție supervizare 1 ian.: aceeași regulă ca la replay (31 dec.) —
        # glosarul cu definiții concatenate învață ecoul variantelor; iese din
        # lot și e înlocuit din exemplele următoare neconcatenate.
        def concat(e):
            return (e.get("meta", {}).get("categorie") == "glosar"
                    and ";" in e["messages"][-1]["content"])
        scosi = sum(concat(e) for e in train)
        train = [e for e in train if not concat(e)]
        for e in pool[args.offset + args.subset:]:
            if len(train) >= args.subset:
                break
            if not concat(e):
                train.append(e)
        print(f"glosar concatenat scos din lot: {scosi}, înlocuit, lot={len(train)}", flush=True)

replay = []
if args.replay_programare:
    pool_p = load("programare/antrenare-programare.jsonl")
    groups = collections.defaultdict(list)
    for ex in pool_p:
        groups[lang_key(ex)].append(ex)
    rng_p = random.Random(20261227)  # aceeași selecție ca noaptea de programare
    dorite_r = {c.strip() for c in args.replay_categorii.split(",") if c.strip()}
    trained_p = []
    for k in sorted(groups):
        g = groups[k][:]
        rng_p.shuffle(g)  # amestecul tuturor grupurilor păstrează indicii istorici
        if dorite_r and k not in dorite_r:
            continue
        trained_p += g[: args.replay_indici_max]
    rng_p.shuffle(trained_p)
    step = max(1, len(trained_p) // args.replay_programare)
    replay = trained_p[::step][: args.replay_programare]
    train = train + replay
    random.Random(20261228).shuffle(train)
    print(f"replay programare: {len(replay)} exemple deja antrenate", flush=True)

if args.replay_psaltic:
    pool_s = load("date/antrenare.jsonl")
    random.Random(20261228).shuffle(pool_s)
    # Corecție supervizare 31 dec.: glosarul cu definiții concatenate („;")
    # învață ecoul variantelor (eșantion tonos meizon); iese din replay.
    trained_s = [e for e in pool_s[:128]
                 if not (e.get("meta", {}).get("categorie") == "glosar"
                         and ";" in e["messages"][-1]["content"])]
    step = max(1, len(trained_s) // args.replay_psaltic)
    replay_s = trained_s[::step][: args.replay_psaltic]
    train = train + replay_s
    random.Random(20261229).shuffle(train)
    print(f"replay psaltic: {len(replay_s)} exemple deja antrenate", flush=True)
else:
    replay_s = []

test_prog = load("programare/test-programare.jsonl")
test_ps = load("test/test.jsonl")[: args.eval_psaltic]
print(f"lot={args.lot} train={len(train)} test_prog={len(test_prog)} test_ps={len(test_ps)}", flush=True)
print("categorii:", dict(collections.Counter(lang_key(e) for e in train)), flush=True)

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
    return {"input_ids": f, "labels": labels, "truncat": len(tok(full, add_special_tokens=False)["input_ids"]) > MAXLEN}

train_enc = [encode(e) for e in train]
# Corecție supervizare 27 dec.: exemplele trunchiate la MAXLEN învață finaluri
# incomplete; se scot din antrenare (rămân în evaluare, unde sunt 2+4).
n_trunc = sum(e["truncat"] for e in train_enc)
train_enc = [e for e in train_enc if not e["truncat"]]
print(f"exemple trunchiate scoase din antrenare: {n_trunc}", flush=True)
prog_enc = [encode(e) for e in test_prog]
ps_enc = [encode(e) for e in test_ps]
for name, enc in [("train", train_enc), ("test_prog", prog_enc), ("test_ps", ps_enc)]:
    lens = [len(e["input_ids"]) for e in enc]
    print(f"{name}: tokeni med={sorted(lens)[len(lens)//2]} max={max(lens)} trunchiate={sum(e['truncat'] for e in enc)}", flush=True)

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
model = PeftModel.from_pretrained(model, args.adapter_in, is_trainable=True)
model.print_trainable_parameters()

t0 = time.time()
before = {"programare": eval_loss(model, prog_enc), "psaltic": eval_loss(model, ps_enc)}
def make_samples(m):
    idx = [("programare", test_prog[i]) for i in (0, 40)] + \
          [("psaltic", test_ps[i]) for i in (0, min(120, len(test_ps)-1))]
    out = []
    for lot, e in idx:
        gen = generate(m, e)
        exp = e["messages"][-1]["content"]
        cit_gen = re.findall(r"TM-[0-9A-Za-z-]+", gen)
        cit_exp = set(re.findall(r"TM-[0-9A-Za-z-]+", exp))
        out.append({"lot": lot, "intrebare": e["messages"][-2]["content"],
                    "asteptat": exp, "generat": gen,
                    "citari_generate": cit_gen,
                    "citari_inventate": [c for c in cit_gen if c not in cit_exp]})
    return out

samples_before = make_samples(model)
print(f"ÎNAINTE prog loss={before['programare']:.4f} ppl={math.exp(before['programare']):.2f} | "
      f"ps loss={before['psaltic']:.4f} ppl={math.exp(before['psaltic']):.2f} ({time.time()-t0:.0f}s)", flush=True)

# Antrenare: batch 2 + gradient checkpointing (remediul OOM din raportul din 26 dec.)
model.gradient_checkpointing_enable(gradient_checkpointing_kwargs={"use_reentrant": False})
model.enable_input_require_grads()
opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=args.lr)
B = 2
order = sorted(range(len(train_enc)), key=lambda i: len(train_enc[i]["input_ids"]))
batches = [order[i:i + B] for i in range(0, len(order), B)]
random.Random(20261227).shuffle(batches)
steps = len(batches)
sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=args.lr, total_steps=steps,
                                            pct_start=0.1, final_div_factor=10)
model.train(); losses = []; t0 = time.time()
for step in range(steps):
    idx = batches[step]
    ids, lab, att = batchify([train_enc[i] for i in idx])
    loss, _ = sparse_loss(model, ids, lab, att)
    loss.backward()
    torch.nn.utils.clip_grad_norm_([p for p in model.parameters() if p.requires_grad], 1.0)
    opt.step(); sched.step(); opt.zero_grad(set_to_none=True)
    losses.append(loss.item())
    if (step + 1) % 5 == 0 or step == 0:
        print(f"pas {step+1}/{steps} loss10={sum(losses[-10:])/len(losses[-10:]):.4f} "
              f"timp={time.time()-t0:.0f}s rss={resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/1e6:.2f}GB", flush=True)
    if (step + 1) % 10 == 0 or step == steps - 1:
        model.save_pretrained(args.candidate)
        json.dump({"pas": step + 1, "pasi_total": steps, "loss_ultimii10": round(sum(losses[-10:])/len(losses[-10:]), 4),
                   "secunde": round(time.time() - t0)}, open(args.candidate + "-progres.json", "w"))
        print(f"  candidat salvat la pasul {step+1}", flush=True)
train_secs = time.time() - t0

model.gradient_checkpointing_disable()
t0 = time.time()
after = {"programare": eval_loss(model, prog_enc), "psaltic": eval_loss(model, ps_enc)}
samples_after = make_samples(model)
print(f"DUPĂ prog loss={after['programare']:.4f} ppl={math.exp(after['programare']):.2f} | "
      f"ps loss={after['psaltic']:.4f} ppl={math.exp(after['psaltic']):.2f} ({time.time()-t0:.0f}s)", flush=True)

raport = {
    "data": datetime.date.today().isoformat(), "lot": args.lot, "offset": args.offset,
    "categorii": args.categorii, "start_per_grup": args.start_per_grup,
    "per_grup": args.per_grup,
    "exemple_antrenare": len(train), "replay_programare": len(replay), "replay_psaltic": len(replay_s),
    "citari_inventate_inainte": sum(len(x["citari_inventate"]) for x in samples_before),
    "citari_inventate_dupa": sum(len(x["citari_inventate"]) for x in samples_after), "pasi": steps, "batch": B, "lr": args.lr,
    "gradient_checkpointing": True, "seq_max": MAXLEN,
    "adaptor_pornire": args.adapter_in, "candidat": args.candidate,
    "test_programare_evaluat": len(prog_enc), "test_psaltic_evaluat": len(ps_enc),
    "loss_inainte": {k: round(v, 4) for k, v in before.items()},
    "ppl_inainte": {k: round(math.exp(v), 2) for k, v in before.items()},
    "loss_dupa": {k: round(v, 4) for k, v in after.items()},
    "ppl_dupa": {k: round(math.exp(v), 2) for k, v in after.items()},
    "loss_antrenare_primii10": round(sum(losses[:10]) / len(losses[:10]), 4),
    "loss_antrenare_ultimii10": round(sum(losses[-10:]) / len(losses[-10:]), 4),
    "timp_antrenare_sec": round(train_secs),
    "sec_per_pas_batch2": round(train_secs / steps, 2),
    "rss_max_gb": round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1e6, 2),
    "esantioane_inainte": samples_before, "esantioane_dupa": samples_after,
}
json.dump(raport, open(args.result, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print(json.dumps({k: v for k, v in raport.items() if not k.startswith("esantioane")},
                 ensure_ascii=False, indent=2), flush=True)
