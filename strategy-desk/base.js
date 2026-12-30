/* Formato, cuentas y gráficas del panel. Aquí no se decide ni se guarda nada: solo se dibuja lo que hay en datos.json.
   Lo que se lee en pantalla va en inglés: lo fijo, aquí y en vistas.js; lo que viene de las fichas, en ingles.py. */
let D, K, O, mu, cov, redibuja = []; // K, las claves de la cartera; O, las que están en demo solo en observación
const V = document.getElementById('v'), tip = document.getElementById('tip');

/* ---------- formato ---------- */
const num = (x, d = 1) => (Math.abs(x) < .5 / 10 ** d ? 0 : x).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' }).replace('-', '−');
const sig = (x, d = 1) => (x > .5 / 10 ** d ? '+' : '') + num(x, d);
const eur = x => (x <= -.5 ? '−' : '') + '€' + num(Math.abs(x), 0);
const veces = m => '×' + num(m, 2).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const letra = n => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n] || num(n, 0);
const mayus = t => t[0].toUpperCase() + t.slice(1);
const plural = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;
const MES = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const corta = f => +f.slice(8) + ' ' + MES[f.slice(5, 7) - 1];
const fecha = f => corta(f) + ' ' + f.slice(0, 4);
const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const color = k => O.includes(k) ? 'var(--otra)' : `var(--${k})`; // el color es de la cartera: las de observación no lo llevan
const nombre = k => D.demo[k].n.split(',')[0]; // «Gotobi, euro/yen» se queda en «Gotobi»
const punto = k => `<i class="p" style="--k:${color(k)}"></i>`;
const pct = (a, p) => { const i = (a.length - 1) * p, l = Math.floor(i); return a[l] + (a[Math.min(l + 1, a.length - 1)] - a[l]) * (i - l); };
const suma = a => a.reduce((x, y) => x + y, 0);
const azar = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- rótulo flotante y redibujo ---------- */
function avisa(e, t) {
  tip.textContent = t; tip.style.display = 'block';
  tip.style.left = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 6, e.clientX + 16)) + 'px';
  tip.style.top = Math.max(6, e.clientY - tip.offsetHeight - 14) + 'px';
}
const calla = () => { tip.style.display = 'none'; };
const pinta = f => { redibuja.push(f); f(); }; // ahora y cada vez que cambie el ancho
const ancho = el => el.clientWidth || 600;
/* cruceta: el punto más cercano al ratón, de n que van de x0 a x1. Solo sobre el dibujo; dentro(i, y) lo ajusta a su forma */
function sigue(el, n, x0, x1, texto, alto, dentro = () => true) {
  el.dataset.h = 1; el.insertAdjacentHTML('beforeend', `<line class="cr" y1="0" y2="${alto}" visibility="hidden"/>`);
  const cr = $('.cr', el);
  const fuera = el.onpointerleave = () => { cr.setAttribute('visibility', 'hidden'); calla(); };
  el.onpointermove = e => {
    const c = el.getBoundingClientRect(), mx = e.clientX - c.left, my = e.clientY - c.top, i = Math.max(0, Math.min(n - 1, Math.round((mx - x0) / (x1 - x0) * (n - 1)))), x = x0 + i / (n - 1) * (x1 - x0);
    if (mx < x0 - 8 || mx > x1 + 8 || my > alto || !dentro(i, my)) return fuera();
    cr.setAttribute('x1', x); cr.setAttribute('x2', x); cr.setAttribute('visibility', 'visible'); avisa(e, texto(i));
  };
}

