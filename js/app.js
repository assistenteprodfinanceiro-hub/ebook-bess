/* ==========================================================================
   E-book BESS · Amara Net Zero Brasil
   app.js — renderização por idioma, navegação, busca, gráficos e interações.
   Todo o texto vem de js/content-{pt,es,en}.js (mesma estrutura nos três idiomas).
   ========================================================================== */
(function () {
  "use strict";

  const D = window.BESS, CFG = window.BESS_CONFIG || {}, DIMS = window.BESS_DIMS || {};
  const LANGS = ["pt", "es", "en"];
  const CH = ["indice", "sobre", "intro", "comp", "mercado", "tarifas", "aplic", "param", "rede", "portfolio"];
  const FONT_STEPS = [87.5, 100, 112.5, 125, 137.5];
  const params = new URLSearchParams(location.search);
  const PRINT = params.get("print") === "1";

  const qs = (s, r = document) => r.querySelector(s);
  const qsa = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* sem armazenamento */ } }
  };
  const get = (o, path) => path.split(".").reduce((a, k) => (a == null ? a : a[k]), o);

  let lang = "pt", L = D.pt, fontIdx = 1;
  const state = { comp: -1, price: 14, ts: "A", ps: "A", zg: 0, cr: 2, hp: 0, scen: "", mapView: "chart", query: "" };

  /* ---------- helpers de marcação ---------- */
  const nf = (n, o) => Number(n).toLocaleString(L.locale, o);
  function img(name, alt, cls, extra) {
    const d = DIMS[name] || [];
    return `<img src="img/${name}.webp" alt="${esc(alt || "")}"${d[0] ? ` width="${d[0]}" height="${d[1]}"` : ""} ${PRINT ? 'loading="eager"' : 'loading="lazy"'} decoding="async"${cls ? ` class="${cls}"` : ""}${extra || ""}>`;
  }
  const paras = (arr, cls) => arr.map((p) => `<p${cls ? ` class="${cls}"` : ""}>${esc(p)}</p>`).join("");
  const sec = (id, title, body, cls) => `<section class="sec${cls ? " " + cls : ""}" id="${id}">${title ? `<h3>${esc(title)}</h3>` : ""}${body}</section>`;
  const stat = (v, l, cls) => `<div class="stat${cls ? " " + cls : ""}"><b data-s>${esc(v)}</b><span data-s>${esc(l)}</span></div>`;
  const stats = (arr, hi) => `<div class="stats${arr.length === 6 ? " six" : ""}">${arr.map((s, i) => stat(s[0], s[1], hi === i ? "o" : "")).join("")}</div>`;
  const fmtTpl = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k]);
  const hh = (h) => String(h).padStart(2, "0") + ":00";

  /* ---------- capítulos ---------- */
  function head(id, n, c) {
    return `<header class="ch-head"><div class="ch-num">${n ? esc(L.ui.chapter) + " " + String(n).padStart(2, "0") : esc(L.ui.start)}</div>` +
      `<h2 class="ch-title" id="t-${id}" tabindex="-1">${esc(c.title)}</h2><p class="ch-sum">${esc(c.sum)}</p></header>`;
  }
  function pager(i) {
    const prev = CH[i - 1], next = CH[i + 1];
    const t = (id) => (id === "indice" ? L.idx.title : L[id].title);
    return `<nav class="pager no-print" aria-label="${esc(L.ui.contents)}">` +
      (prev ? `<a class="pg prev" href="#c-${prev}" rel="prev"><small>${esc(L.ui.prev)}</small><span>${esc(t(prev))}</span></a>` : "<span></span>") +
      (next ? `<a class="pg next" href="#c-${next}" rel="next"><small>${esc(L.ui.next)}</small><span>${esc(t(next))}</span></a>` : "<span></span>") + `</nav>`;
  }

  const INDEX_ANCHORS = [
    ["s-mvv", "s-nac", "s-int"],
    ["s-what", "i-c1", "i-c2", "i-c3"],
    ["k1", "k2", "k3", "k4", "k5", "k6"],
    ["s-world", "s-br"],
    ["s-groups", "s-hp", "s-a4v", "s-a4a", "s-econ"],
    ["s-ts", "s-ps", "s-bk", "s-og", "s-zg", "s-cc"],
    ["p-soc", "p-dod", "p-soh", "p-bol", "p-eol", "p-cyc", "s-crate", "s-rte"],
    ["c-rede", "s-pillars"],
    ["c-portfolio"]
  ];

  function bIndice() {
    const c = L.idx;
    return `<p class="lead">${esc(c.lead)}</p><div class="cards idx">` + c.items.map((it, i) =>
      `<article class="card"><h4><a href="#c-${CH[i + 1]}"><span class="idx-n">${String(i + 1).padStart(2, "0")}</span> ${esc(it.t)}</a></h4>` +
      `<ul class="list">${it.s.map((s, j) => `<li><a href="#${INDEX_ANCHORS[i][j]}">${esc(s)}</a></li>`).join("")}</ul></article>`).join("") + `</div>`;
  }

  function bSobre() {
    const c = L.sobre;
    const axes = c.axes.map((a) => `<article class="card"><h4>${esc(a.t)}</h4><p>${esc(a.d)}</p>${a.tags.length ? `<div class="tags">${a.tags.map((t) => `<span data-s>${esc(t)}</span>`).join("")}</div>` : ""}</article>`).join("");
    const photos = ["sobre-solar", "sobre-rede", "sobre-logistica"].map((n, i) => img(n, c.photoAlts[i])).join("");
    const vals = ["criatividade", "ambiente", "empatia", "agilidade", "equipe", "integridade", "fiabilidade"].map((k, i) =>
      `<div class="val">${img("val-" + k, "")}<b data-s>${esc(c.values[i])}</b></div>`).join("");
    const sites = ["cd-feira", "cd-cajamar", "cd-mipibu", "esc-salvador", "esc-recife", "esc-barueri"].map((n, i) =>
      `<figure class="site">${img(n, c.siteAlts[i])}<figcaption>${esc(c.sites[i])}</figcaption></figure>`).join("");
    return `<p class="lead">${esc(c.lead)}</p><div class="cards">${axes}</div><div class="strip">${photos}</div>` +
      sec("s-mvv", c.mvvT, `<p>${esc(c.mvvP)}</p>
        <div class="two"><blockquote class="quote"><b>${esc(c.mission.k)}</b><span data-s>“${esc(c.mission.q.replace(/\.$/, ""))}”.</span><small data-s>${esc(c.mission.a)}</small></blockquote>
        <blockquote class="quote"><b>${esc(c.vision.k)}</b><span data-s>“${esc(c.vision.q.replace(/\.$/, ""))}”.</span><small data-s>${esc(c.vision.a)}</small></blockquote></div>
        <p>${esc(c.valuesP)}</p><div class="cards-icon">${vals}</div>`) +
      sec("s-nac", c.natT, paras(c.natP) + stats(c.natStats, 1) + `<div class="sites">${sites}</div>`) +
      sec("s-int", c.intT, `<p>${esc(c.intP)}</p>` + stats(c.intStats, 0) + `<figure class="fig">${img("mapa-presenca", c.mapAlt)}</figure>`);
  }

  function bIntro() {
    const c = L.intro;
    const photos = ["intro-campo", "intro-confiab", "intro-custos"];
    const cards = c.cards.map((k, i) =>
      `<article class="media${i % 2 ? " flip" : ""}" id="i-c${i + 1}" data-sub><div class="m-txt"><h4>${esc(k.t)}</h4><p>${esc(k.d)}</p>${k.ex ? `<p class="ex">${esc(k.ex)}</p>` : ""}</div><div class="m-img">${img(photos[i], c.photoAlts[i])}</div></article>`).join("");
    return `<p class="lead">${esc(c.lead)}</p>` + sec("s-what", c.whatT, paras(c.what)) + `<div class="sec">${cards}</div>`;
  }

  const HS = [
    { top: 38, h: 35, label: "1", items: [0] },
    { top: 78, h: 11, label: "2/4", items: [1, 3] },
    { top: 9, h: 14, label: "3", items: [2] },
    { top: 25, h: 11, label: "5", items: [4] },
    { top: 93, h: 6, label: "6", items: [5] }
  ];
  function bComp() {
    const c = L.comp;
    const labelFor = (i) => ["1", "2", "3", "4", "5", "6"][i];
    const items = c.items.map((it, i) =>
      `<button type="button" class="comp-btn" id="k${i + 1}" data-comp="${i}" aria-pressed="false"><span class="no">${labelFor(i)}</span><span class="tx"><b data-s>${esc(it.t)}</b><span data-s>${esc(it.d)}</span></span></button>`).join("");
    const hs = HS.map((h, k) => `<button type="button" class="hs" data-hs="${k}" style="top:${h.top}%;height:${h.h}%" aria-pressed="false" aria-label="${esc(h.items.map((i) => c.items[i].t).join(" / "))}"><b>${h.label}</b></button>`).join("");
    return `<p class="lead">${esc(c.lead)}</p><p class="cap no-print">${esc(L.ui.hotspotHint)}</p><div class="rackbox"><div class="rack">${img("rack", c.rackAlt)}${hs}</div><div class="comp-list">${items}</div></div>`;
  }

  /* --- Mercado --- */
  const PRICE_YEARS = [2010, 2011, 2012, 2013, 2014, 2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024];
  const PRICE_VALS = [1100, 925, 725, 690, 590, 350, 295, 230, 180, 150, 140, 130, 150, 140, 115];
  const BARS = [216, 82, 8, 6, 4, 2, 2, 1, 1, 1, 1];
  const PINS = [[75.3, 53.6, 0], [20.9, 50.9, 1], [45.8, 41.3, 2], [84.3, 81.2, 3], [27.2, 85.3, 4], [49.9, 50.9, 5], [44.4, 43.2, 6], [59.4, 57.8, 7], [53.5, 82.5, 8], [82.5, 50.9, 9], [35.8, 76, 10]];

  function priceChart() {
    const W = 720, H = 340, ml = 56, mr = 18, mt = 14, mb = 44, n = PRICE_YEARS.length;
    const x = (i) => ml + (i * (W - ml - mr)) / (n - 1), y = (v) => mt + (H - mt - mb) * (1 - v / 1200);
    let g = "";
    for (let v = 0; v <= 1200; v += 200) g += `<line class="grid" x1="${ml}" x2="${W - mr}" y1="${y(v)}" y2="${y(v)}"/><text x="${ml - 8}" y="${y(v) + 4}" text-anchor="end">${nf(v)}</text>`;
    PRICE_YEARS.forEach((yr, i) => { g += `<text x="${x(i)}" y="${H - 18}" text-anchor="middle">${yr}</text>`; });
    const pts = PRICE_VALS.map((v, i) => `${x(i)},${y(v)}`).join(" ");
    const area = `M${x(0)},${y(0)} L${pts.split(" ").join(" L")} L${x(n - 1)},${y(0)} Z`;
    const dots = PRICE_VALS.map((v, i) => `<circle class="pt${i === state.price ? " sel" : ""}" data-i="${i}" cx="${x(i)}" cy="${y(v)}" r="5" tabindex="0" role="button" aria-label="${PRICE_YEARS[i]}: ${nf(v)} ${esc(L.mercado.unit)}"/>`).join("");
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="group" aria-label="${esc(L.mercado.chartAlt)}" style="min-width:560px"><defs><linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#76BC21" stop-opacity=".35"/><stop offset="1" stop-color="#C1D116" stop-opacity="0"/></linearGradient></defs>${g}<line class="axis" x1="${ml}" x2="${W - mr}" y1="${y(0)}" y2="${y(0)}"/><path class="area" d="${area}"/><polyline class="line" points="${pts}"/>${dots}</svg>`;
  }
  function priceReadout() {
    const v = PRICE_VALS[state.price], yr = PRICE_YEARS[state.price];
    return `<b>${yr}</b><span>${state.price === 14 ? "" : "≈ "}US$ ${nf(v)}/kWh</span>` + (state.price === 0 ? "" : `<span>${PRICE_YEARS[0]} → ${yr}: −${nf(Math.round((1 - v / PRICE_VALS[0]) * 100))}%</span>`);
  }

  function barsView() {
    const c = L.mercado, max = BARS[0];
    return `<div class="bars">${c.countries.map((n, i) => {
      const w = (BARS[i] / max) * 100, out = w < 88;
      return `<button type="button" class="bar-row${i === 10 ? " br" : ""}" data-bar="${i}" aria-label="${esc(n)}: ${BARS[i]} GWh"><span data-s>${esc(n)}</span><span class="tr"><span class="fill" data-w="${w}" style="--w:${w}%"></span><span class="v${out ? " out" : ""}" style="${out ? `left:calc(${w}% + 8px)` : ""}">${BARS[i]} GWh</span></span></button>`;
    }).join("")}</div>`;
  }
  function mapView() {
    const c = L.mercado;
    return `<div class="mapbox">${img("mapa-mundo-gwh", c.mapAlt)}${PINS.map(([px, py, i]) =>
      `<button type="button" class="pin${i === 10 ? " br" : ""}" style="left:${px}%;top:${py}%" aria-label="${esc(c.countries[i])}: ${BARS[i]} GWh"><span class="pn">${esc(c.countries[i])}</span><span class="lb">${BARS[i]}</span><svg viewBox="0 0 22 30" aria-hidden="true"><path d="M11 29C4 19 1 14 1 10a10 10 0 0 1 20 0c0 4-3 9-10 19z"/></svg></button>`).join("")}</div><p class="cap">GWh · 2024</p>`;
  }

  function bMercado() {
    const c = L.mercado, u = L.ui;
    const price = `<div class="widget" id="w-price"><div class="w-head"><h4 data-s>${esc(c.chartT)}</h4></div><div class="w-body"><div class="readout" id="price-read" aria-live="polite">${priceReadout()}</div><div class="chart-scroll" id="price-chart">${priceChart()}</div></div><p class="w-note"><span data-s>${esc(c.chartNote)}</span> ${esc(u.tapNote)}</p></div>`;
    const world = `<div class="widget" id="w-world"><div class="w-head"><h4 data-s>${esc(c.barsT)}</h4><div class="seg" role="group" aria-label="${esc(u.chart)} / ${esc(u.map)}"><button type="button" data-mapview="chart" aria-pressed="true">${esc(u.chart)}</button><button type="button" data-mapview="map" aria-pressed="false">${esc(u.map)}</button></div></div><div class="w-body" id="world-body">${barsView()}</div><p class="w-note">${esc(c.srcLabel)}: <a href="https://elements.visualcapitalist.com/top-20-countries-by-battery-storage-capacity/" target="_blank" rel="noopener">elements.visualcapitalist.com/top-20-countries-by-battery-storage-capacity</a></p></div>`;
    const factors = c.factors.map((f, i) => `<article class="factor">${img(["op-descarb", "op-custos", "op-geracao", "op-inovacao", "op-tarifas", "op-ponta"][i], c.factorAlts[i])}<div><h4 data-s>${esc(f.t)}</h4><p data-s>${esc(f.d)}</p></div></article>`).join("");
    return `<p class="lead">${esc(c.lead)}</p><p>${esc(c.p1)}</p>${price}<p>${esc(c.p2)}</p><figure class="fig">${img("mercado-bess", "")}</figure>` +
      sec("s-world", c.worldT, paras(c.world) + stats(c.worldStats, 1) + world) +
      sec("s-br", c.brT, paras(c.br) + stats(c.brStats, 0) + `<figure class="fig narrow">${img("mapa-brasil", c.brMapAlt)}<figcaption>${esc(c.illus)}</figcaption></figure><p>${esc(c.factorsP)}</p><div class="factors">${factors}</div>`);
  }

  /* --- Tarifas --- */
  function tbl(cap, sub, rows) {
    const u = L.ui;
    return `<div class="tblwrap"><table class="t"><caption>${esc(cap)}<small>${esc(sub)}</small></caption><thead><tr><th scope="col">${esc(L.tarifas.colSub)}</th><th scope="col">${esc(L.tarifas.colDesc)}</th></tr></thead><tbody>${rows.map((r) => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td></tr>`).join("")}</tbody></table></div>`;
  }
  function hpStrip() {
    const c = L.tarifas, start = state.hp === 0 ? 18 : 17;
    let cells = "";
    for (let h = 0; h < 24; h++) cells += `<div class="${h >= start && h < start + 3 ? "on" : ""}"><span>${h}</span></div>`;
    return `<div class="hpstrip" role="img" aria-label="${esc(c.hpLegendHP)}: ${esc(c.hpOpt[state.hp])}">${cells}</div>`;
  }
  function bTarifas() {
    const c = L.tarifas, u = L.ui;
    const a4 = `<div class="cards"><article class="card" id="s-a4v" data-sub><h4>${esc(c.verde.t)}</h4><p>${esc(c.verde.d)}</p></article><article class="card o" id="s-a4a" data-sub><h4>${esc(c.azul.t)}</h4><p>${esc(c.azul.d)}</p></article></div>`;
    const cmp = `<div class="tblwrap"><table class="t"><thead><tr><th scope="col"><span class="sr-only">${esc(c.cmpK[0])} / ${esc(c.cmpK[1])}</span></th><th scope="col">${esc(c.verde.t)}</th><th scope="col">${esc(c.azul.t)}</th></tr></thead><tbody>${c.cmpK.map((k, i) => `<tr><td>${esc(k)}</td><td>${esc(c.cmpV[i][0])}</td><td>${esc(c.cmpV[i][1])}</td></tr>`).join("")}</tbody></table></div>`;
    return `<p class="lead">${esc(c.lead)}</p>` +
      sec("s-groups", c.groupsT, `<div class="two">${tbl(c.tA, c.tAd, c.rowsA)}${tbl(c.tB, c.tBd, c.rowsB)}</div>`) +
      sec("s-hp", c.hpT, `<p>${esc(c.hpP)}</p><div class="cards"><article class="card o"><h4>${esc(c.hp.t)}</h4><p>${esc(c.hp.d)}</p></article><article class="card"><h4>${esc(c.hfp.t)}</h4><p>${esc(c.hfp.d)}</p></article></div>` +
        `<div class="widget" id="w-hp"><div class="w-head"><h4>${esc(c.hpCtl)}</h4><div class="seg" role="group" aria-label="${esc(c.hpCtl)}">${c.hpOpt.map((o, i) => `<button type="button" data-hp="${i}" aria-pressed="${i === state.hp}">${esc(o)}</button>`).join("")}</div></div><div class="w-body"><div id="hp-strip">${hpStrip()}</div><div class="hpkey"><span><i style="background:var(--orange)"></i>${esc(c.hpLegendHP)}</span><span><i style="background:#cfe6bb"></i>${esc(c.hpLegendHFP)}</span></div></div><p class="w-note">${esc(c.hpNote)}</p></div>`) +
      sec("s-a4", "", `<p>${esc(c.a4P)}</p>${a4}${cmp}<figure class="fig narrow">${img("a4verde", c.verdeAlt)}</figure>`) +
      sec("s-econ", c.econT, `<div class="two econ"><div><p>${esc(c.econP)}</p><p><strong>${esc(c.econR)}</strong></p><ul class="list">${c.econItems.map((i) => `<li>${esc(i)}</li>`).join("")}</ul><p class="callout">${esc(c.econEnd)}</p></div><figure class="fig mapfig">${img("mapa-tarifa", c.mapAlt)}<div class="maplegend">${img("legenda-hp-hfp", c.legendAlt)}<span>${esc(c.mapCap)}</span></div></figure></div>`);
  }

  /* --- Aplicações --- */
  const TS_PROFILE = [14, 14, 14, 14, 14, 14, 16, 22, 30, 36, 42, 46, 48, 50, 52, 54, 58, 70, 78, 74, 46, 32, 22, 16];
  const TS_CHARGE = [0, 0, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  function tsChart() {
    const c = L.aplic, W = 720, H = 300, x0 = 44, bw = 20, gap = 8, base = 250, k = 1.9;
    let bars = "", lab = "";
    TS_PROFILE.forEach((v, i) => {
      const x = x0 + i * (bw + gap), peak = i >= 18 && i <= 20, h = v * k;
      bars += `<g class="hr${peak ? " pk" : ""}${TS_CHARGE[i] ? " ch" : ""}"><rect class="base" x="${x}" y="${base - h}" width="${bw}" height="${h}" rx="2"/>` +
        (peak ? `<rect class="ghost" x="${x}" y="${base - h}" width="${bw}" height="${h}" rx="2"/>` : "") +
        (TS_CHARGE[i] ? `<rect class="chg" x="${x}" y="${base - h - 34}" width="${bw}" height="34" rx="2"/>` : "") + `</g>`;
      if (i % 3 === 0) lab += `<text x="${x + bw / 2}" y="${base + 18}" text-anchor="middle">${hh(i)}</text>`;
    });
    const px0 = x0 + 18 * (bw + gap) - 3, pw = 3 * (bw + gap);
    return `<svg class="chart ts" data-mode="${state.ts}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.tsT)}" style="min-width:560px">
      <rect class="pkband" x="${px0}" y="20" width="${pw}" height="${base - 20}" rx="4"/>
      <text class="pk-l" x="${px0 + pw / 2}" y="14" text-anchor="middle">${esc(c.tsPeak)} · $$$</text>
      <line class="axis" x1="${x0 - 6}" x2="${W - 14}" y1="${base}" y2="${base}"/>${bars}${lab}
      <g class="lg-ch"><text x="${x0 + 2 * (bw + gap)}" y="64" >${esc(c.tsCharge)}</text></g>
      <g class="lg-dis"><text x="${px0 + pw / 2}" y="40" text-anchor="middle">${esc(c.tsDischarge)}</text></g>
      <text x="${x0 - 6}" y="${base + 38}" class="mut">${esc(c.tsOff)}</text></svg>`;
  }
  const PS_DEMAND = [30, 28, 27, 27, 28, 32, 40, 52, 66, 74, 80, 104, 118, 100, 78, 74, 70, 66, 60, 52, 44, 38, 34, 31];
  const PS_LIMIT = 86;
  function psChart() {
    const c = L.aplic, W = 720, H = 280, x0 = 44, x1 = 700, base = 240, top = 30, k = 1.45;
    const X = (i) => x0 + (i * (x1 - x0)) / 23, Y = (v) => base - v * k;
    const pts = PS_DEMAND.map((v, i) => [X(i), Y(v)]);
    const line = (p) => p.map((q, i) => (i ? "L" : "M") + q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" ");
    const cap = PS_DEMAND.map((v, i) => [X(i), Y(Math.min(v, PS_LIMIT))]);
    const over = [];
    PS_DEMAND.forEach((v, i) => { if (v > PS_LIMIT) over.push(i); });
    const a = over[0] - 1, b = over[over.length - 1] + 1;
    let poly = "";
    for (let i = a; i <= b; i++) poly += (poly ? " L" : "M") + X(i).toFixed(1) + "," + Y(Math.max(PS_DEMAND[i], PS_LIMIT)).toFixed(1);
    for (let i = b; i >= a; i--) poly += " L" + X(i).toFixed(1) + "," + Y(PS_LIMIT).toFixed(1);
    poly += " Z";
    let lab = "";
    for (let i = 0; i < 24; i += 3) lab += `<text x="${X(i)}" y="${base + 18}" text-anchor="middle">${hh(i)}</text>`;
    return `<svg class="chart ps" data-mode="${state.ps}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.psT)}" style="min-width:560px">
      <line class="axis" x1="${x0}" x2="${x1}" y1="${base}" y2="${base}"/>${lab}
      <line class="limit" x1="${x0}" x2="${x1}" y1="${Y(PS_LIMIT)}" y2="${Y(PS_LIMIT)}"/><text class="lim-l" x="${x1}" y="${Y(PS_LIMIT) - 6}" text-anchor="end">${esc(c.psContract)}</text>
      <path class="dem-a" d="${line(pts)}"/><path class="dem-b" d="${line(cap)}"/><path class="bess-fill" d="${poly}"/>
      <text class="bess-l" x="${X(12)}" y="${Y(PS_DEMAND[12]) - 8}" text-anchor="middle">${esc(c.psBESS)}</text>
      <text class="max-l" x="${X(12)}" y="${Y(PS_DEMAND[12]) - 8}" text-anchor="middle">${esc(c.psMax)}</text></svg>`;
  }
  function zgChart() {
    const c = L.aplic.zgLabels, W = 720, H = 280, x0 = 44, x1 = 700, base = 240, k = 1;
    const X = (h) => x0 + (h * (x1 - x0)) / 24, Y = (v) => base - v;
    const gen = (h) => (h <= 6 || h >= 18 ? 0 : 150 * Math.sin((Math.PI * (h - 6)) / 12));
    const LOAD = 78, step = 0.25, hs = []; for (let h = 5.5; h <= 18.5; h += step) hs.push(h);
    const path = (f, clip) => hs.map((h, i) => (i ? "L" : "M") + X(h).toFixed(1) + "," + Y(clip ? Math.min(f(h), clip) : f(h)).toFixed(1)).join(" ");
    const full = path(gen) + ` L${X(18.5)},${Y(0)} L${X(5.5)},${Y(0)} Z`;
    const clip = path(gen, LOAD) + ` L${X(18.5)},${Y(0)} L${X(5.5)},${Y(0)} Z`;
    const sur = hs.filter((h) => gen(h) > LOAD);
    const sp = sur.map((h, i) => (i ? "L" : "M") + X(h).toFixed(1) + "," + Y(gen(h)).toFixed(1)).join(" ") + " " + sur.slice().reverse().map((h) => "L" + X(h).toFixed(1) + "," + Y(LOAD).toFixed(1)).join(" ") + " Z";
    let lab = ""; for (let i = 0; i < 24; i += 3) lab += `<text x="${X(i)}" y="${base + 18}" text-anchor="middle">${hh(i)}</text>`;
    const cx = X(12);
    return `<svg class="chart zg" data-st="${state.zg}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(L.aplic.zgT)}" style="min-width:560px">
      <line class="axis" x1="${x0}" x2="${x1}" y1="${base}" y2="${base}"/>${lab}
      <path class="gen g0" d="${full}"/><path class="gen g1" d="${clip}"/><path class="gen g2" d="${clip}"/>
      <path class="sur s0" d="${sp}"/><path class="sur s1" d="${sp}"/><path class="sur s2" d="${sp}"/>
      <line class="load" x1="${x0}" x2="${x1}" y1="${Y(LOAD)}" y2="${Y(LOAD)}"/>
      <text class="mut" x="${x1}" y="${Y(LOAD) + 16}" text-anchor="end">${esc(c.load)}</text>
      <text class="mut" x="${X(5.6)}" y="${Y(14)}" text-anchor="end">${esc(c.gen)}</text>
      <text class="t-sur t0" x="${cx}" y="${Y(150) - 12}" text-anchor="middle">${esc(c.surplus)} · ${esc(c.blocked)} ✕</text>
      <text class="t-sur t1" x="${cx}" y="${Y(150) - 12}" text-anchor="middle">${esc(c.surplus)} · ${esc(c.blocked)} ✕</text>
      <text class="t-sur t2" x="${cx}" y="${Y(150) - 12}" text-anchor="middle">${esc(c.stored)} → ${esc(c.bat)}</text></svg>`;
  }

  function ccCards() {
    const c = L.aplic, sel = state.scen;
    return c.clients.map((cl) => {
      const on = sel && cl.s.indexOf(sel) > -1, dim = sel && !on;
      const items = cl.s.map((k) => `<li class="${k === sel ? "m" : ""}" data-s>${esc(c.scenarios[k])}</li>`).concat((cl.extra || []).map((e) => `<li data-s>${esc(e)}</li>`)).join("");
      return `<article class="sc${dim ? " dim" : ""}${on ? " hit" : ""}">${img("cli-" + { agro: "agro", ind: "industria", mob: "mobilidade", util: "utilities" }[cl.k], c.clientAlts[cl.k])}<div class="b"><h4 data-s>${esc(cl.t)}</h4><ul>${items}</ul></div></article>`;
    }).join("");
  }
  function ccChips() {
    const c = L.aplic, keys = Object.keys(c.scenarios);
    return `<button type="button" class="fchip" data-scen="" aria-pressed="${state.scen === ""}">${esc(L.ui.showAll)}</button>` + keys.map((k) => `<button type="button" class="fchip" data-scen="${k}" aria-pressed="${state.scen === k}">${esc(c.scenarios[k])}</button>`).join("");
  }
  const seg = (items, attr, cur, label) => `<div class="seg" role="group" aria-label="${esc(label)}">${items.map(([k, t]) => `<button type="button" ${attr}="${k}" aria-pressed="${k === cur}">${esc(t)}</button>`).join("")}</div>`;

  function bAplic() {
    const c = L.aplic, u = L.ui;
    const mains = c.mains.map((m, i) => `<a class="chip i" href="#${["s-ts", "s-ps", "s-og", "s-bk", "s-zg"][i]}">${esc(m)}</a>`).join("");
    const tsW = `<div class="widget" id="w-ts"><div class="w-head"><h4>${esc(u.loadChart)}</h4>${seg([["A", c.tsToggleA], ["B", c.tsToggleB]], "data-ts", state.ts, c.tsT)}</div><div class="w-body"><div class="chart-scroll" id="ts-chart">${tsChart()}</div><ul class="caps"><li id="ts-capA" class="${state.ts === "A" ? "on" : ""}">${esc(c.tsCapA)}</li><li id="ts-capB" class="${state.ts === "B" ? "on" : ""}">${esc(c.tsCapB)}</li></ul></div><p class="w-note">${esc(u.schematic)}</p></div>`;
    const tsSteps = `<div class="tri">${c.tsSteps.map((s, i) => `<div class="${i === 2 ? "o" : ""}"><span data-s>${esc(s[0])}</span> <span data-s>${esc(s[1])}</span></div>`).join("")}</div>`;
    const psW = `<div class="widget" id="w-ps"><div class="w-head"><h4>${esc(u.loadChart)}</h4>${seg([["A", c.psToggleA], ["B", c.psToggleB]], "data-ps", state.ps, c.psT)}</div><div class="w-body"><div class="chart-scroll" id="ps-chart">${psChart()}</div><ul class="caps"><li id="ps-capA" class="${state.ps === "A" ? "on" : ""}">${esc(c.psCapA)}</li><li id="ps-capB" class="${state.ps === "B" ? "on" : ""}">${esc(c.psCapB)}</li></ul></div><p class="w-note">${esc(u.schematic)}</p></div>`;
    const psSteps = `<div class="cards">${c.psSteps.map((s) => `<article class="card"><p data-s>${esc(s[0])}</p></article>`).join("")}</div>`;
    const zgSteps = c.zgTabs.map((t, i) => `<button type="button" class="zg-step${i === state.zg ? " on" : ""}" data-zg="${i}" aria-pressed="${i === state.zg}"><b data-s>${esc(t)}</b><span data-s>${esc(c.zgText[i])}</span></button>`).join("");
    const zgW = `<div class="widget" id="w-zg"><div class="w-head"><h4>${esc(u.loadChart)}</h4></div><div class="w-body"><div class="zg-steps">${zgSteps}</div><div class="chart-scroll" id="zg-chart">${zgChart()}</div></div><p class="w-note">${esc(u.schematic)}</p></div>`;
    return `<p class="lead">${esc(c.lead)}</p>${paras(c.intro)}<h4 class="plain">${esc(c.mainT)}</h4><div class="chips">${mains}</div><figure class="fig">${img("tipos-campo", c.photoAlt)}</figure>` +
      sec("s-ts", c.tsT, paras(c.ts) + stats(c.tsStats, 0) + tsW + tsSteps) +
      sec("s-ps", c.psT, paras(c.ps) + psW + psSteps) +
      sec("s-bk", c.bkT, paras(c.bk) + `<div class="tri">${c.bkPoints.map((p, i) => `<div class="${i === 2 ? "o" : ""}" data-s>${esc(p)}</div>`).join("")}</div>`) +
      sec("s-og", c.ogT, `<div class="two og"><div>${paras(c.og)}<h4>${esc(c.ogGainsT)}</h4><ul class="list">${c.ogGains.map((g) => `<li>${esc(g)}</li>`).join("")}</ul><p>${esc(c.ogAgro)}</p></div><figure class="fig">${img("offgrid", c.ogAlt)}</figure></div>`) +
      sec("s-zg", c.zgT, `<p>${esc(c.zgP)}</p>${zgW}`) +
      sec("s-cc", c.ccT, `<p>${esc(c.ccP)}</p><div class="fchips" id="cc-chips" role="group" aria-label="${esc(u.filterBy)}">${ccChips()}</div><div class="seg-cards" id="cc-cards">${ccCards()}</div>`);
  }

  /* --- Parâmetros --- */
  const CR = [[0.25, 4], [0.5, 2], [1, 1], [2, 0.5], [4, 0.25]];
  const crRate = (r) => nf(r, { maximumFractionDigits: 2 }) + " C";
  const crTime = (d) => (d >= 1 ? nf(d) + " " + L.ui.hours : nf(d * 60) + " " + L.ui.min);
  function crChart() {
    const c = L.param, W = 640, H = 320, ml = 56, mr = 40, mt = 16, mb = 52;
    const X = (h) => ml + (h / 4) * (W - ml - mr), Y = (p) => mt + (H - mt - mb) * (1 - p / 100);
    let g = "";
    for (let p = 0; p <= 100; p += 20) g += `<line class="grid" x1="${ml}" x2="${W - mr}" y1="${Y(p)}" y2="${Y(p)}"/><text x="${ml - 8}" y="${Y(p) + 4}" text-anchor="end">${p}%</text>`;
    for (let h = 0; h <= 4; h++) g += `<text x="${X(h)}" y="${H - 28}" text-anchor="middle">${h} ${esc(L.ui.hours)}</text>`;
    const ls = CR.map(([r, d], i) => `<line class="cr${i === state.cr ? " sel" : ""}" x1="${X(0)}" y1="${Y(100)}" x2="${X(d)}" y2="${Y(0)}"/><text class="cr-l${i === state.cr ? " sel" : ""}" x="${X(d)}" y="${Y(0) - 8}" text-anchor="middle">${crRate(r)}</text>`).join("");
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.crT)}" style="min-width:480px">${g}<line class="axis" x1="${ml}" x2="${W - mr}" y1="${Y(0)}" y2="${Y(0)}"/>${ls}<text x="${(ml + W - mr) / 2}" y="${H - 6}" text-anchor="middle">${esc(c.crAxisX)}</text></svg>`;
  }
  function crRead() {
    const [r, d] = CR[state.cr];
    return `<b>${crRate(r)}</b><span>${esc(L.param.crFull)} ${crTime(d)}</span>`;
  }
  const frac = (n, d) => `<span class="frac"><span>${esc(n)}</span><span>${esc(d)}</span></span>`;
  function bParam() {
    const c = L.param, u = L.ui;
    const ids = ["p-soc", "p-dod", "p-soh", "p-bol", "p-eol", "p-cyc"];
    const defs = c.defs.map((d, i) => `<article class="def" id="${ids[i]}"><h4><span data-s>${esc(d.t)}</span>${d.e ? ` <em data-s>(${esc(d.e)})</em>` : ""}</h4><p data-s>${esc(d.d)}</p></article>`).join("");
    const cr = `<div class="formula" role="math" aria-label="${esc(c.crFormulaL)} = ${esc(c.crFormulaN)} / ${esc(c.crFormulaD)}"><span>${esc(c.crFormulaL)} =</span>${frac(c.crFormulaN, c.crFormulaD)}</div>
      <div class="widget" id="w-cr"><div class="w-head"><h4>${esc(c.crPick)}</h4>${seg(CR.map((r, i) => [i, crRate(r[0]) + " (" + crTime(r[1]) + ")"]), "data-cr", state.cr, c.crPick)}</div><div class="w-body"><div class="readout" id="cr-read" aria-live="polite">${crRead()}</div><div class="chart-scroll" id="cr-chart">${crChart()}</div></div><p class="w-note">${esc(c.crEx)}</p></div>`;
    const rte = `<div class="formula" role="math"><span>${esc(c.rteL)} =</span><span class="par">(</span>${frac(c.rteN, c.rteD)}<span class="par">)</span><span>× 100</span></div>
      <div class="widget" id="w-rte"><div class="w-head"><h4>${esc(c.rteL)}</h4></div><div class="w-body"><div class="calc"><div><label for="rte-c">${esc(u.calcCharged)}</label><input id="rte-c" inputmode="decimal" autocomplete="off"></div><div><label for="rte-d">${esc(u.calcDischarged)}</label><input id="rte-d" inputmode="decimal" autocomplete="off"></div><div><label>${esc(u.calcResult)}</label><div class="out" id="rte-out" aria-live="polite">${esc(u.calcEmpty)}</div></div></div></div><p class="w-note">${esc(u.calcNote)}</p></div>`;
    return `<p class="lead">${esc(c.lead)}</p>${paras(c.p)}<div class="defs">${defs}</div>` +
      sec("s-crate", c.crT, `<p>${esc(c.crP)}</p>${cr}`) + sec("s-rte", c.rteT, `<p>${esc(c.rteP)}</p>${rte}`);
  }

  function bRede() {
    const c = L.rede;
    return `<p class="lead">${esc(c.lead)}</p><div class="two rede"><div>${paras(c.p)}</div><figure class="fig">${img("rede-bess", c.netAlt)}</figure></div>` +
      sec("s-pillars", c.pillarsT, `<div class="pillars">${c.pillars.map((p) => `<article class="pillar"><h4 data-s>${esc(p.t)}</h4><p data-s>${esc(p.d)}</p></article>`).join("")}</div>`);
  }
  function bPortfolio() {
    const c = L.portfolio, u = L.ui;
    const qr = (key, name, alt) => `<div class="qr">${img(name, alt)}<p>${esc(u.scan)} <a href="#" data-link="${key}">${esc(u.clickHere)}</a></p></div>`;
    return `<p class="lead">${esc(c.lead)}</p><div class="qrs"><div>${qr("portfolio", "qr-portfolio", c.qrPortAlt)}</div></div>` +
      sec("s-contact", c.contactT, `<p>${esc(c.contactP)}</p><div class="qrs"><div>${qr("whatsapp", "qr-contato", c.qrContAlt)}</div></div>`) + `<p class="closing">${esc(c.closing)}</p>`;
  }
  const BUILD = { indice: bIndice, sobre: bSobre, intro: bIntro, comp: bComp, mercado: bMercado, tarifas: bTarifas, aplic: bAplic, param: bParam, rede: bRede, portfolio: bPortfolio };
  const titleOf = (id) => (id === "indice" ? L.idx.title : L[id].title);
  const sumOf = (id) => (id === "indice" ? L.idx.sum : L[id].sum);

  /* ---------- render geral ---------- */
  function renderHero() {
    const h = L.hero;
    qs("#hero").innerHTML = `<div class="wrap-w"><div class="hero-copy"><span class="tag">${esc(h.tag)}</span><h1><span>${esc(h.t1)}</span><span>${esc(h.t2)}</span><span class="u">${esc(h.t3)}</span></h1><p class="sub">${esc(h.sub)}</p>` +
      `<div class="cta"><a class="btn pri" href="#c-indice">${esc(h.cta1)}</a><a class="btn" href="pdf/ebook-bess-${lang}.pdf" download data-pdf>${esc(h.cta2)}</a></div>` +
      `<div class="tiles">${h.tiles.map((t) => `<div class="tile"><b>${esc(t.v)}</b><span>${esc(t.l)}</span></div>`).join("")}</div></div>` +
      `<div class="hero-art">${img("cover-bg", "", "", ' fetchpriority="high"')}<div class="stamp">${esc(h.stamp)}</div></div></div>`;
  }
  function renderChapters() {
    qs("#chapters").innerHTML = CH.map((id, i) => `<section class="chapter" id="c-${id}" data-ch="${id}" aria-labelledby="t-${id}"><div class="wrap">${head(id, i, i === 0 ? { title: L.idx.title, sum: L.idx.sum } : L[id])}${BUILD[id]()}${pager(i)}</div></section>`).join("");
    qs("#foot").innerHTML = `<div class="wrap-w"><div>${img("logo", "Amara Net Zero")}</div><div><a href="https://${L.ui.site}" target="_blank" rel="noopener">${esc(L.ui.site)}</a><br><small>${esc(L.portfolio.closing)}</small></div></div>`;
  }
  function renderSide() {
    qs("#toc").innerHTML = CH.map((id, i) => {
      const chEl = qs("#c-" + id);
      const subs = qsa(".sec[id] > h3, [data-sub]", chEl).map((el) => {
        const t = el.matches("h3") ? el.textContent : (qs("h4", el) || {}).textContent;
        const sid = el.matches("h3") ? el.parentElement.id : el.id;
        return `<li><a href="#${sid}" data-sub-link>${esc(t)}</a></li>`;
      }).join("");
      return `<li data-toc="${id}"><a class="toc-item" href="#c-${id}"><span class="t"><span class="n">${i ? String(i).padStart(2, "0") : "◦"}</span><span>${esc(titleOf(id))}</span></span><span class="s">${esc(sumOf(id))}</span><span class="toc-bar" aria-hidden="true"><i></i></span></a>${subs ? `<ul class="subs">${subs}</ul>` : ""}</li>`;
    }).join("");
  }
  function applyI18n() {
    const u = L.ui;
    document.documentElement.lang = L.htmlLang;
    document.title = L.meta.title;
    qs('meta[name="description"]').setAttribute("content", L.meta.desc);
    qsa("[data-i18n]").forEach((el) => { const v = get(L, el.dataset.i18n); if (v != null) el.textContent = v; });
    qsa("[data-i18n-attr]").forEach((el) => el.dataset.i18nAttr.split(";").forEach((p) => { const [a, k] = p.split(":"); const v = get(L, k); if (v != null) el.setAttribute(a, v); }));
    qsa("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
    qsa("[data-pdf]").forEach((a) => { a.href = `pdf/ebook-bess-${lang}.pdf`; a.setAttribute("download", `ebook-bess-${lang}.pdf`); });
    qsa("a.btn-pdf").forEach((a) => a.setAttribute("title", u.pdfTitle));
    qs("#menuBtn").setAttribute("aria-label", document.body.classList.contains("side-closed") ? u.menuOpen : u.menuClose);
  }

  /* ---------- progresso, menu ativo ---------- */
  let ticking = false, spy = [], subSpy = [], lastActive = "";
  function collectSpy() {
    spy = qsa(".chapter").map((el) => ({ id: el.dataset.ch, el, li: qs(`[data-toc="${el.dataset.ch}"]`) }));
    subSpy = qsa("#toc [data-sub-link]").map((a) => ({ a, el: qs(a.getAttribute("href")) })).filter((s) => s.el);
  }
  function onScroll() {
    ticking = false;
    const doc = document.documentElement, max = doc.scrollHeight - innerHeight, y = scrollY;
    qs("#progress").style.width = (max > 0 ? Math.min(100, (y / max) * 100) : 0) + "%";
    qs("#progressBar").setAttribute("aria-valuenow", String(Math.round(max > 0 ? (y / max) * 100 : 0)));
    qs("#topBtn").classList.toggle("show", y > innerHeight * 0.8);
    let active = "";
    const line = innerHeight * 0.32;
    spy.forEach((s) => {
      const r = s.el.getBoundingClientRect();
      if (r.top <= line && r.bottom > line) active = s.id;
      const p = Math.max(0, Math.min(1, (line - r.top) / Math.max(1, r.height)));
      const bar = qs(".toc-bar i", s.li); if (bar) bar.style.width = (r.bottom <= line ? 100 : p * 100) + "%";
    });
    if (active !== lastActive) {
      lastActive = active;
      spy.forEach((s) => { const on = s.id === active; s.li.classList.toggle("open", on); const a = qs(".toc-item", s.li); a.classList.toggle("active", on); if (on) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
      const li = qs(`[data-toc="${active}"]`); if (li && !PRINT && !document.body.classList.contains("side-closed")) li.scrollIntoView({ block: "nearest" });
    }
    let cur = null;
    subSpy.forEach((s) => { if (s.el.getBoundingClientRect().top <= innerHeight * 0.36) cur = s; });
    subSpy.forEach((s) => s.a.classList.toggle("active", s === cur));
  }
  const requestTick = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };

  /* ---------- barras animadas ---------- */
  let io;
  function observeBars() {
    if (io) io.disconnect();
    const fills = qsa(".bar-row .fill");
    if (PRINT || !("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) { fills.forEach((f) => (f.style.width = f.dataset.w + "%")); return; }
    io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { qsa(".fill", e.target).forEach((f) => (f.style.width = f.dataset.w + "%")); io.unobserve(e.target); } }), { threshold: 0.2 });
    qsa(".bars").forEach((b) => io.observe(b));
  }

  /* ---------- busca ---------- */
  const SEL = "h2,h3,h4,p,li,td,th,caption,figcaption,[data-s]";
  function norm(str) {
    let s = "", map = [];
    for (let i = 0; i < str.length; i++) {
      const n = str[i].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      for (let k = 0; k < n.length; k++) { s += n[k]; map.push(i); }
    }
    return { s, map };
  }
  let sIndex = [];
  function buildIndex() {
    const main = qs("#chapters");
    sIndex = qsa(SEL, main).filter((el) => !el.querySelector(SEL) && !el.closest(".pager,.results,svg")).map((el) => {
      const text = el.textContent.replace(/\s+/g, " ").trim();
      return { el, text, n: norm(text) };
    }).filter((r) => r.text.length > 1);
  }
  function clearMarks() {
    qsa("mark.hit").forEach((m) => { const p = m.parentNode; p.replaceChild(document.createTextNode(m.textContent), m); p.normalize(); });
  }
  function markIn(el, q) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), nodes = [];
    while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach((tn) => {
      const { s, map } = norm(tn.nodeValue);
      let from = 0, idx, ranges = [];
      while ((idx = s.indexOf(q, from)) > -1) { ranges.push([map[idx], map[idx + q.length - 1] + 1]); from = idx + q.length; }
      if (!ranges.length) return;
      const frag = document.createDocumentFragment(); let last = 0;
      ranges.forEach(([a, b]) => { if (a < last) return; frag.appendChild(document.createTextNode(tn.nodeValue.slice(last, a))); const m = document.createElement("mark"); m.className = "hit"; m.textContent = tn.nodeValue.slice(a, b); frag.appendChild(m); last = b; });
      frag.appendChild(document.createTextNode(tn.nodeValue.slice(last)));
      tn.parentNode.replaceChild(frag, tn);
    });
  }
  function snippet(r, q) {
    const i = r.n.s.indexOf(q), a = r.n.map[i], b = r.n.map[i + q.length - 1] + 1;
    const from = Math.max(0, a - 48), to = Math.min(r.text.length, b + 70);
    return (from > 0 ? "…" : "") + esc(r.text.slice(from, a)) + `<mark class="hit">${esc(r.text.slice(a, b))}</mark>` + esc(r.text.slice(b, to)) + (to < r.text.length ? "…" : "");
  }
  const MAXRES = 60;
  function runSearch(raw) {
    const u = L.ui, box = qs("#results"), host = qs("#searchHost");
    clearMarks();
    const q0 = raw.trim();
    host.classList.toggle("has-q", raw.length > 0);
    state.query = raw;
    if (!q0) { box.classList.remove("open"); box.innerHTML = ""; qs("#searchStatus").textContent = ""; return; }
    if (q0.length < 2) { box.innerHTML = `<div class="results-in"><h2>${esc(u.minChars)}</h2></div>`; box.classList.add("open"); return; }
    const q = norm(q0).s;
    const hits = sIndex.filter((r) => r.n.s.indexOf(q) > -1);
    const shown = hits.slice(0, MAXRES);
    let html = `<div class="results-in"><h2>${hits.length ? esc(fmtTpl(u.resFor, { q: q0 })) + " · " + (hits.length === 1 ? esc(u.resOne) : esc(fmtTpl(u.resCount, { n: hits.length }))) : esc(fmtTpl(u.none, { q: q0 }))}</h2>`;
    let curCh = "";
    shown.forEach((r, k) => {
      const chEl = r.el.closest(".chapter"), chId = chEl ? chEl.dataset.ch : "", sub = r.el.closest(".sec,[data-sub]"), subT = sub ? (qs("h3", sub) || qs("h4", sub) || {}).textContent : "";
      if (chId !== curCh) { curCh = chId; html += `<div class="res-group">${esc(titleOf(chId))}</div>`; }
      html += `<button type="button" class="res-item" data-res="${k}"><span class="where">${esc(titleOf(chId))}${subT && subT !== titleOf(chId) ? " › " + esc(subT) : ""}</span>${snippet(r, q)}</button>`;
    });
    if (hits.length > MAXRES) html += `<p class="more-note">${esc(fmtTpl(u.resMore, { n: MAXRES }))}</p>`;
    box.innerHTML = html + "</div>"; box.classList.add("open");
    box._hits = shown; box._q = q;
    qs("#searchStatus").textContent = hits.length ? (hits.length === 1 ? u.resOne : fmtTpl(u.resCount, { n: hits.length })) : fmtTpl(u.none, { q: q0 });
    hits.slice(0, 150).forEach((r) => markIn(r.el, q));
  }
  function gotoResult(k) {
    const box = qs("#results"), r = box._hits && box._hits[k]; if (!r) return;
    box.classList.remove("open");
    qsa("mark.hit.cur").forEach((m) => m.classList.remove("cur"));
    const m = qs("mark.hit", r.el); if (m) m.classList.add("cur");
    const target = r.el.closest(".comp-btn,.card,.stat,.def,.pillar,.sc,.media,li,p,td,th,figcaption,h2,h3,h4") || r.el;
    target.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    target.classList.remove("flash"); void target.offsetWidth; target.classList.add("flash");
    if (innerWidth <= 1100) closeSide();
    if (innerWidth <= 860) qs("#topbar").classList.remove("search-open");
  }
  function clearSearch() {
    const i = qs("#searchInput"); i.value = ""; runSearch(""); i.focus();
  }

  /* ---------- menu lateral ---------- */
  function openSide() { document.body.classList.remove("side-closed"); qs("#menuBtn").setAttribute("aria-expanded", "true"); qs("#menuBtn").setAttribute("aria-label", L.ui.menuClose); store.set("bess-side", "1"); }
  function closeSide() { document.body.classList.add("side-closed"); qs("#menuBtn").setAttribute("aria-expanded", "false"); qs("#menuBtn").setAttribute("aria-label", L.ui.menuOpen); if (innerWidth > 1100) store.set("bess-side", "0"); }

  /* ---------- fonte / contraste / idioma ---------- */
  function setFont(i) {
    fontIdx = Math.max(0, Math.min(FONT_STEPS.length - 1, i));
    document.documentElement.style.setProperty("--fs", FONT_STEPS[fontIdx] + "%");
    store.set("bess-font", String(fontIdx));
    qsa('[data-action="font-minus"]').forEach((b) => (b.disabled = fontIdx === 0));
    qsa('[data-action="font-plus"]').forEach((b) => (b.disabled = fontIdx === FONT_STEPS.length - 1));
    setTimeout(onScroll, 60);
  }
  function setContrast(on) {
    document.documentElement.classList.toggle("hc", on);
    qsa('[data-action="contrast"]').forEach((b) => b.setAttribute("aria-pressed", String(on)));
    store.set("bess-hc", on ? "1" : "0");
  }
  function anchorSnapshot() {
    const els = qsa(".chapter, .sec[id], [data-sub]");
    let best = null;
    els.forEach((el) => { const t = el.getBoundingClientRect().top; if (t <= 120) best = { id: el.id, off: t }; });
    return best;
  }
  function setLang(next, first) {
    if (LANGS.indexOf(next) < 0) next = "pt";
    const snap = first ? null : anchorSnapshot();
    lang = next; L = D[lang]; store.set("bess-lang", lang);
    renderHero(); renderChapters(); renderSide(); applyI18n(); collectSpy(); buildIndex(); observeBars();
    if (!first) { const u = new URL(location.href); u.searchParams.set("lang", lang); history.replaceState(null, "", u.pathname + u.search + u.hash); }
    if (snap && snap.id && qs("#" + snap.id)) scrollTo({ top: qs("#" + snap.id).getBoundingClientRect().top + scrollY - snap.off, behavior: "auto" });
    if (state.query) runSearch(state.query);
    onScroll();
  }

  /* ---------- toast / share ---------- */
  let toastT;
  function toast(msg) { const t = qs("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2400); }
  async function share() {
    const base = CFG.SITE_URL || location.href.split("#")[0].split("?")[0];
    const url = base + (base.indexOf("?") > -1 ? "&" : "?") + "lang=" + lang;
    if (navigator.share) { try { await navigator.share({ title: L.ui.shareTitle, text: L.meta.desc, url }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(url); toast(L.ui.copied); }
    catch (e) { const ta = document.createElement("textarea"); ta.value = url; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); toast(L.ui.copied); } catch (e2) { window.prompt(L.ui.share, url); } ta.remove(); }
  }

  /* ---------- widgets: atualizações pontuais ---------- */
  function setComp(i) {
    state.comp = i === state.comp ? -1 : i;
    qsa(".comp-btn").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.comp === state.comp)));
    qsa(".hs").forEach((h) => h.setAttribute("aria-pressed", String(state.comp > -1 && HS[+h.dataset.hs].items.indexOf(state.comp) > -1)));
  }
  function setPrice(i) {
    state.price = i; qsa("#price-chart .pt").forEach((p) => p.classList.toggle("sel", +p.dataset.i === i));
    qs("#price-read").innerHTML = priceReadout();
  }
  function setToggle(kind, v) {
    state[kind] = v;
    qs(`#${kind}-chart svg`).dataset.mode = v;
    qsa(`[data-${kind}]`).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset[kind] === v)));
    ["A", "B"].forEach((k) => qs(`#${kind}-cap${k}`).classList.toggle("on", k === v));
  }
  function setZg(i) {
    state.zg = i; qs("#zg-chart svg").dataset.st = i;
    qsa("[data-zg]").forEach((b) => { const on = +b.dataset.zg === i; b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); });
  }
  function calcRte() {
    const parse = (v) => parseFloat(String(v).replace(/\s/g, "").replace(",", "."));
    const c = parse(qs("#rte-c").value), d = parse(qs("#rte-d").value), out = qs("#rte-out");
    if (!(c > 0) || isNaN(d)) { out.textContent = L.ui.calcEmpty; out.classList.remove("bad"); return; }
    if (d > c) { out.textContent = L.ui.calcInvalid; out.classList.add("bad"); return; }
    out.classList.remove("bad"); out.textContent = nf((d / c) * 100, { maximumFractionDigits: 1 }) + "%";
  }

  /* ---------- eventos ---------- */
  document.addEventListener("click", (e) => {
    const t = e.target;
    const act = t.closest("[data-action]");
    if (act) {
      const a = act.dataset.action;
      if (a === "menu") (document.body.classList.contains("side-closed") ? openSide : closeSide)();
      else if (a === "share") share();
      else if (a === "font-minus") setFont(fontIdx - 1);
      else if (a === "font-plus") setFont(fontIdx + 1);
      else if (a === "font-reset") setFont(1);
      else if (a === "contrast") setContrast(!document.documentElement.classList.contains("hc"));
      else if (a === "top") scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      else if (a === "clear") clearSearch();
      else if (a === "search-toggle") { const tb = qs("#topbar"); tb.classList.toggle("search-open"); if (tb.classList.contains("search-open")) qs("#searchInput").focus(); else { qs("#results").classList.remove("open"); } }
      else if (a === "more") { const p = qs("#morePop"); const open = !p.classList.contains("open"); p.classList.toggle("open", open); act.setAttribute("aria-expanded", String(open)); }
      return;
    }
    const lg = t.closest("[data-lang]"); if (lg) { setLang(lg.dataset.lang); return; }
    const rs = t.closest("[data-res]"); if (rs) { gotoResult(+rs.dataset.res); return; }
    const cb = t.closest("[data-comp]"); if (cb) { setComp(+cb.dataset.comp); return; }
    const hs = t.closest("[data-hs]"); if (hs) { const it = HS[+hs.dataset.hs].items; setComp(state.comp > -1 && it.indexOf(state.comp) > -1 ? it[(it.indexOf(state.comp) + 1) % it.length] : it[0]); return; }
    const pt = t.closest("#price-chart .pt"); if (pt) { setPrice(+pt.dataset.i); return; }
    const mv = t.closest("[data-mapview]"); if (mv) { state.mapView = mv.dataset.mapview; qsa("[data-mapview]").forEach((b) => b.setAttribute("aria-pressed", String(b === mv))); qs("#world-body").innerHTML = state.mapView === "map" ? mapView() : barsView(); observeBars(); buildIndex(); if (state.query) runSearch(state.query); return; }
    const hp = t.closest("[data-hp]"); if (hp) { state.hp = +hp.dataset.hp; qs("#hp-strip").innerHTML = hpStrip(); qsa("[data-hp]").forEach((b) => b.setAttribute("aria-pressed", String(b === hp))); return; }
    const ts = t.closest("[data-ts]"); if (ts) { setToggle("ts", ts.dataset.ts); return; }
    const ps = t.closest("[data-ps]"); if (ps) { setToggle("ps", ps.dataset.ps); return; }
    const zg = t.closest("[data-zg]"); if (zg) { setZg(+zg.dataset.zg); return; }
    const cr = t.closest("[data-cr]"); if (cr) { state.cr = +cr.dataset.cr; qs("#cr-chart").innerHTML = crChart(); qs("#cr-read").innerHTML = crRead(); qsa("[data-cr]").forEach((b) => b.setAttribute("aria-pressed", String(b === cr))); return; }
    const sc = t.closest("[data-scen]"); if (sc) { state.scen = sc.dataset.scen === state.scen ? "" : sc.dataset.scen; qs("#cc-chips").innerHTML = ccChips(); qs("#cc-cards").innerHTML = ccCards(); buildIndex(); return; }
    const lk = t.closest("[data-link]"); if (lk) {
      const url = lk.dataset.link === "portfolio" ? CFG.PORTFOLIO_URL : CFG.WHATSAPP_URL;
      e.preventDefault(); if (url) window.open(url, "_blank", "noopener"); else toast(L.ui.pending); return;
    }
    const a = t.closest('a[href^="#"]');
    if (a && innerWidth <= 1100 && a.closest("#side")) closeSide();
    if (!t.closest("#more") && qs("#morePop")) { qs("#morePop").classList.remove("open"); const mb = qs('[data-action="more"]'); if (mb) mb.setAttribute("aria-expanded", "false"); }
    if (!t.closest("#results,#searchHost,[data-action='search-toggle']")) qs("#results").classList.remove("open");
  });
  document.addEventListener("mouseover", (e) => { const pt = e.target.closest && e.target.closest("#price-chart .pt"); if (pt && +pt.dataset.i !== state.price) setPrice(+pt.dataset.i); });
  document.addEventListener("focusin", (e) => { const pt = e.target.closest && e.target.closest("#price-chart .pt"); if (pt && +pt.dataset.i !== state.price) setPrice(+pt.dataset.i); });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      const box = qs("#results");
      if (box.classList.contains("open")) { box.classList.remove("open"); qs("#searchInput").focus(); }
      else if (state.query) clearSearch();
      else if (innerWidth <= 1100 && !document.body.classList.contains("side-closed")) closeSide();
      qs("#morePop").classList.remove("open");
    }
    if (e.key === "/" && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); qs("#topbar").classList.add("search-open"); qs("#searchInput").focus(); }
    if (e.key === "Enter" && e.target.matches && e.target.matches("#price-chart .pt")) setPrice(+e.target.dataset.i);
    if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && e.target.matches && e.target.matches("#price-chart .pt")) { const n = qs(`#price-chart .pt[data-i="${+e.target.dataset.i + (e.key === "ArrowRight" ? 1 : -1)}"]`); if (n) { e.preventDefault(); n.focus(); } }
  });
  let st; qs("#searchInput").addEventListener("input", (e) => { clearTimeout(st); const v = e.target.value; st = setTimeout(() => runSearch(v), 120); });
  qs("#searchInput").addEventListener("keydown", (e) => {
    if (e.key === "Enter") { e.preventDefault(); const f = qs(".res-item"); if (f) { gotoResult(0); } else runSearch(e.target.value); }
    if (e.key === "ArrowDown") { const f = qs(".res-item"); if (f) { e.preventDefault(); f.focus(); } }
  });
  qs("#results").addEventListener("keydown", (e) => {
    const items = qsa(".res-item"), i = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown" && i < items.length - 1) { e.preventDefault(); items[i + 1].focus(); }
    if (e.key === "ArrowUp") { e.preventDefault(); if (i > 0) items[i - 1].focus(); else qs("#searchInput").focus(); }
  });
  qs("#searchInput").addEventListener("focus", () => { if (state.query.trim().length > 1 && !qs("#results").classList.contains("open")) runSearch(state.query); });
  document.addEventListener("input", (e) => { if (e.target.matches && e.target.matches("#rte-c,#rte-d")) calcRte(); });
  addEventListener("scroll", requestTick, { passive: true });
  addEventListener("resize", () => { requestTick(); });

  /* ---------- início ---------- */
  function init() {
    const saved = store.get("bess-lang");
    const nav = (navigator.language || "pt").slice(0, 2);
    let l = params.get("lang") || saved || (LANGS.indexOf(nav) > -1 ? nav : "pt");
    if (PRINT) { document.body.classList.add("print", "side-closed"); l = params.get("lang") || "pt"; }
    else {
      const sideSaved = store.get("bess-side");
      if (innerWidth <= 1100 || sideSaved === "0") document.body.classList.add("side-closed");
      qs("#menuBtn").setAttribute("aria-expanded", String(!document.body.classList.contains("side-closed")));
      const f = parseInt(store.get("bess-font"), 10); if (f >= 0 && f < FONT_STEPS.length) fontIdx = f;
      setContrast(store.get("bess-hc") === "1");
    }
    setFont(fontIdx);
    setLang(l, true);
    document.body.classList.add("ready");
    if (location.hash && qs(location.hash)) setTimeout(() => qs(location.hash).scrollIntoView(), 50);
  }
  window.BESS_APP = { setLang, runSearch, state, getLang: () => lang };
  init();
})();
