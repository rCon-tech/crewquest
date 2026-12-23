/**
 * Reads one file out of a zip, in the browser. Only the parts it needs are loaded, so a chat exported
 * with a gigabyte of photos opens as easily as one without, and the photos are never touched.
 */

const END = 0x06054b50;
const ENTRY = 0x02014b50;
/** The end record is 22 bytes, plus a comment of up to 65,535. */
const END_MOST = 22 + 65_535;
/** Nobody's chat is this long. It stops a broken or booby-trapped zip from filling the memory. */
const BIGGEST = 100 * 1024 * 1024;

export type ZipEntry = { name: string; size: number; packed: number; method: number; at: number };

const view = async (blob: Blob) => new DataView(await blob.arrayBuffer());

/** What's in the zip, or null if it isn't one. */
export async function listZip(file: Blob): Promise<ZipEntry[] | null> {
  const tail = await view(file.slice(Math.max(0, file.size - END_MOST)));
  let end = tail.byteLength - 22;
  while (end >= 0 && tail.getUint32(end, true) !== END) end--;
  if (end < 0) return null;
  const size = tail.getUint32(end + 12, true);
  const start = tail.getUint32(end + 16, true);
  const list = await view(file.slice(start, start + size));
  const entries: ZipEntry[] = [];
  for (let at = 0; at + 46 <= list.byteLength && list.getUint32(at, true) === ENTRY;) {
    const name = list.getUint16(at + 28, true);
    entries.push({
      method: list.getUint16(at + 10, true),
      packed: list.getUint32(at + 20, true),
      size: list.getUint32(at + 24, true),
      at: list.getUint32(at + 42, true),
      name: new TextDecoder().decode(new Uint8Array(list.buffer, at + 46, name)),
    });
    at += 46 + name + list.getUint16(at + 30, true) + list.getUint16(at + 32, true);
  }
  return entries;
}

export async function readZip(file: Blob, entry: ZipEntry): Promise<string> {
  if (entry.size > BIGGEST) throw new Error('Too big');
  const header = await view(file.slice(entry.at, entry.at + 30));
  const from = entry.at + 30 + header.getUint16(26, true) + header.getUint16(28, true);
  const packed = file.slice(from, from + entry.packed);
  if (entry.method === 0) return packed.text();
  if (entry.method !== 8) throw new Error(`Unknown compression ${entry.method}`);
  const reader = packed.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const decoder = new TextDecoder();
  let text = '';
  // Counted as it comes out, because a zip can lie about its sizes.
  for (let total = 0; ;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    total += value.byteLength;
    if (total > BIGGEST) {
      await reader.cancel();
      throw new Error('Too big');
    }
    text += decoder.decode(value, { stream: true });
  }
}
