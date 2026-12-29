import test from 'node:test'; import assert from 'node:assert/strict';
import * as c from '../core.js';
const cerca = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);
const compra = (id, f, i, q, p, x = {}) => ({ id, f, i, q, p, tipo: 'compra', ...x });
test('fechas: siguiente, anterior y febrero', () => {
  const L = [{ dia: 15, monto: 5000 }, { dia: 30, monto: 3000 }];
  let r = c.fechas(L, new Date(2026, 11, 28)); assert.equal(c.iso(r.sig.d), '2026-12-30'); assert.equal(r.sig.dias, 2); assert.equal(c.iso(r.ant.d), '2026-12-15');
  r = c.fechas(L, new Date(2026, 11, 30)); assert.equal(r.sig.dias, 0);
  r = c.fechas(L, new Date(2026, 11, 31)); assert.equal(c.iso(r.sig.d), '2027-01-15');
  r = c.fechas(L, new Date(2027, 1, 20)); assert.equal(c.iso(r.sig.d), '2027-02-28');
  r = c.fechas([], new Date()); assert.equal(r.sig, null);
  r = c.fechas([{ dia: 30, monto: 1 }, { dia: 31, monto: 2 }], new Date(2027, 1, 20)); assert.equal(r.sig.monto, 3);
});
test('costo promedio, venta y dividendo', () => {
  const P = c.posiciones([compra(1, '2026-01-01', 'A', 10, 100), compra(2, '2026-02-01', 'A', 10, 200, { c: 10 }), { id: 3, f: '2026-03-01', i: 'A', tipo: 'venta', q: 5, p: 180 }, { id: 4, f: '2026-03-02', i: 'A', tipo: 'dividendo', monto: 50 }]).A;
  assert.equal(P.q, 15); cerca(P.costo, 3010 * .75); cerca(P.realizado, 900 - 752.5); assert.equal(P.div, 50);
});
test('efecto del dólar suma la ganancia', () => {
  const d = { ...c.VACIO(), mov: [compra(1, '2026-01-01', 'V', 2, 1000, { fx: 20 })] };
  const m = { ...c.MERCADO_VACIO(), fx: 18, inst: { V: { p: 990, us: true } } };
  const x = c.resumen(d, m, new Date(2026, 5, 1)).inst[0];
  cerca(x.porInst, (110 - 100) * 20); cerca(x.porInst + x.porDolar, x.g); cerca(x.g, -20);
});
test('cambio desde la fecha anterior no cuenta aportaciones', () => {
  const d = { ...c.VACIO(), fechas: [{ dia: 15, monto: 1 }], mov: [compra(1, '2026-01-01', 'A', 10, 100), compra(2, '2026-06-18', 'A', 10, 120)] };
  const m = { ...c.MERCADO_VACIO(), inst: { A: { p: 125 } }, hist: { A: { '2026-06-12': 118 } } };
  const r = c.resumen(d, m, new Date(2026, 5, 20)); cerca(r.desde.g, 10 * 7 + 10 * 5); cerca(r.desde.pct, 120 / (1180 + 1200)); assert.equal(r.total, 2500);
  assert.equal(c.resumen(d, { ...m, hist: {} }, new Date(2026, 5, 20)).desde, null);
  cerca(r.anio.g, 10 * 25 + 10 * 5);
});
test('sin precio usa el costo y no inventa ganancia', () => {
  const r = c.resumen({ ...c.VACIO(), mov: [compra(1, '2026-01-01', 'A', 1, 100)] }, c.MERCADO_VACIO(), new Date(2026, 5, 1));
  assert.equal(r.total, 100); assert.equal(r.inst[0].sinPrecio, true); assert.equal(r.g, 0);
});
test('recomendaciones caducan al pasar su fecha', () => {
  const d = { ...c.VACIO(), fechas: [{ dia: 30, monto: 3000 }], dec: { b: 'omitida' } };
  const m = { ...c.MERCADO_VACIO(), rec: { fecha: '2026-12-30', items: [{ id: 'a' }, { id: 'b' }] }, opp: [{ id: 'o' }] };
  const en = dia => c.ideas(d, m, c.fechas(d.fechas, dia).sig);
  assert.equal(en(new Date(2026, 11, 30)).recPend.length, 1); assert.equal(en(new Date(2026, 11, 31)).recPend.length, 0); assert.equal(en(new Date(2026, 11, 31)).opp.length, 1);
});
test('cambios repetibles', () => {
  let d = c.VACIO(); const op = { t: 'put', col: 'mov', item: { id: 1, q: 1 } };
  d = c.aplicar(c.aplicar(d, op), op); assert.equal(d.mov.length, 1); assert.equal(c.aplicar(d, { t: 'del', col: 'mov', id: 1 }).mov.length, 0);
});
test('lo que ya tenía: ganancia real, sin inflar el periodo', () => {
  let d = { ...c.VACIO(), fechas: [{ dia: 15, monto: 1 }], mov: [{ id: 1, f: '2026-12-28', i: 'ABC', tipo: 'compra', ini: true, q: 10, p: 1000 / 10, c: 0, vi: 950 }] };
  d = c.aplicar(d, { t: 'precio', i: 'ABC', p: 95, f: '2026-12-29T02:00:00Z' });
  const hoy = new Date(2026, 11, 28); let r = c.resumen(d, c.MERCADO_VACIO(), hoy);
  cerca(r.g, -50); cerca(r.pct, -.05); assert.equal(r.desde, null); cerca(r.anio.g, 0);
  const pr = { act: '2026-12-30T00:00:00Z', fx: 18, inst: { ABC: { p: 97, us: true, n: 'Prueba', t: '2026-12-29T20:00:00Z' } } };
  r = c.resumen(d, c.unir({ inst: { ABC: { s: 'verde' } } }, pr), hoy); cerca(r.total, 970); cerca(r.anio.g, 20); assert.equal(r.inst[0].s, 'verde'); assert.equal(r.inst[0].porInst, undefined);
  pr.inst.ABC.t = '2026-12-28T20:00:00Z'; assert.equal(c.precioDe(d, c.unir(null, pr), 'ABC'), 95);
  assert.equal(c.clave('abc *'), 'ABC'); assert.equal(c.clave('FEMSA UBD'), 'FEMSAUBD');
});
test('resumen del widget', () => {
  const hoy = new Date(2026, 11, 29), d = { ...c.VACIO(), fechas: [{ dia: 15, monto: 1000 }, { dia: 30, monto: 3000 }], mov: [{ id: 1, f: '2026-01-05', i: 'ABC', tipo: 'compra', q: 10, p: 100 }] };
  const m = { ...c.MERCADO_VACIO(), inst: { ABC: { p: 90 } }, rec: { fecha: '2026-12-30', items: [{ id: 'a', a: 3000 }] }, opp: [{ id: 'o', a: 500 }] };
  let w = c.widget(d, m, hoy);
  assert.deepEqual([w.total, w.g, w.p, w.baja, w.opp], ['$900', '−$100', '−10.0%', true, 1]);
  assert.deepEqual(w.fs.map(x => x.f + ' ' + x.t), ['2026-12-30 invierte $3,000', '2027-01-15 invierte $1,000', '2027-01-30 invierte $3,000']);
  w = c.widget({ ...d, dec: { a: 'comprada' } }, m, hoy); assert.equal(w.fs[0].t, 'fecha lista');
  assert.equal(c.widget(c.VACIO(), m, hoy), null);
  const p = c.pendiente({ ...d, mov: [...d.mov, { id: 2, f: '2026-12-28', i: 'X', tipo: 'compra', q: 1, p: 1000, ade: '2026-12-30' }] }, m, c.fechas(d.fechas, hoy).sig);
  assert.equal(p.ade, 1000); assert.equal(p.falta, 2000);
});
test('ahorro con rendimiento diario', () => {
  const hoy = new Date(2026, 0, 11), x = { a: 10000, r: 15, f: '2026-01-10' };
  cerca(c.ahorro(x, hoy).a, 10000 + 10000 * .15 / 365); cerca(c.ahorro(x, new Date(2026, 0, 10)).a, 10000);
  assert.ok(Math.abs(c.ahorro(x, new Date(2027, 0, 10)).a - 10000 * (1 + .15 / 365) ** 365) < .001);
  cerca(c.ahorro({ a: 30000, r: 15, tope: 25000, r2: 7, f: '2026-01-11' }, hoy).dia, (25000 * .15 + 5000 * .07) / 365);
  cerca(c.ahorro({ a: 30000, r: 15, tope: 25000, f: '2026-01-11' }, hoy).dia, 25000 * .15 / 365);
  cerca(c.ahorro({ a: 500 }, hoy).a, 500);
  const r = c.resumen({ ...c.VACIO(), ahorros: [{ id: 1, n: 'A', k: 'MXN', ...x }] }, c.MERCADO_VACIO(), hoy); cerca(r.total, 10000 + 1500 / 365);
});
test('cuándo pedir precios', () => {
  const v = (act, h) => c.viejos(act, new Date(h));
  assert.equal(v('2026-12-29T17:00:00Z', '2026-12-29T17:10:00Z'), false); assert.equal(v('2026-12-29T17:00:00Z', '2026-12-29T17:20:00Z'), true);
  assert.equal(v('2026-12-29T21:28:00Z', '2026-12-29T23:00:00Z'), false); assert.equal(v('2026-12-29T18:26:00Z', '2026-12-29T23:00:00Z'), true);
  assert.equal(v('2027-01-01T21:29:00Z', '2027-01-03T18:00:00Z'), false); assert.equal(v('2026-12-31T21:29:00Z', '2027-01-04T05:00:00Z'), true); assert.equal(v(undefined, '2026-12-29T17:10:00Z'), true);
});
