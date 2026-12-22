# Schachtrainer

Diagnose der eigenen Chess.com-Partien (Rapid, 10 Minuten). Braucht `stockfish` und `pip install chess`.

```
python3 analyse/laden.py NAME
for k in 0 1 2 3; do python3 analyse/engine.py $k 4 NAME & done; wait
for k in 0 1 2 3; do python3 analyse/deep.py $k & done; wait
python3 analyse/st.py; python3 analyse/st2.py; python3 analyse/st3.py
```

## Spiel

`spiel/` ist das Artefakt „Zweite Chance“. Die Aufgaben entstehen nach der Diagnose:

```
for k in 0 1 2 3; do python3 analyse/zuege.py $k & done; wait
python3 analyse/aufgaben.py
```

Figuren: Cburnett und Rfc1394, CC BY-SA 3.0, bearbeitet von shaack (cm-chessboard).

Weitere Inhalte: `inhalt/eroeffnungen.py` (Lektionen), `python3 inhalt/pruefen.py` prüft sie mit Stockfish und schreibt `spiel/eroeffnungen.json`.
`analyse/taktik.py` wählt Aufgaben aus der Lichess-Sammlung (CC0, https://database.lichess.org/).

Partieanalyse: `spiel/partie.js` (Einordnung, Genauigkeit, Kommentare), `spiel/analyse.js` (Oberfläche), `spiel/fisch.js` startet Stockfish.js 19 lite (GPLv3, https://github.com/nmrugg/stockfish.js, Lizenz in `spiel/stockfish-lizenz.txt`).
`node inhalt/buch.js <Ordner>` baut `spiel/buch.json` aus https://github.com/lichess-org/chess-openings (CC0).
`python3 analyse/laden.py <Name>` und `python3 analyse/partien.py <Name>` erzeugen `data/partien.json`. Die Datei gehört zum Artefakt, nicht ins Repo.
