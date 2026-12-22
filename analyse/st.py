import json,math,collections as C,chess,time
D=sum((json.load(open(f"data/an{k}.json")) for k in range(4)),[]); D.sort(key=lambda g:g["end"])
W=lambda cp:100/(1+math.exp(-0.00368208*max(-1000,min(1000,cp))))
V={1:1,2:3,3:3,4:5,5:9,6:0}
def mat(b,c): return sum(V[p.piece_type]*(1 if p.color==c else -1) for p in b.piece_map().values())
def npm(b): return sum(V[p.piece_type] for p in b.piece_map().values() if p.piece_type not in(1,6))
def cls(m,col):
    """what goes wrong after the move: material/mate/positional, via engine reply line"""
    b=chess.Board(m["fen"]); m0=mat(b,col); b.push_uci(m["uci"]); 
    a=m["after"]["cp"]*(1 if col else -1); bf=m["before"]["cp"]*(1 if col else -1)
    if a<=-9000: return "matt"
    if bf>=9000: return "matt_verpasst"
    pv=m["after"]["pv"]; low=None; bal=[]
    for u in pv[:6]:
        b.push_uci(u); bal.append(mat(b,col)-m0)
    # quiet end: after own replies (even index = my reply)
    end=[bal[i] for i in range(1,len(bal),2)] or bal
    if pv and end:
        cap=chess.Board(m["fen"]); cap.push_uci(m["uci"]); c1=cap.is_capture(chess.Move.from_uci(pv[0]))
        if end[-1]<=-2: return "figur_sofort" if c1 and end[0]<=-2 else "taktik"
        b=chess.Board(m["fen"]); 
        for u in m["before"]["pv"][:5]: b.push_uci(u)
        if m["before"]["pv"] and mat(b,col)-m0>=2 : return "gewinn_verpasst"
    return "stellung"
R=[]
for g in D:
    for who in(True,False):
        for m in g["moves"]:
            if m["mine"]!=who: continue
            col=g["white"] if who else not g["white"]; s=1 if col else -1
            d=W(s*m["before"]["cp"])-W(s*m["after"]["cp"])
            b=chess.Board(m["fen"]); ph="Eröffnung" if b.fullmove_number<=10 else("Endspiel" if npm(b)<=26 else "Mittelspiel")
            R.append(dict(g=g["i"],who=who,d=d,ph=ph,m=m,col=col,mv=b.fullmove_number,wb=W(s*m["before"]["cp"]),clk=m["clk"]))
sc=lambda g:1 if g["res"]=="win" else 0 if g["oppres"]=="win" else .5
if __name__=="__main__":
    n=len(D); print(n,C.Counter(g["res"] for g in D),"opp",C.Counter(g["oppres"] for g in D))
    q=C.defaultdict(list)
    for g in D: q[time.strftime("%Y-%m",time.gmtime(g["end"]))].append(g)
    sc=lambda g:1 if g["res"]=="win" else 0 if g["oppres"]=="win" else .5
    for k,v in q.items(): print(k,len(v),"rating",v[0]["rating"],"->",v[-1]["rating"],"min/max",min(x["rating"] for x in v),max(x["rating"] for x in v),"score",round(sum(map(sc,v))/len(v),2),"opp",round(sum(x["opp"] for x in v)/len(v)))
    print("first 12 ratings",[g["rating"] for g in D[:12]])
    for who in(True,False):
        r=[x for x in R if x["who"]==who]; bl=[x for x in r if x["d"]>=15]; mi=[x for x in r if 10<=x["d"]<15]
        print("\nICH" if who else "\nGEGNER","züge",len(r),"grobe/partie",round(len(bl)/n,2),"fehler/partie",round(len(mi)/n,2))
        for ph in("Eröffnung","Mittelspiel","Endspiel"):
            a=[x for x in r if x["ph"]==ph]; b_=[x for x in bl if x["ph"]==ph]
            print(ph,len(a),len(b_),"rate%",round(100*len(b_)/len(a),1),"verlust/partie",round(sum(max(0,x["d"]) for x in a)/n,1))
        c=C.Counter(cls(x["m"],x["col"]) for x in bl); print(c,{k:round(v/len(bl),2) for k,v in c.items()})
        print("nach phase",C.Counter((x["ph"],cls(x["m"],x["col"])) for x in bl).most_common(12))
        for lo,hi in((0,60),(60,180),(180,360),(360,601)):
            a=[x for x in r if x["clk"] is not None and lo<=x["clk"]<hi]; print("uhr",lo,hi,len(a),round(100*sum(x["d"]>=15 for x in a)/max(1,len(a)),1))
    # time spent
    my=[]
    for g in D:
        last=600
        for m in g["moves"]:
            if m["mine"] and m["clk"] is not None: my.append((last-m["clk"],m)); last=m["clk"]
    sp={id(m):t for t,m in my}
    a=[(sp[id(x["m"])],x) for x in R if x["who"] and id(x["m"]) in sp and x["ph"]!="Eröffnung" and 10<x["wb"]<90]
    for lo,hi in((-1,3),(3,6),(6,12),(12,25),(25,600)):
        z=[x for t,x in a if lo<=t<hi]; print("bedenk",lo,hi,len(z),round(100*sum(x["d"]>=15 for x in z)/max(1,len(z)),1))
    bt=sorted(t for t,x in a if x["d"]>=15); print("median sek grober fehler",bt[len(bt)//2])
    end=sorted([[m["clk"] for m in g["moves"] if m["mine"]][-1] for g in D if any(m["mine"] for m in g["moves"])]); print("restzeit median",end[len(end)//2], "verloren:",sorted([[m["clk"] for m in g["moves"] if m["mine"]][-1] for g in D if g["oppres"]=="win" and any(m["mine"] for m in g["moves"])])[::8])
    # winning positions thrown
    los=[g for g in D if g["oppres"]=="win"]; w80=0;op=0
    for g in los:
        s=1 if g["white"] else -1
        w80+=any(W(s*m["after"]["cp"])>=80 for m in g["moves"])
    print("niederlagen",len(los),"davon mal >=80% gewonnen",w80)
    e10=[]
    for g in D:
        s=1 if g["white"] else -1; m=[m for m in g["moves"] if m["ply"]==19]
        if m: e10.append((W(s*m[0]["after"]["cp"]),sc(g)))
    print("nach zug10: n",len(e10),"schlecht<35%",sum(e<35 for e,_ in e10),"score",round(sum(s for e,s in e10 if e<35)/max(1,sum(e<35 for e,_ in e10)),2),"ok",sum(35<=e<=65 for e,_ in e10),round(sum(s for e,s in e10 if 35<=e<=65)/max(1,sum(35<=e<=65 for e,_ in e10)),2),"gut",sum(e>65 for e,_ in e10),round(sum(s for e,s in e10 if e>65)/max(1,sum(e>65 for e,_ in e10)),2))
    for c in(True,False):
        o=C.defaultdict(list)
        for g in D:
            if g["white"]!=c: continue
            sg=1 if c else -1; m=[m for m in g["moves"] if m["ply"]<=19]; 
            o[" ".join(x["san"] for x in m[:4 if c else 4])].append((sc(g),W(sg*m[-1]["after"]["cp"]) if m else 50))
        print("\nWEISS" if c else "\nSCHWARZ",sum(map(len,o.values())),round(sum(s for v in o.values() for s,_ in v)/sum(map(len,o.values())),2))
        for k,v in sorted(o.items(),key=lambda t:-len(t[1]))[:10]: print(len(v),k,"score",round(sum(s for s,_ in v)/len(v),2),"win% zug10",round(sum(w for _,w in v)/len(v)))
