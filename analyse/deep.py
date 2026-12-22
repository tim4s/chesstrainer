import sys,json; sys.path.insert(0,"analyse")
from st import *; import chess.engine
k=int(sys.argv[1]); B=[x for x in R if x["d"]>=15]; E=chess.engine.SimpleEngine.popen_uci("/usr/games/stockfish"); E.configure({"Hash":64}); out=[]
def line(b,game):
    if b.is_game_over(): return (-10000 if b.is_checkmate() else 0)*(1 if b.turn else -1),[]
    r=E.analyse(b,chess.engine.Limit(nodes=250000),game=game); return r["score"].white().score(mate_score=10000),[m.uci() for m in r.get("pv",[])[:14]]
for i,x in enumerate(B):
    if i%4!=k: continue
    b=chess.Board(x["m"]["fen"]); cp,pv=line(b,(i,0)); b.push_uci(x["m"]["uci"]); c2,p2=line(b,(i,1)); out.append((i,cp,pv,c2,p2))
json.dump(out,open(f"data/deep{k}.json","w")); E.quit()
