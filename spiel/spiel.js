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
  /* g-… eingefügte Partie, r-… fertige Partieanalyse (analyse.js). Bereiche: o-… Eröffnung, s-… Endspiel, w-taktik Wertung, p-… Taktikkarten */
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
  const naechste = (v, ok) => { const b = ok ? Math.min(5, (v.b || 0) + 1) : 0; return { b, d: tag(ok ? TAGE[b] : 1), ok: (v.ok || 0) + (ok ? 1 : 0), no: (v.no || 0) + (ok ? 0 : 1) }; };
  const buche = (id, ok) => sichere(id, naechste(hole(id), ok));

  /* ---------- Ton ---------- */
  let ton = lies("zc-ton", true), ac = null;
  function klang(art) { if (!ton) return; try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); const T = { zug: [[220, 0, .05]], gut: [[523, 0, .12], [659, .1, .12], [784, .2, .2]], nein: [[196, 0, .16], [147, .14, .25]], sieg: [[523, 0, .14], [659, .13, .14], [784, .26, .14], [1047, .39, .4]] }[art]; for (const [f, t, d] of T) { const o = ac.createOscillator(), g = ac.createGain(); o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(.14, ac.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + t + d); o.connect(g).connect(ac.destination); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + d); } } catch { } }

  /* ---------- Engine im Hintergrund, notfalls in der Seite ---------- */
  let werker = null, nr = 0; const antwort = {};
  try { werker = new Worker("engine.js"); werker.onmessage = e => { antwort[e.data.id]?.(e.data); delete antwort[e.data.id]; }; werker.onerror = () => { werker = null; for (const k in antwort) antwort[k](null); }; } catch { werker = null; }
  async function denke(fen, depth, ms, seen) { let r = null; if (werker) r = await Promise.race([new Promise(ok => { const id = ++nr; antwort[id] = ok; werker.postMessage({ id, fen, depth, ms, seen }); }), warte(ms + 3000).then(() => null)]); if (!r) { await warte(30); r = Schach.search(new Pos(fen), depth, Math.min(ms, 700), seen); } return r; }

  let A = [], T = [], O = [], lauf = null, lfd = 0; const brett = new Brett($("brett"), m => lauf?.zug?.(m)), demo = new Brett($("demo"));
  const seite = t => t > 0 ? "Weiß" : "Schwarz";
  const zeige = id => { for (const k of ["start", "spiel", "ende", "review"]) $(k).hidden = k !== id; $("nav").hidden = id !== "start"; scrollTo(0, 0); };
  function tafel(meta, titel, text, knoepfe = [], art = "", chance = null) {
    $("meta").textContent = meta; $("titel").textContent = titel; $("titel").className = art; $("text").textContent = text;
    $("chance").hidden = chance === null; if (chance !== null) { $("chance").className = "chance " + art; $("cbar").style.width = chance + "%"; $("czahl").textContent = chance + " %"; }
    $("knoepfe").replaceChildren(...knoepfe.map(([t, f, k]) => { const b = document.createElement("button"); b.textContent = t; if (k) b.className = k; b.onclick = f; return b; }));
  }
  const wegBild = () => { const n = lauf.schritte; $("weg").innerHTML = Array.from({ length: n + 1 }, (_, i) => `<i class="${i === n ? "ziel" : ""}">${i === lauf.pos ? fig(i === n ? "wq" : "wp") : ""}</i>`).join(""); $("weg").setAttribute("aria-label", `${lauf.pos} von ${n} geschafft`); $("weg").hidden = !n; $("herz").innerHTML = lauf.leben === null ? "" : [0, 1, 2].map(i => HERZ(i < lauf.leben ? "" : "weg0")).join(""); $("herz").setAttribute("aria-label", lauf.leben === null ? "" : lauf.leben + " Leben"); };
  function folge(fen, ucis) { const p = new Pos(fen), o = []; for (const u of ucis) { const m = p.find(u); if (!m) break; o.push(p.san(m)); p.make(m); } return o.join(" "); }
  function beschreibe(p, m) { const s = p.san(m), w = seite(p.t); if (s.endsWith("#")) return `${w} setzt mit ${s} matt.`; if (m.cap) { const c = Math.abs(m.cap), a = { 1: "den Bauern", 2: "den Springer", 3: "den Läufer", 4: "den Turm", 5: "die Dame" }[c]; return `${w} spielt ${s} und schlägt ${a}.`; } return `${w} antwortet ${s}.`; }

  /* ---------- Übersicht mit fünf Bereichen ---------- */
  // Karteikarten: eigene Fehler k-, Varianten c-, Endgegner e- je ein Dokument; Taktik gebündelt in p-0 bis p-39
  const korb = i => "p-" + [...i].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 40, 7), karte = i => hole(korb(i))[i] || {};
  const bucheT = (i, ok) => sichere(korb(i), { [i]: naechste(karte(i), ok) });
  const faellig = pre => Object.entries(daten).filter(([k, v]) => k.startsWith(pre) && v.d && v.d <= tag());
  const wertung = () => ({ r: 1000, n: 0, ...hole("w-taktik") }), gewinn = () => A.filter(a => a.e);
  let reiter = "heute", offenE = null, offenM = null;
  const LADEN = "Die Aufgaben werden geladen.", reihe = (n, k, g, x = "") => `<${x ? "button" : "div"} class="reihe" ${x}><span>${esc(n)}</span><b>${k} von ${g}</b><div class="bar"><i style="width:${g ? k / g * 100 : 0}%"></i></div></${x ? "button" : "div"}>`;
  const sitzt = L => L.filter(l => (hole("c-" + l.id).b || 0) >= 3).length, wahl = (L, n) => tausche([...L]).slice(0, n);
  function zeigStart() {
    for (const b of document.querySelectorAll("nav button")) b.setAttribute("aria-current", b.dataset.t === reiter ? "page" : "false");
    for (const t of document.querySelectorAll("[data-tab]")) t.hidden = t.dataset.tab !== reiter;
    const x = punkte(), i = RAENGE.findLastIndex(r => x >= r[2]), [n, f, von] = RAENGE[i], next = RAENGE[i + 1];
    $("rangname").textContent = n; $("rangfig").setAttribute("href", "#w" + f); $("rangtext").textContent = next ? `${x} Punkte, ${next[0]} ab ${next[2]}` : `${x} Punkte, höchster Rang`; $("rangbar").style.width = (next ? (x - von) / (next[2] - von) * 100 : 100) + "%";
    let s = 0; for (let d = hole("t-" + tag()).xp ? 0 : -1; hole("t-" + tag(d)).xp; d--) s++; $("serie").textContent = s > 1 ? `${s} Tage in Folge` : s ? "Heute schon gespielt" : "Heute noch nicht gespielt";
    const w = faellig("k-").length + faellig("c-").length + T.filter(t => karte(t.i).d <= tag()).length; $("faellig").textContent = A.length ? w ? `${w} ${w === 1 ? "Aufgabe wartet" : "Aufgaben warten"} auf Wiederholung.` : "Zwei eigene Fehler, drei Taktikaufgaben und eine Eröffnungsvariante." : LADEN;
    const wt = (new Date().getDay() + 6) % 7; $("woche").innerHTML = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((t, k) => `<div class="${hole("t-" + tag(k - wt)).xp ? "an" : ""}">${fig("wp")}${t}</div>`).join("");
    $("ton").textContent = ton ? "Ton an" : "Ton aus";
    const a = A.length && waehleAufgaben(1)[0]; if (a) { const p = new Pos(a.f); demo.dreh(p.t > 0); demo.setze(p); }
    zeigTaktik(); zeigEroeffnung(); zeigEndspiel(); zeigFehler(); window.zeigAnalyse?.();
  }
  function zeigTaktik() {
    const w = wertung(), m = MOTIVE.find(q => q.id === offenM); $("t-liste").hidden = !!m; $("t-detail").hidden = !m;
    $("t-wert").textContent = w.n ? `Deine Taktikwertung: ${Math.round(w.r)}. Die Aufgaben passen sich daran an.` : "Hier steht das Motiv nicht dabei, genau wie in der Partie."; $("t-misch").disabled = !T.length;
    if (!m) { $("t-motive").innerHTML = MOTIVE.map(q => { const L = T.filter(t => t.t.includes(q.id)), k = L.filter(t => karte(t.i).b >= 1).length; return `<button class="modus klein" data-m="${q.id}">${fig("w" + q.f)}<h3>${q.name}</h3><span>${L.length ? `${k} von ${L.length} gelöst` : LADEN}</span></button>`; }).join(""); return; }
    const n = T.filter(t => t.t.includes(m.id)).length;
    $("t-detail").innerHTML = `<button class="plain zurueck" data-z="1">Alle Motive</button><div class="lehre"><h1>${m.name}</h1><p>${m.regel}</p><h3>So erkennst du es</h3><p>${m.sehen}</p><div class="knoepfe"><button id="t-bsp">Beispiel ansehen</button><button class="go" id="t-los">Sechs Aufgaben lösen</button></div></div>`;
    $("t-bsp").disabled = $("t-los").disabled = !n; $("t-bsp").onclick = () => beispiel(m); $("t-los").onclick = () => motivRunde(m);
  }
  function zeigEroeffnung() {
    const e = O.find(q => q.id === offenE); $("e-liste").hidden = !!e; $("e-detail").hidden = !e;
    if (!e) { for (const c of ["w", "b"]) $("e-" + c).innerHTML = O.filter(q => q.farbe === c).map(q => `<button class="modus" data-e="${q.id}">${fig(c + (c === "w" ? "p" : "p"))}<h3>${q.name}</h3><span>${q.kurz}<br><b>${q.tipp}</b>, ${sitzt(q.linien)} von ${q.linien.length} Varianten sitzen</span></button>`).join("") || `<p>${LADEN}</p>`; return; }
    const o = hole("o-" + e.id), gel = e.linien.filter(l => hole("c-" + l.id).d).length;
    $("e-detail").innerHTML = `<button class="plain zurueck" data-z="1">Alle Eröffnungen</button><div class="lehre"><h1>${e.name}</h1><p>Du spielst ${e.farbe === "w" ? "Weiß" : "Schwarz"}. ${e.kurz}</p><h3>Das Ziel</h3><p>${e.ziel}</p><h3>So erreichst du es</h3><ol>${e.plan.map(p => `<li>${p}</li>`).join("")}</ol></div>
      <div class="stufen">${[["Verstehen", "Fünf Stellungen mit Erklärung und eine Falle", o.v, "wk"], ["Üben", `${gel} von ${e.linien.length} Varianten gelernt, erst mit Pfeil, dann ohne`, gel === e.linien.length, "wn"], ["Fragen", o.q === undefined ? "Weißt du, warum du die Züge spielst?" : `Bestes Ergebnis: ${o.q} von ${e.fragen.length}`, o.q === e.fragen.length, "wb"], ["Spielen", "Spiel aus der Eröffnung heraus gegen die Engine", o.s, "wq"]].map(([t, x, ok, g], k) => `<button class="modus${ok ? " fertig" : ""}" data-s="${k}">${fig(g)}<h3>${t}${ok ? " ✓" : ""}</h3><span>${x}</span></button>`).join("")}</div>
      <h2>Varianten</h2><div>${e.linien.map(l => { const b = hole("c-" + l.id).b || 0; return `<button class="reihe" data-l="${l.id}"><span>${l.name}</span><b>${hole("c-" + l.id).d ? b >= 3 ? "sitzt" : "in Übung" : "neu"}</b><div class="bar"><i style="width:${Math.min(3, b) / 3 * 100}%"></i></div></button>`; }).join("")}</div>`;
    $("e-detail").onclick = ev => { const s = ev.target.closest("[data-s]"), l = ev.target.closest("[data-l]"); if (s) [verstehen, ueben, fragen, spielen][+s.dataset.s](e); if (l) ueben(e, e.linien.find(q => q.id === l.dataset.l)); };
  }
  function zeigEndspiel() { $("s-liste").innerHTML = ENDSPIELE.map(q => `<button class="modus${hole("s-" + q.id).ok ? " fertig" : ""}" data-p="${q.id}">${fig("w" + q.f)}<h3>${q.name}${hole("s-" + q.id).ok ? " ✓" : ""}</h3><span>${{ matt: "Setze matt", um: "Bring einen Bauern zur Dame", remis: "Halte Remis" }[q.ziel]}</span></button>`).join(""); }
  function zeigFehler() {
    const g = gewinn(), gw = g.filter(a => hole("e-" + a.n).ok).length; $("t-end").textContent = `Du stehst besser. Halte den Vorteil ${ZUEGE} Züge lang. ${gw} von ${g.length} geschafft.`; $("m-end").disabled = $("los").disabled = $("f-los").disabled = !A.length;
    $("arten").innerHTML = [...new Set(A.map(a => a.a))].map(a => { const L = A.filter(q => q.a === a); return [L.length, reihe(a, L.filter(q => (hole("k-" + q.n).b || 0) >= 3).length, L.length, `data-a="${esc(a)}"`)]; }).sort((p, q) => q[0] - p[0]).map(q => q[1]).join("") || `<p>${LADEN}</p>`;
  }
  function waehleAufgaben(n, art) {
    const Q = art ? A.filter(a => a.a === art) : A, alt = Q.filter(a => hole("k-" + a.n).d <= tag()).sort((a, b) => hole("k-" + a.n).d < hole("k-" + b.n).d ? -1 : 1).slice(0, Math.ceil(n * .7));
    const L = [...alt, ...Q.filter(a => !daten["k-" + a.n]).slice(0, n - alt.length)];
    if (L.length < n) L.push(...Q.filter(a => !L.includes(a)).sort((a, b) => (hole("k-" + a.n).b || 0) - (hole("k-" + b.n).b || 0)).slice(0, n - L.length)); return L;
  }
  function waehleTaktik(n, motiv) {
    const r = wertung().r - (motiv ? 60 : 0), Q = motiv ? T.filter(t => t.t.includes(motiv)) : T, alt = Q.filter(t => karte(t.i).d <= tag()).slice(0, Math.ceil(n / 2)), neu = Q.filter(t => !karte(t.i).d).sort((a, b) => Math.abs(a.r - r) - Math.abs(b.r - r)).slice(0, n * 5);
    const L = [...alt, ...wahl(neu, n - alt.length)]; if (L.length < n) L.push(...wahl(Q.filter(t => !L.includes(t)), n - L.length)); return L.sort((a, b) => a.r - b.r);
  }
  function neuerLauf(o) { lauf = { nr: ++lfd, xp: 0, pos: 0, leben: 3, schritte: 0, liste: [], i: 0, prot: [], ...o }; zeige("spiel"); wegBild(); return lauf; }
  const aktiv = l => lauf === l;
  function verliere() { if (lauf.leben) lauf.leben--; wegBild(); klang("nein"); navigator.vibrate?.(60); }
  function vor() { lauf.pos++; wegBild(); klang("gut"); }
  function starte(liste, nochmal) { if (!liste.length) return; neuerLauf({ liste, schritte: liste.length, nochmal }); naechstes(); }
  function naechstes() { const q = lauf.liste[lauf.i]; q.l ? variante() : q.t ? taktik() : aufgabe(); }
  function weiter() { lauf.i++; if (!lauf.leben || lauf.i >= lauf.liste.length) return schluss(); naechstes(); }

  /* ---------- Runden ---------- */
  const vonFehler = a => ({ a }), vonTaktik = (t, m) => ({ t, m });
  function heute() {
    const V = O.flatMap(e => e.linien.map(l => ({ e, l }))), ang = V.filter(v => hole("c-" + v.l.id).d), faell = ang.filter(v => hole("c-" + v.l.id).d <= tag()), beg = O.filter(e => hole("o-" + e.id).v || e.linien.some(l => hole("c-" + l.id).d));
    const v = faell[0] || beg.flatMap(e => e.linien.map(l => ({ e, l }))).find(q => !hole("c-" + q.l.id).d) || V.find(q => q.e.id === "italienisch") || ang[0], L = [...waehleAufgaben(2).map(vonFehler), ...(T.length ? waehleTaktik(3).map(t => vonTaktik(t)) : waehleAufgaben(5).slice(2).map(vonFehler))];
    if (v) L.push(...(hole("c-" + v.l.id).d ? [v] : [{ ...v, neu: true }, v])); starte(L, heute);
  }
  const fehlerRunde = art => starte(tausche(waehleAufgaben(6, art)).map(vonFehler), () => fehlerRunde(art));
  const mischRunde = () => starte(waehleTaktik(8).map(t => vonTaktik(t)), mischRunde), motivRunde = m => starte(waehleTaktik(6, m.id).map(t => vonTaktik(t, m)), () => motivRunde(m));

  /* ---------- Taktik ---------- */
  async function taktik() {
    const l = lauf, { t, m } = l.liste[l.i], Z = t.m.split(" "), P0 = new Pos(t.f), ich = -P0.t, meta = `${m ? m.name : "Taktik"}, du spielst ${seite(ich)}`; let i = 0, fehler = 0, last = []; l.zug = null; brett.modus = "aus"; brett.dreh(ich > 0); brett.setze(P0);
    tafel(meta, "Der Gegner zieht", ""); const gegner = async ms => { await warte(ms); if (!aktiv(l)) return; const x = brett.pos.find(Z[i++]); brett.spiele(x); last = [x.f, x.to]; klang("zug"); };
    const wert = ok => { if (fehler > 1 || (ok && fehler)) return; if (!m) { const w = wertung(), e = 1 / (1 + 10 ** ((t.r - w.r) / 400)); sichere("w-taktik", { r: Math.max(400, w.r + (w.n < 20 ? 40 : 20) * ((ok ? 1 : 0) - e)), n: w.n + 1 }); } bucheT(t.i, ok); };
    const ende = () => { wert(true); gib(fehler ? 4 : 10, { ta: 1 }); l.prot.push([m ? m.name : t.t.map(q => MOTIVE.find(x => x.id === q)?.name).filter(Boolean)[0] || "Taktik", !fehler]); vor(); const N = t.t.map(q => MOTIVE.find(x => x.id === q)).filter(Boolean); brett.marken({ good: brett.m.last }); tafel(meta, fehler ? "Gelöst" : "Richtig!", m ? m.regel : N.length ? `Motiv: ${N.map(q => q.name).join(", ")}. ${N[0].regel}` : "Sauber gerechnet.", [["Weiter", weiter, "go"]], "ok"); };
    const zeigen = async () => { l.zug = null; brett.modus = "aus"; const s = brett.pos.san(brett.pos.find(Z[i])); fehler = Math.max(fehler, 1); tafel(meta, `${s} ist die Lösung`, m ? m.sehen : "Schau dir an, was der Zug erzwingt. Die Aufgabe kommt morgen wieder."); while (i < Z.length) { await warte(650); if (!aktiv(l)) return; const x = brett.pos.find(Z[i++]); brett.spiele(x); klang("zug"); } l.prot.push([m ? m.name : "Taktik", false]); tafel(meta, `${s} war die Lösung`, m ? m.sehen : "Die Aufgabe kommt morgen wieder.", [[l.leben ? "Weiter" : "Zum Ergebnis", () => { if (l.leben) { lauf.pos++; wegBild(); } weiter(); }, "go"]]); };
    const frei = () => { const fen = brett.pos.fen(); brett.marken({ last }); tafel(meta, i > 1 ? "Richtig, wie geht es weiter?" : "Finde den besten Zug", m ? m.sehen : "Prüfe der Reihe nach: Schachs, Schlagzüge, Drohungen.", [["Tipp", () => { if (!fehler) { wert(false); fehler = 1; } brett.waehle(sq(Z[i])); $("text").textContent = "Diese Figur zieht."; }], ["Lösung zeigen", () => { if (!fehler) { wert(false); fehler = 1; } brett.setze(new Pos(fen)); zeigen(); }]]); brett.modus = "zug";
      l.zug = async x => {
        brett.modus = "aus"; const p = new Pos(fen), san = p.san(x), gut = p.uci(x) === Z[i]; brett.spiele(x); klang("zug");
        if (gut || brett.pos.over() === "matt") { i++; if (i >= Z.length || !gut) { await warte(200); return aktiv(l) && ende(); } await gegner(420); return aktiv(l) && frei(); }
        if (!fehler) { wert(false); } fehler++; verliere(); $("knoepfe").replaceChildren(); $("titel").textContent = `${san} löst es nicht`; $("titel").className = "nein"; $("text").textContent = "";
        const r = brett.pos.over() ? null : await denke(brett.pos.fen(), 4, 500); if (!aktiv(l)) return; let txt = ""; if (r?.move) { await warte(250); if (!aktiv(l)) return; const y = brett.pos.find(r.move); txt = beschreibe(brett.pos, y); brett.spiele(y); brett.marken({ bad: [y.f, y.to] }); klang("zug"); }
        tafel(meta, `${san} löst es nicht`, txt, [...(l.leben ? [["Nochmal", () => { brett.setze(new Pos(fen)); frei(); }, "go"]] : []), ["Lösung zeigen", () => { brett.setze(new Pos(fen)); zeigen(); }]], "nein");
      }; };
    await gegner(550); if (aktiv(l)) frei();
  }
  async function beispiel(m) {
    const t = T.filter(q => q.t.includes(m.id)).sort((a, b) => a.r - b.r)[0], l = neuerLauf({ leben: null }), Z = t.m.split(" "), ich = -new Pos(t.f).t, meta = `Beispiel: ${m.name}`; let i = 0; brett.modus = "aus"; brett.dreh(ich > 0); brett.setze(new Pos(t.f));
    const zieh = () => { const x = brett.pos.find(Z[i++]), s = brett.pos.san(x); brett.spiele(x); klang("zug"); return s; }; tafel(meta, m.name, m.regel); await warte(700); if (!aktiv(l)) return; zieh();
    const schritt = () => { if (i >= Z.length) return tafel(meta, "Jetzt du", m.sehen, [["Sechs Aufgaben lösen", () => motivRunde(m), "go"], ["Zurück", heim]]); const u = Z[i], s = brett.pos.san(brett.pos.find(u)); brett.marken({ last: brett.m.last, pfeil: [[sq(u), sq(u.slice(2)), GRUEN]] }); tafel(meta, `Der Zug ist ${s}`, m.regel, [["Zug zeigen", async () => { $("knoepfe").replaceChildren(); zieh(); if (i < Z.length) { await warte(800); if (!aktiv(l)) return; zieh(); } await warte(500); if (aktiv(l)) schritt(); }, "go"]]); }; schritt();
  }

  /* ---------- Runde mit eigenen Fehlstellungen ---------- */
  async function aufgabe() {
    const l = lauf, { a } = l.liste[l.i], p = new Pos(a.f), ich = p.t; l.fehler = 0; l.zug = null; brett.modus = "aus"; brett.dreh(ich > 0);
    const meta = `Aus deiner Partie, Zug ${a.z}, du spielst ${seite(ich)}`; tafel(meta, "Der Gegner zieht", "");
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
      const K = [["Weiter", weiter, "go"], ["Weiterspielen", () => { const q = new Pos(a.f); q.make(q.find(u)); const zur = lauf; endspiel({ fen: q.fen(), ich: p.t, ziel: "frei", zurueck: () => { lauf = zur; zeige("spiel"); weiter(); } }); }]];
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

  /* ---------- Eröffnungen ---------- */
  function verstehen(e) {
    const l = neuerLauf({ leben: null, schritte: e.schritte.length }), S = [...e.schritte, { ...e.falle, falle: true }]; let k = 0, lfdS = 0; brett.modus = "aus"; brett.dreh(e.farbe === "w"); brett.setze(new Pos(START)); let steht = [];
    const zeig = async () => {
      const s = S[k], Z = s.z.split(" "), nr = ++lfdS; lauf.pos = Math.min(k, l.schritte); wegBild(); tafel(s.falle ? `${e.name}, Vorsicht Falle` : `${e.name}, Schritt ${k + 1} von ${e.schritte.length}`, s.t, s.x, [...(k ? [["Zurück", () => { k--; zeig(); }]] : []), [k < S.length - 1 ? "Weiter" : "Fertig", () => { if (k < S.length - 1) { k++; zeig(); } else fertig(); }, "go"]]);
      let i = 0; while (i < steht.length && steht[i] === Z[i]) i++; if (i < steht.length) { brett.setze(new Pos(START)); i = 0; } steht = Z.slice(0, i); const lang = Z.length - i; for (; i < Z.length; i++) { await warte(s.falle ? 620 : lang > 4 ? 260 : 480); if (!aktiv(l) || nr !== lfdS) return; brett.spiele(brett.pos.find(Z[i])); steht = Z.slice(0, i + 1); klang("zug"); }
      if (s.pf) brett.marken({ last: brett.m.last, pfeil: s.pf.map(p => [sq(p), sq(p.slice(2)), BLAU]) });
    };
    const fertig = () => { if (!hole("o-" + e.id).v) gib(10); sichere("o-" + e.id, { v: 1 }); klang("gut"); tafel(e.name, "Du kennst jetzt den Plan", e.ziel, [["Varianten üben", () => ueben(e), "go"], ["Fragen beantworten", () => fragen(e)]], "ok"); }; zeig();
  }
  function ueben(e, nur) {
    const w = l => hole("c-" + l.id), due = e.linien.filter(l => w(l).d && w(l).d <= tag()), neu = e.linien.filter(l => !w(l).d), rest = tausche(e.linien.filter(l => w(l).d > tag()));
    const L = nur ? [nur] : [...due.slice(0, 2), ...neu.slice(0, 2), ...due.slice(2), ...rest].slice(0, 3); starte(L.flatMap(l => w(l).d ? [{ e, l }] : [{ e, l, neu: true }, { e, l }]), () => ueben(e, nur));
  }
  function fragen(e) {
    const l = neuerLauf({ leben: null, schritte: e.fragen.length }); let k = 0, ok = 0; brett.modus = "aus"; brett.dreh(e.farbe === "w"); const p = new Pos(START); for (const u of e.schritte[e.schritte.length - 1].z.split(" ")) p.make(p.find(u)); brett.setze(p);
    const frag = () => { if (k >= e.fragen.length) { sichere("o-" + e.id, { q: Math.max(ok, hole("o-" + e.id).q || 0) }); gib(ok * 4); klang(ok === k ? "sieg" : "gut"); return tafel(e.name, `${ok} von ${k} richtig`, ok === k ? "Du weißt, worum es in dieser Eröffnung geht." : "Schau dir unter Verstehen den Plan noch einmal an.", [["Spielen", () => spielen(e), "go"], ["Zurück", heim]], "ok"); }
      const [f, r, ...x] = e.fragen[k]; tafel(`${e.name}, Frage ${k + 1} von ${e.fragen.length}`, f, "", tausche([r, ...x]).map(a => [a, () => { const g = a === r; k++; if (g) { ok++; vor(); } else klang("nein"); tafel(e.name, g ? "Richtig" : "Nicht ganz", g ? `${r}.` : `Richtig ist: ${r}.`, [["Weiter", frag, "go"]], g ? "ok" : "nein"); }, "antwort"])); }; frag();
  }
  function spielen(e) { const l = e.linien[Math.random() * e.linien.length | 0], p = new Pos(START); for (const u of l.z.split(" ")) p.make(p.find(u)); sichere("o-" + e.id, { s: 1 }); endspiel({ fen: p.fen(), ich: e.farbe === "w" ? 1 : -1, ziel: "frei", titel: `${e.name}, ${l.name}`, text: `Dein Plan: ${e.plan.join(", ")}.`, zurueck: heim }); }
  async function variante() {
    const l = lauf, { e, l: v, neu } = l.liste[l.i], ich = e.farbe === "w" ? 1 : -1, Z = v.z.split(" "), meta = `${e.name}, ${v.name}`; let i = 0, fehler = 0; brett.dreh(ich > 0); brett.setze(new Pos(START)); brett.modus = "aus"; l.zug = null;
    tafel(meta, neu ? "Neue Variante" : "Jetzt ohne Hilfe", v.idee);
    const gegner = async () => { await warte(i < e.auto ? 260 : 450); if (!aktiv(l)) return; brett.spiele(brett.pos.find(Z[i++])); klang("zug"); };
    while (i < e.auto) { await gegner(); if (!aktiv(l)) return; } let wort = "";
    const dran = async () => {
      if (brett.pos.t !== ich) await gegner(); if (!aktiv(l)) return; const u = Z[i], s = brett.pos.san(brett.pos.find(u)), lm = brett.m.last || [], warum = v.w[i];
      if (neu) brett.marken({ last: lm, pfeil: [[sq(u), sq(u.slice(2)), BLAU]] }); tafel(meta, neu ? `Spiel ${s}` : "Dein Zug?", neu ? warum || v.idee : wort || v.idee); brett.modus = "zug";
      l.zug = async m => {
        if (brett.pos.uci(m) !== u) { if (!neu) { fehler++; if (l.leben) verliere(); } brett.ordne(); brett.marken({ last: lm, pfeil: [[sq(u), sq(u.slice(2)), BLAU]] }); tafel(meta, `Dein Plan ist ${s}`, `${warum || v.idee} Spiel den Zug mit dem Pfeil.`, [], neu ? "" : "nein"); return; }
        brett.modus = "aus"; brett.spiele(m); klang("zug"); wort = warum ? `${s}: ${warum}` : ""; i++;
        if (i < Z.length) return dran();
        if (!neu) { buche("c-" + v.id, !fehler); l.prot.push([v.name, !fehler]); } gib(neu ? 4 : fehler ? 4 : 12, neu ? {} : { c: 1 }); await warte(200); if (!aktiv(l)) return; vor();
        const fen = brett.pos.fen(); tafel(meta, neu ? "Gelernt" : fehler ? "Geschafft, aber mit Fehlern" : "Fehlerfrei", neu ? "Gleich kommt dieselbe Variante ohne Pfeile." : v.idee, [[l.leben ? "Weiter" : "Zum Ergebnis", weiter, "go"], ...(neu ? [] : [["Weiterspielen", () => { const zur = lauf; endspiel({ fen, ich, ziel: "frei", titel: e.name, text: `Dein Plan: ${e.plan.join(", ")}.`, zurueck: () => { lauf = zur; zeige("spiel"); weiter(); } }); }]])], "ok");
      };
    }; dran();
  }

  /* ---------- Endgegner: Vorteil gegen die Engine halten ---------- */
  function endgegner() { const g = gewinn(), L = g.filter(a => !hole("e-" + a.n).ok), a = (L.length ? L : tausche(g))[0]; if (!a) return; endspiel({ fen: a.f, ich: new Pos(a.f).t, a, ziel: "halten", id: "e-" + a.n, max: ZUEGE, zurueck: heim }); }
  // Ziele: halten (Vorteil), matt, um (Bauer umwandeln), remis, frei
  async function endspiel(o) {
    const frei = o.ziel === "frei", l = neuerLauf({ art: "end", leben: null, schritte: o.max <= 10 ? o.max : 0, zurueck: o.zurueck }), stapel = []; let gesehen = {}, zurueckFrei = true, n = 0; brett.dreh(o.ich > 0); brett.setze(new Pos(o.fen));
    const meta = o.titel ? `${o.titel}, du spielst ${seite(o.ich)}` : frei ? "Freies Spiel gegen die Engine" : `Endgegner, du spielst ${seite(o.ich)}`, key = () => brett.pos.fen().split(" ").slice(0, 4).join(" ");
    const fertig = (sieg, t, x) => { brett.modus = "aus"; l.zug = null; if (sieg !== null) klang(sieg ? "sieg" : "nein"); if (!frei && sieg !== null) { sichere(o.id, { [sieg ? "ok" : "no"]: (hole(o.id)[sieg ? "ok" : "no"] || 0) + 1 }); if (sieg) gib(30, { e: 1 }); }
      tafel(meta, t, sieg && !frei ? `${x} 30 Punkte für dich.`.trim() : x, frei ? [["Weiter", o.zurueck, "go"]] : [[sieg && o.a ? "Nächster Gegner" : "Nochmal", () => sieg && o.a ? endgegner() : endspiel(o), "go"], ["Zurück", heim]], sieg ? "ok" : sieg === false ? "nein" : ""); };
    const vorbei = () => { const e = brett.pos.over(); if (e === "matt") { const s = brett.pos.t !== o.ich; fertig(s, s ? "Matt, gewonnen!" : "Matt, verloren", s ? "Stark zu Ende gespielt." : "Schau vor jedem Zug, welche Schachs der Gegner hat."); return true; } if (e || gesehen[key()] >= 3) { fertig(frei ? null : o.ziel === "remis", o.ziel === "remis" ? "Remis gehalten!" : "Remis", o.ziel === "remis" ? "Genau das war das Ziel." : e === "patt" ? "Patt: Der Spieler am Zug kann nicht mehr ziehen." : "Der Vorteil ist weg."); return true; } return false; };
    const merk = () => { gesehen[key()] = (gesehen[key()] || 0) + 1; }, damen = t => brett.pos.b.includes(5 * t) || brett.pos.b.includes(4 * t);
    const dran = () => { const r = o.max - n; tafel(meta, frei ? "Dein Zug" : n ? `Noch ${r} ${r === 1 ? "Zug" : "Züge"}` : { halten: "Halte deinen Vorteil", matt: "Setze matt", um: "Bring einen Bauern zur Dame", remis: "Halte Remis" }[o.ziel], o.text || (frei ? "Spiel, so lange du willst." : "Tausche Figuren, wenn du vorne liegst, und lass nichts ungedeckt."), [...(stapel.length && zurueckFrei ? [["Zug zurück (1×)", () => { zurueckFrei = false; const z = stapel.pop(); gesehen = z.g; n--; if (l.schritte) l.pos--; brett.setze(new Pos(z.f)); wegBild(); dran(); }]] : []), ...(frei ? [["Wer steht besser?", async () => { brett.modus = "aus"; $("text").textContent = "Die Engine rechnet."; const w = await denke(brett.pos.fen(), 6, 1200); if (!aktiv(l)) return; const v = w.score; dran(); $("text").textContent = Math.abs(v) < 60 ? "Die Stellung ist ungefähr ausgeglichen." : `${v > 0 ? "Du stehst" : "Dein Gegner steht"} ${Math.abs(v) < 180 ? "etwas" : "klar"} besser.`; }]] : []), [frei ? "Beenden" : "Aufgeben", () => frei ? o.zurueck() : fertig(false, "Aufgegeben", "Versuch es gleich noch einmal.")]]); brett.modus = "zug"; };
    const antworte = async () => { brett.modus = "aus"; $("knoepfe").replaceChildren(); $("titel").textContent = "Der Gegner denkt nach"; const [r] = await Promise.all([denke(brett.pos.fen(), o.a || frei ? 3 : 7, 700, gesehen), warte(450)]); if (!aktiv(l)) return false; const x = brett.pos.find(r.move); brett.spiele(x); klang("zug"); merk(); if (x.pr && o.ziel === "remis") { fertig(false, "Der Bauer ist durch", o.text); return false; } return !vorbei(); };
    l.zug = async m => {
      stapel.push({ f: brett.pos.fen(), g: { ...gesehen } }); brett.spiele(m); klang("zug"); merk(); n++; if (l.schritte) { l.pos++; wegBild(); } if (vorbei() || !await antworte()) return;
      if (o.ziel === "um" && m.pr) return damen(o.ich) ? fertig(true, "Umgewandelt!", "Ab hier ist es gewonnen.") : fertig(false, "Die neue Dame ist weg", "Prüfe vor der Umwandlung, ob das Feld bewacht ist.");
      if (!frei && n >= o.max) { if (o.ziel === "remis") return fertig(true, "Remis gehalten!", "Der Gegner kommt nicht durch."); if (o.ziel !== "halten") return fertig(false, "Zu viele Züge", o.text);
        $("titel").textContent = "Die Stellung wird bewertet"; const r = await denke(brett.pos.fen(), 7, 1500); if (!aktiv(l)) return; const v = r.score * (brett.pos.t === o.ich ? 1 : -1); return v >= 200 ? fertig(true, "Vorteil gehalten!", "Nach zehn Zügen stehst du immer noch klar besser.") : fertig(false, "Vorteil verspielt", v > -100 ? "Du stehst nicht mehr klar besser. Such den Zug, an dem es gekippt ist." : "Jetzt steht der Gegner besser. Such den Zug, an dem es gekippt ist."); }
      dran();
    };
    if (brett.pos.t !== o.ich) { if (vorbei() || !await antworte()) return; } dran();
  }

  /* ---------- Ergebnis und Bedienung ---------- */
  function schluss() {
    const l = lauf, sieg = l.leben > 0, ok = l.prot.filter(p => p[1]).length; if (sieg) { gib(15, { r: 1 }); klang("sieg"); }
    $("ende").innerHTML = `${fig(sieg ? "wq" : "bp")}<h1>${sieg ? "Umgewandelt!" : "Bauer geschlagen"}</h1><p>${ok} von ${l.prot.length} im ersten Versuch, ${l.xp} Punkte.</p><ul>${l.prot.map(([s, r]) => `<li><b>${esc(s)}</b><span>${r ? "im ersten Versuch" : "kommt morgen wieder"}</span></li>`).join("")}</ul><div class="knoepfe"><button class="go" id="e1">Noch eine Runde</button><button id="e2">Zurück</button></div>`;
    lauf = null; zeige("ende"); $("e1").onclick = l.nochmal; $("e2").onclick = heim;
  }
  function heim() { lauf = null; brett.modus = "aus"; zeige("start"); zeigStart(); }
  function wechsle(t) { reiter = t; offenE = offenM = null; heim(); }
  $("los").onclick = heute; $("t-misch").onclick = mischRunde; $("f-los").onclick = () => fehlerRunde(); $("m-end").onclick = endgegner; $("raus").onclick = () => lauf?.zurueck && lauf.zurueck !== heim ? lauf.zurueck() : heim();
  $("nav").onclick = e => { const b = e.target.closest("button"); if (b) wechsle(b.dataset.t); };
  $("start").addEventListener("click", e => { const d = e.target.closest("[data-m],[data-e],[data-p],[data-a],[data-z]")?.dataset; if (!d) return; if (d.z) { offenE = offenM = null; heim(); } else if (d.m) { offenM = d.m; heim(); } else if (d.e) { offenE = d.e; heim(); } else if (d.a) fehlerRunde(d.a); else if (d.p) { const q = ENDSPIELE.find(x => x.id === d.p); endspiel({ fen: q.fen, ich: new Pos(q.fen).t, ziel: q.ziel, max: q.max, id: "s-" + q.id, titel: q.name, text: q.text, zurueck: heim }); } });
  $("ton").onclick = () => { ton = !ton; merke("zc-ton", ton); $("ton").textContent = ton ? "Ton an" : "Ton aus"; klang("zug"); };
  window.Kern = { $, hole, sichere, alle: () => daten, klang, fig, esc, zeige, heim, denke, tag };
  demo.dreh(true); demo.setze(new Pos(START)); zeigStart(); verbinde().catch(() => meldung("Dein Fortschritt liegt nur auf diesem Gerät."));
  const lade = (f, tu) => fetch(f).then(r => { if (!r.ok) throw r.status; return r.json(); }).then(j => { tu(j); if (!$("start").hidden) zeigStart(); }).catch(() => meldung("Ein Teil der Aufgaben konnte nicht geladen werden. Lade die Seite neu."));
  lade("aufgaben.json", j => { A = j; }); lade("eroeffnungen.json", j => { O = j; }); lade("taktik.json", j => { T = j; });
}