/* ---------- cuentas de la cartera ---------- */
const igual = () => K.map(() => 1 / K.length);
const mezcla = (w = igual(), l = 1) => D.sem.f.map((_, i) => l * suma(K.map((k, j) => w[j] * D.sem[k][i])));
const acumula = r => { let e = 1; return r.map(v => e *= 1 + v); };
const bajada = a => { let m = 1; return a.map(v => v / (m = Math.max(m, v)) - 1); };
function cifras(r) {
  const a = acumula(r), n = r.length, m = suma(r) / n, s = Math.sqrt(suma(r.map(y => (y - m) ** 2)) / (n - 1));
  return { anual: (a[n - 1] ** (52.18 / n) - 1) * 100, caida: -Math.min(...bajada(a)) * 100, sharpe: m / s * Math.sqrt(52), vol: s * Math.sqrt(52) * 100 };
}
/* por años naturales: solo los completos */
function anos(r) { const o = {}, n = {}; D.sem.f.forEach((f, i) => { const y = f.slice(0, 4); o[y] = (o[y] ?? 1) * (1 + r[i]); n[y] = (n[y] || 0) + 1; }); return Object.fromEntries(Object.entries(o).filter(([y]) => n[y] >= 52).map(([y, v]) => [y, (v - 1) * 100])); }
const varianza = w => suma(K.map((_, i) => suma(K.map((_, j) => w[i] * w[j] * cov[i][j]))));
const riesgos = (w = igual()) => { const v = varianza(w); return K.map((_, i) => w[i] * suma(K.map((_, j) => cov[i][j] * w[j])) / v); };
const situa = w => { const s = Math.sqrt(varianza(w) * 52) * 100, m = suma(w.map((x, i) => x * mu[i])) * 5200; return { w, s, m, q: m / s }; };
const rinde = c => c.anual / c.caida; // ganancia al año por cada punto de la peor caída
/* de cuánto capital hace falta por la orden mínima del S&P 500 y la comisión mínima de Oro y bitcoin */
const minimo = (w, l) => { // [dinero en total, la estrategia que lo obliga, lo que pide ella]
  const x = K.map((k, i) => [w[i], k, Math.max(D.cap?.estrategias[k]?.minimo ?? 0, ['sp', 'oro'].includes(k) ? D.capital : 0)]).filter(q => q[0] >= .005 && q[2] >= D.capital).map(([v, k, m]) => [Math.ceil(m / (v * l) / 100 - 1e-9) * 100, k, m]);
  return x.sort((a, b) => b[0] - a[0])[0];
};
/* lo que ha puesto cada estrategia en la cartera, en tanto por uno del dinero inicial */
function aportado(w = igual(), l = 1) { let v = 1; const c = K.map(() => 0), out = K.map(() => []); D.sem.f.forEach((_, i) => { let g = 0; K.forEach((k, j) => { const q = w[j] * l * D.sem[k][i] * v; c[j] += q; g += q; out[j].push(c[j]); }); v += g; }); return out; }
/* cuánto cambia «rinde» por tener esta estrategia: las de la demo, quitándola; las candidatas, metiéndola */
const suma1 = k => { if (D.cand[k]) { const x = D.cand[k]; return x.con[0] / x.con[1] - x.sin[0] / x.sin[1]; } const w = K.map(q => q === k ? 0 : 1 / (K.length - 1)); return rinde(cifras(mezcla())) - rinde(cifras(mezcla(w))); };
function prepara() {
  const n = D.sem.f.length;
  mu = K.map(k => suma(D.sem[k]) / n);
  cov = K.map((a, i) => K.map((b, j) => suma(D.sem[a].map((_, t) => (D.sem[a][t] - mu[i]) * (D.sem[b][t] - mu[j]))) / (n - 1)));
}
let _nube;
const nube = () => { if (!_nube) { const R = azar(7); _nube = Array.from({ length: 1400 }, () => { const e = K.map(() => (-Math.log(1 - R())) ** 1.4), s = suma(e); return situa(e.map(x => x / s)); }); } return _nube; };

