/* Traduction automatique FR → EN + AR avec Gemini (gratuit). La clé reste sur l'appareil. */
import { GEMINI_KEY_STORE } from './config.js';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';
/* Ordre d'essai : d'abord les modèles stables ouverts au quota gratuit, puis les plus légers, puis les alias « latest ».
   Chaque modèle a son propre quota : si l'un est épuisé, on passe au suivant. */
const PREFERRED = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-flash-latest', 'gemini-flash-lite-latest'];
const MODEL_STORE = 'lina_admin_gemini_model';
const savedModel = () => { try{ return localStorage.getItem(MODEL_STORE) || ''; }catch(_){ return ''; } };
const saveModel = (m) => { try{ localStorage.setItem(MODEL_STORE, m); }catch(_){} };
let working = null;
let lastInfo = { model: '', ms: 0 };
export const getLastInfo = () => lastInfo;

export const getKey = () => { try{ return localStorage.getItem(GEMINI_KEY_STORE) || ''; }catch(_){ return ''; } };
export const setKey = (k) => { try{ k ? localStorage.setItem(GEMINI_KEY_STORE, k) : localStorage.removeItem(GEMINI_KEY_STORE); }catch(_){} };

const SYSTEM = `You are the professional translator of an online fine-art gallery that sells original oil paintings by the Tunisian painter Lina Troudi.
Translate the French painting title and/or description into English and into Modern Standard Arabic.

Style:
- Elegant, natural and refined, as a gallery curator would write. NEVER translate word for word: render the meaning and the mood.
- Titles: short, evocative, well-formed. Descriptions: same level of detail as the French, flowing sentences.
- Keep proper nouns and places in their usual form (Sidi Bou Saïd = Sidi Bou Said / سيدي بوسعيد, Tunis = تونس, Kairouan = القيروان, Djerba = جربة, Sahara = الصحراء).
- Use the usual English and Arabic names for cultural objects (oud / العود, chechia / الشاشية, sefsari / السفساري, kilim, bougainvillea / الجهنمية).
- Do NOT add facts, opinions or details that are not in the French text. Do not omit anything.
- Arabic: correct, fluent Modern Standard Arabic with Arabic punctuation (، ؛ ؟), no diacritics unless needed to avoid ambiguity, no Latin letters.
- If a field is not provided, do not invent it.

Return ONLY a JSON object using exactly the keys that apply: {"titleEn":"","titleAr":"","descEn":"","descAr":""}`;

/* Un appel à Gemini avec une durée maximale (ms) ; `signal` permet à l'utilisateur d'annuler */
async function generate(key, model, fields, signal, ms){
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), ms);
  const onAbort = () => ac.abort();
  if(signal) signal.addEventListener('abort', onAbort);
  const cfg = { temperature: 0.3, responseMimeType: 'application/json' };
  if(/2\.5-flash$/.test(model)) cfg.thinkingConfig = { thinkingBudget: 0 };   // réponse rapide : pas de longue réflexion pour une simple traduction
  try{
    const res = await fetch(`${BASE}/models/${model}:generateContent`, {
      method: 'POST',
      signal: ac.signal,
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: 'user', parts: [{ text: JSON.stringify(fields) }] }],
        generationConfig: cfg
      })
    });
    if(!res.ok){
      const e = new Error('gemini ' + res.status); e.status = res.status;
      try{ e.detail = (await res.json()).error.message; }catch(_){}
      throw e;
    }
    return await res.json();
  }catch(e){
    if(e.name === 'AbortError'){
      const err = new Error((signal && signal.aborted) ? 'cancelled' : 'timeout');
      err.cancelled = !!(signal && signal.aborted); err.timeout = !err.cancelled; err.model = model;
      throw err;
    }
    throw e;
  }finally{
    clearTimeout(timer);
    if(signal) signal.removeEventListener('abort', onAbort);
  }
}

async function discoverModels(key){
  try{
    const r = await fetch(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': key } });
    if(!r.ok) return [];
    const j = await r.json();
    return (j.models || [])
      .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map(m => m.name.replace('models/', ''))
      .filter(n => /flash/.test(n) && !/(image|tts|live|audio|embedding|lite|exp|thinking|robotics|computer)/.test(n))
      .sort().reverse();
  }catch(_){ return []; }
}

function parse(data){
  const text = ((data.candidates || [])[0]?.content?.parts || []).map(p => p.text || '').join('').trim();
  const clean = text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  return JSON.parse(clean);
}

/* fields = { title?: '...', desc?: '...' } (en français) → { titleEn, titleAr, descEn, descAr } */
export async function translate(key, fields, opts = {}){
  const { signal, deadline = 45000, perCall = 20000 } = opts;
  const t0 = Date.now();
  const input = {};
  if(fields.title) input.titleFr = fields.title;
  if(fields.desc) input.descFr = fields.desc;
  if(!Object.keys(input).length) return {};

  const tried = new Set();
  let list = [working || savedModel(), ...PREFERRED].filter(Boolean);   // on commence par le modèle qui a déjà fonctionné sur cet appareil
  let discovered = false, lastErr = null;
  for(let i = 0; i < list.length; i++){
    const model = list[i];
    if(tried.has(model)) continue; tried.add(model);
    const left = deadline - (Date.now() - t0);
    if(left < 3000) break;
    try{
      const out = parse(await generate(key, model, input, signal, Math.min(perCall, left)));
      if(input.titleFr && (!/[\u0600-\u06FF]/.test(out.titleAr || '') || !(out.titleEn || '').trim())) throw new Error('bad-title');
      if(input.descFr && (!/[\u0600-\u06FF]/.test(out.descAr || '') || !(out.descEn || '').trim())) throw new Error('bad-desc');
      working = model; saveModel(model); lastInfo = { model, ms: Date.now() - t0 };
      const r = {};
      if(input.titleFr){ r.titleEn = out.titleEn.trim(); r.titleAr = out.titleAr.trim(); }
      if(input.descFr){ r.descEn = out.descEn.trim(); r.descAr = out.descAr.trim(); }
      return r;
    }catch(e){
      lastErr = e;
      if(e.cancelled) throw e;
      if(e.status === 400 || e.status === 401 || e.status === 403) throw e; // clé invalide : inutile d'essayer d'autres modèles
      // 429 (quota épuisé), 404 (modèle absent), 5xx, délai dépassé : on essaie le modèle suivant
      if(e.status === 404 && !discovered){ discovered = true; list = list.concat(await discoverModels(key)); }
    }
  }
  throw lastErr || new Error('translate');
}
