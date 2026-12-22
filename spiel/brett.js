// Schachbrett mit Tippen, Ziehen und Tastatur.
class Brett {
  constructor(el, onMove) {
    this.el = el; this.onMove = onMove; this.fig = new Map(); this.weiss = true; this.sel = -1; this.ziele = []; this.modus = "aus"; this.felder = {};
    for (let r = 7; r >= 0; r--) for (let f = 0; f < 8; f++) { const s = r * 16 + f, b = document.createElement("button"); b.className = "f" + ((r + f) % 2 ? "" : " d"); b.dataset.s = s; if (!onMove) b.tabIndex = -1; el.append(b); this.felder[s] = b; }
    this.pf = document.createElementNS("http://www.w3.org/2000/svg", "svg"); this.pf.setAttribute("class", "pf"); this.pf.setAttribute("viewBox", "0 0 80 80"); el.append(this.pf);
    if (!onMove) return;
    el.addEventListener("pointerdown", e => this.down(e)); el.addEventListener("pointermove", e => this.move(e)); el.addEventListener("pointerup", e => this.up(e)); el.addEventListener("pointercancel", () => { if (this.zug) { this.zug = null; this.ordne(); } });
    el.addEventListener("click", e => { if (e.detail === 0 && e.target.dataset.s) this.tipp(+e.target.dataset.s); });
  }
  xy(s) { const f = s & 7, r = s >> 4; return this.weiss ? [f, 7 - r] : [7 - f, r]; }
  feld(e) { const q = this.el.getBoundingClientRect(), x = Math.floor((e.clientX - q.left) / q.width * 8), y = Math.floor((e.clientY - q.top) / q.height * 8); if (x < 0 || y < 0 || x > 7 || y > 7) return -1; return this.weiss ? (7 - y) * 16 + x : y * 16 + 7 - x; }
  dreh(weiss) {
    this.weiss = weiss;
    for (const s in this.felder) { const [x, y] = this.xy(+s), b = this.felder[s]; b.style.left = x * 12.5 + "%"; b.style.top = y * 12.5 + "%"; b.replaceChildren(); if (x === 0) b.insertAdjacentHTML("beforeend", `<small class="r">${(+s >> 4) + 1}</small>`); if (y === 7) b.insertAdjacentHTML("beforeend", `<small class="l">${"abcdefgh"[+s & 7]}</small>`); }
  }
  setze(pos) { this.pos = pos; for (const f of this.fig.values()) f.remove(); this.fig.clear(); for (let s = 0; s < 120; s++) if (!(s & 136) && pos.b[s]) this.neu(s, pos.b[s]); this.marken({}); this.label(); }
  neu(s, p) { const e = document.createElementNS("http://www.w3.org/2000/svg", "svg"); e.setAttribute("class", "p"); e.innerHTML = `<use href="#${(p > 0 ? "w" : "b") + " pnbrqk"[Math.abs(p)]}"/>`; this.el.insertBefore(e, this.pf); this.fig.set(s, e); this.leg(e, s); }
  leg(e, s) { const [x, y] = this.xy(s); e.style.transform = `translate(${x * 100}%,${y * 100}%)`; }
  ordne() { for (const [s, e] of this.fig) { e.classList.remove("zieh"); this.leg(e, s); } }
  label() { const N = Schach.NAMES; for (const s in this.felder) { const p = this.pos.b[s]; this.felder[s].setAttribute("aria-label", Schach.nm(+s) + (p ? `, ${N[Math.abs(p)]} ${p > 0 ? "weiß" : "schwarz"}` : "")); } }
  spiele(m) { // führt einen Zug auf Stellung und Brett aus
    const t = this.pos.t, u = this.pos.make(m), nimm = s => { const e = this.fig.get(s); if (e) { e.remove(); this.fig.delete(s); } };
    if (m.ep) nimm(m.to - 16 * t); else nimm(m.to);
    const geh = (a, b) => { const e = this.fig.get(a); if (!e) return; this.fig.delete(a); this.fig.set(b, e); e.classList.remove("zieh"); this.leg(e, b); };
    geh(m.f, m.to); if (m.cs) { const r = m.to & 112; m.cs === 1 ? geh(r + 7, r + 5) : geh(r, r + 3); }
    if (m.pr) { nimm(m.to); this.neu(m.to, m.pr * t); } this.label(); this.marken({ last: [m.f, m.to] }); return u;
  }
  marken(o) { this.m = o; for (const s in this.felder) { const c = this.felder[s].classList; for (const k of ["last", "bad", "good"]) c.toggle(k, !!(o[k] && o[k].includes(+s))); } this.waehle(-1); this.pfeil(o.pfeil || []); }
  waehle(s) { this.sel = s; this.ziele = s < 0 || !this.pos ? [] : this.pos.legal().filter(m => m.f === s); for (const k in this.felder) { const c = this.felder[k].classList, z = this.ziele.some(m => m.to === +k); c.toggle("sel", +k === s); c.toggle("ziel", z); c.toggle("voll", z && !!this.pos.b[k]); } }
  pfeil(L) { this.pf.innerHTML = L.map(([a, b, c]) => { const [x, y] = this.xy(a), [v, w] = this.xy(b), dx = v - x, dy = w - y, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, X = x * 10 + 5 + ux * 2.5, Y = y * 10 + 5 + uy * 2.5, E = v * 10 + 5 - ux * 1.5, F = w * 10 + 5 - uy * 1.5, G = E - ux * 3.6, H = F - uy * 3.6; return `<path d="M${X} ${Y}L${G} ${H}" stroke="${c}" stroke-width="2" stroke-linecap="round" opacity=".88"/><path d="M${E} ${F}L${G - uy * 2.5} ${H + ux * 2.5}L${G + uy * 2.5} ${H - ux * 2.5}Z" fill="${c}" opacity=".88"/>`; }).join(""); }
  down(e) { if (this.modus === "aus" || e.target.closest(".wahl")) return; const s = this.feld(e); if (s < 0) return; if (this.modus === "tipp") { this.onTipp(s); return; } const eigen = this.pos.b[s] * this.pos.t > 0; if (eigen) { const war = this.sel === s; this.waehle(s); this.zug = { s, x: e.clientX, y: e.clientY, war, los: false }; this.el.setPointerCapture(e.pointerId); } else this.ziel(s); }
  move(e) { const z = this.zug; if (!z) return; if (!z.los && Math.hypot(e.clientX - z.x, e.clientY - z.y) < 7) return; z.los = true; const f = this.fig.get(z.s), q = this.el.getBoundingClientRect(), g = q.width / 8; if (!f) return; f.classList.add("zieh"); f.style.transform = `translate(${e.clientX - q.left - g / 2}px,${e.clientY - q.top - g / 2 - (e.pointerType === "touch" ? g * .45 : 0)}px)`; }
  up(e) { const z = this.zug; this.zug = null; if (!z) return; if (z.los) { const s = this.feld(e); if (s < 0 || s === z.s || !this.ziel(s)) this.ordne(); } else if (z.war) this.waehle(-1); }
  tipp(s) { if (this.modus === "aus") return; if (this.modus === "tipp") return this.onTipp(s); if (this.pos.b[s] * this.pos.t > 0) this.waehle(s); else this.ziel(s); }
  ziel(s) {
    const L = this.ziele.filter(m => m.to === s); if (!L.length) { this.waehle(-1); return false; }
    if (L.length === 1) { this.onMove(L[0]); return true; }
    const w = document.createElement("div"); w.className = "wahl"; const t = this.pos.t > 0 ? "w" : "b";
    w.innerHTML = [[5, "q", "Dame"], [4, "r", "Turm"], [3, "b", "Läufer"], [2, "n", "Springer"]].map(([p, c, n]) => `<button data-p="${p}" aria-label="${n}"><svg viewBox="0 0 40 40"><use href="#${t + c}"/></svg></button>`).join("");
    let auf = false; w.addEventListener("pointerdown", () => { auf = true; }); // der Klick, der die Auswahl geöffnet hat, zählt nicht
    w.addEventListener("click", e => { const b = e.target.closest("button"); e.stopPropagation(); if (!auf && !b) return; w.remove(); if (b) this.onMove(L.find(m => m.pr === +b.dataset.p)); else { this.ordne(); this.waehle(-1); } }); this.el.append(w); this.ordne(); return true;
  }
}