/* ---------- gráficas ---------- */
const tramo = (xs, ys) => 'M' + xs.map((x, i) => x.toFixed(1) + ' ' + ys[i].toFixed(1)).join('L');
const anosEje = (fechas, x, w, y, hueco = 46, desde = 0) => { let o = '', u = '', ux = -99; fechas.forEach((f, i) => { const a = f.slice(0, 4); if (a !== u && i && x(i) - ux > hueco && x(i) < w - 26 && x(i) > desde) { o += `<text x="${x(i).toFixed(1)}" y="${y}">${a}</text>`; ux = x(i); } u = a; }); return o; };

/* La gráfica grande, y la única a todo lo ancho: la cartera, hecha con el hilo de cada estrategia, contra el S&P 500. Debajo, las caídas de los dos */
function cinta(el, bajo = 0) {
  const w = ancho(el), h = el.clientHeight, movil = w < 760, n = D.sem.f.length, P = acumula(mezcla()), I = acumula(D.spy), dP = bajada(P), dI = bajada(I), C = aportado(), mg = movil ? 16 : 40;
  const mx = Math.max(...P, ...I), mn = Math.min(...P, ...I), pd = Math.min(...dI, ...dP), top = movil ? bajo + 6 : 26, Z = Math.round(h * .8), hondo = h - Z - 8, H = Math.round(top + (Z - 30 - top) * (mx - 1) / (mx - mn));
  const x = i => i / (n - 1) * w, y = v => H - (v - 1) / (mx - 1) * (H - top), z = v => Z + v / pd * hondo, xs = P.map((_, i) => x(i));
  const base = P.map(() => 0), capas = []; let o = '';
  K.forEach((k, j) => { // las que en ese momento van perdiendo no ocupan sitio; el resto se reparte el alto
    const abajo = base.slice(); P.forEach((v, i) => { const t = suma(C.map(c => Math.max(0, c[i]))); if (t > 0) base[i] += Math.max(0, C[j][i]) / t * Math.max(0, v - 1); });
    capas.push({ k, abajo, arriba: base.slice() }); });
  const yI = I.map(y), cierra = `L${w} ${Z}L0 ${Z}Z`;
  o += `<g class="abre">${capas.map(c => `<path class="st" data-s="${c.k}" fill="${color(c.k)}" d="${tramo(xs, c.arriba.map(v => y(1 + v)))}L${xs.slice().reverse().map((q, i) => q.toFixed(1) + ' ' + y(1 + c.abajo[n - 1 - i]).toFixed(1)).join('L')}Z"/>`).join('')}`;
  for (const t of [1.5, 2, 2.5, 3, 4]) if (t < mx * .99) o += `<line x1="0" x2="${w}" y1="${y(t)}" y2="${y(t)}" class="sobre"/><text x="${w - 14}" y="${y(t) - 6}" text-anchor="end" class="tinta">${eur(t * 1000)}</text>`;
  o += `<path d="${tramo(xs, yI)}" class="halo"/><path d="${tramo(xs, yI)}" class="indice"/><path d="${tramo(xs, dI.map(z))}${cierra}" class="cae"/><path d="${tramo(xs, dP.map(z))}${cierra}" class="cae mia"/></g>`;
  // el nombre de cada hilo, dentro, donde cabe y no lo pisa la línea del índice
  if (!movil) for (const c of capas) {
    const t = nombre(c.k), an = t.length * 7.6 + 20, m = Math.ceil(an / w * n); let mejor = [7, 0];
    for (let i = Math.round(n * .42); i < n * .93 - m; i++) { let hueco = 1e9, lib = 1e9; const q = Array.from({ length: m }, (_, j) => i + j), lo = Math.max(...q.map(j => y(1 + c.arriba[j]))), hi = Math.min(...q.map(j => y(1 + c.abajo[j]))); hueco = (hi - lo) / 2; const cy = (hi + lo) / 2; lib = Math.min(...q.map(j => Math.abs(yI[j] - cy))); const g = Math.min(hueco, lib, 26); if (g > mejor[0]) mejor = [g, i, cy]; }
    if (mejor[1]) o += `<text class="tinta gorda" x="${x(mejor[1]) + 10}" y="${mejor[2] + 5}">${esc(t)}</text>`;
  }
  o += anosEje(D.sem.f, x, w, Z - 9, movil ? 58 : 90, mg);
  const a = I.indexOf(Math.min(...I)), ip = dI.indexOf(pd), mp = Math.min(...dP), pp = dP.indexOf(mp);
  o += `<text x="${x(ip) + 14}" y="${z(pd) - 2}" class="fuerte">S&amp;P 500 fell ${num(-pd * 100)}%</text>` + (movil ? '' : `<text x="${x(pp) - 10}" y="${z(mp) + 20}" class="fuerte">The portfolio, ${num(-mp * 100)}%</text>`);
  el.innerHTML = o;
  sigue(el, n, 0, w, i => `${fecha(D.sem.f[i])}, from €1,000\nPortfolio ${eur(P[i] * 1000)}${dP[i] < -.0005 ? `, ${num(-dP[i] * 100)}% below its peak` : ''}\nS&P 500 ${eur(I[i] * 1000)}${dI[i] < -.0005 ? `, ${num(-dI[i] * 100)}% below its peak` : ''}\n` + K.map((k, j) => `${nombre(k)} ${C[j][i] < 0 ? '−' : '+'}€${num(Math.abs(C[j][i]) * 1000, 0)}`).join('\n'), h,
    (i, q) => q > Math.min(y(P[i]), yI[i]) - 10); // ni en el titular ni en el hueco de encima
}

