// Kleine Schach-Engine: Regeln, Notation und Gegner. Läuft in der Seite und als Worker.
// Brett: 0x88, Feld = Reihe*16 + Linie. Weiß positiv, Schwarz negativ: 1 Bauer, 2 Springer, 3 Läufer, 4 Turm, 5 Dame, 6 König.
(function (root) {
  const N = [33, 31, 18, 14, -33, -31, -18, -14], B = [17, 15, -17, -15], R = [16, -16, 1, -1], Q = B.concat(R);
  const VAL = [0, 100, 320, 330, 500, 900, 0], CH = " pnbrqk", DE = ["", "", "S", "L", "T", "D", "K"];
  const NAMES = ["", "Bauer", "Springer", "Läufer", "Turm", "Dame", "König"];
  const sq = s => (s.charCodeAt(1) - 49) * 16 + s.charCodeAt(0) - 97;
  const nm = i => String.fromCharCode(97 + (i & 7)) + ((i >> 4) + 1);
  const other = { 0: 1, 7: 2, 112: 4, 119: 8 }; // Rochaderechte je Turmfeld

  class Pos {
    constructor(fen) {
      this.b = new Int8Array(128); const p = fen.split(" ");
      p[0].split("/").forEach((row, r) => { let f = 0; for (const c of row) { if (c > "0" && c < "9") f += +c; else { const t = CH.indexOf(c.toLowerCase()); this.b[(7 - r) * 16 + f++] = c === c.toLowerCase() ? -t : t; } } });
      this.t = p[1] === "w" ? 1 : -1; this.c = 0; const k = p[2] || "-";
      if (k.includes("Q")) this.c |= 1; if (k.includes("K")) this.c |= 2; if (k.includes("q")) this.c |= 4; if (k.includes("k")) this.c |= 8;
      this.ep = p[3] && p[3] !== "-" ? sq(p[3]) : -1; this.h = +(p[4] || 0); this.n = +(p[5] || 1); this.k = { 1: this.b.indexOf(6), "-1": this.b.indexOf(-6) };
    }
    fen() {
      let s = ""; for (let r = 7; r >= 0; r--) { let e = 0; for (let f = 0; f < 8; f++) { const p = this.b[r * 16 + f]; if (!p) e++; else { if (e) s += e; e = 0; const c = CH[Math.abs(p)]; s += p > 0 ? c.toUpperCase() : c; } } if (e) s += e; if (r) s += "/"; }
      const c = (this.c & 2 ? "K" : "") + (this.c & 1 ? "Q" : "") + (this.c & 8 ? "k" : "") + (this.c & 4 ? "q" : "");
      return `${s} ${this.t > 0 ? "w" : "b"} ${c || "-"} ${this.ep < 0 ? "-" : nm(this.ep)} ${this.h} ${this.n}`;
    }
    att(s, by) { // greift Seite "by" das Feld s an?
      const b = this.b;
      for (const d of [15, 17]) { const x = s - by * d; if (!(x & 136) && b[x] === by) return true; }
      for (const d of N) { const x = s + d; if (!(x & 136) && b[x] === 2 * by) return true; }
      for (let i = 0; i < 8; i++) { const d = Q[i]; let x = s + d, first = true; while (!(x & 136)) { const p = b[x] * by; if (p) { if (p === 5 || p === (i < 4 ? 3 : 4) || (first && p === 6)) return true; break; } if (b[x]) break; x += d; first = false; } }
      return false;
    }
    check() { return this.att(this.k[this.t], -this.t); }
    pseudo(capsOnly) {
      const m = [], b = this.b, t = this.t;
      const add = (f, to, pr) => m.push({ f, to, pr: pr || 0, cap: b[to], ep: false, cs: 0 });
      for (let s = 0; s < 120; s++) {
        if (s & 136) { s += 7; continue; }
        const p = b[s] * t; if (p <= 0) continue;
        if (p === 1) {
          const last = t > 0 ? 7 : 0, one = s + 16 * t;
          const push = to => { if (to >> 4 === last) for (const q of [5, 4, 3, 2]) add(s, to, q); else add(s, to); };
          if (!b[one] && (!capsOnly || one >> 4 === last)) { push(one); if (!capsOnly && s >> 4 === (t > 0 ? 1 : 6) && !b[one + 16 * t]) add(s, one + 16 * t); }
          for (const d of [15, 17]) { const x = s + d * t; if (x & 136) continue; if (b[x] * t < 0) push(x); else if (x === this.ep) { add(s, x); const e = m[m.length - 1]; e.ep = true; e.cap = -t; } }
        } else {
          const D = p === 2 ? N : p === 3 ? B : p === 4 ? R : Q, slide = p > 2 && p < 6;
          for (const d of D) { let x = s + d; while (!(x & 136)) { const c = b[x] * t; if (c > 0) break; if (c < 0) { add(s, x); break; } if (!capsOnly) add(s, x); if (!slide) break; x += d; } }
          if (p === 6 && !capsOnly) {
            const r = t > 0 ? 0 : 112, kr = t > 0 ? 2 : 8, qr = t > 0 ? 1 : 4;
            if (s === r + 4 && this.c & (kr | qr) && !this.att(s, -t)) {
              if (this.c & kr && !b[r + 5] && !b[r + 6] && !this.att(r + 5, -t)) { add(s, r + 6); m[m.length - 1].cs = 1; }
              if (this.c & qr && !b[r + 3] && !b[r + 2] && !b[r + 1] && !this.att(r + 3, -t)) { add(s, r + 2); m[m.length - 1].cs = 2; }
            }
          }
        }
      }
      return m;
    }
    make(m) {
      const b = this.b, t = this.t, p = b[m.f], u = [this.c, this.ep, this.h];
      b[m.f] = 0; b[m.to] = m.pr ? m.pr * t : p; if (m.ep) b[m.to - 16 * t] = 0;
      if (m.cs) { const r = m.to & 112; if (m.cs === 1) { b[r + 7] = 0; b[r + 5] = 4 * t; } else { b[r] = 0; b[r + 3] = 4 * t; } }
      if (p === 6 * t) { this.k[t] = m.to; this.c &= t > 0 ? 12 : 3; }
      if (other[m.f]) this.c &= ~other[m.f]; if (other[m.to]) this.c &= ~other[m.to];
      this.ep = p === t && Math.abs(m.to - m.f) === 32 ? (m.f + m.to) / 2 : -1;
      this.h = p === t || m.cap ? 0 : this.h + 1; if (t < 0) this.n++; this.t = -t; return u;
    }
    undo(m, u) {
      const b = this.b, t = -this.t; this.t = t; if (t < 0) this.n--; const p = m.pr ? t : b[m.to];
      b[m.f] = p; b[m.to] = m.ep ? 0 : m.cap; if (m.ep) b[m.to - 16 * t] = -t;
      if (m.cs) { const r = m.to & 112; if (m.cs === 1) { b[r + 5] = 0; b[r + 7] = 4 * t; } else { b[r + 3] = 0; b[r] = 4 * t; } }
      if (p === 6 * t) this.k[t] = m.f; [this.c, this.ep, this.h] = u;
    }
    legal() { const t = this.t; return this.pseudo().filter(m => { const u = this.make(m), ok = !this.att(this.k[t], -t); this.undo(m, u); return ok; }); }
    uci(m) { return nm(m.f) + nm(m.to) + (m.pr ? CH[m.pr] : ""); }
    find(u) { return this.legal().find(m => this.uci(m) === u); }
    san(m) { // deutsche Notation
      const p = Math.abs(this.b[m.f]), L = this.legal(); let s;
      if (m.cs) s = m.cs === 1 ? "O-O" : "O-O-O";
      else if (p === 1) s = (m.cap ? nm(m.f)[0] + "x" : "") + nm(m.to) + (m.pr ? "=" + DE[m.pr] : "");
      else {
        const o = L.filter(x => x.to === m.to && x.f !== m.f && this.b[x.f] === this.b[m.f]); let d = "";
        if (o.length) d = !o.some(x => (x.f & 7) === (m.f & 7)) ? nm(m.f)[0] : !o.some(x => x.f >> 4 === m.f >> 4) ? nm(m.f)[1] : nm(m.f);
        s = DE[p] + d + (m.cap ? "x" : "") + nm(m.to);
      }
      const u = this.make(m); if (this.check()) s += this.legal().length ? "+" : "#"; this.undo(m, u); return s;
    }
    over() { if (!this.legal().length) return this.check() ? "matt" : "patt"; if (this.h >= 100) return "remis"; const l = [...this.b].filter((p, i) => !(i & 136) && p && Math.abs(p) !== 6).map(Math.abs); return !l.length || (l.length === 1 && (l[0] === 2 || l[0] === 3)) ? "remis" : ""; }
    eval() { // aus Sicht der Seite am Zug, in Hundertstel-Bauern
      let v = 0, ph = 0; const b = this.b, pf = [new Int8Array(8), new Int8Array(8)], K = [];
      for (let s = 0; s < 120; s++) {
        if (s & 136) { s += 7; continue; } const p = b[s]; if (!p) continue;
        const t = p > 0 ? 1 : -1, a = p * t, f = s & 7, r = t > 0 ? s >> 4 : 7 - (s >> 4), cen = 3 - Math.max(Math.abs(f - 3.5), Math.abs((s >> 4) - 3.5)) + .5;
        let x = VAL[a];
        if (a === 1) { x += r * r * 1.6 + (f > 1 && f < 6 ? r * 4 : 0); if (pf[t > 0 ? 0 : 1][f]++) x -= 12; let pass = true; for (let q = s + 16 * t; !(q & 136) && pass; q += 16 * t) for (const d of [-1, 0, 1]) if (!((q + d) & 136) && b[q + d] === -t) pass = false; if (pass) x += 8 + r * r * 3; }
        else if (a === 2) { x += cen * 12 - (r === 0 ? 12 : 0); ph += 1; }
        else if (a === 3) { x += cen * 7 - (r === 0 ? 10 : 0); ph += 1; }
        else if (a === 4) { x += r === 6 ? 18 : 0; ph += 2; }
        else if (a === 5) { x += cen * 3; ph += 4; }
        else { K.push([s, t, f, r, cen]); continue; }
        v += x * t;
      }
      for (const [s, t, f, r, cen] of K) {
        let x = ph > 8 ? (r === 0 ? (f > 5 || f < 3 ? 35 : 0) : -22 * r) : cen * 14;
        if (ph > 8) for (const d of [15, 16, 17]) { const q = s + d * t; if (!(q & 136) && b[q] === t) x += 9; }
        v += x * t;
      }
      if (ph <= 6 && Math.abs(v) > 300) { const w = v > 0 ? 1 : -1, l = K.find(k => k[1] === -w), k = K.find(q => q[1] === w); if (l && k) v += w * ((3 - l[4]) * 18 + (14 - Math.abs((l[0] & 7) - (k[0] & 7)) - Math.abs((l[0] >> 4) - (k[0] >> 4))) * 6); }
      return Math.round(v * this.t) + 8;
    }
  }

  const MATE = 30000, order = (b, m) => (m.cap ? 1000 + VAL[Math.abs(m.cap)] * 10 - VAL[Math.abs(b[m.f])] / 10 : 0) + (m.pr ? VAL[m.pr] : 0);
  function search(pos, maxDepth, ms, seen) {
    const end = Date.now() + ms, kill = {}, hist = {}; let nodes = 0, stop = false, best = null, val = 0;
    const tick = () => { if (!(++nodes & 1023) && Date.now() > end) stop = true; return stop; };
    const qs = (a, b, d) => {
      if (tick()) return 0; const chk = d < 3 && pos.check(); let s = -MATE;
      if (!chk) { s = pos.eval(); if (s >= b) return s; if (s > a) a = s; }
      const t = pos.t, L = pos.pseudo(!chk).sort((x, y) => order(pos.b, y) - order(pos.b, x)); let n = 0;
      for (const m of L) { const u = pos.make(m); if (pos.att(pos.k[t], -t)) { pos.undo(m, u); continue; } n++; const v = -qs(-b, -a, d + 1); pos.undo(m, u); if (stop) return 0; if (v > s) s = v; if (v > a) a = v; if (a >= b) break; }
      return chk && !n ? -MATE + 50 + d : s;
    };
    const ab = (d, a, b, ply) => {
      if (tick()) return 0; if (pos.h >= 100) return 0; const chk = pos.check(); if (chk && ply < 12) d++; if (d <= 0) return qs(a, b, 0);
      const t = pos.t, L = pos.pseudo(), sc = m => order(pos.b, m) || (kill[ply] === m.f * 128 + m.to ? 900 : Math.min(800, hist[m.f * 128 + m.to] || 0)); for (const m of L) m.s = sc(m); L.sort((x, y) => y.s - x.s);
      let s = -MATE, n = 0;
      for (const m of L) {
        const u = pos.make(m); if (pos.att(pos.k[t], -t)) { pos.undo(m, u); continue; } n++;
        let v; if (n > 1) { v = -ab(d - 1, -a - 1, -a, ply + 1); if (v > a && v < b && !stop) v = -ab(d - 1, -b, -a, ply + 1); } else v = -ab(d - 1, -b, -a, ply + 1);
        pos.undo(m, u); if (stop) return 0; if (v > s) s = v; if (v > a) a = v;
        if (a >= b) { if (!m.cap) { kill[ply] = m.f * 128 + m.to; hist[kill[ply]] = (hist[kill[ply]] || 0) + d * d; } break; }
      }
      return n ? s : chk ? -MATE + ply : 0;
    };
    let L = pos.legal().sort((x, y) => order(pos.b, y) - order(pos.b, x)); if (!L.length) return { move: null, score: pos.check() ? -MATE : 0, depth: 0 };
    best = L[0]; let depth = 0;
    for (let d = 1; d <= maxDepth && !stop; d++) {
      let a = -MATE, bm = null;
      for (const m of L) { const u = pos.make(m); let v; if (seen && seen[pos.fen().split(" ").slice(0, 4).join(" ")]) v = 0; else v = -ab(d - 1, -MATE, -a, 1); pos.undo(m, u); if (stop) break; if (v > a) { a = v; bm = m; } }
      if (bm && !stop) { best = bm; val = a; depth = d; L = [bm, ...L.filter(m => m !== bm)]; if (Math.abs(a) > MATE - 100) break; }
    }
    return { move: pos.uci(best), score: val, depth };
  }
  root.Schach = { Pos, search, sq, nm, NAMES, MATE };
  if (typeof WorkerGlobalScope !== "undefined" && root instanceof WorkerGlobalScope) root.onmessage = e => { const { id, fen, depth, ms, seen } = e.data; root.postMessage({ id, ...search(new Pos(fen), depth, ms, seen) }); };
})(typeof self !== "undefined" ? self : globalThis);
