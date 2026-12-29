// Cálculos de la app. Sin acceso a pantalla ni red, para poder probarlos.
export const VACIO = () => ({ v: 1, mov: [], fechas: [], ahorros: [], metas: { anual: 0, largo: 0 }, dec: {}, precios: {} });
export const MERCADO_VACIO = () => ({ v: 1, act: null, fx: null, fxh: {}, inst: {}, hist: {}, rec: null, opp: [] });

export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fechaDe = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d); };
export const num = t => { const x = parseFloat(String(t ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(x) ? x : 0; };

// Cambios que se aplican igual a la copia del teléfono y a la de GitHub
export function aplicar(datos, op) {
  const d = structuredClone(datos);
  if (op.t === 'put') { const l = d[op.col], i = l.findIndex(x => x.id === op.item.id); if (i < 0) l.push(op.item); else l[i] = op.item; }
  if (op.t === 'del') d[op.col] = d[op.col].filter(x => x.id !== op.id);
  if (op.t === 'meta') d.metas[op.k] = op.val;
  if (op.t === 'dec') { if (op.val) d.dec[op.id] = op.val; else delete d.dec[op.id]; }
  if (op.t === 'precio') d.precios = { ...d.precios, [op.i]: { p: op.p, f: op.f } };
  return d;
}
// "VOO *" y "FEMSA UBD" quedan como VOO y FEMSAUBD
export const clave = t => String(t).toUpperCase().replace(/[^A-Z0-9.&-]/g, '').slice(0, 16);

// Junta el análisis con los precios automáticos
export function unir(analisis, precios) {
  const m = { ...MERCADO_VACIO(), ...analisis }; if (!precios) return m;
  const inst = { ...m.inst }; for (const [i, x] of Object.entries(precios.inst || {})) inst[i] = { ...x, ...inst[i], p: x.p, t: x.t };
  return { ...m, inst, act: precios.act, fx: precios.fx, fxh: precios.fxh || {}, hist: precios.hist || {} };
}
// ¿Hay precios más nuevos que pedir? Mercado abierto: cada 15 min. Cerrado: hasta tener el cierre (horas UTC, invierno y verano)
export function viejos(act, ahora) {
  const t = Date.parse(act || 0) || 0, d = new Date(ahora), m = d.getUTCHours() * 60 + d.getUTCMinutes(), habil = [1, 2, 3, 4, 5].includes(d.getUTCDay());
  if (habil && m >= 810 && m < 1290) return +ahora - t > 9e5;
  const c = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 21, 20)); if (c > ahora) c.setUTCDate(c.getUTCDate() - 1);
  while (!(c.getUTCDay() % 6)) c.setUTCDate(c.getUTCDate() - 1);
  return t < +c;
}
// El precio más reciente: el automático o el que escribiste
export function precioDe(datos, mercado, i) {
  const a = mercado.inst[i], b = datos.precios?.[i];
  return a?.p != null && (!b || (a.t || mercado.act || '') >= b.f) ? a.p : b?.p ?? null;
}
const alDia = (h, f) => { const k = Object.keys(h || {}).filter(x => x <= f).sort().pop(); return k ? h[k] : 0; };

// Fecha de inversión siguiente (hoy cuenta) y anterior
export function fechas(lista, hoy) {
  const T = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()), out = [];
  for (let k = -2; k <= 2; k++) for (const f of lista) {
    const ult = new Date(T.getFullYear(), T.getMonth() + k + 1, 0).getDate();
    out.push({ d: new Date(T.getFullYear(), T.getMonth() + k, Math.min(f.dia, ult)), monto: f.monto });
  }
  out.sort((a, b) => a.d - b.d);
  const sig = out.find(x => x.d >= T) || null;
  if (sig) { sig.monto = out.filter(x => +x.d === +sig.d).reduce((a, x) => a + x.monto, 0); sig.dias = Math.round((sig.d - T) / 864e5); }
  return { sig, ant: out.filter(x => x.d < T).pop() || null };
}

// Ahorro con rendimiento: tasa anual r%, pagada y reinvertida cada día. Arriba de `tope` paga r2%
const interes = (s, x) => (x.tope && s > x.tope ? x.tope * x.r + (s - x.tope) * (x.r2 || 0) : s * x.r) / 36500;
export function ahorro(x, hoy) {
  if (!x.r || !x.f) return { a: x.a, dia: 0 };
  const [y, m, d] = x.f.split('-').map(Number), n = Math.min(7300, Math.round((Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) - Date.UTC(y, m - 1, d)) / 864e5));
  let a = x.a; for (let i = 0; i < n; i++) a += interes(a, x);
  return { a, dia: interes(a, x) };
}