/* líneas acumuladas en escala logarítmica. series: [{ n, a, c, g }]; con caida, la bajada de cada una debajo */
function lineas(el, fechas, series, { alto = 220, caida = 0 } = {}) {
  const w = ancho(el), I = 48, n = fechas.length, H = alto - 24 - (caida ? caida + 14 : 0), todo = series.flatMap(s => s.a), hi = Math.log(Math.max(...todo) * 1.04), lo = Math.log(Math.min(1, ...todo) * .98);
  const x = i => I + i / (n - 1) * (w - I - 4), y = v => 6 + (hi - Math.log(v)) / (hi - lo) * (H - 6), xs = fechas.map((_, i) => x(i)); let o = '', uy = 1e9;
  for (const t of hi - lo < 1.1 ? [.6, .8, 1, 1.25, 1.5, 2, 2.5, 3] : [.5, 1, 2, 3, 5, 10, 20, 50]) if (Math.log(t) < hi && Math.log(t) > lo && uy - y(t) > 24) { uy = y(t); o += `<line x1="${I}" x2="${w}" y1="${uy}" y2="${uy}" class="${t === 1 ? 'eje' : 'rej'}"/><text x="${I - 8}" y="${uy + 4}" text-anchor="end">${num(t * 1000, 0)}</text>`; }
  o += anosEje(fechas, x, w, alto - 4, 52);
  if (caida) { const cs = series.map(s => bajada(s.a)), peor = Math.min(-.02, ...cs.flat()), Z = H + 14, z = v => Z + v / peor * (caida - 4); cs.forEach((c, j) => { o += `<path d="${tramo(xs, c.map(z))}L${x(n - 1)} ${Z}L${I} ${Z}Z" fill="${series[j].c}" fill-opacity="${j === cs.length - 1 ? .9 : .3}"/>`; }); o += `<text x="${I - 8}" y="${z(peor) + 4}" text-anchor="end">−${num(-peor * 100, 0)}%</text>`; }
  el.setAttribute('height', alto); el.innerHTML = o + series.map(s => `<path d="${tramo(xs, s.a.map(y))}" fill="none" stroke="${s.c}" stroke-width="${s.g || 2.6}" stroke-linejoin="round" stroke-linecap="round"/>`).join('');
  sigue(el, n, I, w - 4, i => fecha(fechas[i]) + series.slice().reverse().map(s => `\n${s.n} ${eur(s.a[i] * 1000)}`).join(''), alto - 20);
}
/* franja esperada y, encima, lo que lleva la demo. c: [p5, p50, p95] en % */
function cono(el, c, real, xmax, fin, col, alto = 190) {
  const w = ancho(el), I = 44, n = c[0].length, B = 24, hi = Math.max(...c[2], 1) * 1.06, lo = Math.min(...c[0], -1) * 1.1, x = t => I + t / xmax * (w - I - 8), y = v => 6 + (hi - v) / (hi - lo) * (alto - B - 8), xs = c[0].map((_, i) => x(i / (n - 1) * xmax));
  const paso = [1, 2, 5, 10, 20, 50].find(s => (hi - lo) / s <= 5) || 100; let o = '';
  for (let t = Math.ceil(lo / paso) * paso; t <= hi; t += paso) o += `<line x1="${I}" x2="${w}" y1="${y(t)}" y2="${y(t)}" class="${t ? 'rej' : 'eje'}"/><text x="${I - (t ? 8 : 13)}" y="${y(t) + 4}" text-anchor="end">${t ? sig(t, 0) + '%' : '0'}</text>`;
  o += `<path d="${tramo(xs, c[2].map(y))}L${xs.slice().reverse().map((q, i) => q.toFixed(1) + ' ' + y(c[0][n - 1 - i]).toFixed(1)).join('L')}Z" fill="${col}" fill-opacity=".3"/><path d="${tramo(xs, c[1].map(y))}" fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="1 7" stroke-linecap="round"/>`;
  if (real.length > 1) o += `<path d="${tramo(real.map(p => x(p[0])), real.map(p => y(p[1])))}" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"/>`;
  const [t, v] = real.at(-1) || [0, 0]; o += `<circle ${real.length ? `data-t="Day ${t}: ${sig(v, 2)}%"` : ''} cx="${x(t)}" cy="${y(v)}" r="6" class="${real.length ? 'hoy' : 'hueco'}"/>`;
  el.setAttribute('height', alto); el.innerHTML = o + `<text x="${I}" y="${alto - 4}">Start</text><text x="${w - 4}" y="${alto - 4}" text-anchor="end">${fin}</text>`;
}
const chispa = (a, c, w = 120, h = 34) => { const m = Math.log(Math.max(...a)), l = Math.log(Math.min(...a)), q = a.filter((_, i) => i % 6 === 0 || i === a.length - 1), p = q.map((v, i) => (i / (q.length - 1) * w).toFixed(1) + ' ' + (h - 2 - (Math.log(v) - l) / (m - l) * (h - 5)).toFixed(1)).join('L'); return `<svg class="chi" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><path d="M${p}L${w} ${h}L0 ${h}Z" fill="${c}" fill-opacity=".22"/><path d="M${p}" fill="none" stroke="${c}" stroke-width="2.2" stroke-linejoin="round"/></svg>`; };

