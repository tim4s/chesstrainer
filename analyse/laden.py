import json,subprocess,collections,os,sys
os.makedirs("data",exist_ok=True)
def g(u):
    o=subprocess.run(["curl","-sS","-m","60","-A","Mozilla/5.0","-w","\n%{http_code}",u],capture_output=True,text=True)
    b,_,c=o.stdout.rpartition("\n"); 
    if c!="200": print(u,c,b[:200],o.stderr[:300]); return None
    return json.loads(b)
B="https://api.chess.com/pub/player/"+sys.argv[1].lower()
s=g(B+"/stats")
if s: print(json.dumps({k:{x:v.get(x) for x in("last","best","record")} for k,v in s.items() if isinstance(v,dict) and k.startswith("chess_")},indent=0))
a=g(B+"/games/archives") or {"archives":[]}
G=[]
for u in a["archives"]:
    m=g(u); G+=m["games"] if m else []
json.dump(G,open("data/games.json","w"))
print(len(G),a["archives"][:1],a["archives"][-1:])
print(collections.Counter((x["time_class"],x["time_control"],x["rules"],x["rated"]) for x in G))
print(collections.Counter(x["url"] and __import__("time").strftime("%Y-%m",__import__("time").gmtime(x["end_time"])) for x in G))
if G: print(G[-1].get("pgn"))
