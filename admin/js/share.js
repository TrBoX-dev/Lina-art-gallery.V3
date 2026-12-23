/* Aperçu de partage (WhatsApp, Facebook…) : une petite page + une image par tableau */
import { SITE_URL } from './config.js';

export const shareUrl = (id) => `${SITE_URL}tableau/${id}/`;
export const sharePagePath = (id) => `tableau/${id}/index.html`;
export const shareImgPath = (id) => `images/share/${id}.jpg`;

const h = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function sharePageHtml(a){
  const title = `${a.titleFr} — Lina Troudi`;
  const parts = [a.sold ? 'Vendu' : a.price, a.dims].filter(Boolean);
  let desc = parts.join(' · ');
  const d = String(a.descFr || '').replace(/\s+/g, ' ').trim();
  if(d) desc += (desc ? ' — ' : '') + (d.length > 150 ? d.slice(0, 147).trimEnd() + '…' : d);
  const go = `../../?artwork=${encodeURIComponent(a.id)}`;
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${h(title)}</title>
<meta name="description" content="${h(desc)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="Lina Troudi Art Gallery">
<meta property="og:title" content="${h(title)}">
<meta property="og:description" content="${h(desc)}">
<meta property="og:image" content="${h(SITE_URL + shareImgPath(a.id))}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:url" content="${h(shareUrl(a.id))}">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${h(go)}">
<script>location.replace(${JSON.stringify(go)});</script>
</head>
<body style="font-family:system-ui,sans-serif;text-align:center;padding:3rem 1rem">
<p><a href="${h(go)}">${h(a.titleFr)}</a></p>
</body>
</html>
`;
}

function loadImg(blob){
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('img')); };
    img.src = url;
  });
}

/* Carte 1200 × 630 : fond flouté du tableau + tableau entier au centre (JPEG, compatible partout) */
export async function makeShareImage(blob){
  const img = await loadImg(blob);
  const W = 1200, H = 630;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#121212'; ctx.fillRect(0, 0, W, H);
  // flou simple : on réduit puis on étire (Safari ne gère pas ctx.filter)
  const tiny = document.createElement('canvas'); tiny.width = 40; tiny.height = Math.max(1, Math.round(40 * img.height / img.width));
  tiny.getContext('2d').drawImage(img, 0, 0, tiny.width, tiny.height);
  const r = Math.max(W / tiny.width, H / tiny.height);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(tiny, (W - tiny.width * r) / 2, (H - tiny.height * r) / 2, tiny.width * r, tiny.height * r);
  ctx.fillStyle = 'rgba(18,18,18,.55)'; ctx.fillRect(0, 0, W, H);
  let ph = H - 60, pw = ph * img.width / img.height;
  if(pw > W - 60){ pw = W - 60; ph = pw * img.height / img.width; }
  const x = (W - pw) / 2, y = (H - ph) / 2;
  ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 30;
  ctx.drawImage(img, x, y, pw, ph);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#D4AF37'; ctx.lineWidth = 3; ctx.strokeRect(x - 1.5, y - 1.5, pw + 3, ph + 3);
  return new Promise(res => c.toBlob(b => res(b), 'image/jpeg', 0.86));
}
