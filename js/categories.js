/* Catégories des tableaux (data/categories.json) — un tableau peut appartenir à plusieurs catégories */
import { getLang, t } from './i18n.js';

let list = [];
export const setCategories = (c) => { list = Array.isArray(c) ? c : []; };
export const getCategories = () => list;

/* Liste des catégories d'un tableau (anciens tableaux : une seule catégorie dans « category ») */
export const catsOf = (art) => (Array.isArray(art.categories) && art.categories.length) ? art.categories : [art.category];

export function catLabel(id){
  if(id === 'triptyques') return String(t('filter.triptyques') || '').replace(/&amp;/g, '&');
  const c = list.find(x => x.id === id);
  return c ? (c[getLang()] || c.fr || '') : '';
}
