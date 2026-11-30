/**
 * Name rules that keep every pack clearly its own thing (design doc, section 7). Generated
 * names must not use the "-mon" suffix, "dex", "Poké" or borrowed feature names, and must not
 * be, or contain, the name of a creature from that franchise.
 */

/** Words and stems that belong to the franchise we must stay clear of. */
const BANNED_TERMS: RegExp[] = [
  /pok[eé]/i,
  /\bdex\b/i,
  /mega\s*evol/i,
  /\belite\s*four\b/i,
  /\bmaster\s*ball\b/i,
  /\bgotta\s+catch\b/i,
];

/** Extra terms banned in names only, which are fine in ordinary sentences. */
const BANNED_IN_NAMES: RegExp[] = [/dex\b/i, /\bevolv/i, /\bgym\s*leader/i, /\bshiny\b/i];

/**
 * Creature names from the original 151, used to reject puns. TODO(phase 1): load the full
 * official list (about 1,000 names) from a data file instead of this starter list.
 */
export const BLOCKED_CREATURE_NAMES =
  `bulbasaur ivysaur venusaur charmander charmeleon charizard squirtle
wartortle blastoise caterpie metapod butterfree weedle kakuna beedrill pidgey pidgeotto pidgeot
rattata raticate spearow fearow ekans arbok pikachu raichu sandshrew sandslash nidoran nidorina
nidoqueen nidorino nidoking clefairy clefable vulpix ninetales jigglypuff wigglytuff zubat golbat
oddish gloom vileplume paras parasect venonat venomoth diglett dugtrio meowth persian psyduck
golduck mankey primeape growlithe arcanine poliwag poliwhirl poliwrath abra kadabra alakazam
machop machoke machamp bellsprout weepinbell victreebel tentacool tentacruel geodude graveler
golem ponyta rapidash slowpoke slowbro magnemite magneton farfetchd doduo dodrio seel dewgong
grimer muk shellder cloyster gastly haunter gengar onix drowzee hypno krabby kingler voltorb
electrode exeggcute exeggutor cubone marowak hitmonlee hitmonchan lickitung koffing weezing
rhyhorn rhydon chansey tangela kangaskhan horsea seadra goldeen seaking staryu starmie mrmime
scyther jynx electabuzz magmar pinsir tauros magikarp gyarados lapras ditto eevee vaporeon
jolteon flareon porygon omanyte omastar kabuto kabutops aerodactyl snorlax articuno zapdos
moltres dratini dragonair dragonite mewtwo`
    .split(/\s+/)
    .filter(Boolean);

/** Stems of those names long enough to signal a pun ("Bobizard", "Tedakazam"). */
const PUN_STEMS = ['izard', 'kazam', 'saur', 'tortle', 'toise', 'gyarad'];

const squash = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z]/g, '');

/** Problems with free text anywhere in a pack (titles, bios, flavour). Empty means fine. */
export function textProblems(text: string): string[] {
  return BANNED_TERMS.filter((re) => re.test(text)).map(
    (re) => `uses a banned term (${re.source})`,
  );
}

/**
 * Problems with a name: a creature, glow-up, move or combo name. Stricter than free text: no
 * "-mon" suffix on any word, and no creature names or their pun stems.
 */
export function nameProblems(name: string): string[] {
  const problems = textProblems(name);
  for (const re of BANNED_IN_NAMES) {
    if (re.test(name)) problems.push(`uses a banned term (${re.source})`);
  }
  if (name.split(/[\s-]+/).some((word) => /mon$/i.test(word))) {
    problems.push('ends a word in "mon"');
  }
  const flat = squash(name);
  const words = name.split(/[\s-]+/).map(squash);
  // Long names are caught inside other words; short ones ("Abra", "Muk") only as whole words.
  const hit = BLOCKED_CREATURE_NAMES.find((n) =>
    n.length >= 6 ? flat.includes(n) : words.includes(n),
  );
  if (hit) problems.push(`contains a blocked creature name (${hit})`);
  const stem = PUN_STEMS.find((s) => flat.endsWith(s));
  if (!hit && stem) problems.push(`ends in a blocked pun stem (${stem})`);
  return problems;
}
