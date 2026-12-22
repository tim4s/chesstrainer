# Schachtrainer

Diagnose der eigenen Chess.com-Partien (Rapid, 10 Minuten). Braucht `stockfish` und `pip install chess`.

```
python3 analyse/laden.py NAME
for k in 0 1 2 3; do python3 analyse/engine.py $k 4 NAME & done; wait
for k in 0 1 2 3; do python3 analyse/deep.py $k & done; wait
python3 analyse/st.py; python3 analyse/st2.py; python3 analyse/st3.py
```
