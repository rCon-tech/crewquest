import sharp from 'sharp';

/** Long enough for a sprite and for the checks to see detail. */
const LONGEST_EDGE = 1600;
const SHORTEST_EDGE = 200;

export type CleanPhoto = { ok: true; bytes: Buffer } | { ok: false; error: string };

/**
 * Turns whatever was uploaded into a plain JPEG. Redrawing it proves it really is a picture and
 * leaves out everything else in the file, such as where the photo was taken.
 */
export async function cleanPhoto(upload: Buffer): Promise<CleanPhoto> {
  try {
    const { data, info } = await sharp(upload, { limitInputPixels: 60_000_000 })
      .rotate()
      .resize(LONGEST_EDGE, LONGEST_EDGE, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#ffffff' })
      .jpeg({ quality: 85 })
      .toBuffer({ resolveWithObject: true });
    if (Math.min(info.width, info.height) < SHORTEST_EDGE) {
      return { ok: false, error: 'That photo is too small. Please pick a bigger one.' };
    }
    return { ok: true, bytes: data };
  } catch {
    return { ok: false, error: 'We couldn’t open that file. Please pick a JPEG or PNG photo.' };
  }
}
