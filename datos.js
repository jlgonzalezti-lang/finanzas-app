// Guarda en el teléfono y sincroniza con el repositorio privado de datos.
import { VACIO, MERCADO_VACIO, aplicar, unir, viejos } from './core.js';
const K = 'finanzas-v1', leer = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } };
const g = leer();
export const E = { datos: { ...VACIO(), ...g.datos }, mercado: { ...MERCADO_VACIO(), ...g.mercado }, cola: g.cola || [], cfg: g.cfg || null, estado: '', ejemplo: false };
let avisar = () => { }, enCurso = null;
export const alCambiar = f => { avisar = f; };
const guardar = () => { if (!E.ejemplo) try { localStorage.setItem(K, JSON.stringify({ datos: E.datos, mercado: E.mercado, cola: E.cola, cfg: E.cfg })); } catch { E.estado = 'No se pudo guardar en el teléfono'; } };

class ErrorGit extends Error { constructor(s) { super('GitHub ' + s); this.s = s; } }
const api = async (cfg, ruta, op = {}, crudo) => {
  const r = await fetch(`https://api.github.com/repos/${cfg.repo}/contents/${ruta}`, { ...op, cache: 'no-store', headers: { Authorization: 'Bearer ' + cfg.token, Accept: crudo ? 'application/vnd.github.raw+json' : 'application/vnd.github+json' } });
  if (r.status === 404 && !op.method) return null;
  if (!r.ok) throw new ErrorGit(r.status);
  return r.json();
};
const aB64 = t => { let s = ''; for (const b of new TextEncoder().encode(t)) s += String.fromCharCode(b); return btoa(s); };
const deB64 = b => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g, '')), c => c.charCodeAt(0)));

async function sinc() {
  const cfg = E.cfg;
  for (let i = 0; ; i++) {
    const a = await api(cfg, 'datos.json'), n = E.cola.length;
    let d = { ...VACIO(), ...(a ? JSON.parse(deB64(a.content)) : {}) };
    for (const op of E.cola.slice(0, n)) d = aplicar(d, op);
    if (n) {
      try { await api(cfg, 'datos.json', { method: 'PUT', body: JSON.stringify({ message: 'Actualiza datos', content: aB64(JSON.stringify(d, null, 1)), ...(a && { sha: a.sha }) }) }); }
      catch (e) { if ((e.s === 409 || e.s === 422) && i < 3) continue; throw e; }
    }
    E.cola = E.cola.slice(n);
    E.datos = E.cola.reduce(aplicar, d);
    if (!E.cola.length) break;
  }
  const [m, p] = await Promise.all([api(cfg, 'mercado.json', {}, true), api(cfg, 'precios.json', {}, true)]);
  if (m || p) E.mercado = unir(m, p);
}
export function sincronizar() {
  if (!E.cfg || E.ejemplo) return Promise.resolve();
  return enCurso ||= sinc().then(() => { E.estado = ''; }, e => {
    E.estado = e.s === 401 ? 'Tu llave de GitHub ya no sirve. Pon una nueva en Ajustes.' : e.s === 403 || e.s === 404 ? 'La llave no tiene permiso en el repositorio de datos.' : 'Sin conexión. Tus cambios están guardados en el teléfono.';
  }).finally(() => { enCurso = null; guardar(); avisar(); });
}
// Al abrir la app pide precios nuevos: escribir pedido.json arranca la actualización en GitHub
let pedido = 0;
export async function pedirPrecios() {
  const cfg = E.cfg, antes = E.mercado.act; if (!cfg || E.ejemplo || !E.datos.mov.length || !viejos(antes, new Date()) || Date.now() - pedido < 6e5) return;
  pedido = Date.now();
  try {
    const a = await api(cfg, 'pedido.json');
    await api(cfg, 'pedido.json', { method: 'PUT', body: JSON.stringify({ message: 'Pide precios', content: aB64(JSON.stringify({ t: new Date().toISOString() })), ...(a && { sha: a.sha }) }) });
    E.pidiendo = true; avisar();
    for (const s of [30, 20, 20, 30, 40]) { await new Promise(r => setTimeout(r, s * 1000)); await sincronizar(); if (E.mercado.act !== antes) break; }
  } catch { }
  E.pidiendo = false; avisar();
}
export function cambiar(...ops) {
  for (const op of ops) { E.datos = aplicar(E.datos, op); E.cola.push(op); }
  guardar(); avisar();
  // un instrumento nuevo recibe su precio alrededor de un minuto después
  if (ops.some(o => o.col === 'mov' && !E.mercado.inst[o.item?.i])) for (const s of [60, 120]) setTimeout(sincronizar, s * 1000);
  return sincronizar();
}
export async function conectar(repo, token) {
  const r = await fetch(`https://api.github.com/repos/${repo}`, { cache: 'no-store', headers: { Authorization: 'Bearer ' + token } }).catch(() => null);
  if (!r) return 'No hay conexión.';
  if (r.status === 401) return 'La llave no es válida.';
  if (!r.ok) return 'La llave no puede ver ese repositorio.';
  const j = await r.json();
  if (!j.private) return 'Ese repositorio es público. Usa uno privado.';
  E.cfg = { repo, token }; window.Android?.llave(repo, token); guardar(); await sincronizar(); return E.estado;
}
export const desconectar = () => { E.cfg = null; window.Android?.olvidar(); E.estado = ''; guardar(); avisar(); };

