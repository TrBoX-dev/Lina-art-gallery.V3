/* Statistiques GoatCounter : lecture des visiteurs (nécessite le code du compte et une clé API en lecture) */
import { GC_KEY_STORE } from './config.js';

export const getGcKey = () => { try{ return localStorage.getItem(GC_KEY_STORE) || ''; }catch(_){ return ''; } };
export const setGcKey = (k) => { try{ k ? localStorage.setItem(GC_KEY_STORE, k) : localStorage.removeItem(GC_KEY_STORE); }catch(_){} };

const iso = (d) => d.toISOString().replace(/\.\d+Z$/, 'Z');
const startOfDay = (d) => { const x = new Date(d); x.setUTCHours(0, 0, 0, 0); return x; };

async function get(code, key, path, params){
  const q = new URLSearchParams(params).toString();
  const res = await fetch(`https://${code}.goatcounter.com/api/v0/${path}?${q}`, { headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' } });
  if(!res.ok){ const e = new Error('gc ' + res.status); e.status = res.status; throw e; }
  return res.json();
}

const total = (j) => Number(j.total ?? j.total_utc ?? 0);

export async function loadStats(code, key, artworks){
  const now = new Date(), today = startOfDay(now);
  const ago = (n) => { const d = new Date(today); d.setUTCDate(d.getUTCDate() - n); return d; };
  const [t, w, m] = await Promise.all([
    get(code, key, 'stats/total', { start: iso(today), end: iso(now) }),
    get(code, key, 'stats/total', { start: iso(ago(6)), end: iso(now) }),
    get(code, key, 'stats/total', { start: iso(ago(29)), end: iso(now) })
  ]);
  const days = (m.stats || []).map(s => ({ day: s.day, n: Number(s.daily ?? (s.hourly || []).reduce((a, b) => a + b, 0)) })).slice(-30);

  let top = [];
  try{
    const h = await get(code, key, 'stats/hits', { start: iso(ago(29)), end: iso(now), limit: 100 });
    const names = new Map((artworks || []).map(a => [a.id, a.titleFr || a.id]));
    top = (h.hits || [])
      .filter(x => String(x.path || '').replace(/^\//, '').startsWith('tableau/'))
      .map(x => ({ title: names.get(String(x.path).replace(/^\//, '').slice(8)) || String(x.title || x.path), n: Number(x.count || 0) }))
      .sort((a, b) => b.n - a.n).slice(0, 5);
  }catch(_){ /* le classement est facultatif */ }

  return { today: total(t), week: total(w), month: total(m), days, top };
}
