import type { Look, Story, TownLook } from '@crewquest/pack-schema';
import { BEDROOM, FINAL, FINAL_ROOM, GUIDES, HALL, HOME, ROADS, SEASIDE, TOWNS } from './layouts';

/** Builds the map of every place in a story from the layouts. */

export type Dir = 'up' | 'down' | 'left' | 'right';
export type Spot = { x: number; y: number };
export const STEP: Record<Dir, Spot> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/** Where you are. A road is numbered by the town it leads to, and the last goes to the final. */
export type MapId =
  | 'bedroom'
  | 'home'
  | 'guide'
  | 'final'
  | `road-${number}`
  | `town-${number}`
  | `hall-${number}`
  | `room-${number}`;

export type BuildingKind = 'house' | 'hall' | 'guide';
export type Building = Spot & {
  kind: BuildingKind;
  /** Houses come in a few colours. */
  style: number;
  w: number;
  h: number;
  door: Spot;
  sign?: string;
};

/** Who a person on the map is. What they say and do is up to `lib/story/play.ts`. */
export type Role =
  'waker' | 'guide' | 'rival' | 'challenger' | 'leader' | 'finalist' | `local-${number}`;
export type Placed = Spot & { role: Role; look: Look; facing: Dir };

export type Exit = { to: MapId; at: Spot; facing: Dir };
export type GameMap = {
  id: MapId;
  name: string;
  look: TownLook;
  inside: boolean;
  w: number;
  h: number;
  tiles: string[][];
  buildings: Building[];
  people: Placed[];
  /** Where walking onto a tile takes you, by "x,y". */
  exits: Map<string, Exit>;
  signs: Map<string, string>;
};

export const at = ({ x, y }: Spot) => `${x},${y}`;

const SIZE: Record<BuildingKind, [w: number, h: number]> = {
  house: [5, 4],
  hall: [7, 5],
  guide: [6, 4],
};
const PEOPLE = '123TR';
const SOLID = '#~flbsWwthkpi ';

const rows = (layout: string) =>
  layout
    .trim()
    .split('\n')
    // Trimming takes the blank tiles off the last row, which has the way out in the middle of it.
    .map((r, _, all) => [...(r.trim() === 'd' ? r.trim().padStart((all[0].length + 1) / 2) : r).padEnd(all[0].length)]); // prettier-ignore

type Plan = {
  id: MapId;
  name: string;
  look: TownLook;
  layout: string;
  people?: Partial<Record<string, Omit<Placed, 'x' | 'y'>>>;
  /** Where the top and bottom lead. */
  up?: MapId;
  down?: MapId;
  sign?: string;
  hall?: { name: string; to: MapId };
};

/** Turns a layout into a map: stands the buildings and people up, and lays a path to every door. */
function build(plan: Plan): GameMap {
  const tiles = rows(plan.layout);
  const inside = plan.layout.includes('W');
  const [w, h] = [tiles[0].length, tiles.length];
  const buildings: Building[] = [];
  const people: Placed[] = [];
  const signs = new Map<string, string>();
  tiles.forEach((row, y) =>
    row.forEach((tile, x) => {
      if (PEOPLE.includes(tile)) {
        const person = plan.people?.[tile];
        if (person) people.push({ ...person, x, y });
        // They stand on whatever is next to them.
        const near = [row[x - 1], row[x + 1], tiles[y - 1]?.[x]];
        row[x] = near.includes('c') ? 'c' : near.includes('=') ? '=' : inside ? 'o' : '.';
      }
      if (tile === 's' && plan.sign) signs.set(at({ x, y }), plan.sign);
      const kind = !inside && ({ A: 'house', B: 'house', C: 'house', H: 'hall', G: 'guide' } as const)[tile]; // prettier-ignore
      if (!kind) return;
      const [bw, bh] = SIZE[kind];
      buildings.push({
        kind,
        x,
        y,
        w: bw,
        h: bh,
        style: 'ABC'.indexOf(tile),
        door: { x: x + Math.floor(bw / 2), y: y + bh - 1 },
        sign: kind === 'house' ? undefined : plan.hall?.name,
      });
      row[x] = '.';
    }),
  );
  for (const b of buildings) {
    const y = b.door.y + 1;
    const paths = tiles[y].flatMap((t, x) => (t === '=' ? [x] : []));
    const nearest = paths.reduce((a, x) =>
      Math.abs(x - b.door.x) < Math.abs(a - b.door.x) ? x : a,
    );
    for (let x = Math.min(nearest, b.door.x); x <= Math.max(nearest, b.door.x); x++) {
      tiles[y][x] = '=';
    }
  }
  return { id: plan.id, name: plan.name, look: plan.look, inside, w, h, tiles, buildings, people, signs, exits: new Map() }; // prettier-ignore
}

