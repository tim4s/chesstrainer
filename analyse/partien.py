"""Verdichtet data/games.json (aus laden.py) zu data/partien.json für den Bereich Analyse. Aufruf: python3 analyse/partien.py <Chess.com-Name>"""
import io, json, sys, time
import chess.pgn

ich, aus, matt = sys.argv[1].lower(), [], {"white": 1, "black": -1}
for g in json.load(open("data/games.json")):
    if g["rules"] != "chess" or not g.get("pgn"):
        continue
    p = chess.pgn.read_game(io.StringIO(g["pgn"]))
    N = list(p.mainline())
    if len(N) < 2:
        continue
    r = next((v for k, v in matt.items() if g[k]["result"] == "win"), 0)
    x = {"i": g["url"].split("/")[-1], "t": time.strftime("%Y-%m-%d", time.gmtime(g["end_time"])), "s": g["end_time"], "a": g["time_class"], "w": g["white"]["username"], "we": g["white"]["rating"], "b": g["black"]["username"], "be": g["black"]["rating"], "f": 1 if g["white"]["username"].lower() == ich else -1, "r": r, "g": g["black" if r > 0 else "white"]["result"], "z": " ".join(n.move.uci() for n in N), "u": " ".join(str(int(n.clock())) for n in N) if all(n.clock() is not None for n in N) else ""}
    if g.get("accuracies"):
        x["c"] = [g["accuracies"]["white"], g["accuracies"]["black"]]
    aus.append(x)
aus.sort(key=lambda x: -x["s"])
open("data/partien.json", "w").write("[\n" + ",\n".join(json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in aus) + "\n]\n")
print(len(aus), "Partien,", aus[0]["t"], "bis", aus[-1]["t"])
