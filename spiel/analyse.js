// Bereich Analyse: Partieliste, Bericht und Schritt-für-Schritt-Durchsicht. Rechnen in fisch.js, Einordnen in partie.js.
{
  const { $, hole, sichere, alle, klang, fig, esc, zeige, heim, denke, tag } = Kern, { Pos, sq, nm, NAMES } = Schach, { START, MATT, ARTEN, cpText } = Partie;
  const KNOTEN = 150000, LIVE = 700000, FASSUNG = 1, SCHLECHT = ["ungenau", "fehler", "verpasst", "patzer"], WICHTIG = ["brillant", "gross", "fehler", "verpasst", "patzer"];
  const el = (h) => { const t = document.createElement("template"); t.innerHTML = h.trim(); return t.content.firstChild; };

  /* ---------- Zeichen für die Zugarten ---------- */
  const text = s => `<text x="12" y="17" text-anchor="middle">${s}</text>`, linie = d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>`;
  const BILD = { brillant: text("!!"), gross: text("!"), best: `<path d="M12 5l2.100 4.500 4.900.600-3.600 3.400.900 4.900L12 16l-4.300 2.400.900-4.900L5 10.100l4.900-.600z"/>`, exzellent: `<path d="M5.500 11h2.800v7H5.500zM9.500 11l3-6c1.500 0 2 1 1.700 2.300L13.700 10h4c1 0 1.500.800 1.300 1.700l-1.100 5c-.200.800-.800 1.300-1.600 1.300H9.500z"/>`, gut: linie("M6.500 12.500l3.700 3.700 7.300-8"), buch: `<path d="M5 7c2.500-.800 4.700-.500 6.300.700V18c-1.600-1.100-3.800-1.300-6.300-.600zM19 7c-2.500-.800-4.700-.500-6.300.700V18c1.600-1.100 3.800-1.300 6.300-.600z"/>`, ungenau: text("?!"), fehler: text("?"), verpasst: linie("M8 8l8 8M16 8l-8 8"), patzer: text("??"), einzig: linie("M6.500 12h10M12.500 8l4 4-4 4") };
  const zeichen = (a, k = "") => `<svg class="zeichen ${k}" viewBox="0 0 24 24" role="img" aria-label="${ARTEN[a][0]}"><circle cx="12" cy="12" r="11" fill="${ARTEN[a][1]}"/><g fill="#fff">${BILD[a]}</g></svg>`;

  /* ---------- Stockfish ---------- */
  let fisch = null, startet = null, auftrag = null, warten = Promise.resolve();
  function starteFisch() {
    return startet ??= new Promise(ok => {
      const aus = () => { fisch = null; clearTimeout(uhr); ok(false); auftrag?.ende(null); }; let w; const uhr = setTimeout(aus, 25000);
      try { w = new Worker("fisch.js#" + encodeURIComponent(new URL("stockfish.wasm", document.baseURI).href)); } catch { return aus(); }
      w.onerror = e => { e.preventDefault?.(); aus(); };
      w.onmessage = e => { const l = String(e.data); if (l === "uciok") { w.postMessage("setoption name Hash value 32"); w.postMessage("isready"); } else if (l === "readyok") { if (!fisch) { fisch = w; clearTimeout(uhr); ok(true); } } else auftrag?.zeile(l); };
      w.postMessage("uci");
    });
  }
  // Bewertet eine Stellung aus Sicht von Weiß. Aufträge laufen nacheinander, halt() bricht den laufenden ab.
  function rechne(fen, knoten, mehr = 2, zwischen) {
    const lauf = async () => {
      const p = new Pos(fen), t = p.t, L = p.legal(); if (!L.length) return { cp: p.check() ? -t * MATT : 0, zwei: null, v: [], w: [] };
      if (!await starteFisch()) { const r = await denke(fen, 5, 500), c = Math.abs(r.score) > 29000 ? Math.sign(r.score) * (MATT - (Schach.MATE - Math.abs(r.score))) : r.score; return { cp: c * t, zwei: null, v: [r.move], w: [] }; }
      return new Promise(ok => {
        const R = []; const fertig = () => R[0] ? { cp: R[0].cp, zwei: R[1] ? R[1].cp : null, v: R[0].v, w: R[1]?.v || [], tiefe: R[0].d } : null;
        auftrag = { ende: x => { auftrag = null; ok(x); }, zeile: l => {
          if (l.startsWith("bestmove")) return auftrag.ende(fertig()); const m = l.match(/^info depth (\d+) .*?multipv (\d+) score (cp|mate) (-?\d+)(?! \w*bound).*? pv (.+)$/); if (!m) return;
          const n = +m[4], c = m[3] === "cp" ? Math.max(-9000, Math.min(9000, n)) : n > 0 ? MATT - (2 * n - 1) : -MATT + -2 * n; R[m[2] - 1] = { d: +m[1], cp: c * t, v: m[5].trim().split(" ").slice(0, 9) }; if (zwischen && +m[1] > 9) zwischen(fertig());
        } };
        fisch.postMessage(`setoption name MultiPV value ${mehr}`); fisch.postMessage("position fen " + fen); fisch.postMessage("go nodes " + knoten);
      });
    };
    const r = warten.then(lauf); warten = r.catch(() => null); return r;
  }
  const halt = () => { if (auftrag && fisch) fisch.postMessage("stop"); };

  /* ---------- Partien ---------- */
  let P = [], geladen = "", buch = null, art = "rapid", viele = 12, ichName = "";
  const partien = () => { const E = Object.entries(alle()).filter(([k, v]) => k.startsWith("g-") && v.z).map(([, v]) => v), da = new Set(P.map(p => p.i)); return [...E.filter(p => !da.has(p.i)), ...P].sort((a, b) => (b.s || Date.parse(b.t) / 1000 || 0) - (a.s || Date.parse(a.t) / 1000 || 0)); };
  const rev = p => { const r = hole("r-" + p.i); return r.f === FASSUNG ? { e: r.e, s: r.s, v: r.v.split("|") } : null; };
  const datum = t => { const m = String(t).match(/^(\d{4})-(\d\d)-(\d\d)/); return m ? `${+m[3]}.${+m[2]}.${m[1]}` : ""; };
  const erg = p => p.r === 0 ? "½" : p.r === p.f ? "+" : "−", ergWort = p => p.r === 0 ? "Remis" : p.r === p.f ? "Gewonnen" : "Verloren";
  window.zeigAnalyse = () => {
    const L = partien().filter(p => art === "alle" || p.a === art || !p.a); for (const b of document.querySelectorAll("[data-art]")) b.setAttribute("aria-pressed", b.dataset.art === art);
    $("a-liste").innerHTML = L.slice(0, viele).map(p => { const weiss = p.f > 0, r = rev(p), n = p.z.split(" ").length, g = r ? Partie.genau(r, n)[weiss ? 0 : 1] : null;
      return `<button class="partie" data-g="${esc(p.i)}"><i class="${p.r === 0 ? "" : p.r === p.f ? "sieg" : "aus"}" role="img" aria-label="${ergWort(p)}">${erg(p)}</i>${fig(weiss ? "wk" : "bk")}<span><b>${esc(weiss ? p.b : p.w)}</b> ${(weiss ? p.be : p.we) || ""}<br><small>${datum(p.t)}, ${Math.ceil(n / 2)} Züge</small></span><em>${g !== null ? `${g.toFixed(1).replace(".", ",")} %` : "Analysieren"}</em></button>`; }).join("") || `<p>${geladen || "Die Partien werden geladen."}</p>`;
    $("a-mehr").hidden = L.length <= viele;
  };
  $("a-arten").onclick = e => { const b = e.target.closest("[data-art]"); if (b) { art = b.dataset.art; viele = 12; window.zeigAnalyse(); } };
  $("a-mehr").onclick = () => { viele += 20; window.zeigAnalyse(); };
  $("a-liste").onclick = e => { const b = e.target.closest("[data-g]"); if (b) oeffne(partien().find(p => p.i === b.dataset.g)); };
  $("a-form").onsubmit = e => {
    e.preventDefault(); const t = $("a-pgn").value.trim(), f = $("a-fehler"); f.textContent = ""; if (!t) { f.textContent = "Füg zuerst das PGN einer Partie ein."; return; }
    try { const p = Partie.lesePgn(t); p.f = p.b.toLowerCase() === ichName ? -1 : 1; if (![p.w, p.b].some(n => n.toLowerCase() === ichName)) p.fremd = 1; if (!p.t) p.s = Date.now() / 1000 | 0; const da = partien().find(x => x.i === p.i); if (!da) sichere("g-" + p.i, p); $("a-pgn").value = ""; oeffne(da || p); } catch (x) { f.textContent = x.message; }
  };

  /* ---------- Durchsicht ---------- */
  let S = null; // offene Partie: p, z, an, O (Zugarten), k (Halbzug), dran …
  const brett = new Brett($("r-brett"), m => ziehe(m)), marke = el(`<div class="marke" hidden></div>`); $("r-brett").append(marke);
  const stellung = k => { const p = new Pos(START); for (let i = 0; i < k; i++) p.make(p.find(S.z[i])); return p; };
  function kopfzeilen() {
    const p = S.p, oben = brett.weiss ? -1 : 1; const B = brett.pos.b, zahl = t => { const n = [0, 0, 0, 0, 0, 0, 0]; for (const x of B) if (x * t > 0) n[Math.abs(x)]++; return n; };
    const zeile = t => { const weiss = t > 0, soll = [0, 8, 2, 2, 2, 1, 1], g = zahl(-t), d = Partie.material(brett.pos) * t; let f = ""; for (const a of [1, 2, 3, 4, 5]) f += fig((weiss ? "b" : "w") + " pnbrqk"[a]).repeat(Math.max(0, soll[a] - g[a]));
      const U = p.u ? p.u.split(" ") : [], u = S.frei ? null : U[S.k - 1 - ((S.k - 1) % 2 === (weiss ? 0 : 1) ? 0 : 1)]; return `<b>${esc(weiss ? p.w : p.b)}</b> <span>${(weiss ? p.we : p.be) || ""}</span><span class="beute">${f}${d > 0 ? `+${d}` : ""}</span>${u ? `<time>${Math.floor(u / 60)}:${String(u % 60).padStart(2, "0")}</time>` : ""}`; };
    $("r-oben").innerHTML = zeile(oben); $("r-unten").innerHTML = zeile(-oben);
  }
  function balken(cp) { const w = Partie.chance(cp) * 100, b = $("r-balken"); b.firstElementChild.style.setProperty("--w", (Math.abs(cp) > MATT - 200 ? cp > 0 ? 100 : 0 : Math.max(4, Math.min(96, w))) + "%"); b.lastElementChild.textContent = Math.abs(cp) === MATT ? "" : cpText(cp).replace(/^[+-]/, "").replace(/,(\d)\d$/, ",$1"); b.lastElementChild.className = cp >= 0 ? "w" : "s"; b.classList.toggle("um", !brett.weiss); b.setAttribute("aria-label", "Bewertung " + cpText(cp)); }
  function setzeMarke(s, a) { marke.hidden = !a; $("r-brett").style.setProperty("--mk", a ? ARTEN[a][1] : "#f7ec59"); if (a) { const [x, y] = brett.xy(s); marke.innerHTML = zeichen(a); marke.style.left = Math.min(87.5, x * 12.5 + 8.3) + "%"; marke.style.top = Math.max(0, y * 12.5 - 3.6) + "%"; } }

  async function oeffne(p) {
    if (!p) return; halt(); const z = p.z.split(" "), nr = S = { p, z, k: 0, an: rev(p), O: null, art: "bericht" }; zeige("review"); $("review").className = "rv bericht"; brett.modus = "aus"; brett.dreh(p.f > 0); brett.setze(new Pos(START)); setzeMarke(0, null); balken(20); kopfzeilen();
    if (!nr.an) {
      $("review").className = "rv laedt";
      const T = $("r-tafel"); T.innerHTML = `<div class="laden"><h2>Partie wird analysiert</h2><p id="r-stand">Stockfish wird geladen.</p><div class="bar"><i id="r-lauf"></i></div></div>`; const an = { e: [], s: [], v: [] }, q = new Pos(START);
      for (let i = 0; i <= z.length; i++) {
        const r = await rechne(q.fen(), KNOTEN); if (S !== nr) return; if (!r) { T.innerHTML = `<div class="laden"><h2>Die Analyse wurde unterbrochen</h2><p>Die Engine hat nicht geantwortet.</p><button class="go" id="r-neu">Nochmal versuchen</button></div>`; $("r-neu").onclick = () => { startet = null; fisch = null; oeffne(p); }; return; }
        an.e.push(Math.round(r.cp)); an.s.push(r.zwei === null ? null : Math.round(r.zwei)); an.v.push(r.v.join(" ")); $("r-stand").textContent = i < z.length ? `Zug ${Math.floor(i / 2) + 1} von ${Math.ceil(z.length / 2)}${fisch ? "" : ", mit der einfachen Engine"}` : "Fertig"; $("r-lauf").style.width = i / z.length * 100 + "%"; balken(r.cp);
        if (i < z.length) { const m = q.find(z[i]); q.make(m); brett.spiele(brett.pos.find(z[i])); kopfzeilen(); }
      }
      nr.an = an; if (fisch) sichere("r-" + p.i, { f: FASSUNG, e: an.e, s: an.s, v: an.v.join("|") });
    }
    nr.O = Partie.ordne(z, nr.an, buch); bericht();
  }
  const NAME = ["Eröffnung", "Mittelspiel", "Endspiel"], note = g => g >= 90 ? "best" : g >= 80 ? "exzellent" : g >= 68 ? "gut" : g >= 55 ? "ungenau" : g >= 40 ? "fehler" : "patzer";
  // Grobe Schätzung: eigene Wertung plus Abweichung der Genauigkeit vom Üblichen auf diesem Niveau
  const spielstaerke = (g, elo) => elo ? Math.max(100, Math.round((elo + Math.max(-400, Math.min(400, (g - 68) * 22))) / 50) * 50) : null;
  function kurve(k) {
    const n = S.z.length, W = 600, H = 96, x = i => i / n * W, y = i => H - Partie.chance(S.an.e[i]) * H; let d = `M0 ${H}`; for (let i = 0; i <= n; i++) d += `L${x(i).toFixed(1)} ${y(i).toFixed(1)}`; d += `L${W} ${H}Z`;
    return `<svg class="kurve" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Verlauf der Bewertung"><rect width="${W}" height="${H}" fill="#403d39"/><path d="${d}" fill="#fff"/><path d="M0 ${H / 2}H${W}" stroke="#8b8987" vector-effect="non-scaling-stroke"/>${k === undefined ? "" : `<path d="M${x(k)} 0V${H}" stroke="#81b64c" stroke-width="2" vector-effect="non-scaling-stroke"/>`}</svg><div class="punkte">${S.O.map((o, i) => WICHTIG.includes(o.a) || i + 1 === k ? `<i style="left:${(i + 1) / n * 100}%;top:${y(i + 1) / H * 100}%;background:${ARTEN[o.a][1]}"></i>` : "").join("")}</div>`;
  }
  function kurveKlick(e) { const q = e.currentTarget.getBoundingClientRect(); geh(Math.max(1, Math.round((e.clientX - q.left) / q.width * S.z.length))); }
  function bericht() {
    halt(); stopp(); S.art = "bericht"; S.frei = null; S.retry = null; $("review").className = "rv bericht"; const { p, z, an, O } = S, g = Partie.genau(an, z.length), ph = Partie.phasen(z), f = x => x === null ? "–" : x.toFixed(1).replace(".", ","), ich = p.f > 0 ? 0 : 1;
    brett.modus = "aus"; brett.setze(stellung(z.length)); setzeMarke(0, null); balken(an.e[z.length]); kopfzeilen(); S.k = z.length;
    const zahl = (a, t) => O.filter(o => o.a === a && o.t === t).length, grob = zahl("patzer", p.f), gegner = zahl("patzer", -p.f), kipp = O.map((o, i) => [o.verlust, i]).filter(([, i]) => O[i].t === p.f).sort((a, b) => b[0] - a[0])[0];
    const wort = p.fremd ? `${p.r === 0 ? "Remis." : p.r > 0 ? "Weiß hat gewonnen." : "Schwarz hat gewonnen."} Grobe Fehler: Weiß ${zahl("patzer", 1)}, Schwarz ${zahl("patzer", -1)}.` : `${p.r === 0 ? "Remis." : p.r === p.f ? "Du hast gewonnen." : "Du hast verloren."} ${grob === 0 ? "Du hattest keinen groben Fehler" : grob === 1 ? "Du hattest einen groben Fehler" : `Du hattest ${grob} grobe Fehler`}, dein Gegner ${gegner === 0 ? "keinen" : gegner === 1 ? "einen" : gegner}.${kipp && kipp[0] >= .1 ? ` Am meisten gekostet hat dich ${Math.floor(kipp[1] / 2) + 1}${kipp[1] % 2 ? "..." : "."} ${O[kipp[1]].san}.` : ""}`;
    const er = O.filter(o => o.a === "buch").at(-1)?.name || O.map(o => o.name).filter(Boolean).at(-1), F = [0, 1, 2].map(k => [NAME[k], Partie.genau(an, z.length, i => ph[i] === k), [0, 1].map(s => ph.some((q, i) => q === k && i % 2 === s))]), st = [spielstaerke(g[0] ?? 0, p.we), spielstaerke(g[1] ?? 0, p.be)];
    $("r-tafel").innerHTML = `<div class="coach">${fig("wk", "trainer")}<div class="blase"><p>${esc(wort)}</p></div></div>
      <div class="kurvenbox" id="r-kurve">${kurve()}</div>
      <table class="bogen"><thead><tr><td></td><th>${esc(p.w)}</th><td></td><th>${esc(p.b)}</th></tr></thead><tbody>
      <tr class="genau"><th>Genauigkeit</th><td><b class="${ich ? "" : "ich"}">${f(g[0])}</b></td><td></td><td><b class="${ich ? "ich" : ""}">${f(g[1])}</b></td></tr>
      ${Object.keys(ARTEN).filter(a => a !== "einzig" || zahl(a, 1) + zahl(a, -1)).map(a => `<tr style="--c:${ARTEN[a][1]}"><th>${ARTEN[a][0]}</th><td>${zahl(a, 1)}</td><td>${zeichen(a)}</td><td>${zahl(a, -1)}</td></tr>`).join("")}
      ${st[0] && st[1] ? `<tr class="genau"><th>Spielstärke<br><small>grob geschätzt</small></th><td><b>${st[0]}</b></td><td></td><td><b>${st[1]}</b></td></tr>` : ""}
      ${F.filter(q => q[2][0] || q[2][1]).map(([n, q, da]) => `<tr><th>${n}</th><td>${da[0] ? zeichen(note(q[0])) : "–"}</td><td></td><td>${da[1] ? zeichen(note(q[1])) : "–"}</td></tr>`).join("")}</tbody></table>
      ${er ? `<p class="eroeff">${esc(er)}</p>` : ""}${p.c ? `<p class="eroeff">Chess.com hat ${f(p.c[0])} und ${f(p.c[1])} Genauigkeit angezeigt.</p>` : ""}`;
    $("r-kurve").onclick = kurveKlick; fuss([["Durchsicht starten", () => geh(1), "gruen"]]);
  }
  function fuss(K) { $("r-taten").replaceChildren(...K.map(([t, f, k]) => { const b = document.createElement("button"); b.textContent = t; b.className = k || ""; b.onclick = f; return b; })); }

  function geh(k) { // zeigt die Partie nach Halbzug k
    if (!S?.O) return; halt(); const z = S.z, alt = S.art === "schritt" && !S.frei && !S.retry ? S.k : -9; k = Math.max(0, Math.min(z.length, k)); S.art = "schritt"; S.frei = S.retry = null; $("review").className = "rv schritt";
    if (alt === k - 1) { brett.spiele(brett.pos.find(z[k - 1])); klang("zug"); } else brett.setze(stellung(k)); S.k = k; const o = S.O[k - 1], u = z[k - 1]; if (o) brett.marken({ last: [sq(u), sq(u.slice(2))] }); setzeMarke(o ? sq(u.slice(2)) : 0, o?.a); balken(S.an.e[k]); kopfzeilen(); brett.modus = "zug";
    const vorher = k ? (S.an.v[k - 1] || "").split(" ")[0] : "", w = o ? Partie.kommentar(S.p, k - 1, o, S.an, S.p.fremd ? 0 : S.p.f) : { kopf: "Grundstellung", text: "Geh mit den Pfeilen durch die Partie. Du kannst auf dem Brett auch eigene Züge ausprobieren." };
    if (o && o.a !== "best" && o.a !== "gross" && o.a !== "buch" && o.a !== "brillant" && vorher && vorher !== u) brett.marken({ last: brett.m.last, pfeil: SCHLECHT.includes(o.a) ? [[sq(vorher), sq(vorher.slice(2)), "#81b64c"]] : [] });
    schrittTafel(w.kopf, w.text, S.an.e[k], o?.a); zeilen([{ cp: S.an.e[k], v: (S.an.v[k] || "").split(" ").filter(Boolean) }]);
    const naechster = S.O.findIndex((q, i) => i >= k && WICHTIG.includes(q.a)), K = []; if (o && SCHLECHT.includes(o.a)) K.push(["Bester Zug", besterZug], ["Nochmal", nochmal]);
    K.push(k >= z.length ? ["Bericht", bericht, "gruen"] : ["Weiter", () => geh(naechster < 0 ? z.length : naechster + 1), "gruen"]); fuss(K); zugliste();
  }
  function schrittTafel(kopf, txt, cp, a) {
    const T = $("r-tafel"); if (!T.querySelector(".zuege")) { T.innerHTML = `<div class="coach">${fig("wk", "trainer")}<div class="blase" aria-live="polite"><h2></h2><p></p></div></div><div class="zeilen"></div><div class="zuege" tabindex="0" aria-label="Zugliste"></div><div class="kurvenbox"></div>`; T.querySelector(".zuege").onclick = e => { const b = e.target.closest("[data-k]"); if (b) { stopp(); geh(+b.dataset.k); } }; T.querySelector(".kurvenbox").onclick = kurveKlick; }
    T.querySelector("h2").innerHTML = `${a ? zeichen(a) : ""}<span style="${a ? `color:${ARTEN[a][1]}` : ""}">${esc(kopf)}</span>${cp === null ? "" : `<i class="${cp >= 0 ? "w" : "s"}">${Math.abs(cp) === MATT ? "Matt" : cpText(cp)}</i>`}`; T.querySelector(".blase p").textContent = txt; T.querySelector(".kurvenbox").innerHTML = kurve(S.k);
  }
  function zeilen(L) { const fen = brett.pos.fen(); $("r-tafel").querySelector(".zeilen").innerHTML = L.filter(r => r.v.length).map(r => `<p><i class="${r.cp >= 0 ? "w" : "s"}">${cpText(r.cp)}</i>${esc(Partie.san(fen, r.v))}</p>`).join(""); }
  function zugliste() {
    const Z = $("r-tafel").querySelector(".zuege"); let h = ""; S.O.forEach((o, i) => { if (!(i % 2)) h += `<span>${i / 2 + 1}.</span>`; h += `<button data-k="${i + 1}" class="${i + 1 === S.k ? "da" : ""}">${WICHTIG.includes(o.a) || o.a === "ungenau" ? zeichen(o.a) : ""}${o.san}</button>`; }); Z.innerHTML = h;
    const d = Z.querySelector(".da"); if (d) Z.scrollTo({ left: d.offsetLeft - Z.clientWidth / 2, top: d.offsetTop - Z.clientHeight / 2 });
  }
  async function besterZug() {
    stopp(); const k = S.k, nr = S, v = S.an.v[k - 1].split(" ").filter(Boolean); S.frei = []; brett.modus = "aus"; brett.setze(stellung(k - 1)); setzeMarke(0, null); balken(S.an.e[k - 1]); const s = brett.pos.san(brett.pos.find(v[0])), marker = S.frei; schrittTafel(`${s} war der beste Zug`, `So kann es weitergehen: ${Partie.san(brett.pos.fen(), v.slice(0, 6))}`, S.an.e[k - 1], "best"); zeilen([{ cp: S.an.e[k - 1], v }]); fuss([["Zurück zur Partie", () => geh(k), "gruen"]]);
    for (const [i, u] of v.slice(0, 5).entries()) { await new Promise(r => setTimeout(r, i ? 750 : 450)); if (S !== nr || S.frei !== marker) return; const m = brett.pos.find(u); if (!m) break; brett.spiele(m); klang("zug"); if (!i) setzeMarke(m.to, "best"); else setzeMarke(0, null); S.frei.push(u); kopfzeilen(); } if (S === nr && S.frei === marker) { S.basis = k - 1; brett.modus = "zug"; }
  }
  function nochmal() { stopp(); const k = S.k; S.frei = null; S.retry = k; const p = stellung(k - 1); brett.setze(p); const v = S.z[k - 2]; if (v) brett.marken({ last: [sq(v), sq(v.slice(2))] }); setzeMarke(0, null); balken(S.an.e[k - 1]); kopfzeilen(); schrittTafel("Finde einen besseren Zug", `${p.t > 0 ? "Weiß" : "Schwarz"} ist am Zug. In der Partie kam ${S.O[k - 1].san}.`, null); zeilen([]); brett.modus = "zug"; fuss([["Lösung", besterZug], ["Zurück zur Partie", () => geh(k), "gruen"]]); }
  async function ziehe(m) {
    const nr = S; stopp(); halt(); const u = brett.pos.uci(m);
    if (S.retry) {
      const k = S.retry, t = brett.pos.t, s = brett.pos.san(m); brett.modus = "aus"; brett.spiele(m); klang("zug"); let e; if (u === S.an.v[k - 1].split(" ")[0]) e = S.an.e[k - 1]; else { schrittTafel(s, "Stockfish prüft deinen Zug.", null); const r = await rechne(brett.pos.fen(), KNOTEN, 1); if (S !== nr || S.retry !== k || !r) return; e = r.cp; }
      const W = c => t > 0 ? Partie.chance(c) : 1 - Partie.chance(c), v = Math.max(0, W(S.an.e[k - 1]) - W(e)), a = u === S.an.v[k - 1].split(" ")[0] ? "best" : v < .02 ? "exzellent" : v < .05 ? "gut" : v < .1 ? "ungenau" : v < .2 ? "fehler" : "patzer", gut = v < .05; setzeMarke(m.to, a); balken(e); kopfzeilen(); klang(gut ? "gut" : "nein");
      schrittTafel(gut ? `Richtig, ${s}!` : `${s} ist noch nicht gut genug`, gut ? a === "best" ? "Genau diesen Zug hätte Stockfish gespielt." : "Das ist deutlich besser als der Zug aus der Partie." : "Schau, was dein Gegner danach schlagen kann, und versuch es noch einmal.", e, a); fuss(gut ? [["Zurück zur Partie", () => geh(k), "gruen"]] : [["Lösung", besterZug], ["Nochmal", () => { S.k = k; nochmal(); }, "gruen"]]); return;
    }
    if (!S.frei && u === S.z[S.k]) return geh(S.k + 1);
    if (!S.frei) { S.frei = []; S.basis = S.k; } S.frei.push(u); const s = brett.pos.san(m); brett.spiele(m); klang("zug"); setzeMarke(0, null); kopfzeilen(); eigene(s);
  }
  async function eigene(s) { // eigene Variante, wird live bewertet
    const nr = S, F = S.frei, n = F.length, gilt = () => S === nr && S.frei === F && F.length === n, b = S.basis, fen = brett.pos.fen(), ende = brett.pos.over(); brett.modus = "zug";
    schrittTafel(`Eigene Variante: ${s}`, ende ? ende === "matt" ? "Matt." : "Remis." : "Stockfish rechnet.", null); zeilen([]); fuss([["Zug zurück", () => { halt(); F.pop(); if (!F.length) return geh(b); const p = stellung(b); let l; for (const u of F) { const m = p.find(u); l = p.san(m); p.make(m); } brett.setze(p); const u = F.at(-1); brett.marken({ last: [sq(u), sq(u.slice(2))] }); setzeMarke(0, null); kopfzeilen(); eigene(l); }], ["Zurück zur Partie", () => geh(b), "gruen"]]); if (ende) return balken(ende === "matt" ? -brett.pos.t * MATT : 0);
    const zeig = r => { if (!r || !gilt()) return; balken(r.cp); schrittTafel(`Eigene Variante: ${s}`, `Beste Antwort: ${Partie.san(fen, r.v.slice(0, 1))}. Rechentiefe ${r.tiefe || 5}.`, r.cp); zeilen([{ cp: r.cp, v: r.v }, ...(r.zwei === null ? [] : [{ cp: r.zwei, v: r.w }])]); }; let letzte = 0; zeig(await rechne(fen, LIVE, 2, r => { if (Date.now() - letzte > 250) { letzte = Date.now(); zeig(r); } }));
  }

  /* ---------- Abspielen und Bedienung ---------- */
  let spielt = null; const PLAY = `<path d="M8 5l11 7-11 7z"/>`, PAUSE = `<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>`;
  function stopp() { clearInterval(spielt); spielt = null; $("r-play").firstElementChild.innerHTML = PLAY; $("r-play").setAttribute("aria-label", "Abspielen"); }
  $("r-play").onclick = () => { if (spielt) return stopp(); if (!S?.O) return; if (S.art === "bericht" || S.k >= S.z.length) geh(0); else if (S.frei || S.retry) geh(S.k); $("r-play").firstElementChild.innerHTML = PAUSE; $("r-play").setAttribute("aria-label", "Pause"); spielt = setInterval(() => { if (S?.O && S.k < S.z.length) geh(S.k + 1); else stopp(); }, 1300); };
  const taste = d => { if (!S?.O) return; stopp(); const jetzt = S.art === "bericht" ? (d < 0 ? S.z.length : 0) : S.frei ? S.basis : S.k; geh(d === -2 ? 0 : d === 2 ? S.z.length : S.frei ? jetzt : jetzt + d); };
  $("r-anf").onclick = () => taste(-2); $("r-vor").onclick = () => taste(-1); $("r-nach").onclick = () => taste(1); $("r-ende").onclick = () => taste(2);
  const zu = () => { stopp(); halt(); if (S?.O && S.art === "schritt") return bericht(); S = null; heim(); };
  $("r-zu").onclick = zu; $("r-dreh").onclick = () => { if (!S) return; const p = brett.pos, m = brett.m, o = S.art === "schritt" && !S.frei && !S.retry ? S.O[S.k - 1] : null; brett.dreh(!brett.weiss); brett.setze(p); brett.marken(m); if (o) setzeMarke(sq(S.z[S.k - 1].slice(2)), o.a); else setzeMarke(0, null); kopfzeilen(); $("r-balken").classList.toggle("um", !brett.weiss); };
  addEventListener("keydown", e => { if ($("review").hidden || !S?.O || e.target.closest("input,textarea")) return; const d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2 }[e.key]; if (d) { e.preventDefault(); taste(d); } else if (e.key === "Escape") zu(); });

  const lade = f => fetch(f).then(r => { if (!r.ok) throw r.status; return r.json(); });
  lade("partien.json").then(j => { P = j; const p = j[0]; ichName = p ? (p.f > 0 ? p.w : p.b).toLowerCase() : ""; }).catch(() => { geladen = "Deine Partien konnten nicht geladen werden. Du kannst eine Partie als PGN einfügen."; }).finally(() => window.zeigAnalyse());
  lade("buch.json").then(j => { buch = j; }).catch(() => { });
}