/** The other way round. A building's letter moves back to its new top left corner. */
const mirrored = (layout: string) =>
  layout
    .trim()
    .split('\n')
    .map((r) =>
      [...r]
        .reverse()
        .join('')
        .replace(/\.{4}([ABC])/g, '$1....')
        .replace(/\.{6}H/g, 'H......'),
    )
    .join('\n');

const count = (story: Story) => story.towns.length;

function planOf(story: Story, id: MapId): Plan {
  const { home, guide, towns, final } = story;
  const [kind, number] = id.split('-');
  const n = Number(number);
  if (id === 'bedroom') {
    const { waker } = home;
    return {
      id,
      name: 'Your room',
      look: home.look,
      layout: BEDROOM,
      people: { T: { role: 'waker', look: waker.look, facing: 'up' } },
    };
  }
  if (id === 'guide') {
    return {
      id,
      name: guide.place,
      look: home.look,
      layout: GUIDES,
      people: {
        T: { role: 'guide', look: guide.look, facing: 'down' },
        R: { role: 'rival', look: story.rival.look, facing: 'left' },
      },
    };
  }
  if (id === 'home') {
    const hall = { name: guide.place, to: 'guide' } as const;
    return { id, name: home.name, look: home.look, layout: HOME, up: 'road-0', hall };
  }
  if (id === 'final') {
    const hall = { name: final.name, to: 'room-0' } as const;
    return { id, name: final.name, look: final.look, layout: FINAL, down: `road-${count(story)}`, sign: `${final.name}. Home of ${final.four}.`, hall }; // prettier-ignore
  }
  if (kind === 'road') {
    const town = towns[n];
    const who = town
      ? { role: 'challenger' as const, look: town.road.challenger.look }
      : { role: 'rival' as const, look: story.rival.look };
    return {
      id,
      name: town ? town.road.name : final.road,
      look: town ? town.look : final.look,
      layout: ROADS[n % ROADS.length],
      people: { T: { ...who, facing: 'left' } },
      down: n === 0 ? 'home' : `town-${n - 1}`,
      up: town ? `town-${n}` : 'final',
      sign: `${town ? town.road.name : final.road}. This way to ${town ? town.name : final.name}.`,
    };
  }
  if (kind === 'town') {
    const town = towns[n];
    const layout = town.look === 'seaside' ? SEASIDE : TOWNS[n % 2];
    return {
      id,
      name: town.name,
      look: town.look,
      // The same layout the other way round looks like somewhere else.
      layout: n % 4 >= 2 ? mirrored(layout) : layout,
      people: Object.fromEntries(
        town.locals.map((l, i) => [
          i + 1,
          { role: `local-${i}`, look: l.look, facing: (['down', 'right', 'left'] as const)[i] },
        ]),
      ),
      down: `road-${n}`,
      up: `road-${n + 1}`,
      sign: town.sign,
      hall: { name: town.hall.name, to: `hall-${n}` },
    };
  }
  if (kind === 'hall') {
    const { hall, leader, look } = towns[n];
    const people = { T: { role: 'leader' as const, look: leader.look, facing: 'down' as const } };
    return { id, name: hall.name, look, layout: HALL, people };
  }
  const who = final.finalists[n] ?? final.champion;
  const people = { T: { role: 'finalist' as const, look: who.look, facing: 'down' as const } };
  return { id, name: final.name, look: final.look, layout: FINAL_ROOM, people };
}

/** Where you turn up when you come in by the bottom, by the top, or out of a door. */
const middle = (map: GameMap, row: number): Spot => ({
  x: map.tiles[row].findIndex((t) => '=d'.includes(t)),
  y: row,
});

