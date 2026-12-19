import type { ChatDocumentAttachment } from '../types/roai';

const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 Mo
const MAX_PDF_BASE64_CHARS = 14_200_000;

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 Ko';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
}

export async function preparePdfAttachment(
  file: File
): Promise<ChatDocumentAttachment> {
  const isPdfMime = file.type === 'application/pdf';
  const isPdfExt = file.name.toLowerCase().endsWith('.pdf');
  if (!isPdfMime && !isPdfExt) {
    throw new Error('Veuillez sélectionner un document PDF valide (.pdf).');
  }

  if (file.size === 0) {
    throw new Error('Le fichier PDF sélectionné est vide.');
  }

  if (file.size > MAX_PDF_BYTES) {
    throw new Error(
      'Le document PDF dépasse la limite de 10 Mo. Compressez-le ou divisez-le avant l’envoi.'
    );
  }

  const headerBytes = await readHeaderBytes(file);
  const headerAscii = new TextDecoder('ascii').decode(headerBytes);
  if (!headerAscii.includes('%PDF-')) {
    throw new Error(
      'Ce fichier ne semble pas être un document PDF valide ou est protégé/corrompu.'
    );
  }

  const dataUrl = await readFileAsDataUrl(file);
  const commaIndex = dataUrl.indexOf(',');
  const base64Data = commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : '';

  if (!base64Data || base64Data.length > MAX_PDF_BASE64_CHARS) {
    throw new Error('Impossible de préparer ce document PDF pour l’envoi.');
  }

  return {
    mimeType: 'application/pdf',
    data: base64Data,
    name: file.name || 'document.pdf',
    sizeBytes: file.size,
  };
}

async function readHeaderBytes(file: File): Promise<Uint8Array> {
  const slice = file.slice(0, 1024);
  const buffer = await slice.arrayBuffer();
  return new Uint8Array(buffer);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Impossible de lire le fichier PDF.'));
      }
    };
    reader.onerror = () =>
      reject(new Error('Erreur lors de la lecture du document PDF.'));
    reader.readAsDataURL(file);
  });
}
