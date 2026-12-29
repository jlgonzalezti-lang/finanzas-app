import * as C from './core.js';
import { E, alCambiar, cambiar, sincronizar, conectar, desconectar, activarAvisos, avisosActivos, pedirPrecios } from './datos.js';
import { ejemplo } from './ejemplo.js';

const $ = s => document.querySelector(s), app = $('#app'), hoja = $('#hoja');
const x = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const n0 = v => Math.round(Math.abs(v)).toLocaleString('es-MX'), nf = v => v ? v.toLocaleString('es-MX', { maximumFractionDigits: 6 }) : '';
const m = v => (v < -.5 ? '−' : '') + '$' + n0(v), u = v => 'US$' + n0(v), sg = v => (v < 0 ? '−' : '+') + '$' + n0(v), cl = v => v < 0 ? 'down' : 'up';
const pc = v => (v < 0 ? '−' : '+') + (Math.abs(v) * 100).toFixed(1) + '%', p0 = v => Math.round(v * 100) + '%';
const ff = (d, o = { day: 'numeric', month: 'long' }) => d.toLocaleDateString('es-MX', o), may = s => s[0].toUpperCase() + s.slice(1);
const US = '<span class="usd">US$</span>', id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const LUZ = { verde: ['up', 'Mantener o comprar'], amarillo: ['warn', 'Vigilar'], rojo: ['down', 'Revisar'] };
const fuentes = l => { const v = (l || []).filter(f => /^https:\/\//.test(f.u)); return v.length ? `<p class="sub fue">Fuentes: ${v.map(f => `<a href="${x(f.u)}" target="_blank" rel="noopener noreferrer">${x(f.t)}</a>`).join(', ')}</p>` : ''; };
const barra = v => `<progress max="1" value="${Math.max(0, Math.min(1, v || 0))}"></progress>`;
let deshacer = null;

const linea = (r, t) => `<p class="since pad"><span class="${cl(r.g)}">${sg(r.g)} (${pc(r.pct)})</span> <small>${t}</small></p>`;
function grafica(s) {
  if (s.length < 3) return '';
  const W = 400, H = 112, v = s.map(p => p.v), lo = Math.min(...v), hi = Math.max(...v), t0 = +C.fechaDe(s[0].f), t1 = +C.fechaDe(s.at(-1).f);
  const pts = s.map(p => `${((+C.fechaDe(p.f) - t0) / (t1 - t0) * W).toFixed(1)} ${(H - 12 - (p.v - lo) / (hi - lo || 1) * (H - 24)).toFixed(1)}`).join('L');
  return `<svg id="chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Valor de tus inversiones desde ${x(ff(C.fechaDe(s[0].f)))}"><path class="area" d="M${pts}L${W} ${H}L0 ${H}Z"/><path class="lin" d="M${pts}"/></svg><div class="axis pad"><span>${x(ff(C.fechaDe(s[0].f), { day: 'numeric', month: 'short', year: 'numeric' }))}</span><span>Tus inversiones</span></div>`;
}
const idea = o => `<details class="idea" data-k="i${x(o.id)}"><summary><span>${x(o.t)}${o.us ? US : ''}</span><span class="r">${m(o.a)}</span></summary><p>${x(o.w)}</p>${fuentes(o.fuentes)}<div class="act"><button class="yes" data-a="comprada" data-id="${x(o.id)}">Comprada</button><button data-a="omitir" data-id="${x(o.id)}">Omitir</button></div></details>`;
const hecho = g => deshacer?.g === g ? `<div class="done"><span>${x(deshacer.t)}: ${deshacer.v}</span><button data-a="deshacer">Deshacer</button></div>` : '';

const tramo = z => z.n === 10 ? 'Últimos 10 años' : `Desde ${z.d.slice(0, 4)}`;
const alAnio = v => `${v < 0 ? '−' : '+'}${nf(Math.abs(v)) || 0}%`;
function historico() {
  const M = E.mercado, l = C.resumen(E.datos, M, new Date()).inst.map(i => ({ ...i, h: M.inst[i.i]?.his })), con = l.filter(i => i.h?.t?.length), sin = l.filter(i => !i.h?.t?.length);
  return `<header class="pad"><span>${E.ejemplo ? '<b class="warn">Datos inventados</b>' : 'Histórico'}</span></header><h1 class="tit pad">Cuánto ha subido lo que tienes</h1><div class="hist">${con.map(({ i, n, us, h: { t, baja, cuando } }) => `<details class="row" data-k="h${x(i)}"><summary><b>${x(i)}${us ? US : ''}</b><b class="r ${cl(t[0].a)}">${alAnio(t[0].a)}</b><span class="sub">${x(n)}</span><span class="r sub">al año, ${t[0].n === 10 ? '10 años' : `desde ${t[0].d.slice(0, 4)}`}</span></summary><div class="body"><dl>${t.map(q => `<dt>${tramo(q)}</dt><dd class="${cl(q.a)}">${alAnio(q.a)} al año</dd>`).join('')}<dt>$10,000 de ${t[0].n === 10 ? 'hace 10 años' : t[0].d.slice(0, 4)} hoy serían</dt><dd>${m(t[0].x * 1e4)}</dd>${baja < 0 ? `<dt>Peor caída, en ${cuando.slice(0, 4)}</dt><dd class="down">${alAnio(baja)}</dd>` : ''}</dl></div></details>`).join('')}</div>${sin.length ? `<p class="pad sub sinh">Sin historia suficiente: ${x(sin.map(i => i.i).join(', '))}.</p>` : ''}${l.length ? '' : '<p class="pad sub">Aquí verás el histórico de lo que registres.</p>'}<p class="foot pad">En pesos y con dividendos, con el precio de cada fin de mes. Lo que pasó antes no garantiza lo que viene.</p>`;
}
const nav = document.querySelector('#nav');
let vista = 'inicio';
nav.onclick = e => { const b = e.target.closest('[data-v]'); if (!b || b.dataset.v === vista) return; vista = b.dataset.v; pintar(); scrollTo(0, 0); };

function pintar() {
  for (const b of nav.children) b.toggleAttribute('aria-current', b.dataset.v === vista);
  const abiertos = new Set([...app.querySelectorAll('details[open]')].map(d => d.dataset.k));
  if (vista === 'historico') { app.innerHTML = historico(); for (const d of app.querySelectorAll('details')) d.open = abiertos.has(d.dataset.k); return; }
  const { datos: D, mercado: M } = E, R = C.resumen(D, M, new Date()), I = C.pendiente(D, M, R.sig), ade = I.ade;
  if (!E.ejemplo) try { const w = C.widget(D, M, new Date()); if (w) window.Android?.resumen?.(JSON.stringify(w)); } catch { }
  const vacio = !D.mov.length && !D.ahorros.length;
  let h = `<header class="pad"><span>${E.ejemplo ? '<b class="warn">Datos inventados</b>' : 'Mi dinero'}</span><button class="ico" data-a="ajustes" aria-label="Ajustes"><svg viewBox="0 0 24 24"><path d="M4 7h9m5 0h2M4 17h2m5 0h9"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/></svg></button></header><p class="total pad">${m(R.total)}</p>`;
  if (R.pct != null && R.inst.some(i => !i.sinPrecio)) h += linea(R, 'en tus inversiones');
  if (R.desde && R.ant) h += linea(R.desde, `desde el ${ff(R.ant.d)}`);
  if (E.estado) h += `<p class="pad aviso">${x(E.estado)}</p>`;
  h += grafica(C.serie(D, M));
  if (R.dolTot) h += `<details class="row marco" data-k="dol"><summary><b>${US.replace('usd', 'usd iz')}En dólares</b><b class="r">${u(R.dolTot)}</b><span class="sub">${x(R.dol.map(d => d[0]).join(', '))}</span><span class="r sub">${R.fx && R.total ? p0(R.dolTot * R.fx / R.total) + ' de tu dinero' : ''}</span></summary><div class="body"><dl>${R.dol.map(d => `<dt>${x(d[0])}</dt><dd>${u(d[1])}${R.fx ? ' = ' + m(d[1] * R.fx) : ''}</dd>`).join('')}</dl><p class="sub">${R.fx ? `1 dólar = $${R.fx.toFixed(2)}. ` : 'Falta el precio del dólar para sumarlos a tu total. '}Lo que compras del extranjero en GBM se paga en pesos, pero su valor sube y baja con el dólar.</p></div></details>`;
  // próxima fecha
  if (R.sig) {
    const w = may(ff(R.sig.d, { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')), q = R.sig.dias;
    const t = I.recPend.length ? `Invierte ${m(I.falta)}` : I.rec.length ? 'Listo para esta fecha' : `Invierte ${m(I.falta)}`;
    h += `<section class="next"><div class="when"><span>${x(w)}</span><span>${q ? q === 1 ? 'Mañana' : `En ${q} días` : 'Hoy'}</span></div><p class="buy">${t}</p>${ade ? `<p class="nota">Ya adelantaste ${m(ade)} de ${m(R.sig.monto)}</p>` : ''}${I.rec.length ? '' : '<p class="nota">La recomendación aparece unos días antes</p>'}${I.recPend.map(idea).join('')}${hecho('F')}</section>`;
  } else h += `<section class="next"><p class="buy">¿Cuándo inviertes?</p><p class="nota">Elige tus días del mes y cuánto en cada uno</p><div class="act"><button class="yes" data-a="fecha">Agregar fecha</button></div></section>`;
  if (I.opp.length || deshacer?.g === 'O') h += `<section class="opp"><p class="buy">${I.opp.length === 1 ? '1 oportunidad' : I.opp.length ? I.opp.length + ' oportunidades' : 'Sin oportunidades pendientes'}</p><p class="sub">Se toma del monto de tu próxima fecha</p>${I.opp.map(idea).join('')}${hecho('O')}</section>`;
  // instrumentos
  h += `<h2 class="pad">Mis instrumentos</h2>${R.inst.length ? '' : `<p class="pad sub">${vacio ? 'Registra lo que ya tienes en GBM para empezar.' : 'Todavía no hay compras.'}</p>`}<div>`;
  for (const i of R.inst) {
    const l = LUZ[i.s];
    h += `<details class="row" data-k="p${x(i.i)}"><summary><b>${x(i.i)}${i.us ? US : ''}</b><b class="r">${m(i.val)}</b><span class="sub">${x(i.n)}${i.s && i.s !== 'verde' ? `${i.n ? ' · ' : ''}<span class="${l[0]}">${l[1]}</span>` : ''}</span><span class="r g ${i.sinPrecio ? 'sub' : cl(i.g)}">${i.sinPrecio ? 'Falta precio' : `${sg(i.g)} (${pc(i.costo ? i.g / i.costo : 0)})`}</span></summary><div class="body">${l ? `<p class="luz"><span class="${l[0]}">● ${l[1]}.</span> ${x(i.w)}</p>${fuentes(i.fuentes)}` : ''}<dl><dt>Títulos</dt><dd>${nf(i.q)}</dd><dt>Invertido</dt><dd>${m(i.costo)}</dd>${i.usd ? `<dt>Valor en dólares</dt><dd>${u(i.usd)}</dd>` : ''}${R.desde && i.i in R.desde.por ? `<dt>Desde tu fecha anterior</dt><dd class="${cl(R.desde.por[i.i])}">${sg(R.desde.por[i.i])}</dd>` : ''}${i.porInst != null ? `<dt>Por el instrumento</dt><dd class="${cl(i.porInst)}">${sg(i.porInst)}</dd><dt>Por el dólar</dt><dd class="${cl(i.porDolar)}">${sg(i.porDolar)}</dd>` : ''}${i.div ? `<dt>Dividendos</dt><dd>${m(i.div)}</dd>` : ''}</dl><div class="act pl"><button data-a="mov" data-i="${x(i.i)}">Registrar</button><button data-a="lista" data-i="${x(i.i)}">Movimientos</button></div>${M.inst[i.i]?.p == null ? `<div class="act pl"><button data-a="valor" data-i="${x(i.i)}">Actualizar valor</button></div>` : ''}</div></details>`;
  }
  h += `</div><button class="add" data-a="mov">Registrar compra</button><h2 class="pad">Mis ahorros</h2><div>${R.ahorros.map(a => `<button class="row fila" data-a="ahorro" data-id="${x(a.id)}"><b>${x(a.n)}${a.k === 'USD' ? US : ''}</b><b class="r">${a.mx == null ? u(a.a) : m(a.mx)}</b><span class="sub">${a.k === 'USD' ? u(a.a) + ' en dólares' : a.r ? '' : 'En pesos'}${a.r ? `${a.k === 'USD' ? ' · ' : ''}${nf(a.r)}% al año · <span class="up">+${cts(a.dia, a.k)} al día</span>` : ''}</span><span class="r edit">Editar</span></button>`).join('')}</div><button class="add" data-a="ahorro">Agregar ahorro</button>`;
  // plan
  const { anual, largo } = D.metas, mensual = D.fechas.reduce((a, f) => a + f.monto, 0), y = R.anio;
  h += `<h2 class="pad">Mi plan</h2><div><button class="row fila" data-a="fechas"><b>Mis fechas</b><b class="r">${m(mensual)} al mes</b><span class="sub">${x([...D.fechas].sort((a, b) => a.dia - b.dia).map(f => `Día ${f.dia}: ${m(f.monto)}`).join(', ') || 'Sin fechas')}</span><span class="r edit">Editar</span></button>
<details class="row" data-k="anual"><summary><b>Meta anual</b><b class="r">${anual ? (y ? pc(y.pct) + ' de ' : '') + nf(anual) + '%' : 'Sin meta'}</b><span class="sub">Rendimiento de ${new Date().getFullYear()}</span></summary><div class="body">${anual && y ? barra(y.pct * 100 / anual) : ''}<button data-a="meta" data-id="anual">Editar meta</button></div></details>
<details class="row" data-k="largo"><summary><b>Meta a largo plazo</b><b class="r">${largo ? p0(R.total / largo) : 'Sin meta'}</b><span class="sub">${largo ? `Vas en ${m(R.total)} de ${m(largo)}` : 'Cuánto quieres juntar'}</span></summary><div class="body">${largo ? barra(R.total / largo) : ''}<button data-a="meta" data-id="largo">Editar meta</button></div></details>`;
  if (R.inst.some(i => i.sec || i.pais)) h += `<details class="row" data-k="div"><summary><b>Diversificación</b><b class="r">${p0(C.reparto(R.inst, 'sec')[0][1])} ${x(C.reparto(R.inst, 'sec')[0][0])}</b><span class="sub">Por sector y país</span></summary><div class="body">${['sec', 'pais'].map(k => `<p class="sub">${k === 'sec' ? 'Sector' : 'País'}</p>${C.reparto(R.inst, k).map(([n, v]) => `<div class="rep"><span>${x(n)}</span><span>${p0(v)}</span></div>${barra(v)}`).join('')}`).join('')}</div></details>`;
  if (R.extra) h += `<div class="row fila"><b>Dividendos</b><b class="r ${cl(R.extra)}">${sg(R.extra)}</b><span class="sub">Dinero ya recibido</span></div>`;
  h += `</div><p class="foot pad">${E.pidiendo ? 'Buscando precios nuevos… ' : M.act ? `Precios actualizados el ${ff(new Date(M.act), { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).replace(/\.$/, '')}. ` : ''}Es análisis, no garantía. Montos en pesos.</p>`;
  app.innerHTML = h;
  for (const d of app.querySelectorAll('details')) d.open = abiertos.has(d.dataset.k);
}

// Hojas de captura
const cts = (v, k) => (k === 'USD' ? 'US$' : '$') + v.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const campo = (n, t, v = '', a = 'inputmode="decimal"') => `<label>${t}<input name="${n}" value="${x(v)}" autocomplete="off" ${a}></label>`;
function abrir(titulo, cuerpo, alGuardar, { borrar, boton = 'Guardar' } = {}) {
  hoja.innerHTML = `<form><h2 id="hojaT">${x(titulo)}</h2>${cuerpo}<p class="err" role="alert"></p><div class="act pl">${boton ? `<button class="yes">${boton}</button>` : ''}${borrar ? '<button type="button" data-b>Borrar</button>' : ''}<button type="button" data-c>${boton ? 'Cancelar' : 'Cerrar'}</button></div></form>`;
  const f = hoja.firstChild;
  f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector('.yes'); if (b) b.disabled = true; const err = await alGuardar?.(Object.fromEntries(new FormData(f)), f); if (b) b.disabled = false; if (err) f.querySelector('.err').textContent = err; else if (hoja.firstChild === f) hoja.close(); };
  f.querySelector('[data-c]').onclick = () => hoja.close();
  if (borrar) f.querySelector('[data-b]').onclick = () => { borrar(); hoja.close(); };
  if (!hoja.open) hoja.showModal();
  return f;
}
hoja.onclick = e => { if (e.target === hoja) hoja.close(); };

function hojaMov(pre = {}, alListo) {
  const D = E.datos, M = E.mercado, hoy = C.iso(new Date()), nombres = [...new Set([...Object.keys(M.inst), ...D.mov.map(z => z.i)])];
  const tipo = pre.ini ? 'ini' : pre.tipo || (pre.i || D.mov.length ? 'compra' : 'ini');
  const dos = v => v ? String(Math.round(v * 100) / 100) : '', total = pre.q && pre.p ? pre.q * pre.p + (pre.c || 0) : 0;
  const f = abrir(pre.id ? 'Editar' : 'Registrar', `<div class="seg">${[['ini', 'Ya lo tengo'], ['compra', 'Compra nueva'], ['dividendo', 'Dividendo']].map(([v, t]) => `<label><input type="radio" name="tipo" value="${v}" ${tipo === v ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
<div class="two">${campo('i', 'Instrumento', pre.i, 'list="lis" autocapitalize="characters" placeholder="VOO" maxlength="20"')}<div class="noDiv">${campo('q', 'Títulos', nf(pre.q || 0))}</div></div><datalist id="lis">${nombres.map(n => `<option value="${x(n)}">`).join('')}</datalist>
<div class="noIni">${campo('f', 'Fecha', pre.f || hoy, `type="date" max="${hoy}"`)}</div>
${campo('tot', '<span class="tt"></span>', dos(pre.monto || (pre.id ? total : 0)))}<div class="siIni">${campo('vi', 'Valor actual en pesos', dos(pre.vi))}</div><p class="sub tot"></p>`, v => {
    const i = C.clave(v.i), tot = C.num(v.tot), q = C.num(v.q), ini = v.tipo === 'ini', o = { id: pre.id || id(), f: ini ? pre.ini ? pre.f : hoy : v.f, i, tipo: ini ? 'compra' : v.tipo }, ops = [];
    if (!i) return 'Falta el instrumento.';
    if (!o.f || o.f > hoy) return 'Revisa la fecha.';
    if (v.tipo === 'dividendo') { if (!tot) return 'Falta cuánto recibiste.'; o.monto = tot; }
    else {
      if (!q) return 'Faltan los títulos.'; if (!tot) return 'Falta el total.';
      const otros = D.mov.filter(z => z.id !== o.id);
      Object.assign(o, { q, p: tot / q, c: 0 });
      if (ini) {
        if (!pre.ini && C.posiciones(otros)[i]?.q) return `Ya registraste ${i}. Usa "Compra nueva" o edítalo en Movimientos.`;
        o.ini = true; o.vi = C.num(v.vi); if (!o.vi) return 'Falta el valor actual.';
        if (o.vi !== pre.vi || q !== pre.q) ops.push({ t: 'precio', i, p: o.vi / q, f: new Date().toISOString() });
      }
      if (pre.ade) o.ade = pre.ade;
    }
    cambiar({ t: 'put', col: 'mov', item: o }, ...ops, ...(alListo?.() || []));
  }, { borrar: pre.id && (() => cambiar({ t: 'del', col: 'mov', id: pre.id })) });
  const q = s => f.querySelector(s); let propio = !!pre.id, auto = '';
  const ver = e => {
    const v = Object.fromEntries(new FormData(f)), t = v.tipo, i = C.clave(v.i), n = C.num(v.q), tc = t === 'compra';
    if (e?.target.name === 'tot') propio = !!v.tot;
    q('.noIni').hidden = t === 'ini'; q('.siIni').hidden = t !== 'ini'; q('.noDiv').hidden = t === 'dividendo';
    q('.tt').textContent = { ini: 'Total invertido en pesos', compra: 'Total que pagaste en pesos', dividendo: 'Dividendo recibido en pesos' }[t];
    // costo automático con el precio de ese día; se cambia por el total real
    const px = tc && (v.f === hoy ? C.precioDe(D, M, i) : C.precioEn(M.hist, i, v.f || hoy));
    if (!propio) { const nuevo = tc && px && n ? dos(px * n) : ''; if (nuevo || f.elements.tot.value === auto) f.elements.tot.value = auto = nuevo; }
    const tot = C.num(f.elements.tot.value), vi = C.num(v.vi); let s = '';
    if (t === 'ini' && tot && vi) s = `<b class="${cl(vi - tot)}">${sg(vi - tot)} (${vi < tot ? '−' : '+'}${Math.abs((vi / tot - 1) * 100).toFixed(2)}%)</b>${n ? ` · Costo promedio $${(tot / n).toLocaleString('es-MX', { maximumFractionDigits: 2 })}` : ''}`;
    else if (tc && n && px && !propio) s = 'Costo estimado con el precio de ese día. Cámbialo por el total final que te dio GBM.';
    else if (tc && n && tot) s = `$${(tot / n).toLocaleString('es-MX', { maximumFractionDigits: 2 })} por título`;
    else if (tc && i && !px) s = 'Aún no tengo su precio. Pon el total que pagaste.';
    q('.tot').innerHTML = s;
  };
  f.oninput = ver; ver();
}
const hojaFecha = z => abrir(z ? 'Editar fecha' : 'Agregar fecha', `<div class="two">${campo('dia', 'Día del mes', z?.dia || '', 'inputmode="numeric" placeholder="15"')}${campo('monto', 'Monto en pesos', nf(z?.monto || 0))}</div><p class="sub">Si el mes no tiene ese día, se usa el último.</p>`, v => {
  const dia = Math.trunc(C.num(v.dia)), monto = C.num(v.monto); if (dia < 1 || dia > 31) return 'El día va del 1 al 31.'; if (!monto) return 'Falta el monto.';
  cambiar({ t: 'put', col: 'fechas', item: { id: z?.id || id(), dia, monto } });
}, { borrar: z && (() => cambiar({ t: 'del', col: 'fechas', id: z.id })) });

const acc = {
  mov: b => hojaMov({ i: b.dataset.i }),
  lista: b => { const l = E.datos.mov.filter(z => z.i === b.dataset.i).sort((a, c) => a.f < c.f ? 1 : -1); const f = abrir('Movimientos de ' + b.dataset.i, l.map(z => `<button type="button" class="row fila" data-m="${x(z.id)}"><b>${z.ini ? 'Ya lo tenía' : may(z.tipo)}</b><b class="r">${m(z.monto || z.q * z.p)}</b><span class="sub">${x(ff(C.fechaDe(z.f), { day: 'numeric', month: 'long', year: 'numeric' }))}${z.q ? ` · ${nf(z.q)} títulos` : ''}</span><span class="r edit">Editar</span></button>`).join(''), null, { boton: '' }); f.onclick = e => { const k = e.target.closest('[data-m]'); if (k) hojaMov(l.find(z => z.id === k.dataset.m)); }; },
  valor: b => { const i = b.dataset.i, q = C.posiciones(E.datos.mov)[i].q; abrir('Valor de ' + i, campo('v', `Valor actual de tus ${nf(q)} títulos, en pesos`), v => { const t = C.num(v.v); if (!t) return 'Falta el valor.'; cambiar({ t: 'precio', i, p: t / q, f: new Date().toISOString() }); }); },
  fecha: () => hojaFecha(),
  fechas: () => { const l = [...E.datos.fechas].sort((a, c) => a.dia - c.dia); if (!l.length) return hojaFecha(); const f = abrir('Mis fechas', l.map(z => `<button type="button" class="row fila" data-m="${x(z.id)}"><b>Día ${z.dia}</b><b class="r">${m(z.monto)}</b><span class="sub">Cada mes</span><span class="r edit">Editar</span></button>`).join('') + '<button type="button" class="add" data-n>Agregar fecha</button>', null, { boton: '' }); f.onclick = e => { const k = e.target.closest('[data-m]'); if (k) hojaFecha(l.find(z => z.id === k.dataset.m)); else if (e.target.closest('[data-n]')) hojaFecha(); }; },
  ahorro: b => {
    const z = E.datos.ahorros.find(q => q.id === b.dataset.id), hoy = z && C.ahorro(z, new Date()), pc2 = v => nf(v || 0);
    const leer = v => ({ n: v.n.trim(), a: C.num(v.a), k: v.k, r: C.num(v.r), tope: C.num(v.tope), r2: C.num(v.r2), f: C.iso(new Date()) });
    const f = abrir(z ? 'Editar ahorro' : 'Agregar ahorro', `${campo('n', 'Dónde está', z?.n, 'placeholder="Nu, Revolut, CETES" maxlength="24"')}<div class="two">${campo('a', 'Monto de hoy', nf(hoy ? Math.round(hoy.a * 100) / 100 : 0))}<label>Moneda<select name="k"><option value="MXN">Pesos</option><option value="USD" ${z?.k === 'USD' ? 'selected' : ''}>Dólares</option></select></label></div>${campo('r', 'Rendimiento al año (%)', pc2(z?.r), 'inputmode="decimal" placeholder="El que te paguen"')}<div class="two">${campo('tope', 'Solo hasta (opcional)', pc2(z?.tope), 'inputmode="decimal" placeholder="Monto"')}${campo('r2', 'El resto paga (%)', pc2(z?.r2), 'inputmode="decimal" placeholder="%"')}</div><p class="sub tot"></p>`, v => {
      const o = leer(v); if (!o.n) return 'Falta el nombre.'; if (o.r > 100 || o.r2 > 100) return 'Revisa el rendimiento.'; if ((o.tope || o.r2) && !o.r) return 'Falta el rendimiento al año.'; if (o.r2 && !o.tope) return 'Falta hasta qué monto paga la primera tasa.';
      if (!o.r) { delete o.r; delete o.f; } if (!o.tope) { delete o.tope; delete o.r2; }
      // si no tocaste el monto, conserva los centavos ya calculados
      if (hoy && Math.abs(o.a - hoy.a) < .006) o.a = hoy.a;
      cambiar({ t: 'put', col: 'ahorros', item: { id: z?.id || id(), ...o } });
    }, { borrar: z && (() => cambiar({ t: 'del', col: 'ahorros', id: z.id })) });
    const ver = () => { const o = leer(Object.fromEntries(new FormData(f))), g = C.ahorro(o, new Date()).dia; f.querySelector('.tot').innerHTML = g ? `Ganas <b class="up">${cts(g, o.k)} al día</b>, unos ${cts(g * 30, o.k)} al mes, antes de impuestos.` : 'Con el rendimiento, la app suma tu ganancia cada día.'; };
    f.oninput = ver; ver();
  },
  meta: b => { const k = b.dataset.id; abrir(k === 'anual' ? 'Meta anual' : 'Meta a largo plazo', campo('v', k === 'anual' ? 'Rendimiento que buscas al año (%)' : 'Cuánto quieres juntar, en pesos', nf(E.datos.metas[k])), v => { cambiar({ t: 'meta', k, val: C.num(v.v) }); }); },
  omitir: b => decidir(b.dataset.id, 'omitida'),
  comprada: b => { const o = buscar(b.dataset.id), sig = C.fechas(E.datos.fechas, new Date()).sig, p = C.precioDe(E.datos, E.mercado, o.t); hojaMov({ i: o.t, q: p ? Math.floor(o.a / p * 1e4) / 1e4 : 0, ...(o.g === 'O' && sig && { ade: C.iso(sig.d) }) }, () => { deshacer = null; return [{ t: 'dec', id: o.id, val: 'comprada' }]; }); },
  deshacer: () => { const d = deshacer; deshacer = null; cambiar({ t: 'dec', id: d.id, val: null }); },
  ajustes: () => {
    const c = E.cfg, f = abrir('Ajustes', E.ejemplo ? '<p class="sub">Estás viendo datos inventados. Nada de lo que cambies se guarda.</p>' : c ? `<p>Tus datos se guardan en <b>${x(c.repo)}</b>, tu repositorio privado.</p><p class="sub">${E.cola.length ? 'Hay cambios por enviar.' : 'Todo está sincronizado.'}</p><div class="act pl"><button type="button" class="yes" data-v>Activar avisos</button></div><p class="sub" data-e role="status"></p>${window.Android?.widget ? '<button type="button" data-w>Agregar widget</button>' : ''}<button type="button" data-d>Quitar llave de este teléfono</button>` : `<p class="sub">Conecta tu repositorio privado para respaldar tus datos y recibir los análisis. Mientras tanto, todo se guarda solo en este teléfono.</p>${campo('repo', 'Repositorio', (location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] + '/' : 'usuario/') + 'finanzas-datos', 'autocapitalize="off" spellcheck="false"')}${campo('token', 'Llave de GitHub', '', 'type="password" autocapitalize="off"')}`, async v => { if (!/^[\w.-]+\/[\w.-]+$/.test(v.repo.trim())) return 'El repositorio va como usuario/nombre.'; if (!v.token.trim()) return 'Falta la llave.'; return conectar(v.repo.trim(), v.token.trim()); }, { boton: E.ejemplo || c ? '' : 'Conectar' });
    const v = f.querySelector('[data-v]'), e = f.querySelector('[data-e]');
    if (v) {
      avisosActivos().then(a => { if (a) { v.textContent = 'Enviar aviso de prueba'; e.textContent = 'Los avisos están activos en este teléfono.'; } });
      v.onclick = async () => { v.disabled = true; e.textContent = 'Activando…'; e.textContent = await activarAvisos() || (window.Android ? 'Listo. Debes ver un aviso de prueba arriba.' : 'Listo. En uno o dos minutos te llega un aviso de prueba.'); v.disabled = false; };
    }
    const w = f.querySelector('[data-w]'); if (w) w.onclick = () => { if (!window.Android.widget()) e.textContent = 'Tu pantalla de inicio no lo permite desde aquí. Mantén presionado un espacio vacío, toca Widgets y busca Finanzas.'; };
    const d = f.querySelector('[data-d]'); if (d) d.onclick = () => { desconectar(); hoja.close(); };
  },
};
const buscar = i => { const o = (E.mercado.rec?.items || []).find(z => z.id === i); return o ? { ...o, g: 'F' } : { ...E.mercado.opp.find(z => z.id === i), g: 'O' }; };
function decidir(i, v) { const o = buscar(i); deshacer = { id: i, t: o.t, v, g: o.g }; cambiar({ t: 'dec', id: i, val: v }); }
app.onclick = e => { const b = e.target.closest('[data-a]'); if (b) acc[b.dataset.a](b); };

if (new URLSearchParams(location.search).has('ejemplo')) Object.assign(E, ejemplo(), { ejemplo: true, cola: [], cfg: null, estado: '' });
const poner = () => sincronizar().then(pedirPrecios);
alCambiar(pintar); pintar(); poner();
let dia = new Date().getDate();
document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return; if (new Date().getDate() !== dia) { dia = new Date().getDate(); deshacer = null; pintar(); } poner(); });
addEventListener('online', sincronizar);
navigator.serviceWorker?.register('sw.js').catch(() => { });