const known = new WeakMap<Story, Map<MapId, GameMap>>();

export function mapOf(story: Story, id: MapId): GameMap {
  let world = known.get(story);
  if (!world) known.set(story, (world = worldOf(story)));
  return world.get(id)!;
}

function worldOf(story: Story): Map<MapId, GameMap> {
  const plans = mapIds(story).map((id) => planOf(story, id));
  const world = new Map(plans.map((plan) => [plan.id, build(plan)]));
  /** Joins a door or some stairs to the way out of the room beyond. */
  const join = (from: GameMap, spot: Spot, to: MapId, below: Spot) => {
    const inner = world.get(to)!;
    const mat = middle(inner, inner.h - 1);
    from.exits.set(at(spot), { to, at: { x: mat.x, y: mat.y - 1 }, facing: 'up' });
    inner.exits.set(at(mat), { to: from.id, at: below, facing: 'down' });
  };
  for (const { id, up, down, hall } of plans) {
    const map = world.get(id)!;
    for (const [to, edge, landing] of [
      [up, 0, -2],
      [down, map.h - 1, 1],
    ] as const) {
      if (!to) continue;
      const other = world.get(to)!;
      const row = landing < 0 ? other.h + landing : landing;
      const first = middle(map, edge).x;
      for (const lane of [0, 1]) {
        map.exits.set(at({ x: first + lane, y: edge }), {
          to,
          at: { x: middle(other, row).x + lane, y: row },
          facing: edge === 0 ? 'up' : 'down',
        });
      }
    }
    for (const b of map.buildings) {
      const to = b.kind !== 'house' ? hall!.to : id === 'home' ? 'bedroom' : null;
      if (to) join(map, b.door, to, { x: b.door.x, y: b.door.y + 1 });
    }
    if (id.startsWith('room-') && story.final.finalists[Number(id.slice(5))]) {
      const stairs = map.tiles[0].indexOf('u');
      join(map, { x: stairs, y: 0 }, `room-${Number(id.slice(5)) + 1}`, { x: stairs, y: 1 });
    }
  }
  return world;
}

/** Every map of a story, in the order you come to them. */
export function mapIds(story: Story): MapId[] {
  const roads = Array.from({ length: count(story) + 1 }, (_, n) => n);
  return [
    'bedroom',
    'home',
    'guide',
    ...roads.flatMap((n): MapId[] =>
      n < count(story) ? [`road-${n}`, `town-${n}`, `hall-${n}`] : [`road-${n}`],
    ),
    'final',
    ...Array.from({ length: story.final.finalists.length + 1 }, (_, n): MapId => `room-${n}`),
  ];
}

export const inBuilding = (b: Building, { x, y }: Spot) =>
  x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;

/** Whether nobody could ever stand here, people aside. */
export function solid(map: GameMap, spot: Spot): boolean {
  const tile = map.tiles[spot.y]?.[spot.x];
  if (tile === undefined || SOLID.includes(tile)) return true;
  return map.buildings.some((b) => inBuilding(b, spot) && at(b.door) !== at(spot));
}

/** The shortest way from one tile to another, or up to it if it can't be stood on. */
export function route(map: GameMap, from: Spot, to: Spot, blocked: (s: Spot) => boolean): Dir[] {
  const came = new Map<string, { from: string; dir: Dir } | null>([[at(from), null]]);
  const queue = [from];
  const unravel = (end: string) => {
    const dirs: Dir[] = [];
    for (let step = came.get(end); step; step = came.get(step.from)) dirs.unshift(step.dir);
    return dirs;
  };
  while (queue.length > 0) {
    const here = queue.shift()!;
    if (at(here) === at(to)) return unravel(at(here));
    // Doors and ways out are only for ending on.
    if (map.exits.has(at(here)) && at(here) !== at(from)) continue;
    for (const dir of ['up', 'left', 'right', 'down'] as const) {
      const next = { x: here.x + STEP[dir].x, y: here.y + STEP[dir].y };
      if (came.has(at(next))) continue;
      if (solid(map, next) || blocked(next)) {
        if (at(next) === at(to)) return [...unravel(at(here)), dir];
        continue;
      }
      came.set(at(next), { from: at(here), dir });
      queue.push(next);
    }
  }
  return [];
}
