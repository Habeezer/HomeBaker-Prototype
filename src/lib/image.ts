function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Could not load image'));
    image.src = src;
  });
}

const FIREBASE_STORAGE_BUCKET = (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '').trim();

/**
 * Upload a product photo. Uses Firebase Storage when
 * VITE_FIREBASE_STORAGE_BUCKET is configured, otherwise stores a compressed
 * persistent JPEG data URL (localStorage-friendly dev mode).
 */
export async function uploadProductImage(file: File): Promise<string> {
  if (FIREBASE_STORAGE_BUCKET) {
    try {
      const compressed = await fileToCompressedDataUrl(file, 1400, 0.8);
      const blob = await (await fetch(compressed)).blob();
      const path = `products/${Date.now()}-${Math.random().toString(36).slice(2, 10)}.jpg`;
      const response = await fetch(
        `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(
          FIREBASE_STORAGE_BUCKET,
        )}/o?uploadType=media&name=${encodeURIComponent(path)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'image/jpeg' },
          body: blob,
        },
      );
      if (response.ok) {
        const data = (await response.json()) as { name?: string };
        if (data.name) {
          return `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(
            FIREBASE_STORAGE_BUCKET,
          )}/o/${encodeURIComponent(data.name)}?alt=media`;
        }
      }
    } catch {
      /* upload failed or offline: fall back to a data URL */
    }
  }
  return fileToCompressedDataUrl(file);
}

/**
 * Read an uploaded photo, resize it to fit `maxSize` and return a compressed
 * JPEG data URL. Keeps localStorage usage small for the prototype.
 */
export async function fileToCompressedDataUrl(
  file: File,
  maxSize = 900,
  quality = 0.72,
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error(`${file.name} is not an image file.`);
  }
  const raw = await readFileAsDataUrl(file);
  const image = await loadImage(raw);
  const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return raw;
  ctx.drawImage(image, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}
