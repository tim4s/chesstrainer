"""Prüft alle Eröffnungen (legal, Züge der übenden Seite nicht schlechter als 5 Punkte Gewinnchance) und schreibt spiel/eroeffnungen.json."""
import sys,json,math,chess,chess.engine,os
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0,os.path.dirname(__file__)); from eroeffnungen import E
W=lambda cp:100/(1+math.exp(-0.00368208*max(-1000,min(1000,cp))))
def uci(san):
    b=chess.Board(); o=[]
    for s in san.split(): m=b.parse_san(s); o.append(m.uci()); b.push(m)
    return o,b
jobs={}; mist=[]; ende={}
for e in E:
    col=e["farbe"]=="w"
    for i,n,z,_ in e["linien"]:
        b=chess.Board(); toks=z.split()
        for k,s in enumerate(toks):
            m=b.parse_san(s)
            if b.turn==col and k>=2: jobs[(b.fen(),m.uci())]=(e["id"],i,s)
            if b.turn==col and k>=e["auto"] and s.rstrip("+#") not in e["worte"] and s not in e["worte"]: mist.append(("kein Text",e["id"],i,s))
            b.push(m)
        if b.turn==col: mist.append(("Linie endet nicht auf eigenem Zug",i))
        ende[b.fen()]=(e["id"],i,col)
def run(part):
    en=chess.engine.SimpleEngine.popen_uci("/usr/games/stockfish"); r=[]
    for k in part:
        if len(k)==2:
            b=chess.Board(k[0]); i=en.analyse(b,chess.engine.Limit(nodes=250000)); a=W(i["score"].relative.score(mate_score=10000)); best=b.san(i["pv"][0]); b.push_uci(k[1])
            c=100-W(en.analyse(b,chess.engine.Limit(nodes=250000))["score"].relative.score(mate_score=10000)); r.append((k,a-c,best,c))
        else:
            b=chess.Board(k[0]); s=en.analyse(b,chess.engine.Limit(nodes=250000))["score"].white().score(mate_score=10000); r.append((k,W(s),"",0))
    en.quit(); return r
K=list(jobs)+[(f,) for f in ende]
if "--schnell" not in sys.argv:
    with ThreadPoolExecutor(4) as x:
        for r in x.map(run,[K[i::4] for i in range(4)]):
            for k,d,best,c in r:
                if len(k)==2 and d>5: print("SCHWACH",jobs[k],round(d),"besser",best)
                if len(k)==1:
                    w=d if ende[k[0]][2] else 100-d
                    if w<42: print("ENDE SCHLECHT",ende[k[0]],round(w))
print("Prüfungen",len(K),mist)
out=[]
for e in E:
    y={k:e[k] for k in("id","name","farbe","auto","tipp","kurz","ziel","plan","fragen")}
    y["schritte"]=[]
    for t,z,pf,x in e["schritte"]: u,b=uci(z); y["schritte"].append(dict(t=t,z=" ".join(u),pf=pf,x=x))
    t,z,x=e["falle"]; y["falle"]=dict(t=t,z=" ".join(uci(z)[0]),x=x)
    y["linien"]=[dict(id=i,name=n,z=" ".join(uci(z)[0]),idee=d,w=[e["worte"].get(s) or e["worte"].get(s.rstrip("+#"),"") for s in z.split()]) for i,n,z,d in e["linien"]]
    out.append(y)
json.dump(out,open(os.path.join(os.path.dirname(__file__),"../spiel/eroeffnungen.json"),"w"),ensure_ascii=False,indent=0)
