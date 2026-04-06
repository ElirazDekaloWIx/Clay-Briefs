import { store } from '../store.js';

const MAX_SIZE = 1200;
const THUMB_SIZE = 200;
const QUALITY = 0.7;
const THUMB_QUALITY = 0.5;

export async function processImage(file) {
  const bitmap = await createImageBitmap(file);
  const { width, height } = bitmap;

  // Resize for storage
  const fullCanvas = resizeToCanvas(bitmap, width, height, MAX_SIZE);
  const fullBlob = await canvasToBlob(fullCanvas, QUALITY);

  // Thumbnail
  const thumbCanvas = resizeToCanvas(bitmap, width, height, THUMB_SIZE);
  const thumbDataUrl = thumbCanvas.toDataURL('image/jpeg', THUMB_QUALITY);

  bitmap.close();

  return { fullBlob, thumbDataUrl };
}

function resizeToCanvas(bitmap, origW, origH, maxDim) {
  let w = origW;
  let h = origH;
  if (w > maxDim || h > maxDim) {
    if (w > h) {
      h = Math.round(h * maxDim / w);
      w = maxDim;
    } else {
      w = Math.round(w * maxDim / h);
      h = maxDim;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, w, h);
  return canvas;
}

function canvasToBlob(canvas, quality) {
  return new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob), 'image/jpeg', quality);
  });
}

export async function saveImageToIDB(briefId, inspirationId, blob) {
  const key = `img-${briefId}-${inspirationId}`;
  await store.saveImage(key, blob);
  return key;
}

export async function loadImageFromIDB(key) {
  const blob = await store.getImage(key);
  if (!blob) return null;
  return URL.createObjectURL(blob);
}

export async function deleteImageFromIDB(key) {
  await store.deleteImage(key);
}
