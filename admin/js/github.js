/* Communication avec GitHub : lecture / écriture des tableaux en UNE seule publication */
import { OWNER, REPO, BRANCH, DATA_PATH, CATEGORIES_PATH } from './config.js';

const API = `https://api.github.com/repos/${OWNER}/${REPO}`;

async function api(token, method, path, body){
  let res;
  try{
    res = await fetch(API + path, {
      method,
      cache: 'no-store',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
  }catch(_){
    const e = new Error('offline'); e.offline = true; throw e;
  }
  if(!res.ok){
    const e = new Error('GitHub ' + res.status); e.status = res.status; throw e;
  }
  return res.status === 204 ? null : res.json();
}

async function rawText(token, path, ref){
  let res;
  try{
    res = await fetch(`${API}/contents/${path}?ref=${encodeURIComponent(ref)}`, {
      cache: 'no-store',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github.raw+json', 'X-GitHub-Api-Version': '2022-11-28' }
    });
  }catch(_){ const e = new Error('offline'); e.offline = true; throw e; }
  if(!res.ok){ const e = new Error('GitHub ' + res.status); e.status = res.status; throw e; }
  return res.text();
}

export const checkToken = (token) => api(token, 'GET', '');

export async function loadArtworks(token){
  return JSON.parse(await rawText(token, DATA_PATH, BRANCH));
}

async function getHead(token){
  const ref = await api(token, 'GET', `/git/ref/heads/${BRANCH}`);
  const commit = await api(token, 'GET', `/git/commits/${ref.object.sha}`);
  return { commitSha: ref.object.sha, treeSha: commit.tree.sha };
}

function blobToBase64(blob){
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

/* mutate(listeActuelle, { categories }) -> { list, files, categories? }
   files = [{ path, blob } | { path, text } | { path, remove:true }]
   On relit toujours la dernière version sur GitHub avant d'écrire, pour ne jamais écraser un changement récent. */
export async function updateArtworks(token, message, mutate){
  const cache = new Map();   // images déjà encodées (utile en cas de nouvelle tentative)
  for(let attempt = 0; attempt < 3; attempt++){
    const head = await getHead(token);
    const current = JSON.parse(await rawText(token, DATA_PATH, head.commitSha));
    let categories = null;
    try{ categories = JSON.parse(await rawText(token, CATEGORIES_PATH, head.commitSha)); }catch(e){ if(e.status !== 404) throw e; }
    const out = await mutate(current, { categories });
    const { list, files = [] } = out;

    // On ne supprime que les fichiers qui existent vraiment (sinon GitHub refuse la publication)
    let existing = null;
    if(files.some(f => f.remove)){
      const t = await api(token, 'GET', `/git/trees/${head.treeSha}?recursive=1`);
      existing = new Set((t.tree || []).map(x => x.path));
    }

    const entries = [];
    const jsonBlob = await api(token, 'POST', '/git/blobs', { content: JSON.stringify(list, null, 2) + '\n', encoding: 'utf-8' });
    entries.push({ path: DATA_PATH, mode: '100644', type: 'blob', sha: jsonBlob.sha });
    if(out.categories){
      const cb = await api(token, 'POST', '/git/blobs', { content: JSON.stringify(out.categories, null, 2) + '\n', encoding: 'utf-8' });
      entries.push({ path: CATEGORIES_PATH, mode: '100644', type: 'blob', sha: cb.sha });
    }
    for(const f of files){
      if(f.remove){
        if(existing && existing.has(f.path)) entries.push({ path: f.path, mode: '100644', type: 'blob', sha: null });
        continue;
      }
      let b;
      if(f.text !== undefined) b = await api(token, 'POST', '/git/blobs', { content: f.text, encoding: 'utf-8' });
      else{
        if(!cache.has(f.path)) cache.set(f.path, await blobToBase64(f.blob));
        b = await api(token, 'POST', '/git/blobs', { content: cache.get(f.path), encoding: 'base64' });
      }
      entries.push({ path: f.path, mode: '100644', type: 'blob', sha: b.sha });
    }

    const tree = await api(token, 'POST', '/git/trees', { base_tree: head.treeSha, tree: entries });
    const commit = await api(token, 'POST', '/git/commits', { message, tree: tree.sha, parents: [head.commitSha] });
    try{
      await api(token, 'PATCH', `/git/refs/heads/${BRANCH}`, { sha: commit.sha });
      return { list, categories: out.categories || categories };
    }catch(e){
      if((e.status === 422 || e.status === 409) && attempt < 2) continue; // quelqu'un a publié entre-temps : on recommence
      throw e;
    }
  }
}

/* Publie des fichiers quelconques en une seule fois (texte : { path, text } ; image : { path, blob }) */
export async function commitFiles(token, message, files){
  for(let attempt = 0; attempt < 3; attempt++){
    const head = await getHead(token);
    const entries = [];
    for(const f of files){
      const b = f.text !== undefined
        ? await api(token, 'POST', '/git/blobs', { content: f.text, encoding: 'utf-8' })
        : await api(token, 'POST', '/git/blobs', { content: await blobToBase64(f.blob), encoding: 'base64' });
      entries.push({ path: f.path, mode: '100644', type: 'blob', sha: b.sha });
    }
    const tree = await api(token, 'POST', '/git/trees', { base_tree: head.treeSha, tree: entries });
    const commit = await api(token, 'POST', '/git/commits', { message, tree: tree.sha, parents: [head.commitSha] });
    try{ await api(token, 'PATCH', `/git/refs/heads/${BRANCH}`, { sha: commit.sha }); return; }
    catch(e){ if((e.status === 422 || e.status === 409) && attempt < 2) continue; throw e; }
  }
}

/* Lit un fichier JSON du dépôt (null s'il n'existe pas encore) */
export async function readJsonOrNull(token, path){
  try{ return JSON.parse(await rawText(token, path, BRANCH)); }
  catch(e){ if(e.status === 404) return null; throw e; }
}