// Avisos: las llaves se crean en el teléfono y viven solo en el repositorio privado
const url64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const de64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function crearLlaves() {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
  return { pub: url64(await crypto.subtle.exportKey('raw', k.publicKey)), priv: (await crypto.subtle.exportKey('jwk', k.privateKey)).d };
}
export const avisosActivos = async () => {
  if (window.Android) return Android.activos();
  if (!('PushManager' in window) || Notification.permission !== 'granted') return false;
  const r = await navigator.serviceWorker.getRegistration(); return !!(await r?.pushManager.getSubscription());
};
export async function activarAvisos() {
  // En la APK los avisos son de Android
  if (window.Android) return new Promise(ok => {
    window.alResponderAvisos = si => ok(si ? '' : 'Android no dio permiso. Actívalo en Ajustes, Apps, Finanzas, Notificaciones.');
    Android.llave(E.cfg.repo, E.cfg.token); Android.activar();
  });
  if (!('PushManager' in window)) return 'Este navegador no permite avisos. Abre la app instalada con Chrome.';
  if (await Notification.requestPermission() !== 'granted') return 'Android no dio permiso. Actívalo en los ajustes de la app.';
  try {
    const reg = await navigator.serviceWorker.ready;
    for (let i = 0; ; i++) {
      const a = await api(E.cfg, 'telefonos.json'), t = a ? JSON.parse(deB64(a.content)) : { llaves: await crearLlaves(), subs: [] };
      let s = await reg.pushManager.getSubscription();
      if (s && url64(s.options.applicationServerKey) !== t.llaves.pub) { await s.unsubscribe(); s = null; }
      s ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: de64(t.llaves.pub) });
      const j = s.toJSON();
      t.subs = [...t.subs.filter(z => z.endpoint !== j.endpoint), { endpoint: j.endpoint, keys: j.keys }];
      t.act = new Date().toISOString();
      try { await api(E.cfg, 'telefonos.json', { method: 'PUT', body: JSON.stringify({ message: 'Activa avisos', content: aB64(JSON.stringify(t, null, 1)), ...(a && { sha: a.sha }) }) }); return ''; }
      catch (e) { if ((e.s === 409 || e.s === 422) && i < 3) continue; throw e; }
    }
  } catch (e) { return e.s ? 'La llave no pudo guardar en el repositorio.' : 'No se pudo activar. Revisa tu conexión e intenta otra vez.'; }
}
