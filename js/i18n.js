/* Système de langues (EN / FR / AR) — les textes sont dans data/translations.json */
import { DEFAULT_LANG } from './config.js';

let translations = {};
let vars = { price: '' };

/* Valeurs insérées dans les textes ({price} = prix du triptyque, modifiable depuis l'administration) */
export const setVars = (v) => { vars = { ...vars, ...v }; };
export const priceText = () => (currentLang === 'ar' ? String(vars.price || '').replace(/\s*DT$/i, ' د.ت') : String(vars.price || ''));
let currentLang = DEFAULT_LANG;

/* Remplace certains textes (ex. la fiche de l'artiste modifiée depuis l'administration) */
export const overrideTexts = (byLang) => {
  Object.keys(byLang || {}).forEach(lang => {
    if(!translations[lang]) translations[lang] = {};
    Object.entries(byLang[lang]).forEach(([k, v]) => { if(String(v || '').trim()) translations[lang][k] = v; });
  });
};

export const getLang = () => currentLang;
export const langKey = (lang) => lang.charAt(0).toUpperCase() + lang.slice(1);
export const t = (key) => (translations[currentLang] || {})[key];

export async function loadTranslations(){
  const res = await fetch('data/translations.json', { cache: 'no-cache' });
  translations = await res.json();
}

export function applyTranslations(){
  document.documentElement.lang = currentLang;
  document.documentElement.dir = currentLang === 'ar' ? 'rtl' : 'ltr';

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const val = translations[currentLang][el.getAttribute('data-i18n')];
    if(val !== undefined) el.innerHTML = String(val).replace(/\{price\}/g, priceText());
  });

  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === currentLang);
  });

  // Police arabe pour les titres quand l'arabe est actif
  document.querySelectorAll('[data-i18n^="hero.title"], [data-i18n^="triptyque.title"], [data-i18n^="gallery.title"], [data-i18n^="about.title"]').forEach(el => {
    el.classList.toggle('font-display-ar', currentLang === 'ar');
  });
}

/* Change la langue, puis prévient les autres modules (galerie, lightbox) via l'événement "langchange". */
export function setLanguage(lang){
  if(!translations[lang]) return;
  currentLang = lang;
  applyTranslations();
  document.dispatchEvent(new CustomEvent('langchange', { detail: { lang } }));
}

/* Langue de départ : celle choisie auparavant, sinon celle du téléphone / navigateur (ar, en ou fr) */
const LANG_KEY = 'lina_lang';
export function initialLang(){
  let saved = '';
  try{ saved = localStorage.getItem(LANG_KEY) || ''; }catch(_){}
  if(translations[saved]) return saved;
  const nav = ((navigator.languages && navigator.languages[0]) || navigator.language || '').slice(0, 2).toLowerCase();
  return translations[nav] ? nav : DEFAULT_LANG;
}

export function initLanguageButtons(){
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      try{ localStorage.setItem(LANG_KEY, btn.dataset.lang); }catch(_){}
      setLanguage(btn.dataset.lang);
    });
  });
}
