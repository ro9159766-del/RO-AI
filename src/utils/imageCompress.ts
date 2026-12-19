import type { ChatImageAttachment } from '../types/roai';

const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.85;
const MAX_BASE64_CHARS = 5_800_000;

export async function prepareImageAttachment(file: File): Promise<ChatImageAttachment> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Veuillez sélectionner un fichier image valide (JPEG, PNG ou WebP).');
  }

  const dataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(dataUrl);

  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
  const targetWidth = Math.max(1, Math.round(img.width * scale));
  const targetHeight = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error("Impossible de traiter l'image sur cet appareil.");
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const outputMime = file.type === 'image/png' && file.size < 900_000 ? 'image/png' : 'image/jpeg';
  const compressedDataUrl = canvas.toDataURL(outputMime, JPEG_QUALITY);
  const commaIndex = compressedDataUrl.indexOf(',');
  const base64Data = commaIndex >= 0 ? compressedDataUrl.slice(commaIndex + 1) : '';

  if (!base64Data || base64Data.length > MAX_BASE64_CHARS) {
    throw new Error("L'image reste trop lourde après compression. Essayez une photo plus petite.");
  }

  return {
    mimeType: outputMime,
    data: base64Data,
    previewUrl: compressedDataUrl,
    name: file.name,
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error("Impossible de lire le fichier image."));
      }
    };
    reader.onerror = () => reject(new Error("Erreur lors de la lecture de l'image."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Format d'image non reconnu."));
    img.src = src;
  });
}
