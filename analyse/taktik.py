"""Wählt Taktikaufgaben aus der freien Lichess-Sammlung (CC0). Aufruf: taktik.py lichess_db_puzzle.csv.zst spiel/taktik.json"""
import sys,io,csv,json,random,collections as C,zstandard,chess
TAG={"hangingPiece":"haengt","fork":"gabel","pin":"fessel","skewer":"spiess","discoveredAttack":"abzug","capturingDefender":"decker","deflection":"ablenk","attraction":"hinlenk","trappedPiece":"fangen","mateIn1":"matt1","mateIn2":"matt2","backRankMate":"grund","intermezzo":"zwischen","defensiveMove":"abwehr","advancedPawn":"umwandlung"}
random.seed(7); pool=C.defaultdict(list); n=0; NIE={"veryLong","crushingLong"}
def zeilen():
    r=io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(open(sys.argv[1],"rb")),encoding="utf-8",newline="")
    try:
        for z in r: yield z
    except Exception: return  # Datei nur teilweise geladen
for x in csv.DictReader(zeilen()):
    try: rating,rd,pop,plays=int(x["Rating"]),int(x["RatingDeviation"]),int(x["Popularity"]),int(x["NbPlays"])
    except Exception: continue
    n+=1
    if not 600<=rating<=1700 or rd>90 or pop<90 or plays<800: continue
    z=x["Moves"].split()
    if len(z)>6: continue
    for t in x["Themes"].split():
        if t in TAG: pool[TAG[t]].append((x["PuzzleId"],x["FEN"],x["Moves"],rating,[TAG[q] for q in x["Themes"].split() if q in TAG]))
wahl={}
STUFEN=[(600,850,14),(850,1000,18),(1000,1150,22),(1150,1300,20),(1300,1450,14),(1450,1701,12)]
for t,L in sorted(pool.items(),key=lambda q:len(q[1])):
    for a,b,k in STUFEN:
        # zuerst Aufgaben, die vor allem dieses Motiv zeigen
        Q=[p for p in L if a<=p[3]<b and p[0] not in wahl]; random.shuffle(Q); Q.sort(key=lambda p:len(p[4]))
        for p in Q[:k]: wahl[p[0]]=p
out=[]
for i,f,m,r,t in wahl.values():
    b=chess.Board(f)
    for u in m.split(): b.push(chess.Move.from_uci(u) if chess.Move.from_uci(u) in b.legal_moves else 1/0)
    if len(m.split())%2==0: out.append(dict(i=i,f=f,m=m,r=r,t=t))
out.sort(key=lambda p:p["r"]); print(n,"gelesen",{t:len(L) for t,L in pool.items()}); print(len(out),C.Counter(t for p in out for t in p["t"]))
open(sys.argv[2],"w").write("[\n"+",\n".join(json.dumps(p,separators=(",",":")) for p in out)+"\n]\n")