/* del dinero al riesgo: cada hilo entra con su parte del dinero y sale con su parte del riesgo */
function flujo(el, w0, alto = 262) {
  const w = ancho(el), r = riesgos(w0).map(v => Math.max(0, v)), sr = suma(r), sw = suma(w0), I = 52, F = w - 158, g = 4, H = alto - 26; let a = 26, b = 26, o = `<text x="0" y="12">Money</text><text x="${F}" y="12">Risk</text>`; const et = [];
  K.forEach((k, i) => { const p = w0[i] / sw * (H - g * 4), q = r[i] / sr * (H - g * 4), m = (I + F) / 2;
    o += `<g class="st" data-s="${k}" data-t="${esc(nombre(k))}\n${num(w0[i] * 100, 0)}% of the money\n${num(r[i] * 100, 0)}% of the risk"><path fill="${color(k)}" d="M${I} ${a}C${m} ${a} ${m} ${b} ${F} ${b}V${b + q}C${m} ${b + q} ${m} ${a + p} ${I} ${a + p}Z"/>${p > 13 ? `<text x="0" y="${a + p / 2 + 5}">${num(w0[i] * 100, 0)}%</text>` : ''}</g>`;
    et.push([b + q / 2, k, r[i]]); a += p + g; b += q + g; });
  for (let i = et.length - 1, tope = alto - 6; i >= 0; i--) { et[i][0] = Math.min(et[i][0], tope); tope = et[i][0] - 18; }
  for (let i = 0, suelo = 34; i < et.length; i++) { et[i][0] = Math.max(et[i][0], suelo); suelo = et[i][0] + 18; }
  el.setAttribute('height', alto); el.innerHTML = o + et.map(([y, k, v]) => `<text class="fuerte" x="${F + 12}" y="${y + 5}">${num(v * 100, 0)}% <tspan class="flojo">${esc(nombre(k))}</tspan></text>`).join('');
}
/* barras a un lado y otro de cero: [nombre, valor, color, clave] */
function aLosLados(el, filas, texto, fila = 27) {
  const w = ancho(el), eti = Math.min(w * .46, Math.max(...filas.map(f => f[0].length)) * 7), mx = Math.max(...filas.map(f => f[1]), .01), mn = Math.min(...filas.map(f => f[1]), 0), hu = mn < 0 ? 46 : 6, u = (w - eti - hu - 48) / (mx - mn), c = eti + hu - mn * u, h = filas.length * fila;
  el.setAttribute('height', h); el.innerHTML = filas.map(([n, v, col, k], i) => { const y = i * fila, l = Math.max(3, Math.abs(v) * u); return `<g class="st" ${k ? `data-s="${k}"` : ''}><text x="0" y="${y + 18}" class="${k ? 'fuerte' : ''}">${esc(n)}</text><rect x="${v < 0 ? c - l : c}" y="${y + 5}" width="${l}" height="17" rx="5" fill="${v < 0 ? 'var(--rojo)' : col}"/><text class="fuerte" x="${v < 0 ? c - l - 7 : c + l + 7}" y="${y + 18}" text-anchor="${v < 0 ? 'end' : 'start'}">${texto(v)}</text></g>`; }).join('') + `<line x1="${c}" x2="${c}" y1="0" y2="${h}" class="eje"/>`;
}
/* cada punto, un reparto; con clic, elige el más cercano */
function mapaRepartos(el, w0, l, { alto = 262, clic, rotulo = 'Today' } = {}) {
  const w = ancho(el), uno = K.map((_, i) => situa(K.map((_, j) => +(i === j)))), u = situa(w0), us = u.s * l, um = u.m * l, mx = Math.max(...uno.map(p => p.s), us) * 1.07, my = Math.max(...uno.map(p => p.m), um) * 1.1, I = 30, B = 24, x = s => I + s / mx * (w - I - 8), y = m => alto - B - m / my * (alto - B - 22), N = nube(), q = N.map(p => p.q).sort((a, b) => a - b), cor = [.35, .7, .92].map(p => pct(q, p)), G = ['', '', '', '']; let o = '';
  for (const p of N) G[p.q > cor[2] ? 3 : p.q > cor[1] ? 2 : p.q > cor[0] ? 1 : 0] += `M${x(p.s).toFixed(1)} ${y(p.m).toFixed(1)}h0`;
  const s1 = my > 40 ? 20 : my > 18 ? 10 : 5; for (let t = s1; t <= my; t += s1) o += `<line x1="${I}" x2="${w}" y1="${y(t)}" y2="${y(t)}" class="rej"/><text x="${I - 7}" y="${y(t) + 4}" text-anchor="end">${t}</text>`;
  for (let t = 0; t <= mx; t += mx > 25 ? 10 : 5) if (x(t) < w - 110) o += `<text x="${x(t)}" y="${alto - 5}" text-anchor="middle">${t}</text>`;
  o += G.map((p, i) => `<path d="${p}" stroke="var(--ink)" stroke-opacity="${[.1, .22, .45, .95][i]}" stroke-width="4" stroke-linecap="round"/>`).join('');
  uno.forEach((p, i) => { o += `<circle class="st" data-s="${K[i]}" data-t="${esc(nombre(K[i]))} alone\n${num(p.m)}% a year on average, ${num(p.s)}% volatility" cx="${x(p.s)}" cy="${y(p.m)}" r="8" fill="${color(K[i])}" stroke="var(--card)" stroke-width="2.5"/>`; });
  el.setAttribute('height', alto); el.innerHTML = o + `<circle cx="${x(us)}" cy="${y(um)}" r="9" class="aro"/><text class="fuerte halo" x="${x(us) - 14}" y="${y(um) - 7}" text-anchor="end">${rotulo}</text><text x="0" y="12">Yearly return, %</text><text x="${w}" y="${alto - 5}" text-anchor="end">Volatility, %</text>`;
  el.onclick = clic ? e => { const b = el.getBoundingClientRect(), X = e.clientX - b.left, Y = e.clientY - b.top; let m = 900, g; for (const p of N) { const d = (x(p.s) - X) ** 2 + (y(p.m) - Y) ** 2; if (d < m) { m = d; g = p; } } if (g) clic(g.w.slice()); } : null;
}
/* correlaciones: cuanto más clara la casilla, más se mueven igual */
const parecido = v => { const p = Math.round(Math.min(1, Math.abs(v)) * 100); return `background:color-mix(in oklab,var(--ink) ${p}%,var(--soft));color:var(--${p > 45 ? 'bg' : 'ink'})`; };
const matriz = ks => `<table class="mapa"><tr><td></td>${ks.slice(0, -1).map(k => `<th scope="col">${punto(k)}<span class="vh">${esc(nombre(k))}</span></th>`).join('')}</tr>${ks.slice(1).map((a, i) => `<tr><th scope="row">${esc(nombre(a))}</th>${ks.slice(0, -1).map((b, j) => j > i ? '<td></td>' : `<td class="k" style="${parecido(D.corr[a][b])}" data-t="${esc(nombre(a))} and ${esc(nombre(b))}: ${num(D.corr[a][b], 2)}">${num(D.corr[a][b], 2)}</td>`).join('')}</tr>`).join('')}</table>`;
/* ganancias y pérdidas: claro a favor, rojo en contra */
const tono = (v, tope) => `background:color-mix(in oklab,var(--${v < 0 ? 'rojo' : 'ink'}) ${Math.round(Math.min(1, Math.abs(v) / tope) * (v < 0 ? 85 : 38))}%,var(--soft))`;

