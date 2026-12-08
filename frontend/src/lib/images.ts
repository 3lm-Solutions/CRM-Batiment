/**
 * Shrinks a phone photo before upload (C37 of 21/10): 1600 px on the longest side, JPEG 85 %.
 * A 4 MB photo becomes ~300 KB — faster on a site connection and cheaper for the AI, with
 * enough detail to recognise materials. Returns the original file if the browser cannot decode it.
 */
export async function shrinkImage(file: File, maxSide = 1600, quality = 0.85): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.type === 'image/jpeg' && file.size < 1_500_000) {
      bitmap.close();
      return file;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

/** Vercel (free plan) refuses any request over 4.5 MB: 4 MB leaves a safety margin. */
export class EnvoiTropLourdError extends Error {}

export const MAX_ENVOI_BYTES = 4 * 1024 * 1024;

/**
 * Before an upload (08/12): photos shrunk (~300 KB each), PDFs unchanged. Refuses the batch
 * with a clear message if it is still over 4 MB, instead of the raw Vercel error (413).
 */
export async function preparerEnvoi(files: File[]): Promise<File[]> {
  const prets = await Promise.all(
    files.map((f) => (f.type.startsWith('image/') ? shrinkImage(f) : Promise.resolve(f))),
  );
  const total = prets.reduce((s, f) => s + f.size, 0);
  if (total > MAX_ENVOI_BYTES) {
    const mo = (total / 1024 / 1024).toFixed(1).replace('.', ',');
    throw new EnvoiTropLourdError(`Envoi trop lourd (${mo} Mo, 4 Mo maximum). Envoyez moins de fichiers à la fois.`);
  }
  return prets;
}
