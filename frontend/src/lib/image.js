/**
 * Shrink large photos in the browser before upload: faster uploads, a faster website, and it keeps
 * files under the server's upload limit. Returns the original file when it's already small or the
 * browser can't decode it.
 */
export async function compressImage(file, maxSide = 2000, quality = 0.85) {
  if (!(file instanceof File) || !file.type.startsWith('image/')) return file;
  if (file.type === 'image/gif' || file.type === 'image/svg+xml') return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1.5 * 1024 * 1024) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    // Keep PNG for logos (transparency); JPEG for photos.
    const type = file.type === 'image/png' && file.size < 3 * 1024 * 1024 ? 'image/png' : 'image/jpeg';
    const blob = await new Promise(res => canvas.toBlob(res, type, quality));
    if (!blob || blob.size >= file.size) return file;
    const ext = type === 'image/png' ? '.png' : '.jpg';
    return new File([blob], file.name.replace(/\.\w+$/, '') + ext, { type });
  } catch {
    return file;
  }
}
