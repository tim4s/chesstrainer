// Partieanalyse ohne Oberfläche: PGN lesen, Züge einordnen, Genauigkeit, Kommentare. Läuft in der Seite und in Node.
(function (root) {
  const { Pos, NAMES } = root.Schach, START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", MATT = 10000;
  // Reihenfolge wie im Bericht. Grenzen: verlorene Gewinnchance, wie Chess.com sie im Hilfebereich angibt.
  const ARTEN = {
    brillant: ["Brillant", "#1baaa6"], gross: ["Großartig", "#5b8baf"], best: ["Bester Zug", "#81b64c"], exzellent: ["Exzellent", "#81b64c"], gut: ["Gut", "#95b776"], buch: ["Buchzug", "#a88865"],
    ungenau: ["Ungenauigkeit", "#f7c631"], fehler: ["Fehler", "#ffa459"], verpasst: ["Verpasst", "#ff7769"], patzer: ["Grober Fehler", "#fa412d"], einzig: ["Einziger Zug", "#96af8b"]
  };
  const chance = cp => 1 / (1 + Math.exp(-.00368208 * Math.max(-1500, Math.min(1500, cp)))); // Gewinnchance für Weiß, 0 bis 1
  const wert = [0, 1, 3, 3, 5, 9, 0];
  const material = p => { let s = 0; for (const x of p.b) s += Math.sign(x) * wert[Math.abs(x)]; return s; };
  const cpText = c => Math.abs(c) > MATT - 200 ? (c > 0 ? "" : "-") + "M" + Math.ceil((MATT - Math.abs(c)) / 2) : (c > 0 ? "+" : c < 0 ? "-" : "") + (Math.abs(c) / 100).toFixed(2).replace(".", ",");
  const schluessel = p => { const s = p.fen().split(" ").slice(0, 3).join(" "); let h = 5381, g = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h = h * 33 ^ c; g = g * 31 ^ c; } return ((h >>> 0) * 1024 + (g & 1023)).toString(36); };

  /* ---------- PGN ---------- */
  function zugAusSan(p, san) {
    const s = san.replace(/[+#!?]+$/g, "").replace(/0/g, "O"), L = p.legal(); if (s === "O-O") return L.find(m => m.cs === 1); if (s === "O-O-O") return L.find(m => m.cs === 2);
    const t = san.replace(/[+#!?]+$/g, "").match(/^([KQRBNDTLS])?([a-h])?([1-8])?x?([a-h][1-8])(?:=?([QRBNDTLS]))?$/); if (!t) return null;
    const F = { N: 2, S: 2, B: 3, L: 3, R: 4, T: 4, Q: 5, D: 5, K: 6 }, f = t[1] ? F[t[1]] : 1, z = root.Schach.sq(t[4]);
    return L.find(m => m.to === z && Math.abs(p.b[m.f]) === f && (!t[2] || (m.f & 7) === t[2].charCodeAt(0) - 97) && (!t[3] || m.f >> 4 === t[3] - 1) && (m.pr || 0) === (t[5] ? F[t[5]] : 0));
  }
  function lesePgn(text) {
    const k = {}; let s = String(text).replace(/\r/g, "").replace(/^\s*\[(\w+)\s+"([^"]*)"\]\s*$/gm, (_, a, b) => { k[a] = b; return ""; });
    if (k.FEN || (k.Variant && !/standard|^chess$/i.test(k.Variant))) throw Error("Nur normale Partien ab der Grundstellung lassen sich einfügen.");
    const uhr = []; s = s.replace(/\{([^}]*)\}/g, (_, c) => { const t = c.match(/%clk (\d+):(\d+):([\d.]+)/); return t ? ` ~${Math.round(t[1] * 3600 + t[2] * 60 + +t[3])} ` : " "; }).replace(/;[^\n]*/g, " ").replace(/\$\d+/g, " "); while (/\([^()]*\)/.test(s)) s = s.replace(/\([^()]*\)/g, " ");
    const p = new Pos(START), z = []; let r = k.Result;
    for (const w of s.split(/\s+/)) {
      if (!w) continue; if (w[0] === "~") { uhr[z.length - 1] = +w.slice(1); continue; } if (/^(1-0|0-1|1\/2-1\/2|\*)$/.test(w)) { r = w; break; }
      const x = w.replace(/^\d+\.+/, ""); if (!x || /^[!?]+$/.test(x)) continue; const m = zugAusSan(p, x); if (!m) throw Error(z.length ? `Den Zug „${x.slice(0, 12)}“ nach ${z.length} Halbzügen kann ich nicht lesen.` : "Darin finde ich keine Partie. Kopier das PGN, nicht den Link."); z.push(p.uci(m)); p.make(m);
    }
    if (!z.length) throw Error("Darin finde ich keine Partie. Kopier das PGN, nicht den Link.");
    const h = [...z.join("")].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7).toString(36), nr = (k.Link || k.Site || "").match(/(\d{6,})/), tc = +(k.TimeControl || "").split("+")[0];
    return { i: nr ? nr[1] : "x" + h, t: (k.UTCDate || k.Date || "").replace(/\./g, "-"), a: !tc ? "" : tc < 180 ? "bullet" : tc < 600 ? "blitz" : "rapid", w: k.White || "Weiß", we: +k.WhiteElo || 0, b: k.Black || "Schwarz", be: +k.BlackElo || 0, r: { "1-0": 1, "0-1": -1 }[r] || 0, g: k.Termination || "", z: z.join(" "), u: uhr.length === z.length ? uhr.join(" ") : "" };
  }

  /* ---------- Einordnung ---------- */
  function tausch(p, s) { // Materialgewinn der Seite am Zug, wenn auf s geschlagen wird
    const L = p.legal().filter(m => m.to === s && m.cap).sort((a, b) => wert[Math.abs(p.b[a.f])] - wert[Math.abs(p.b[b.f])]); if (!L.length) return 0;
    const m = L[0], u = p.make(m), v = wert[Math.abs(m.cap)] + (m.pr ? wert[m.pr] - 1 : 0) - tausch(p, s); p.undo(m, u); return Math.max(0, v);
  }
  function opfer(p, m) { // was der Gegner nach dem Zug netto an Figuren gewinnen kann
    const g = wert[Math.abs(m.cap || 0)], t = p.t, u = p.make(m); let v = 0; for (let s = 0; s < 120; s++) if (!(s & 136) && p.b[s] * t > 1) v = Math.max(v, tausch(p, s)); p.undo(m, u); return v - g;
  }
  // e[i], s[i]: Wert der Stellung i und des zweitbesten Zugs in Hundertsteln für Weiß; v[i]: beste Variante ab Stellung i
  function ordne(z, an, buch) {
    const p = new Pos(START), O = []; let imBuch = true, name = "", vor = 0;
    for (let i = 0; i < z.length; i++) {
      const t = p.t, L = p.legal(), m = p.find(z[i]), W = c => t > 0 ? chance(c) : 1 - chance(c), w0 = W(an.e[i]), w1 = W(an.e[i + 1]), w2 = an.s[i] === null || an.s[i] === undefined ? null : W(an.s[i]), beste = (an.v[i] || "").split(" ")[0], ist = beste === z[i], verlust = ist ? 0 : Math.max(0, w0 - w1);
      const schlag = i > 0 && m.cap && m.to === letzt, gewinn = m.cap ? tausch2(p, m) : 0, san = p.san(m), op = verlust < .02 && w1 >= .5 && w2 !== null && w2 < .93 ? opfer(p, m) : 0; p.make(m); const q = buch ? buch.p[schluessel(p)] : undefined; if (q === undefined) imBuch = false; else if (q >= 0 && imBuch) name = buch.n[q];
      const matt0 = Math.abs(an.e[i]) > MATT - 200 && an.e[i] * t > 0; let a;
      if (imBuch && verlust < .1) a = "buch"; else if (L.length === 1) a = "einzig"; else if (verlust < .002 || ist) a = op >= 2 && w0 - w2 > .01 ? "brillant" : ist && w2 !== null && w0 - w2 >= .15 && !schlag && gewinn < 3 ? "gross" : "best";
      else if (verlust < .02) a = op >= 2 ? "brillant" : "exzellent"; else if (verlust < .05) a = "gut"; else if ((vor >= .1 || matt0) && verlust >= .1 && w0 >= .6 && w1 >= .4) a = "verpasst"; else a = verlust < .1 ? "ungenau" : verlust < .2 ? "fehler" : "patzer";
      if (!ist && an.e[i] * t > -MATT + 200 && an.e[i + 1] * t < -MATT + 200 && ["exzellent", "gut"].includes(a)) a = "ungenau"; // lässt ein Matt neu zu
      O.push({ a, verlust, san, t, name, w: chance(an.e[i + 1]) }); vor = verlust; var letzt = m.to;
    }
    return O;
  }
  function tausch2(p, m) { const u = p.make(m), v = wert[Math.abs(m.cap)] - tausch(p, m.to); p.undo(m, u); return v; }

  /* ---------- Genauigkeit, an 66 Partien mit echten Chess.com-Werten angepasst ---------- */
  const zugGenau = (e0, e1, t) => { const W = c => 100 / (1 + Math.exp(-.002 * Math.max(-1000, Math.min(1000, c)))), d = Math.max(0, (W(e0) - W(e1)) * t); return Math.min(100, Math.max(0, 103.1668 * Math.exp(-.06 * d) - 3.1669)); };
  const ausMittel = m => Math.max(0, Math.min(100, m > 97 ? 90.2 + (m - 97) / 3 * 9.8 : 2.07 * m - 110.56));
  function genau(an, n, filter = () => true) { return [1, -1].map(t => { const L = []; for (let i = t > 0 ? 0 : 1; i < n; i += 2) if (filter(i)) L.push(zugGenau(an.e[i], an.e[i + 1], t)); return L.length ? ausMittel(L.reduce((a, b) => a + b) / L.length) : null; }); }
  function phasen(z) { // Grenze Eröffnung/Mittelspiel/Endspiel je Halbzug
    const p = new Pos(START); return z.map((u, i) => { let f = 0, d = 0; for (const x of p.b) { const a = Math.abs(x); if (a > 1 && a < 6) f += wert[a]; if (a === 5) d++; } p.make(p.find(u)); return f <= 26 || (!d && f <= 32) ? 2 : i < 20 ? 0 : 1; });
  }

  /* ---------- Kommentare ---------- */
  const menge = v => v >= 8 ? "die Dame" : v >= 4.5 ? "einen Turm" : v >= 2.5 ? "eine Figur" : v >= 1.5 ? "Material" : "einen Bauern";
  function bilanz(p0, zuege, t) { // Materialänderung für Seite t in ruhigen Stellungen einer Variante
    const p = new Pos(p0.fen()), a = material(p) * t; let v = 0; for (let i = 0; i < zuege.length; i++) { const m = p.find(zuege[i]); if (!m) break; const warSchlag = m.cap; p.make(m); const n = zuege[i + 1] && p.find(zuege[i + 1]); if (!(n && n.cap) && !(warSchlag && i === zuege.length - 1)) v = material(p) * t - a; } return v;
  }
  function drohtMatt(p) { // könnte die Seite, die gerade gezogen hat, beim nächsten Zug mattsetzen?
    if (p.check()) return ""; const q = new Pos(p.fen()); q.t = -q.t; q.ep = -1; const m = q.legal().find(x => { const u = q.make(x), e = q.check() && !q.legal().length; q.undo(x, u); return e; }); return m ? root.Schach.nm(m.to) : "";
  }
  const figur = c => ({ 1: "den Bauern", 2: "den Springer", 3: "den Läufer", 4: "den Turm", 5: "die Dame" })[Math.abs(c)];
  function gabel(p, m) { // greift die gezogene Figur nach m zwei lohnende Ziele an?
    const t = p.t, a = Math.abs(p.b[m.f]), u = p.make(m), q = new Pos(p.fen()); p.undo(m, u); if (q.att(m.to, -t) && !q.att(m.to, t)) return ""; q.t = t; q.ep = -1;
    const Z = q.pseudo().filter(x => x.f === m.to && x.cap && (Math.abs(x.cap) === 6 || wert[Math.abs(x.cap)] > wert[a] || (wert[Math.abs(x.cap)] >= 3 && !q.att(x.to, -t)))).map(x => Math.abs(x.cap)); return Z.length > 1 ? Z.slice(0, 2).map(c => c === 6 ? "König" : NAMES[c]).join(" und ") : "";
  }
  function kommentar(P, i, o, an, ich) {
    const { a, san, t } = o, z = P.z.split(" "), p = new Pos(START); let vorher = 0; for (let k = 0; k < i; k++) { const x = p.find(z[k]); vorher = wert[Math.abs(x.cap || 0)]; p.make(x); } const m = p.find(z[i]), W = t > 0 ? "Weiß" : "Schwarz", G = t > 0 ? "Schwarz" : "Weiß", du = t === ich, best = (an.v[i] || "").split(" ").filter(Boolean), b = best[0] && p.find(best[0]), bs = b ? p.san(b) : "", e0 = an.e[i] * t, e1 = an.e[i + 1] * t, q = new Pos(p.fen()); q.make(m);
    const kopf = { brillant: `${san} ist brillant!`, gross: `${san} ist ein großartiger Zug!`, best: `${san} ist der beste Zug`, exzellent: `${san} ist exzellent`, gut: `${san} ist ein guter Zug`, buch: `${san} ist ein Buchzug`, ungenau: `${san} ist eine Ungenauigkeit`, fehler: `${san} ist ein Fehler`, verpasst: `${san} ist eine verpasste Chance`, patzer: `${san} ist ein grober Fehler`, einzig: `${san} war erzwungen` }[a];
    const satz = []; const mattN = c => Math.ceil((MATT - Math.abs(c)) / 2);
    if (san.endsWith("#")) satz.push(du ? "Matt! Du hast die Partie gewonnen." : "Matt, die Partie ist vorbei.");
    else if (a === "buch") satz.push(o.name ? `${o.name}.` : "Das ist ein bekannter Eröffnungszug.");
    else if (a === "einzig") satz.push("Es gab keinen anderen erlaubten Zug.");
    else if (["ungenau", "fehler", "verpasst", "patzer"].includes(a)) {
      const r = (an.v[i + 1] || "").split(" ").filter(Boolean), x = r[0] && q.find(r[0]), rs = x ? q.san(x) : "", weg = -bilanz(q, r.slice(0, 7), t), plus = bilanz(p, best.slice(0, 7), t), g = x ? gabel(q, x) : "";
      if (e0 > MATT - 200 && e1 < MATT - 200) satz.push(`${bs} hätte Matt in ${mattN(e0)} erzwungen.`);
      if (e1 < -MATT + 200) satz.push(`${G} kann jetzt mit ${rs} Matt in ${mattN(e1)} erzwingen.`);
      else if (x && weg >= .9) satz.push(g ? `${G} spielt ${rs}, greift ${g} zugleich an und gewinnt ${menge(weg)}.` : x.cap && wert[Math.abs(x.cap)] >= weg - .5 ? `${G} kann mit ${rs} ${figur(x.cap)} schlagen${weg < wert[Math.abs(x.cap)] - .5 ? ` und gewinnt unterm Strich ${menge(weg)}` : ""}.` : `Nach ${rs} gewinnt ${G} ${menge(weg)}.`);
      else if (plus >= .9 && b && e0 < MATT - 200) { const h = gabel(p, b); satz.push(`${bs} hätte ${menge(plus)} gewonnen${h ? `, weil der Zug ${h} zugleich angreift` : ""}.`); }
      else if (x && drohtMatt((q.make(x), q))) satz.push(`Nach ${rs} droht Matt auf ${drohtMatt(q)}, und ${W} muss dafür etwas hergeben.`);
      else if (x) satz.push(`Die stärkste Antwort ist ${rs}. ${e1 > 100 ? `${W} steht noch besser, gibt aber einen Teil des Vorteils her.` : e1 > -100 ? e0 > 100 ? "Der Vorteil ist damit weg." : "Die Stellung bleibt ungefähr ausgeglichen." : e0 > -100 ? `Danach steht ${G} besser.` : `${W} gerät noch weiter unter Druck.`}`);
      if (b && !satz.some(s => s.startsWith(bs))) satz.push(`Besser war ${bs}.`);
    } else {
      const g = gabel(p, m), plus = bilanz(p, [z[i], ...(an.v[i + 1] || "").split(" ").filter(Boolean).slice(0, 6)], t) - vorher, dm = drohtMatt(q);
      if (e1 > MATT - 200) satz.push(`${W} erzwingt damit Matt in ${mattN(e1)}.`);
      else if (e1 < -MATT + 200) satz.push(`${G} kann Matt in ${mattN(e1)} erzwingen.`);
      else if (a === "brillant") satz.push(`${W} gibt Material her, und trotzdem ist es der stärkste Weg.`);
      else if (g && plus >= .9) satz.push(`Der Zug greift ${g} zugleich an und gewinnt ${menge(plus)}.`);
      else if (plus >= .9) satz.push(`Das gewinnt ${menge(plus)}.`);
      else if (dm) satz.push(`Damit droht ${W} Matt auf ${dm}.`);
      else if (a === "gross") satz.push("Das war der einzige Zug, der die Stellung hält oder den Vorteil sichert.");
      else if (m.cs) satz.push("Der König steht jetzt sicherer, und der Turm kommt ins Spiel.");
      else if (m.cap) satz.push(i && z[i - 1].slice(2, 4) === z[i].slice(2, 4) ? "Richtig zurückgeschlagen." : "Ein sauberer Abtausch.");
      else if (i < 24 && [2, 3].includes(Math.abs(p.b[m.f])) && m.f >> 4 === (t > 0 ? 0 : 7)) satz.push("Eine neue Figur kommt ins Spiel.");
      else satz.push(e1 > 250 ? `${W} behält klaren Vorteil.` : e1 < -250 ? `${W} steht weiter schlecht${a === "gut" ? "" : ", hat aber nichts Besseres"}.` : "Der Zug hält die Stellung im Gleichgewicht.");
      if (a === "gut" && bs) satz.push(`Noch stärker war ${bs}.`);
    }
    return { kopf, text: satz.join(" ") };
  }
  const san = (fen, zuege) => { const p = new Pos(fen), o = []; for (const u of zuege) { const m = p.find(u); if (!m) break; o.push((p.t > 0 ? p.n + ". " : o.length ? "" : p.n + "... ") + p.san(m)); p.make(m); } return o.join(" "); };
  root.Partie = { START, MATT, ARTEN, chance, cpText, schluessel, lesePgn, ordne, genau, phasen, kommentar, material, san };
})(typeof self !== "undefined" ? self : globalThis);