/* ---------- Montecarlo, en un hilo aparte ---------- */
/* u: bloques de resultados. Con tope, busca antes el nivel de riesgo que deja la caída por debajo de él en 95 de cada 100 */
function calculo() {
  self.onmessage = ({ data: { id, u, l, tope, s, N, ver, P } }) => {
    const R = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const n = u.length, b = u[0].length, plano = new Float64Array(n * b), ix = Uint32Array.from({ length: n }, (_, i) => i), T = n * b;
    u.forEach((q, i) => plano.set(q, i * b));
    const anda = out => { let e = 1, m = 1, d = 0, c = 0, o = 0; for (let i = 0; i < n; i++) for (let j = ix[i] * b, z = j + b; j < z; j++) { e *= 1 + l * plano[j]; if (e > m) m = e; else if (1 - e / m > d) d = 1 - e / m; c++; if (out) while (o < P && c >= (o + 1) * T / P - 1e-9) out[o++] = e; } return d * 100; };
    const mezcla = () => { for (let i = n - 1; i > 0; i--) { const j = R() * (i + 1) | 0, t = ix[i]; ix[i] = ix[j]; ix[j] = t; } };
    if (tope) { const s0 = s; let a = .05, c = 8; for (let k = 0; k < 11; k++) { l = (a + c) / 2; s = s0; ix.forEach((_, i) => { ix[i] = i; }); const q = new Float64Array(1200); for (let i = 0; i < q.length; i++) { mezcla(); q[i] = anda(); } q.sort(); if (q[Math.floor(q.length * .95)] < tope) a = l; else c = l; } l = a; ix.forEach((_, i) => { ix[i] = i; }); }
    const real = new Float32Array(P), cr = anda(real), cae = new Float64Array(N), caminos = [];
    for (let k = 0; k < N; k++) { mezcla(); const p = k < ver ? new Float32Array(P) : null; cae[k] = anda(p); if (p) caminos.push([p, cae[k]]); }
    self.postMessage({ id, l, real, cr, caminos, cae: cae.sort() });
  };
}
let obrero, turno = 0; const esperan = new Map();
function baraja(u, { l = 1, tope = 0, s = 1, N = 10000 } = {}) {
  if (!obrero) { obrero = new Worker(URL.createObjectURL(new Blob([`(${calculo})()`], { type: 'text/javascript' }))); obrero.onmessage = e => { esperan.get(e.data.id)?.(e.data); esperan.delete(e.data.id); }; }
  return new Promise(ok => { const id = ++turno; esperan.set(id, ok); obrero.postMessage({ id, u, l, tope, s, N, ver: 110, P: 140 }); });
}
const enBloques = (r, b = 3) => { const u = []; for (let i = 0; i + b <= r.length; i += b) u.push(r.slice(i, i + b)); return u; };
function caminos(lienzo, r, col, limite) {
  const w = lienzo.clientWidth, h = lienzo.clientHeight, d = Math.min(devicePixelRatio || 1, 2), c = lienzo.getContext('2d'), tinta = v => { lienzo.style.color = v; return getComputedStyle(lienzo).color; };
  lienzo.width = w * d; lienzo.height = h * d; c.scale(d, d);
  const t = r.caminos.flatMap(([p]) => [...p]).sort((a, b) => a - b), hi = Math.log(Math.max(pct(t, .997), ...r.real) * 1.04), lo = Math.log(Math.min(pct(t, .003), .97)), P = r.real.length, I = 48, x = i => I + (w - I) * (i + 1) / P, y = v => 6 + (hi - Math.log(v)) / (hi - lo) * (h - 12);
  c.font = '13px "Funnel Sans",sans-serif'; c.textAlign = 'right'; c.textBaseline = 'middle'; let uy = 1e9;
  for (const q of hi - lo < 1.6 ? [.6, .8, 1, 1.5, 2, 2.5, 3, 4] : [.2, .5, 1, 2, 5, 10, 20, 50, 100, 200]) if (Math.log(q) > lo && Math.log(q) < hi && uy - y(q) > 24) { uy = y(q); c.fillStyle = tinta('var(--muted)'); c.fillText(num(q * 1000, 0), I - 8, uy); }
  c.beginPath(); c.rect(I, 0, w, h); c.clip(); c.lineJoin = 'round';
  const va = p => { c.beginPath(); c.moveTo(I, y(1)); p.forEach((v, i) => c.lineTo(x(i), y(v))); c.stroke(); };
  r.caminos.forEach(([p, q], i) => { const malo = limite && q > limite; c.strokeStyle = tinta(malo ? 'var(--rojo)' : col || color(K[i % K.length])); c.globalAlpha = malo ? .8 : .34; va(p); });
  c.globalAlpha = 1; c.strokeStyle = tinta('var(--card)'); c.lineWidth = 7; va(r.real); c.strokeStyle = tinta('var(--ink)'); c.lineWidth = 3; va(r.real);
}
/* solo empieza cuando se acerca a la pantalla */
const alVer = (el, f) => { const o = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { o.disconnect(); f(); } }, { rootMargin: '200px' }); o.observe(el); };
