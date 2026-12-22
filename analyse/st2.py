import sys; sys.path.insert(0,"analyse")
from st import *
def endmat(fen,pv,col):
    b=chess.Board(fen); m0=mat(b,col); 
    if b.turn!=col: pass
    seq=[]
    for u in pv:
        mv=chess.Move.from_uci(u); cap=b.is_capture(mv); b.push(mv); seq.append((mat(b,col)-m0,cap))
    # last quiet point
    for i in range(len(seq)-1,-1,-1):
        if not seq[i][1]: return seq[i][0]
    return seq[-1][0] if seq else 0
def cls2(m,col):
    s=1 if col else -1; a=s*m["after"]["cp"]; bf=s*m["before"]["cp"]
    if a<=-9000: return "Matt zugelassen"
    if bf>=9000: return "Matt übersehen"
    pl=endmat(m["fen"],[m["uci"]]+m["after"]["pv"][:7],col); be=endmat(m["fen"],m["before"]["pv"][:8],col)
    if be-pl>=2:
        return "Material eingestellt" if pl<=-2 or be<2 else "Materialgewinn übersehen"
    if be-pl>=1: return "Bauer"
    return "Stellung"
if __name__=="__main__":
    n=len(D); idx={g["i"]:g for g in D}
    for who in(True,False):
        bl=[x for x in R if x["who"]==who and x["d"]>=15]
        c=C.Counter(cls2(x["m"],x["col"]) for x in bl); print("ICH" if who else "GEGNER",len(bl),c)
        for ph in("Eröffnung","Mittelspiel","Endspiel"): print("  ",ph,C.Counter(cls2(x["m"],x["col"]) for x in bl if x["ph"]==ph))
    bl=[x for x in R if x["who"] and x["d"]>=15]
    # immediate: opponent's best reply is a capture
    def imm(x): 
        b=chess.Board(x["m"]["fen"]); b.push_uci(x["m"]["uci"]); pv=x["m"]["after"]["pv"]; return bool(pv) and b.is_capture(chess.Move.from_uci(pv[0]))
    ein=[x for x in bl if cls2(x["m"],x["col"])=="Material eingestellt"]; print("eingestellt, sofort schlagbar",sum(map(imm,ein)),"/",len(ein))
    import random; random.seed(3)
    for lab in("Stellung","Material eingestellt","Materialgewinn übersehen"):
        z=[x for x in bl if cls2(x["m"],x["col"])==lab]; print("\n==",lab)
        for x in random.sample(z,5): m=x["m"]; print(x["mv"],"w" if x["col"] else "b",m["san"],m["fen"],m["before"]["cp"],"->",m["after"]["cp"],"best",m["before"]["pv"][:5],"dann",m["after"]["pv"][:5])
    print("\nDEZEMBER")
    dec=[g for g in D if time.gmtime(g["end"])[:2]==(2026,12)]
    for g in dec:
        mm=[m for m in g["moves"] if m["mine"]]; k=sum(1 for x in bl if x["g"]==g["i"])
        op=" ".join(m["san"] for m in g["moves"][:6])
        print(time.strftime("%d. %H:%M",time.gmtime(g["end"]+3600)),g["rating"],"opp",g["opp"],"W" if g["white"] else "B",g["res"],"/",g["oppres"],"züge",len(mm),"uhr",mm[-1]["clk"] if mm else None,"grob",k,op)
    for lab,s in(("dez",dec),("rest",[g for g in D if g not in dec]),("2026-02..07",[g for g in D if 2<=time.gmtime(g["end"])[1]<=7])):
        ids={g["i"] for g in s}; mv=sum(1 for x in R if x["who"] and x["g"] in ids); k=sum(1 for x in bl if x["g"] in ids); print(lab,len(s),"grobe/partie",round(k/len(s),2),"je 100 züge",round(100*k/mv,1))
    # tilt: score after loss within 30 min vs otherwise; also across all time classes
    pairs=[(sc(a),sc(b)) for a,b in zip(D,D[1:]) if 0<b["end"]-a["end"]<2700]
    for r in(0,1): z=[b for a,b in pairs if a==r]; print("nach",r,len(z),round(sum(z)/len(z),2))
    print("resign clock",sorted(round([m["clk"] for m in g["moves"] if m["mine"]][-1]) for g in D if g["res"]=="resigned"))
    los=[g for g in D if g["oppres"]=="win"]; print("loss clk>300",sum([m["clk"] for m in g["moves"] if m["mine"]][-1]>300 for g in los if any(m["mine"] for m in g["moves"])),len(los),C.Counter(g["res"] for g in los))
    # abandoned position
    for g in D:
        if g["res"]=="abandoned" and g["moves"]: m=g["moves"][-1]; s=1 if g["white"] else -1; print("abbruch",time.strftime("%Y-%m",time.gmtime(g["end"])),len(g["moves"]),"win%",round(W(s*m["after"]["cp"])))
    # first own blunder in losses
    ph=C.Counter()
    for g in los:
        f=[x for x in bl if x["g"]==g["i"]]; ph[f[-1]["ph"] if f else "keiner"]+=1
    print("letzter grober fehler in niederlagen",ph)
    # caro exchange tree
    print("\nCaro")
    t=C.defaultdict(list)
    for g in D:
        if not g["white"] and [m["san"] for m in g["moves"][:2]]==["e4","c6"]:
            k=[m for m in g["moves"] if m["ply"]<=19][-1]; t[" ".join(m["san"] for m in g["moves"][2:7])].append((sc(g),W(-k["after"]["cp"])))
    for k,v in sorted(t.items(),key=lambda t:-len(t[1]))[:8]: print(len(v),k,[round(sum(a)/len(v),2) for a in zip(*v)])
    # recurring opening errors by position
    e=C.defaultdict(list)
    for x in R:
        if x["who"] and x["mv"]<=10: e[" ".join(x["m"]["fen"].split()[:4])].append((x["m"]["san"],round(x["d"],1),x["m"]["before"]["pv"][:1],x["mv"]))
    print("wiederkehrend"); 
    for k,v in sorted(((k,v) for k,v in e.items() if sum(d>=5 for _,d,_,_ in v)>=2),key=lambda t:-sum(d for _,d,_,_ in t[1] if d>=5))[:15]: print(k,C.Counter((a,d) for a,d,_,_ in v).most_common(5),v[0][2],"zug",v[0][3])
