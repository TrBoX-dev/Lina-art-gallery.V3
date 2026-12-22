/* Préparation des photos sur le téléphone : redimensionnement + format léger (WebP, sinon JPEG sur Safari) */

function loadImage(file){
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  });
}

function scaled(source, srcW, srcH, targetW, maxSide){
  let w = srcW, h = srcH;
  if(maxSide){ const s = Math.min(1, maxSide / Math.max(w, h)); w = Math.round(w * s); h = Math.round(h * s); }
  if(targetW && w > targetW){ h = Math.round(h * targetW / w); w = targetW; }
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, w, h);
  return c;
}

function encode(canvas, ext){
  return new Promise(resolve => {
    if(ext === 'webp') canvas.toBlob(b => resolve(b), 'image/webp', 0.82);
    else canvas.toBlob(b => resolve(b), 'image/jpeg', 0.86);
  });
}

/* Safari ne sait pas fabriquer du WebP : on le détecte une fois */
async function pickFormat(canvas){
  const test = await new Promise(r => canvas.toBlob(b => r(b), 'image/webp', 0.8));
  return (test && test.type === 'image/webp') ? 'webp' : 'jpg';
}

export async function processPhoto(file){
  const img = await loadImage(file);
  const big = scaled(img, img.naturalWidth, img.naturalHeight, 0, 1200);
  const ext = await pickFormat(big);
  const thumb = scaled(big, big.width, big.height, 600, 0);
  const [bigBlob, thumbBlob] = await Promise.all([encode(big, ext), encode(thumb, ext)]);
  return { ext, big: bigBlob, thumb: thumbBlob, previewUrl: URL.createObjectURL(thumbBlob) };
}
