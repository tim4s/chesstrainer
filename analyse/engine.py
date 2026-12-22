import json,sys,io,re,chess,chess.pgn,chess.engine
k,n=int(sys.argv[1]),int(sys.argv[2]); ME=sys.argv[3].lower()
G=[x for x in json.load(open("data/games.json")) if x["time_class"]=="rapid" and x["rated"] and x["time_control"]=="600" and x["rules"]=="chess"]
E=chess.engine.SimpleEngine.popen_uci("/usr/games/stockfish"); E.configure({"Threads":1,"Hash":64})
out=[]
for i,x in enumerate(G):
    if i%n!=k: continue
    g=chess.pgn.read_game(io.StringIO(x["pgn"])); b=g.board(); me=x["white"]["username"].lower()==ME
    pos=[]; nodes=list(g.mainline())
    def ev(b):
        if b.is_game_over(): 
            return {"cp":(-10000 if b.is_checkmate() else 0)*(1 if b.turn else -1),"pv":[]}
        r=E.analyse(b,chess.engine.Limit(nodes=60000),game=i)
        return {"cp":r["score"].white().score(mate_score=10000),"pv":[m.uci() for m in r.get("pv",[])[:8]]}
    e=ev(b)
    for nd in nodes:
        rec={"ply":b.ply(),"fen":b.fen(),"san":b.san(nd.move),"uci":nd.move.uci(),"mine":b.turn==me,"clk":nd.clock(),"before":e}
        b.push(nd.move); e=ev(b); rec["after"]=e; pos.append(rec)
    out.append({"i":i,"url":x["url"],"end":x["end_time"],"white":me,"rating":x["white" if me else "black"]["rating"],"opp":x["black" if me else "white"]["rating"],"res":x["white" if me else "black"]["result"],"oppres":x["black" if me else "white"]["result"],"eco":x.get("eco"),"moves":pos})
json.dump(out,open(f"data/an{k}.json","w")); E.quit()
