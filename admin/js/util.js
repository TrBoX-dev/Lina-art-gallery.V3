/* Outils communs : noms, comparaison des titres (anti-doublons), formats */
export const slugify = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’]/g, '-').replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '') || 'tableau';

/* Clé de comparaison d'un titre : sans accents, sans majuscules, et SANS espaces, ponctuation ni symboles.
   « Le  Cheval-Blanc !! », « le cheval blanc ✨ » et « Le Chéval Blanc » donnent donc la même clé. */
export const normKey = (s) => String(s || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').replace(/ß/g, 'ss')
  .toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]/g, '');

export const dupIn = (list, title, excludeId) => {
  const k = normKey(title); if(!k) return null;
  return list.find(a => a.id !== excludeId && normKey(a.titleFr || '') === k) || null;
};

export const catsOf = (a) => (Array.isArray(a.categories) && a.categories.length) ? a.categories : [a.category];
export const num = (v) => String(v).replace(',', '.').replace(/[^\d.]/g, '');
export const fmtNum = (v) => { const n = parseFloat(num(v)); return Number.isInteger(n) ? String(n) : String(n).replace('.', ','); };
export const fmtPrice = (v) => String(parseInt(String(v).replace(/\D/g, ''), 10)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' DT';
export const uniqueId = (base, list) => { let id = base, n = 2; while(list.some(a => a.id === id)) id = `${base}-${n++}`; return id; };
