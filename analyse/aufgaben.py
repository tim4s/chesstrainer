"""Baut spiel/aufgaben.json aus den bewerteten Fehlstellungen (data/puz*.json)."""
import json,chess,time,collections as C,math
W=lambda cp:100/(1+math.exp(-0.00368208*max(-1000,min(1000,cp))))
V={1:1,2:3,3:3,4:5,5:9,6:0}
def mat(b,c): return sum(V[p.piece_type]*(1 if p.color==c else -1) for p in b.piece_map().values())
def line(fen,ucis,col):
    b=chess.Board(fen); m0=mat(b,col); r=0
    for u in ucis:
        mv=chess.Move.from_uci(u)
        if mv not in b.legal_moves: break
        cap=b.is_capture(mv); b.push(mv)
        if not cap or b.is_check(): r=mat(b,col)-m0
    return r if ucis and not cap else mat(b,col)-m0
P=sorted(sum((json.load(open(f"data/puz{k}.json")) for k in range(4)),[]),key=lambda x:x["n"]); out=[]; weg=C.Counter()
for x in P:
    b=chess.Board(x["fen"]); col=b.turn; mv=x["mv"]; best=max(W(v[0]) for v in mv.values()); top=max(mv,key=lambda u:mv[u][0])
    m={u:[round(best-W(v[0])),round(W(v[0])),*v[1][:3]] for u,v in mv.items()}
    if best<22: weg["aussichtslos"]+=1; continue
    if m[x["played"]][0]<=12: weg["Fehler nicht bestätigt"]+=1; continue
    ok=sum(v[0]<=7 for v in m.values()); g=mv[x["played"]]
    if g[0]<=-9000: art="Matt zugelassen"
    elif mv[top][0]>=9000: art="Matt übersehen"
    else:
        d=line(x["fen"],[top]+mv[top][1],col)-line(x["fen"],[x["played"]]+g[1],col); lost=line(x["fen"],[x["played"]]+g[1],col)
        art="Material eingestellt" if d>=2 and lost<=-2 else "Materialgewinn übersehen" if d>=2 else "Bauer verloren" if d>=1 else "Stellung verschlechtert"
    if art.startswith("Matt"): art="Matt übersehen oder zugelassen"
    t=x["th"]; T=None
    if t is not None:
        nb=b.copy(); nb.push(chess.Move.null()); L=[u for u,_ in t if nb.is_capture(chess.Move.from_uci(u))]
        T=L if L or not t else None
    y=dict(n=x["n"],f=x["fen"],p=x["prev"],g=x["played"],a=art,z=x["zug"],b=round(best),t=T,m=m)
    if best>=78 and mv[top][0]<9000 and b.fullmove_number>=8: y["e"]=1
    prio=(0 if art.startswith(("Material","Matt")) else 1, 0 if ok<=len(m)*.35 else 1, -x["end"])
    out.append((prio,y))
out.sort(key=lambda t:t[0]); out=[y for _,y in out]
print(len(P),"->",len(out),dict(weg)); print(C.Counter(y["a"] for y in out)); print("Endgegner",sum("e" in y for y in out)); print("Gefahr",C.Counter("keine" if y["t"]==[] else "ohne Frage" if y["t"] is None else "ja" for y in out))
r=sorted(sum(v[0]<=7 for v in y["m"].values()) for y in out); print("gute Züge median",r[len(r)//2],"max",r[-1])
open("spiel/aufgaben.json","w").write("[\n"+",\n".join(json.dumps(y,separators=(",",":"),ensure_ascii=False) for y in out)+"\n]\n")