const orden = m => [...m].sort((a, b) => a.f < b.f ? -1 : a.f > b.f ? 1 : (a.tipo === 'venta') - (b.tipo === 'venta'));

// Posiciones con costo promedio, hasta una fecha (inclusive)
export function posiciones(mov, hasta = '9999', fxh) {
  const P = {};
  for (const m of orden(mov)) {
    if (m.f > hasta) continue;
    const p = P[m.i] ||= { i: m.i, q: 0, costo: 0, costoUsd: 0, fxOk: true, realizado: 0, div: 0 };
    if (m.tipo === 'dividendo') { p.div += m.monto; continue; }
    const c = m.c || 0;
    if (m.tipo === 'venta') {
      const q = Math.min(m.q, p.q), parte = p.q ? q / p.q : 0;
      p.realizado += q * m.p - c - p.costo * parte;
      p.costo -= p.costo * parte; p.costoUsd -= p.costoUsd * parte; p.q -= q;
      if (p.q < 1e-9) { p.q = 0; p.costo = 0; p.costoUsd = 0; p.fxOk = true; }
    } else {
      p.q += m.q; p.costo += m.q * m.p + c;
      const fx = m.fx || (!m.ini && alDia(fxh, m.f)); // de lo que ya tenías no se sabe a qué dólar se compró
      if (fx) p.costoUsd += (m.q * m.p + c) / fx; else p.fxOk = false;
    }
  }
  return P;
}

// Último precio conocido en o antes de una fecha (máximo 10 días de antigüedad)
export function precioEn(hist, i, f) {
  const h = hist?.[i]; if (!h) return null;
  const min = iso(new Date(+fechaDe(f) - 10 * 864e5));
  const k = Object.keys(h).filter(x => x <= f && x >= min).sort().pop();
  return k ? h[k] : null;
}

// Dinero neto que entró a inversiones después de `desde`: compras menos ventas y dividendos
// Lo que ya tenías entra con su valor del día en que lo registraste
const pagado = m => m.ini && m.vi ? m.vi : m.q * m.p + (m.c || 0);
const flujo = (mov, i, desde) => mov.filter(m => m.i === i && m.f > desde).reduce((a, m) =>
  a + (m.tipo === 'compra' ? pagado(m) : m.tipo === 'venta' ? -(m.q * m.p - (m.c || 0)) : -m.monto), 0);
const entradas = (mov, i, desde) => mov.filter(m => m.i === i && m.f > desde && m.tipo === 'compra').reduce((a, m) => a + pagado(m), 0);

// Ganancia de un periodo. null si falta algún precio de inicio.
export function periodo(datos, mercado, desde) {
  const antes = posiciones(datos.mov, desde), hoy = posiciones(datos.mov);
  let g = 0, base = 0; const por = {};
  for (const i of new Set([...Object.keys(antes), ...Object.keys(hoy)])) {
    const q0 = antes[i]?.q || 0, q1 = hoy[i]?.q || 0;
    if (!q0 && !entradas(datos.mov, i, desde) && !flujo(datos.mov, i, desde)) continue;
    const p0 = q0 ? precioEn(mercado.hist, i, desde) : 0, p1 = q1 ? precioDe(datos, mercado, i) : 0;
    if (p0 == null || p1 == null) return null;
    const v0 = q0 * p0, x = q1 * p1 - v0 - flujo(datos.mov, i, desde);
    por[i] = x; g += x; base += v0 + entradas(datos.mov, i, desde);
  }
  return base ? { g, pct: g / base, por } : null;
}

export function resumen(datos, mercado, hoy) {
  const fx = mercado.fx, P = posiciones(datos.mov, '9999', mercado.fxh), inst = [];
  for (const p of Object.values(P)) {
    if (!p.q) continue;
    const m = mercado.inst[p.i] || {}, px = precioDe(datos, mercado, p.i), sinPrecio = px == null, val = sinPrecio ? p.costo : p.q * px;
    const r = { ...p, n: m.n || '', us: !!m.us, s: m.s || null, w: m.w || '', fuentes: m.fuentes || [], sec: m.sec, pais: m.pais, sinPrecio, val, g: val - p.costo };
    if (r.us && fx && !sinPrecio) {
      r.usd = val / fx;
      if (p.fxOk && p.costoUsd) { const fx0 = p.costo / p.costoUsd; r.porInst = (r.usd - p.costoUsd) * fx0; r.porDolar = r.g - r.porInst; }
    }
    inst.push(r);
  }
  inst.sort((a, b) => b.val - a.val);
  const s = (l, k) => l.reduce((a, x) => a + (x[k] || 0), 0);
  const ahorros = datos.ahorros.map(x => ({ ...x, ...ahorro(x, hoy) })).map(x => ({ ...x, mx: x.k === 'USD' ? (fx ? x.a * fx : null) : x.a }));
  const inv = s(inst, 'val'), costo = s(inst, 'costo'), total = inv + s(ahorros, 'mx');
  const F = fechas(datos.fechas, hoy);
  const dol = [...inst.filter(x => x.usd).map(x => [x.i, x.usd]), ...ahorros.filter(x => x.k === 'USD' && x.a > 0).map(x => [x.n || 'Sin nombre', x.a])];
  return {
    inst, ahorros, inv, costo, total, fx, dol, dolTot: dol.reduce((a, x) => a + x[1], 0),
    g: inv - costo, pct: costo ? (inv - costo) / costo : null,
    extra: Object.values(P).reduce((a, p) => a + p.realizado + p.div, 0),
    ...F,
    // solo si ya había inversiones registradas en esa fecha
    desde: F.ant && Object.values(posiciones(datos.mov, iso(F.ant.d))).some(p => p.q) ? periodo(datos, mercado, iso(F.ant.d)) : null,
    anio: rendimientoAnual(datos, mercado, hoy),
  };
}

