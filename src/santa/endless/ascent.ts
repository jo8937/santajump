export const STEP_MS = 1000 / 60;
export const WIDTH = 400;
const RADIUS = 15;
const LOW_X = 24;
const HIGH_X = WIDTH - LOW_X;
const H_SPEED = 150 / 60;
const MIN_GAP = 76;
const LOOKAHEAD = 7;
const KEEP_BELOW = 420;

type Direction = 1 | -1;
export type Motion = {
  x: number; y: number; direction: Direction; vy: number;
  ticks: number; cut: boolean; landed: boolean;
};
export type Platform = { id: number; x: number; y: number; width: number };
export type Gift = { id: number; x: number; y: number };
export type Hint = { releaseAfter: number; landed: Motion; platform: Platform };

const stand = (x: number, y: number, direction: Direction): Motion =>
  ({x, y, direction, vy: 0, ticks: 0, cut: false, landed: true});

function overlaps(x: number, p: Platform): boolean {
  return x + RADIUS > p.x && x - RADIUS < p.x + p.width;
}

function horizontal(s: Motion): [number, Direction] {
  const x = s.x + s.direction * H_SPEED;
  if (x < LOW_X) return [2 * LOW_X - x, 1];
  if (x > HIGH_X) return [2 * HIGH_X - x, -1];
  return [x, s.direction];
}

export function step(s: Motion, held: boolean, platforms: readonly Platform[]): Motion {
  const [x, direction] = horizontal(s);
  if (s.landed && !held && platforms.some(p => p.y === s.y && overlaps(x, p))) {
    return stand(x, s.y, direction);
  }
  const ticks = s.landed ? 1 : s.ticks + 1;
  const cut = s.landed ? !held : s.cut || !held;
  let vy = s.landed ? (held ? 330 : 0) : s.vy;
  if (held && !cut && ticks <= 6) vy = Math.min(890, vy + 100);
  if (cut && !s.cut && !s.landed && vy > 0) vy *= 0.42;
  vy -= 1300 / 60;
  const y = s.y + vy / 60;
  if (vy <= 0) {
    let landing: Platform | undefined;
    for (const p of platforms) {
      if (s.y >= p.y && y <= p.y && overlaps(x, p) && (!landing || p.y > landing.y)) landing = p;
    }
    if (landing) return stand(x, landing.y, direction);
  }
  return {x, y, direction, vy, ticks, cut, landed: false};
}

export function seedRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export const startingPlatform: Platform = {id: 0, x: 88, y: 0, width: 224};
export const startingMotion = (): Motion => stand(200, 0, 1);

function trace(origin: Motion, hold: number): Motion[] {
  const course: Motion[] = [];
  let s = origin;
  for (let i = 0; i < 110 && (i < 2 || s.y > origin.y); i++) {
    s = step(s, i < hold, []);
    course.push(s);
  }
  return course;
}

export function planNext(origin: Motion, id: number, random: () => number): Hint {
  const difficulty = Math.min(1, origin.y / 14000);
  for (let tryNo = 0; tryNo < 9; tryNo++) {
    const hold = tryNo === 8 ? 9 : 7 + Math.floor(random() * (7 + difficulty * 10));
    const course = trace(origin, hold);
    const apex = Math.max(...course.map(s => s.y));
    const lo = Math.max(origin.y + MIN_GAP, apex - 67 + difficulty * 10);
    const hi = apex - 19;
    if (hi < lo) continue;
    const y = Math.floor(lo + (hi - lo) * random());
    const crossing = course.find(s => s.vy < 0 && s.y <= y);
    if (!crossing) continue;
    const width = Math.round(131 - 39 * difficulty + random() * 19);
    const offset = (random() - .5) * (width - 42);
    const x = Math.min(WIDTH - width, Math.max(0, Math.round(crossing.x - width / 2 + offset)));
    const platform = {id, x, y, width};
    let s = origin;
    for (let i = 0; i < course.length; i++) {
      s = step(s, i < hold, [platform]);
      if (s.landed) return {releaseAfter: hold, landed: s, platform};
    }
  }
  throw new Error('Generator invariant: no reachable platform');
}

export class Run {
  public player = startingMotion();
  public platforms: Platform[] = [startingPlatform];
  public highest = 0;
  public gifts = 0;
  public giftItems: Gift[] = [];
  public heightCamera = 0;
  public over = false;
  public floor = 0;
  private tail = startingMotion();
  private nextId = 1;
  private random: () => number;
  private giftRandom: () => number;
  private view: number;

  constructor(seed: number, viewport = 600) {
    this.random = seedRandom(seed);
    this.giftRandom = seedRandom(seed ^ 0x2c9277b5);
    this.view = viewport;
    this.extend();
  }

  private extend() {
    while (this.tail.y < this.heightCamera + this.view * 1.25 || this.nextId <= LOOKAHEAD) {
      const next = planNext(this.tail, this.nextId++, this.random);
      this.tail = next.landed;
      this.platforms.push(next.platform);
      if (next.platform.id > 1 && this.giftRandom() < .43) {
        const {id, x, y, width} = next.platform;
        this.giftItems.push({id, x: x + width * (.2 + this.giftRandom() * .6), y: y + 34});
      }
    }
  }

  tick(held: boolean) {
    if (this.over) return;
    this.player = step(this.player, held, this.platforms);
    this.giftItems = this.giftItems.filter(g => {
      if (Math.abs(this.player.x - g.x) <= 25 && Math.abs(this.player.y + 28 - g.y) <= 22) {
        this.gifts++;
        return false;
      }
      return g.y >= this.heightCamera - this.view - KEEP_BELOW;
    });
    this.highest = Math.max(this.highest, this.player.y);
    this.heightCamera = Math.max(this.heightCamera, this.player.y - this.view * .36);
    if (this.player.landed) {
      const p = this.platforms.find(p => p.y === this.player.y && overlaps(this.player.x, p));
      if (p) this.floor = Math.max(p.id, this.floor);
    }
    if (this.player.y < this.heightCamera - this.view * .83) {
      this.over = true;
      return;
    }
    this.extend();
    const first = this.platforms.findIndex(p => p.y >= this.heightCamera - this.view - KEEP_BELOW);
    if (first > 0) this.platforms.splice(0, first);
  }
}
