import sys,json; sys.path.insert(0,"analyse")
from st import *; import chess.engine
k=int(sys.argv[1]); U={g["i"]:g for g in D}
B=[x for x in R if x["d"]>=15]; X=sorted(sum((json.load(open(f"data/deep{j}.json")) for j in range(4)),[]))
E=chess.engine.SimpleEngine.popen_uci("/usr/games/stockfish"); E.configure({"Hash":64}); out=[]; n=-1
sp=lambda s:s.score(mate_score=10000)
for i,cp,pv,c2,p2 in X:
    x=B[i]; s=1 if x["col"] else -1
    if not x["who"] or W(s*cp)-W(s*c2)<15: continue
    n+=1
    if n%4!=k: continue
    b=chess.Board(x["m"]["fen"]); G=U[x["g"]]; mv={}
    L=b.legal_moves.count()
    for r in E.analyse(b,chess.engine.Limit(nodes=900000),multipv=L,game=(n,0)):
        p=[m.uci() for m in r["pv"][:6]]; mv[p[0]]=[sp(r["score"].pov(b.turn)),p[1:]]
    # sharpen the best, the played move and every borderline move individually
    mv[pv[0]]=[s*cp,pv[1:6]] if pv else mv[max(mv,key=lambda u:mv[u][0])]
    best=max(W(v[0]) for v in mv.values())
    for u,v in list(mv.items()):
        if 2<best-W(v[0])<16 or u==x["m"]["uci"]:
            b.push_uci(u)
            if not b.is_game_over():
                r=E.analyse(b,chess.engine.Limit(nodes=150000),game=(n,u)); mv[u]=[sp(r["score"].pov(not b.turn)),[m.uci() for m in r.get("pv",[])[:5]]]
            b.pop()
    th=None
    if not b.is_check():
        nb=b.copy(); nb.push(chess.Move.null()); th=[]
        if nb.is_valid():
            base=max(W(v[0]) for v in mv.values())
            for r in E.analyse(nb,chess.engine.Limit(nodes=400000),multipv=nb.legal_moves.count(),game=(n,"t")):
                w=100-W(sp(r["score"].pov(nb.turn)))
                if base-w>=18: th.append([r["pv"][0].uci(),round(base-w)])
    pr=[m for m in G["moves"] if m["ply"]==x["m"]["ply"]-1]
    out.append(dict(n=n,fen=x["m"]["fen"],mv=mv,played=x["m"]["uci"],th=th,prev=[pr[0]["fen"],pr[0]["uci"]] if pr else None,ph=x["ph"],zug=x["mv"],clk=x["clk"],url=G["url"],end=G["end"]))
json.dump(out,open(f"data/puz{k}.json","w")); E.quit()
