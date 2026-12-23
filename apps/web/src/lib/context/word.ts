const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

const decode = (text: string) =>
  text.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => {
    if (name) return ENTITIES[name] ?? all;
    const code = hex ? parseInt(hex, 16) : Number(dec);
    return code <= 0x10ffff ? String.fromCodePoint(code) : '';
  });

/** The words in a Word file's main part, a paragraph to a line. Deleted text and comments aren't in it. */
export function textOfWord(xml: string): string {
  // Word saves a text box twice, the second time for older versions of itself.
  const once = xml.replace(/<mc:Fallback[\s>][\s\S]*?<\/mc:Fallback>/g, '');
  let text = '';
  for (const [tag, words] of once.matchAll(
    /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:(?:br|cr)(?:\s[^>]*)?\/>|<\/w:p>/g,
  )) {
    text += words !== undefined ? decode(words) : tag === '<w:tab/>' ? '\t' : '\n';
  }
  return text.replace(/\n{3,}/g, '\n\n').trim();
}
