import sys; sys.path.insert(0,"analyse")
from st import *; from st2 import cls2
B=[x for x in R if x["d"]>=15]; X=sum((json.load(open(f"data/deep{k}.json")) for k in range(4)),[])
prev={}
for g in D:
    for a,b in zip(g["moves"],g["moves"][1:]): s=1 if a["mine"]==g["white"] else -1; prev[(g["i"],b["ply"])]=(W(a["before"]["cp"])-W(a["after"]["cp"]))*(1 if chess.Board(a["fen"]).turn else -1)
for who in(True,False):
    c=C.Counter(); ok=0; gift=0; ph=C.Counter(); imm=0; big=0
    for i,cp,pv,c2,p2 in X:
        x=B[i]
        if x["who"]!=who: continue
        s=1 if x["col"] else -1; d=W(s*cp)-W(s*c2)
        if d<15: continue
        ok+=1; m={**x["m"],"before":{"cp":cp,"pv":pv},"after":{"cp":c2,"pv":p2}}
        # use long lines
        import st2; 
        a=s*c2; bf=s*cp
        if a<=-9000: k="Matt zugelassen"
        elif bf>=9000: k="Matt übersehen"
        else:
            pl=st2.endmat(m["fen"],[m["uci"]]+p2[:11],x["col"]); be=st2.endmat(m["fen"],pv[:12],x["col"])
            k=("Material eingestellt" if pl<=-2 or be<2 else "Materialgewinn übersehen") if be-pl>=2 else "Bauer" if be-pl>=1 else "Stellung"
        c[k]+=1; ph[x["ph"]]+=1
        gift+=prev.get((x["g"],x["m"]["ply"]),0)>=15
    print("ICH" if who else "GEGNER","bestätigt",ok,"je Partie",round(ok/161,2),c,ph,"direkt nach grobem Gegnerfehler",gift)
