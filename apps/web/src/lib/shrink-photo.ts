/** Matches what the server keeps, so nothing is lost by shrinking here. */
const LONGEST_EDGE = 1600;
/** The server takes 4 MB in all. */
const BIGGEST_UPLOAD = 3.5 * 1024 * 1024;

/**
 * Shrinks a photo in the browser, so a big one uploads quickly from a phone. Drawing it again also
 * leaves behind where it was taken. A format this browser can't draw is sent as it is.
 */
export async function shrinkPhoto(file: File): Promise<Blob | null> {
  try {
    const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, LONGEST_EDGE / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    const small = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.9));
    if (small) return small;
  } catch {
    // Fall through and let the server try.
  }
  return file.size <= BIGGEST_UPLOAD ? file : null;
}
