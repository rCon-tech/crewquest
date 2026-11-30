import type { Move } from './schema';

/**
 * The shared move library. Claude picks 3 of these for each creature and writes one signature
 * move per creature from the same effect kinds. Moves are plain data: rebalancing one never
 * touches the engine. Every type has a free move (cost 0), a mid move and a big or utility move.
 */
export const MOVE_LIBRARY: Move[] = [
  // Smarts
  m('fun-fact', 'Fun Fact', 'Nobody asked, but here it is.', 'smarts', 40, 0),
  m('spreadsheet-slam', 'Spreadsheet Slam', 'Colour-coded and devastating.', 'smarts', 75, 2),
  m('big-brain-plan', 'Big Brain Plan', 'Raises Banter by 2.', 'smarts', 0, 2, 0, [
    { kind: 'stat', target: 'self', stat: 'banter', stages: 2, chance: 1 },
  ]),
  // Muscle
  m('shoulder-barge', 'Shoulder Barge', 'Straight through the door.', 'muscle', 40, 0),
  m('heavy-lift', 'Heavy Lift', 'Lifts with the back. Hurts the user a bit.', 'muscle', 95, 3, 0, [
    { kind: 'recoil', fraction: 0.2 },
  ]),
  m('protein-shake', 'Protein Shake', 'Heals a third of Stamina.', 'muscle', 0, 2, 0, [
    { kind: 'heal', fraction: 0.35 },
  ]),
  // Chaos
  m(
    'snack-thief',
    'Snack Thief',
    'Takes the last one. May leave the target Hangry.',
    'chaos',
    40,
    0,
    0,
    [{ kind: 'status', status: 'hangry', chance: 0.2 }],
  ),
  m('plot-twist', 'Plot Twist', 'Nobody saw it coming. May Fluster.', 'chaos', 70, 2, 0, [
    { kind: 'status', status: 'flustered', chance: 0.3 },
  ]),
  m('fire-drill', 'Fire Drill', 'Everybody out, the user included.', 'chaos', 110, 4, 0, [
    { kind: 'recoil', fraction: 0.25 },
  ]),
  // Chill
  m('shrug', 'Shrug', 'Whatever. It still lands.', 'chill', 40, 0),
  m('lie-in', 'Lie-In', 'Heals 40% of Stamina.', 'chill', 0, 2, 0, [
    { kind: 'heal', fraction: 0.4 },
  ]),
  m('slow-burn', 'Slow Burn', 'Lowers the target’s Initiative.', 'chill', 65, 2, 0, [
    { kind: 'stat', target: 'foe', stat: 'initiative', stages: -1, chance: 1 },
  ]),
  // Charm
  m('wink', 'Wink', 'A little too confident.', 'charm', 40, 0),
  m('compliment-storm', 'Compliment Storm', 'Hits twice.', 'charm', 40, 2, 0, [
    { kind: 'multi', hits: 2 },
  ]),
  m('disarming-smile', 'Disarming Smile', 'Lowers the target’s Banter.', 'charm', 0, 1, 0, [
    { kind: 'stat', target: 'foe', stat: 'banter', stages: -1, chance: 1 },
  ]),
  // Hype
  m('air-horn', 'Air Horn', 'Loud, short and first.', 'hype', 30, 0, 1),
  m('hype-train', 'Hype Train', 'One hit for each teammate still standing.', 'hype', 30, 3, 0, [
    { kind: 'crew' },
  ]),
  m('big-entrance', 'Big Entrance', 'Raises the user’s Initiative.', 'hype', 70, 2, 0, [
    { kind: 'stat', target: 'self', stat: 'initiative', stages: 1, chance: 1 },
  ]),
  // Swagger
  m('name-drop', 'Name Drop', 'Mentions someone they met once.', 'swagger', 40, 0),
  m('designer-strut', 'Designer Strut', 'May raise the user’s Composure.', 'swagger', 75, 2, 0, [
    { kind: 'stat', target: 'self', stat: 'composure', stages: 1, chance: 0.5 },
  ]),
  m('cold-shoulder', 'Cold Shoulder', 'Leaves the target Flustered.', 'swagger', 0, 2, 0, [
    { kind: 'status', status: 'flustered', chance: 1 },
  ]),
  // Grind
  m('clock-in', 'Clock In', 'Same time every day.', 'grind', 40, 0),
  m('overtime', 'Overtime', 'Huge, but lowers the user’s Composure.', 'grind', 105, 3, 0, [
    { kind: 'stat', target: 'self', stat: 'composure', stages: -1, chance: 1 },
  ]),
  m('packed-lunch', 'Packed Lunch', 'Heals a quarter and gives 1 energy back.', 'grind', 0, 1, 0, [
    { kind: 'heal', fraction: 0.25 },
    { kind: 'energy', target: 'self', amount: 1 },
  ]),
  // Flair
  m('hot-take', 'Hot Take', 'Controversial, and correct.', 'flair', 40, 0),
  m('showstopper', 'Showstopper', 'May send the target to sleep.', 'flair', 85, 3, 0, [
    { kind: 'status', status: 'asleep', chance: 0.2 },
  ]),
  m('mood-board', 'Mood Board', 'Drains 1 energy from the other side.', 'flair', 55, 1, 0, [
    { kind: 'energy', target: 'foe', amount: -1 },
  ]),
  // No type
  m('nudge', 'Nudge', 'Gets their attention.', null, 35, 0),
  m('group-hug', 'Group Hug', 'Heals a quarter of Stamina.', null, 0, 1, 0, [
    { kind: 'heal', fraction: 0.25 },
  ]),
];

function m(
  id: string,
  name: string,
  flavour: string,
  type: Move['type'],
  power: number,
  cost: number,
  priority: Move['priority'] = 0,
  effects: Move['effects'] = [],
): Move {
  return { id, name, flavour, type, power, cost, priority, effects };
}

export const LIBRARY_BY_ID: ReadonlyMap<string, Move> = new Map(MOVE_LIBRARY.map((x) => [x.id, x]));
