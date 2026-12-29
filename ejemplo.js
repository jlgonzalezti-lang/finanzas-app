// Datos inventados para ver la app con ?ejemplo
import { iso, fechas } from './core.js';
export function ejemplo() {
  const hoy = new Date(), F = [{ id: 'f1', dia: 15, monto: 5000 }, { id: 'f2', dia: 30, monto: 3000 }], { sig, ant } = fechas(F, hoy);
  const dia = n => iso(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - n)), fx = 17.9, hist = {};
  const I = { VOO: ['500 empresas de EE. UU.', 6, 540 * 18.9, 612 * fx, 18.9, 603 * 18.05, 'Índice', 'Estados Unidos'], MCD: ["McDonald's", 8, 298 * 18.6, 289 * fx, 18.6, 293 * 18.05, 'Consumo', 'Estados Unidos'], WALMEX: ['Walmart de México', 400, 58.2, 61.9, 0, 61.1, 'Consumo', 'México'], FUNO11: ['Fibra Uno, inmuebles', 600, 24.1, 26.3, 0, 26.6, 'Inmuebles', 'México'] };
  const S = { VOO: ['verde', 'Va bien y te diversifica.'], MCD: ['amarillo', 'Baja junto con el dólar; el negocio no ha cambiado.'], WALMEX: ['verde', 'Crece de forma estable.'], FUNO11: ['verde', 'Aporta rentas periódicas.'] };
  const inst = {}, mov = [];
  for (const [i, [n, q, p0, p, f, ph, sec, pais]] of Object.entries(I)) {
    inst[i] = { n, p, us: !!f, s: S[i][0], w: S[i][1], sec, pais, fuentes: [], his: i === 'VOO' ? { t: [{ d: '2016-12', n: 10, x: 3.4, a: 13 }, { d: '2010-09', n: 16.3, x: 9.1, a: 14.5 }], baja: -21.3, cuando: '2022-09' } : { t: [{ d: '2019-05', n: 7.6, x: 1.5, a: 5.5 }], baja: -28, cuando: '2020-03' } };
    mov.push({ id: 'm' + i, f: dia(200), i, tipo: 'compra', q, p: p0, ...(f && { fx: f }) });
    hist[i] = {}; for (let k = 200; k >= 0; k -= 5) hist[i][dia(k)] = p0 + (p - p0) * (1 - k / 200) + p0 * .006 * Math.sin(k / 13);
    hist[i][iso(ant.d)] = ph; hist[i][dia(0)] = p;
  }
  const it = (id, t, a, us, w) => ({ id, t, a, us, w, fuentes: [] });
  return {
    datos: { v: 1, mov, fechas: F, ahorros: [{ id: 'a1', n: 'CETES', a: 37150, k: 'MXN' }, { id: 'a3', n: 'Nu', a: 30000, k: 'MXN', r: 13, tope: 25000, r2: 6, f: dia(20) }, { id: 'a2', n: 'Revolut', a: 600, k: 'USD' }], metas: { anual: 10, largo: 1000000 }, dec: {} },
    mercado: { v: 1, act: new Date().toISOString(), fx, fxh: {}, inst, hist, rec: { fecha: iso(sig.d), items: [it('r1', 'VOO', sig.monto * .5, true, 'Es la base de tu portafolio: unas 500 empresas de Estados Unidos en un solo instrumento.'), it('r2', 'MCD', sig.monto * .3, true, 'Está debajo de tu precio de compra y sigue dentro del peso que definiste.'), it('r3', 'WALMEX', sig.monto * .2, false, 'Suma pesos a un portafolio que ya depende mucho del dólar.')] }, opp: [it('o1', 'VXUS', 1000, true, 'No lo tienes. Agrega empresas de fuera de Estados Unidos, que hoy te faltan.')] },
  };
}
