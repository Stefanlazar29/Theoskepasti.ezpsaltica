import json, zipfile, pathlib, collections, math, re
HOME=pathlib.Path.home()
files=sorted((HOME/'workspace/user/files').glob('*.byz*'))
def load(p):
    if zipfile.is_zipfile(p):
        z=zipfile.ZipFile(p); n=[x for x in z.namelist() if x.endswith('.byzx')][0]; return json.loads(z.read(n))
    return json.loads(p.read_text())
def elements(d):
    out=[]
    def walk(o):
        if isinstance(o,dict):
            t=o.get('elementType') or o.get('type')
            if t: out.append((str(t).lower(),o))
            for v in o.values(): walk(v)
        elif isinstance(o,list):
            for v in o: walk(v)
    walk(d); return out
# normalizare nume vechi (PascalCase) -> nou (camelCase), păstrând compusele distincte
ALIASES={'apostrophos':'apostrofos','oligon':'oligon','ison':'ison','hyporoe':'yporroi','elafron':'elafron','kentimata':'kentimata'}
def norm_q(q):
    if q.lower() in ALIASES: return ALIASES[q.lower()]
    if q and q[0].isupper(): # PascalCase -> camel, ex OligonKentima -> oligonKentima (nu apare, dar sigur)
        return q[0].lower()+q[1:]
    return q
def aux(n):
    a=[]
    for k in ('gorgon','gorgonNeume','time','timeNeume','vocalExpression','vocalExpressionNeume','fthora','accidental','ison','measureBarLeft','measureNumber','vareia','koronis','tie'):
        v=n.get(k)
        if v: a.append((k,str(v)))
    return a
per_file={}; seqs=[]; alln=[]
for f in files:
    els=elements(load(f)); ns=[e for t,e in els if t=='note']
    per_file[f.name]={'note':len(ns),'martirii':sum(1 for t,_ in els if t=='martyria')}
    seq=[norm_q(n.get('quantitativeNeume','?')) for n in ns]; seqs.append(seq); alln+=ns
N=len(alln)
q=collections.Counter(norm_q(n.get('quantitativeNeume','?')) for n in alln)
cum=0; qrows=[]
for name,c in q.most_common():
    cum+=c; qrows.append({'neuma':name,'count':c,'pct':round(100*c/N,2),'cum_pct':round(100*cum/N,2)})
auxc=collections.Counter(); aux_notes=0; aux_total=0
for n in alln:
    a=aux(n); aux_total+=len(a); aux_notes+=bool(a)
    for k,v in a: auxc[f'{k}={v}']+=1
# bigrame/trigrame în interiorul fișierului
big=collections.Counter(); tri=collections.Counter(); trans=collections.defaultdict(collections.Counter)
for s in seqs:
    for a,b in zip(s,s[1:]): big[(a,b)]+=1; trans[a][b]+=1
    for a,b,c in zip(s,s[1:],s[2:]): tri[(a,b,c)]+=1
# predictibilitate: cât de des următoarea = cea mai frecventă după curenta (antrenat pe același corpus = plafon optimist)
repeat=sum(c[a] for a,c in trans.items()); hits=sum(max(c.values()) for c in trans.values()); tot=sum(sum(c.values()) for c in trans.values())
top3=sum(sum(sorted(c.values(),reverse=True)[:3]) for c in trans.values())
# silabe
lyr=[n.get('lyrics','') for n in alln]
with_lyr=sum(1 for x in lyr if x); melisma=N-with_lyr
syl_len=collections.Counter(len(x) for x in lyr if x)
# gorgon sus/jos pe tip cantitativ
gorg_pos=collections.Counter(); gorg_by_q=collections.defaultdict(collections.Counter)
for n in alln:
    g=str(n.get('gorgon') or n.get('gorgonNeume') or '')
    if not g: continue
    pos='jos' if ('Below' in g or 'Bottom' in g) else 'sus'
    kind='digorgon' if 'igorgon' in g else 'trigorgon' if 'rigorgon' in g else 'gorgon'
    gorg_pos[(kind,pos)]+=1; gorg_by_q[norm_q(n.get('quantitativeNeume','?'))][pos]+=1
# model apăsări: 1 apăsare/neumă cantitativă + 1/auxiliar + silabă (litere+Enter doar la silabă nouă)
# scenariu A actual estimat; B: paletă ordonată pe frecvență (aceleași apăsări, mai puțină căutare vizuală - nemăsurat aici)
# scenariu C: chip de predicție bigramă acceptat cu 1 apăsare când nimerește (plafon din corpus)
letters=sum(len(x) for x in lyr if x)
press_now=N+aux_total+letters+with_lyr  # neumă+aux+litere+Enter
saving_pred=hits  # fiecare nimerire înlocuiește căutarea în paletă, nu apăsarea însăși -> economie de clicuri de navigare, nu de apăsări de inserare
report={
 'data':'2026-12-26','sursa':'7 fișiere Neanes ale lui Stefan din workspace/user/files',
 'per_file':per_file,'total_note':N,
 'cantitative_distincte':len(q),'top_cantitative':qrows[:25],
 'acoperire_top5_pct':qrows[4]['cum_pct'],'acoperire_top10_pct':qrows[9]['cum_pct'],'acoperire_top15_pct':qrows[14]['cum_pct'],
 'note_cu_auxiliar':aux_notes,'note_cu_auxiliar_pct':round(100*aux_notes/N,1),'auxiliare_total':aux_total,'auxiliare_per_nota':round(aux_total/N,3),
 'top_auxiliare':[{'aux':k,'count':c} for k,c in auxc.most_common(20)],
 'top_bigrame':[{'secventa':list(k),'count':c} for k,c in big.most_common(20)],
 'top_trigrame':[{'secventa':list(k),'count':c} for k,c in tri.most_common(15)],
 'repetare_aceeasi_neuma':{'count':repeat,'pct':round(100*repeat/tot,1)},
 'predictie_urmatoarea':{'tranzitii':tot,'top1_hits':hits,'top1_pct':round(100*hits/tot,1),'top3_pct':round(100*top3/tot,1),
   'nota':'plafon optimist: antrenat și măsurat pe același corpus; pe text nou va fi mai mic'},
 'silabe':{'cu_silaba':with_lyr,'melisma_fara_silaba_noua':melisma,'litere_total':letters,'lungimi':dict(sorted(syl_len.items()))},
 'gorgon_pozitie':{f'{k[0]}_{k[1]}':v for k,v in sorted(gorg_pos.items())},
 'gorgon_jos_pe_cantitativa':{k:dict(v) for k,v in sorted(gorg_by_q.items(),key=lambda kv:-kv[1].get('jos',0))[:10]},
 'model_apasari':{'formula':'1/neumă + 1/auxiliar + litere silabă + 1 Enter/silabă','total_corpus':press_now,'per_nota':round(press_now/N,2),
   'per_fraza_8_note':round(8*press_now/N,1)},
}
out=HOME/'workspace/goals/aplica-ia-psaltic-kratima/hidden_files/analiza-frecventa-scriere-2026-12-26.json'
out.write_text(json.dumps(report,ensure_ascii=False,indent=1))
print(json.dumps(report,ensure_ascii=False,indent=1)[:6000])