// Rendimiento del año: desde el 31 de diciembre anterior, o desde tu primera compra si fue este año
export const rendimientoAnual = (datos, mercado, hoy) => periodo(datos, mercado, `${hoy.getFullYear() - 1}-12-31`);

// Valor de las inversiones en cada día con precios
export function serie(datos, mercado) {
  const dias = [...new Set(Object.values(mercado.hist || {}).flatMap(h => Object.keys(h)))].sort(), out = [];
  for (const f of dias) {
    const P = Object.values(posiciones(datos.mov, f)).filter(p => p.q); if (!P.length) continue;
    let v = 0; for (const p of P) { const x = precioEn(mercado.hist, p.i, f); if (x == null) { v = null; break; } v += x * p.q; }
    if (v != null) out.push({ f, v });
  }
  return out;
}

// Ideas visibles: las de la fecha caducan al terminar ese día
export function ideas(datos, mercado, sig) {
  const libre = x => !datos.dec[x.id];
  const rec = mercado.rec && sig && mercado.rec.fecha === iso(sig.d) ? mercado.rec.items : [];
  return { rec, recPend: rec.filter(libre), opp: (mercado.opp || []).filter(libre) };
}
export const adelantado = (datos, sig) => sig ? datos.mov.filter(m => m.ade === iso(sig.d)).reduce((a, m) => a + m.q * m.p + (m.c || 0), 0) : 0;

// Lo que falta comprar en la fecha: lo adelantado en oportunidades se descuenta
export function pendiente(datos, mercado, sig) {
  const I = ideas(datos, mercado, sig), ade = adelantado(datos, sig), suma = I.rec.reduce((a, o) => a + o.a, 0), libre = sig ? Math.max(0, sig.monto - ade) : 0;
  if (ade && suma > libre) I.recPend = I.recPend.map(o => ({ ...o, a: o.a * libre / suma }));
  return { ...I, ade, falta: I.rec.length ? I.recPend.reduce((a, o) => a + o.a, 0) : libre };
}

// Resumen corto para el widget. Lleva las próximas fechas para no depender de cuándo se actualice
export function widget(datos, mercado, hoy) {
  if (!datos.mov.length && !datos.ahorros.length) return null;
  const R = resumen(datos, mercado, hoy), $ = v => '$' + Math.round(Math.abs(v)).toLocaleString('es-MX'), s = v => v < 0 ? '−' : '+', fs = [];
  for (let d = hoy, i = 0; i < 3; i++) {
    const { sig } = fechas(datos.fechas, d); if (!sig) break;
    const I = pendiente(datos, mercado, sig);
    fs.push(I.falta >= .5 ? { f: iso(sig.d), t: 'invierte ' + $(I.falta), o: 'toca invertir' } : { f: iso(sig.d), t: 'fecha lista', o: 'fecha lista' });
    d = new Date(sig.d.getFullYear(), sig.d.getMonth(), sig.d.getDate() + 1);
  }
  const hay = R.pct != null && R.inst.some(i => !i.sinPrecio);
  return { v: 1, e: +hoy, total: $(R.total), g: hay ? s(R.g) + $(R.g) : '', p: hay ? s(R.pct) + (Math.abs(R.pct) * 100).toFixed(1) + '%' : '', baja: hay && R.g < 0, fs, opp: ideas(datos, mercado, null).opp.length };
}

// Peso de cada sector o país dentro de las inversiones
export const reparto = (inst, k) => { const t = inst.reduce((a, x) => a + x.val, 0), o = {}; for (const x of inst) { const n = x[k] || 'Sin clasificar'; o[n] = (o[n] || 0) + x.val / t; } return Object.entries(o).sort((a, b) => b[1] - a[1]); };
