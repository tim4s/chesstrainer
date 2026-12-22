{
  const $ = id => document.getElementById(id), { Pos, NAMES, MATE, sq } = Schach;
  const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", ROT = "#c9301a", BLAU = "#0b4a57", GRUEN = "#2f7d1f";
  const RAENGE = [["Bauer", "p", 0], ["Springer", "n", 150], ["Läufer", "b", 400], ["Turm", "r", 900], ["Dame", "q", 1800], ["König", "k", 3500]];
  const TAGE = [0, 1, 3, 7, 16, 35], ZUEGE = 10, warte = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), fig = (n, k = "") => `<svg class="${k}" viewBox="0 0 40 40" aria-hidden="true"><use href="#${n}"/></svg>`;
  const HERZ = k => `<svg class="${k}" viewBox="0 0 24 24"><path d="M12 21C5 15.500 2 12 2 8a5 5 0 0 1 10-1.500A5 5 0 0 1 22 8c0 4-3 7.500-10 13z"/></svg>`;
  const tag = (d = 0) => { const x = new Date(); x.setDate(x.getDate() + d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const tausche = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const lies = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, merke = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };

  /* ---------- Fortschritt: ein Dokument je Aufgabe (k-…, c-…, e-…) und je Tag (t-…) ---------- */
  let daten = lies("zc-daten", {}), ablage = null, bereit = false; const offen = new Set(lies("zc-offen", [])), laeuft = new Set();
  const hole = id => daten[id] || {};
  function sichere(id, werte) { daten = { ...daten, [id]: { ...hole(id), ...werte } }; offen.add(id); merke("zc-daten", daten); merke("zc-offen", [...offen]); schreibe(id); }
  async function schreibe(id) {
    if (!ablage || !bereit || laeuft.has(id)) return; laeuft.add(id);
    try { while (offen.has(id)) { offen.delete(id); try { await ablage.doc(id).set(daten[id]); merke("zc-offen", [...offen]); } catch (e) { offen.add(id); throw e; } } meldung("Dein Fortschritt ist gespeichert und auf allen Geräten gleich."); }
    catch (e) { meldung("Speichern hat gerade nicht geklappt. Der Stand liegt nur auf diesem Gerät und wird später nachgereicht."); if (e?.code === "unavailable") setTimeout(() => schreibe(id), 4000 + Math.random() * 4000); }
    finally { laeuft.delete(id); }
  }
  const meldung = t => { $("speicher").textContent = t; };
  async function verbinde() {
    if (!window.claude?.use) return meldung("Dein Fortschritt liegt nur auf diesem Gerät.");
    const uhr = setTimeout(() => meldung("Der gespeicherte Stand ist noch nicht erreichbar. Du kannst trotzdem spielen."), 10000);
    const [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]), id = await user?.id();
    if (!db || !id) { clearTimeout(uhr); return meldung("Dein Fortschritt liegt nur auf diesem Gerät."); }
    ablage = db.collection("data/users/" + id);
    ablage.onSnapshot(s => {
      const neu = { ...daten }; for (const d of s.docs) { const v = d.data(); if (!offen.has(d.id) && !laeuft.has(d.id)) neu[d.id] = v; else if (!bereit) { const m = { ...v, ...neu[d.id] }; for (const k in v) if (typeof v[k] === "number" && k !== "b") m[k] = Math.max(v[k], m[k]); neu[d.id] = m; } } daten = neu; merke("zc-daten", daten);
      if (!s.metadata.fromCache) { clearTimeout(uhr); if (!bereit) { bereit = true; meldung("Dein Fortschritt ist gespeichert und auf allen Geräten gleich."); for (const k of [...offen]) schreibe(k); } }
      if (!$("start").hidden) zeigStart();
    }, () => { clearTimeout(uhr); ablage = null; meldung("Der gespeicherte Stand ist nicht erreichbar. Neues liegt nur auf diesem Gerät."); });
  }
  const punkte = () => Object.entries(daten).reduce((a, [k, v]) => a + (k.startsWith("t-") ? v.xp || 0 : 0), 0);
  function gib(xp, extra = {}) { const k = "t-" + tag(), v = hole(k), n = { xp: (v.xp || 0) + xp }; for (const e in extra) n[e] = (v[e] || 0) + extra[e]; sichere(k, n); if (lauf) lauf.xp += xp; }
  function buche(id, richtig) { const v = hole(id), b = richtig ? Math.min(5, (v.b || 0) + 1) : 0; sichere(id, { b, d: tag(richtig ? TAGE[b] : 1), ok: (v.ok || 0) + (richtig ? 1 : 0), no: (v.no || 0) + (richtig ? 0 : 1) }); }

  /* ---------- Ton ---------- */
  let ton = lies("zc-ton", true), ac = null;
  function klang(art) { if (!ton) return; try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const T = { zug: [[220, 0, .05]], gut: [[523, 0, .12], [659, .1, .12], [784, .2, .2]], nein: [[196, 0, .16], [147, .14, .25]], sieg: [[523, 0, .14], [659, .13, .14], [784, .26, .14], [1047, .39, .4]] }[art]; for (const [f, t, d] of T) { const o = ac.createOscillator(), g = ac.createGain(); o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(.14, ac.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + t + d); o.connect(g).connect(ac.destination); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + d); } } catch { } }

  /* ---------- Engine im Hintergrund, notfalls in der Seite ---------- */
  let werker = null, nr = 0; const antwort = {};
  try { werker = new Worker("engine.js"); werker.onmessage = e => { antwort[e.data.id]?.(e.data); delete antwort[e.data.id]; }; werker.onerror = () => { werker = null; for (const k in antwort) antwort[k](null); }; } catch { werker = null; }
  async function denke(fen, depth, ms, seen) { let r = null; if (werker) r = await Promise.race([new Promise(ok => { const id = ++nr; antwort[id] = ok; werker.postMessage({ id, fen, depth, ms, seen }); }), warte(ms + 3000).then(() => null)]); if (!r) { await warte(30); r = Schach.search(new Pos(fen), depth, Math.min(ms, 700), seen); } return r; }

  let A = [], lauf = null, lfd = 0; const brett = new Brett($("brett"), m => lauf?.zug?.(m)), demo = new Brett($("demo"));
  const seite = t => t > 0 ? "Weiß" : "Schwarz";
  const zeige = id => { for (const k of ["start", "spiel", "ende"]) $(k).hidden = k !== id; scrollTo(0, 0); };
  function tafel(meta, titel, text, knoepfe = [], art = "", chance = null) {
    $("meta").textContent = meta; $("titel").textContent = titel; $("titel").className = art; $("text").textContent = text;
    $("chance").hidden = chance === null; if (chance !== null) { $("chance").className = "chance " + art; $("cbar").style.width = chance + "%"; $("czahl").textContent = chance + " %"; }
    $("knoepfe").replaceChildren(...knoepfe.map(([t, f, k]) => { const b = document.createElement("button"); b.textContent = t; if (k) b.className = k; b.onclick = f; return b; }));
  }
  const wegBild = () => { const n = lauf.schritte; $("weg").innerHTML = Array.from({ length: n + 1 }, (_, i) => `<i class="${i === n ? "ziel" : ""}">${i === lauf.pos ? fig(i === n ? "wq" : "wp") : ""}</i>`).join(""); $("weg").setAttribute("aria-label", `${lauf.pos} von ${n} geschafft`); $("weg").hidden = !n; $("herz").innerHTML = lauf.leben === null ? "" : [0, 1, 2].map(i => HERZ(i < lauf.leben ? "" : "weg0")).join(""); $("herz").setAttribute("aria-label", lauf.leben === null ? "" : lauf.leben + " Leben"); };
  function folge(fen, ucis) { const p = new Pos(fen), o = []; for (const u of ucis) { const m = p.find(u); if (!m) break; o.push(p.san(m)); p.make(m); } return o.join(" "); }
  function beschreibe(p, m) { const s = p.san(m), w = seite(p.t); if (s.endsWith("#")) return `${w} setzt mit ${s} matt.`; if (m.cap) { const c = Math.abs(m.cap), a = { 1: "den Bauern", 2: "den Springer", 3: "den Läufer", 4: "den Turm", 5: "die Dame" }[c]; return `${w} spielt ${s} und schlägt ${a}.`; } return `${w} antwortet ${s}.`; }

  /* ---------- Startseite ---------- */
  const faellig = pre => Object.entries(daten).filter(([k, v]) => k.startsWith(pre) && v.d && v.d <= tag());
  const gewinn = () => A.filter(a => a.e);
  function zeigStart() {
    const x = punkte(), i = RAENGE.findLastIndex(r => x >= r[2]), [n, f, von] = RAENGE[i], next = RAENGE[i + 1];
    $("rangname").textContent = n; $("rangfig").setAttribute("href", "#w" + f); $("rangtext").textContent = next ? `${x} Punkte, ${next[0]} ab ${next[2]}` : `${x} Punkte, höchster Rang`; $("rangbar").style.width = (next ? (x - von) / (next[2] - von) * 100 : 100) + "%";
    let s = 0; for (let d = hole("t-" + tag()).xp ? 0 : -1; hole("t-" + tag(d)).xp; d--) s++; $("serie").textContent = s > 1 ? `${s} Tage in Folge` : s ? "Heute schon gespielt" : "Heute noch nicht gespielt";
    const w = faellig("k-").length, neu = A.filter(a => !daten["k-" + a.n]).length; $("faellig").textContent = A.length ? `${w ? w + (w === 1 ? " Aufgabe wartet auf Wiederholung" : " Aufgaben warten auf Wiederholung") : "Nichts zu wiederholen"}, ${neu} noch neu.` : "";
    const g = gewinn(), gw = g.filter(a => hole("e-" + a.n).ok).length; $("t-end").textContent = `Du stehst besser. Halte den Vorteil ${ZUEGE} Züge lang. ${gw} von ${g.length} geschafft.`;
    const cs = LINIEN.filter(l => (hole("c-" + l.id).b || 0) >= 3).length; $("t-caro").textContent = `Übe deine Antwort auf 1. e4. ${cs} von ${LINIEN.length} Varianten sitzen.`;
    $("arten").innerHTML = [...new Set(A.map(a => a.a))].map(a => { const L = A.filter(q => q.a === a), k = L.filter(q => (hole("k-" + q.n).b || 0) >= 3).length; return [L.length, `<div class="reihe"><span>${esc(a)}</span><b>${k} von ${L.length}</b><div class="bar"><i style="width:${k / L.length * 100}%"></i></div></div>`]; }).sort((p, q) => q[0] - p[0]).map(q => q[1]).join("");
    const wt = (new Date().getDay() + 6) % 7; $("woche").innerHTML = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((t, k) => { const an = hole("t-" + tag(k - wt)).xp; return `<div class="${an ? "an" : ""}">${fig("wp")}${t}</div>`; }).join("");
    $("ton").textContent = ton ? "Ton an" : "Ton aus";
    const a = A.length && waehleAufgaben(1)[0]; if (a) { const p = new Pos(a.f); demo.dreh(p.t > 0); demo.setze(p); }
  }
  function waehleAufgaben(n) {
    const alt = faellig("k-").sort((a, b) => a[1].d < b[1].d ? -1 : 1).map(([k]) => A.find(a => "k-" + a.n === k)).filter(Boolean).slice(0, Math.ceil(n * .7));
    const neu = A.filter(a => !daten["k-" + a.n]).slice(0, n - alt.length), L = [...alt, ...neu];
    if (L.length < n) L.push(...A.filter(a => !L.includes(a)).sort((a, b) => (hole("k-" + a.n).b || 0) - (hole("k-" + b.n).b || 0)).slice(0, n - L.length)); return L;
  }
  function neuerLauf(o) { lauf = { nr: ++lfd, xp: 0, pos: 0, leben: 3, schritte: 0, liste: [], i: 0, ...o }; zeige("spiel"); wegBild(); return lauf; }
  const aktiv = l => lauf === l;
  function verliere() { lauf.leben--; wegBild(); klang("nein"); navigator.vibrate?.(60); }
  function vor() { lauf.pos++; wegBild(); klang("gut"); }

  /* ---------- Runde mit eigenen Fehlstellungen ---------- */
  function runde() { neuerLauf({ art: "runde", schritte: 6, liste: tausche(waehleAufgaben(6)), prot: [] }); aufgabe(); }
  async function aufgabe() {
    const l = lauf, a = l.liste[l.i], p = new Pos(a.f), ich = p.t; l.fehler = 0; l.zug = null; brett.modus = "aus"; brett.dreh(ich > 0);
    const meta = `Zug ${a.z}, du spielst ${seite(ich)}`; tafel(meta, "Der Gegner zieht", "");
    if (a.p) { const v = new Pos(a.p[0]); brett.setze(v); await warte(550); if (!aktiv(l)) return; const m = v.find(a.p[1]); if (m) { brett.spiele(m); klang("zug"); await warte(400); if (!aktiv(l)) return; } }
    const last = a.p ? [sq(a.p[1]), sq(a.p[1].slice(2))] : []; brett.setze(new Pos(a.f)); brett.marken({ last });
    const frei = () => { tafel(meta, "Finde einen guten Zug", l.fehler ? "Dein erster Versuch hat ein Leben gekostet. Such weiter." : "Nimm dir Zeit. Was kann der Gegner nach deinem Zug schlagen?", l.fehler ? [["Lösung zeigen", () => loesung(a, meta)]] : []); brett.modus = "zug"; };
    l.frei = frei; l.zug = m => versuch(a, m, meta, last);
    if (!a.t) return frei();
    const gef = async ziel => {
      brett.modus = "aus"; const T = a.t.map(u => sq(u.slice(2, 4))), ok = ziel === null ? !T.length : T.includes(ziel); if (ok) { gib(5); klang("gut"); }
      const pf = a.t.slice(0, 2).map(u => [sq(u), sq(u.slice(2)), ROT]), q = new Pos(a.f); q.t = -q.t; q.ep = -1; const m = a.t[0] && q.find(a.t[0]);
      brett.marken({ last, pfeil: pf, bad: ok ? [] : T });
      tafel(meta, ok ? "Richtig gesehen, 5 Punkte" : "Das hast du übersehen", T.length ? `Es droht ${m ? q.san(m) : a.t[0]}.` : ok ? "Es droht gerade nichts Schlimmes." : "Hier droht nichts Schlimmes.", [["Zug suchen", () => { brett.marken({ last }); frei(); }, "go"]], ok ? "ok" : "nein");
    };
    brett.modus = "tipp"; brett.onTipp = gef;
    tafel(meta, "Was droht der Gegner?", "Tippe die Figur an, die er als Nächstes schlagen will.", [["Es droht nichts", () => gef(null)]]);
  }
  async function versuch(a, m, meta, last) {
    const l = lauf, p = new Pos(a.f), u = p.uci(m), [verlust, chance, ...rep] = a.m[u] || [100, 0], best = a.b, s = p.san(m); brett.modus = "aus"; brett.spiele(m); klang("zug");
    if (verlust <= 7) {
      if (!l.fehler) buche("k-" + a.n, true); gib(l.fehler ? 4 : 10, { ok: l.fehler ? 0 : 1, n: 1 }); l.prot.push([s, !l.fehler]); await warte(250); if (!aktiv(l)) return; vor(); brett.marken({ good: [m.f, m.to] });
      const w = folge(a.f, [u, ...rep]), alt = a.g !== u ? `Damals hast du ${p.san(p.find(a.g))} gespielt und ${a.m[a.g][0]} Prozentpunkte Gewinnchance verloren.` : "";
      const K = [["Weiter", weiter, "go"], ["Weiterspielen", () => { const q = new Pos(a.f); q.make(q.find(u)); const zur = lauf; endspiel({ fen: q.fen(), ich: p.t, frei: true, zurueck: () => { lauf = zur; zeige("spiel"); weiter(); } }); }]];
      tafel(meta, `${s} ist ${verlust <= 2 ? "stark" : "gut"}`, `${alt}${rep.length ? ` So kann es weitergehen: ${w}.` : ""}`.trim(), K, "ok", chance);
    } else if (verlust <= 12) {
      await warte(350); if (!aktiv(l)) return; brett.setze(new Pos(a.f)); brett.marken({ last }); tafel(meta, `${s} geht, es gibt aber Besseres`, "Das kostet kein Leben. Such noch einen stärkeren Zug.", l.fehler ? [["Lösung zeigen", () => loesung(a, meta)]] : []); brett.modus = "zug";
    } else {
      if (!l.fehler++) { buche("k-" + a.n, false); } verliere(); await warte(450); if (!aktiv(l)) return;
      const q = brett.pos, r = rep[0] && q.find(rep[0]), txt = r ? beschreibe(q, r) : ""; if (r) { brett.spiele(r); klang("zug"); brett.marken({ bad: [r.f, r.to] }); }
      const zur = () => { brett.setze(new Pos(a.f)); brett.marken({ last }); l.frei(); };
      tafel(meta, u === a.g ? `${s}, derselbe Fehler wie damals` : `${s} ist ein Fehler`, `${txt} Vorher hattest du ${best} % Gewinnchance.`, l.leben ? [["Nochmal", zur, "go"], ["Lösung zeigen", () => loesung(a, meta)]] : [["Lösung zeigen", () => loesung(a, meta), "go"]], "nein", chance);
    }
  }
  async function loesung(a, meta) {
    const l = lauf, u = Object.keys(a.m).reduce((x, y) => a.m[y][0] < a.m[x][0] ? y : x), Z = [u, ...a.m[u].slice(2)], p = new Pos(a.f); brett.modus = "aus"; brett.setze(new Pos(a.f)); brett.marken({ pfeil: [[sq(u), sq(u.slice(2)), GRUEN]] });
    l.prot.push([p.san(p.find(u)), false]); tafel(meta, `${p.san(p.find(u))} war richtig`, `So kann es weitergehen: ${folge(a.f, Z)}. Die Stellung kommt morgen wieder.`, [[l.leben ? "Weiter" : "Zum Ergebnis", () => { if (l.leben) { lauf.pos++; wegBild(); } weiter(); }, "go"]], "", a.b);
  }
  function weiter() { lauf.i++; if (!lauf.leben || lauf.i >= lauf.liste.length) return schluss(); lauf.art === "caro" ? variante() : aufgabe(); }

  /* ---------- Caro-Kann ---------- */
  function caro() {
    const w = l => hole("c-" + l.id), due = LINIEN.filter(l => w(l).d && w(l).d <= tag()), neu = LINIEN.filter(l => !w(l).d), rest = tausche(LINIEN.filter(l => w(l).d > tag()));
    const L = [...due.slice(0, 2), ...neu, ...due.slice(2), ...rest].slice(0, 3), Q = L.flatMap(l => w(l).d ? [{ l }] : [{ l, neu: true }, { l }]);
    neuerLauf({ art: "caro", schritte: Q.length, liste: Q, prot: [] }); variante();
  }
  async function variante() {
    const l = lauf, { l: v, neu } = l.liste[l.i], Z = v.z.split(" "), meta = `Caro-Kann, ${v.name}`; let i = 0, fehler = 0; brett.dreh(false); brett.setze(new Pos(START)); brett.modus = "aus"; l.zug = null;
    tafel(meta, neu ? "Neue Variante" : "Jetzt ohne Hilfe", v.idee);
    const gegner = async () => { await warte(i < 4 ? 260 : 450); if (!aktiv(l)) return; brett.spiele(brett.pos.find(Z[i++])); klang("zug"); if (i === 3) { await warte(260); if (!aktiv(l)) return; } };
    while (i < 4) { await gegner(); if (!aktiv(l)) return; } // bis 2... d5
    const dran = async () => {
      await gegner(); if (!aktiv(l)) return; const u = Z[i], s = brett.pos.san(brett.pos.find(u)), lm = brett.m.last;
      if (neu) brett.marken({ last: lm, pfeil: [[sq(u), sq(u.slice(2)), BLAU]] }); tafel(meta, neu ? `Spiel ${s}` : "Dein Zug?", v.idee); brett.modus = "zug";
      l.zug = async m => {
        if (brett.pos.uci(m) !== u) { if (!neu) { fehler++; if (l.leben) verliere(); } brett.ordne(); brett.marken({ last: lm, pfeil: [[sq(u), sq(u.slice(2)), BLAU]] }); tafel(meta, `Dein Plan ist ${s}`, `${v.idee} Spiel den Zug mit dem Pfeil.`, [], neu ? "" : "nein"); return; }
        brett.modus = "aus"; brett.spiele(m); klang("zug"); i++;
        if (i < Z.length) return dran();
        if (!neu) { buche("c-" + v.id, !fehler); l.prot.push([v.name, !fehler]); } gib(neu ? 4 : fehler ? 4 : 12, neu ? {} : { c: 1 }); await warte(200); if (!aktiv(l)) return; vor();
        const fen = brett.pos.fen(); tafel(meta, neu ? "Gelernt" : fehler ? "Geschafft, aber mit Fehlern" : "Fehlerfrei", neu ? "Gleich kommt dieselbe Variante ohne Pfeile." : v.idee, [[l.leben ? "Weiter" : "Zum Ergebnis", weiter, "go"], ...(neu ? [] : [["Weiterspielen", () => { const zur = lauf; endspiel({ fen, ich: -1, frei: true, zurueck: () => { lauf = zur; zeige("spiel"); weiter(); } }); }]])], "ok");
      };
    }; dran();
  }

  /* ---------- Endgegner: Vorteil gegen die Engine halten ---------- */
  function endgegner() { const g = gewinn(), L = g.filter(a => !hole("e-" + a.n).ok), a = (L.length ? L : tausche(g))[0]; if (!a) return; endspiel({ fen: a.f, ich: new Pos(a.f).t, a, zurueck: heim }); }
  async function endspiel(o) {
    const l = neuerLauf({ art: "end", leben: null, schritte: o.frei ? 0 : ZUEGE, zurueck: o.zurueck }), stapel = []; let gesehen = {}, zurueckFrei = true; brett.dreh(o.ich > 0); brett.setze(new Pos(o.fen));
    const meta = o.frei ? "Freies Spiel gegen die Engine" : `Endgegner, du spielst ${seite(o.ich)}`, key = () => brett.pos.fen().split(" ").slice(0, 4).join(" ");
    const fertig = (sieg, t, x) => { brett.modus = "aus"; l.zug = null; if (sieg) { klang("sieg"); if (!o.frei) { sichere("e-" + o.a.n, { ok: (hole("e-" + o.a.n).ok || 0) + 1 }); gib(30, { e: 1 }); } } else if (sieg === false) { klang("nein"); if (!o.frei) sichere("e-" + o.a.n, { no: (hole("e-" + o.a.n).no || 0) + 1 }); }
      tafel(meta, t, x, o.frei ? [["Weiter", o.zurueck, "go"]] : [[sieg ? "Nächster Gegner" : "Nochmal", () => sieg ? endgegner() : endspiel(o), "go"], ["Startseite", heim]], sieg ? "ok" : sieg === false ? "nein" : ""); };
    const vorbei = () => { const e = brett.pos.over(); if (e === "matt") { const s = brett.pos.t !== o.ich; fertig(s, s ? "Matt, gewonnen!" : "Matt, verloren", s ? (o.frei ? "Stark zu Ende gespielt." : "30 Punkte für dich.") : "Schau vor jedem Zug, welche Schachs der Gegner hat."); return true; } if (e || gesehen[key()] >= 3) { fertig(o.frei ? null : false, "Remis", e === "patt" ? "Patt: Der Spieler am Zug kann nicht mehr ziehen." : "Der Vorteil ist weg."); return true; } return false; };
    const merk = () => { gesehen[key()] = (gesehen[key()] || 0) + 1; };
    const dran = () => { const n = ZUEGE - l.pos; tafel(meta, o.frei ? "Dein Zug" : n === ZUEGE ? "Halte deinen Vorteil" : `Noch ${n} ${n === 1 ? "Zug" : "Züge"}`, o.frei ? "Spiel, so lange du willst." : "Tausche Figuren, wenn du vorne liegst, und lass nichts ungedeckt.", [...(stapel.length && zurueckFrei ? [["Zug zurück (1×)", () => { zurueckFrei = false; const z = stapel.pop(); gesehen = z.g; if (!o.frei) l.pos--; brett.setze(new Pos(z.f)); wegBild(); dran(); }]] : []), [o.frei ? "Beenden" : "Aufgeben", () => o.frei ? o.zurueck() : fertig(false, "Aufgegeben", "Versuch es gleich noch einmal.")]]); brett.modus = "zug"; };
    const antworte = async () => { brett.modus = "aus"; $("knoepfe").replaceChildren(); $("titel").textContent = "Der Gegner denkt nach"; const [r] = await Promise.all([denke(brett.pos.fen(), 3, 700, gesehen), warte(450)]); if (!aktiv(l)) return false; brett.spiele(brett.pos.find(r.move)); klang("zug"); merk(); return !vorbei(); };
    l.zug = async m => {
      stapel.push({ f: brett.pos.fen(), g: { ...gesehen } }); brett.spiele(m); klang("zug"); merk(); if (!o.frei) { l.pos++; wegBild(); } if (vorbei()) return; if (!await antworte()) return;
      if (!o.frei && l.pos >= ZUEGE) { $("titel").textContent = "Die Stellung wird bewertet"; const r = await denke(brett.pos.fen(), 7, 1500); if (!aktiv(l)) return; const v = r.score * (brett.pos.t === o.ich ? 1 : -1); return v >= 200 ? fertig(true, "Vorteil gehalten!", "30 Punkte für dich. Nach zehn Zügen stehst du immer noch klar besser.") : fertig(false, "Vorteil verspielt", v > -100 ? "Du stehst nicht mehr klar besser. Such den Zug, an dem es gekippt ist." : "Jetzt steht der Gegner besser. Such den Zug, an dem es gekippt ist."); }
      dran();
    };
    if (brett.pos.t !== o.ich) { if (vorbei() || !await antworte()) return; } dran();
  }

  /* ---------- Ergebnis ---------- */
  function schluss() {
    const l = lauf, sieg = l.leben > 0, ok = l.prot.filter(p => p[1]).length; if (sieg) { gib(l.art === "caro" ? 10 : 15, { r: 1 }); klang("sieg"); }
    $("ende").innerHTML = `${fig(sieg ? "wq" : "bp")}<h1>${sieg ? "Umgewandelt!" : "Bauer geschlagen"}</h1><p>${ok} von ${l.prot.length} im ersten Versuch, ${l.xp} Punkte.</p><ul>${l.prot.map(([s, r]) => `<li><b>${esc(s)}</b><span>${r ? "im ersten Versuch" : "kommt morgen wieder"}</span></li>`).join("")}</ul><div class="knoepfe"><button class="go" id="e1">${l.art === "caro" ? "Noch drei Varianten" : "Endgegner herausfordern"}</button><button id="e2">${l.art === "caro" ? "Startseite" : "Neue Runde"}</button>${l.art === "caro" ? "" : `<button class="plain" id="e3">Startseite</button>`}</div>`;
    lauf = null; zeige("ende"); $("e1").onclick = l.art === "caro" ? caro : endgegner; $("e2").onclick = l.art === "caro" ? heim : runde; if ($("e3")) $("e3").onclick = heim;
  }
  function heim() { lauf = null; brett.modus = "aus"; zeige("start"); zeigStart(); }

  $("los").onclick = runde; $("m-end").onclick = endgegner; $("m-caro").onclick = caro; $("raus").onclick = () => lauf?.art === "end" && lauf.zurueck !== heim ? lauf.zurueck() : heim();
  $("ton").onclick = () => { ton = !ton; merke("zc-ton", ton); $("ton").textContent = ton ? "Ton an" : "Ton aus"; klang("zug"); };
  demo.dreh(true); demo.setze(new Pos(START)); $("los").disabled = $("m-end").disabled = true; zeigStart(); verbinde().catch(() => meldung("Dein Fortschritt liegt nur auf diesem Gerät."));
  fetch("aufgaben.json").then(r => { if (!r.ok) throw r.status; return r.json(); }).then(j => { A = j; $("los").disabled = $("m-end").disabled = false; if (!$("start").hidden) zeigStart(); }).catch(() => { $("faellig").textContent = "Die Aufgaben konnten nicht geladen werden. Lade die Seite neu. Caro-Kann geht trotzdem."; });
}
