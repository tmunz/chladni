import { Figure, swingAt } from './plate';

/**
 * Dry sand on the plate. A grain is not led to the lines: it is tossed where the plate throws it up faster than gravity
 * takes it back, in any direction and the further the wilder the plate swings there, and it stays where the plate
 * leaves it alone. Where too many come to lie on each other, they roll off the pile. A grain that falls over the edge
 * is sprinkled on again.
 *
 * Fine powder (lycopodium, as Faraday used in 1831) goes the other way: it is too light to be tossed, but the air the
 * plate stirs carries it to where the plate swings most, where it gathers in little clouds that keep whirling.
 *
 * The grains lie on the picture of the plate, from -1 to 1 each way (y down).
 */

/** Cells across the picture in which the grains are counted, about as large as a grain, and how many can lie on each
 * other in one before they roll off. */
const CELLS = 400;
const PILE = 2;
const ROLL = 3 / CELLS;
/** The force at which the grains are tossed as far as below, in times gravity on average over the plate. */
export const DRIVE = 7;
/** How far a grain is tossed in a step, as a share of the distance between two lines, where the plate swings as much
 * as on average, and at most. */
const TOSS = 0.055;
const FURTHEST = 0.3;
/** How fast the air carries the powder up the slope of the shaking, and how much it whirls it, as shares of the
 * distance between two lines per step, where the plate swings as much as on average. */
const STREAM = 0.004;
const WHIRL = 0.03;
/** How far apart the swing is looked at to find which way it grows, on the picture. */
const NEAR = 0.012;

const cellAt = (x: number, y: number) =>
  Math.min(((y + 1) * 0.5 * CELLS) | 0, CELLS - 1) * CELLS + Math.min(((x + 1) * 0.5 * CELLS) | 0, CELLS - 1);

export class Sand {
  /** the grains (x, y), now and a step before, and of which kind each is: 0 sand, 1 powder */
  readonly grains: Float32Array;
  readonly before: Float32Array;
  readonly kinds: Float32Array;
  /** how often the sand has moved */
  moved = 0;
  /** the state of the random numbers (xorshift): the sand is the same each time */
  private seed = 1;
  /** how many grains lie in each of CELLS x CELLS cells */
  private lying = new Uint16Array(CELLS * CELLS);

  /** Sprinkles so many grains evenly on a plate (that says whether a point of the picture is on it). */
  constructor(
    count: number,
    private inside: (x: number, y: number) => boolean,
  ) {
    this.grains = new Float32Array(2 * count);
    this.before = new Float32Array(2 * count);
    this.kinds = new Float32Array(count);
    this.sprinkleAll();
  }

  /** Makes this share of the grains powder, the rest sand, mixed evenly. */
  mix(powder: number) {
    const { kinds } = this;
    let made = 0;
    for (let g = 0; g < kinds.length; g++) {
      const kind = (g + 1) * powder - made >= 0.5 ? 1 : 0;
      made += kind;
      kinds[g] = kind;
    }
    // only sand lies in piles
    this.lying.fill(0);
    for (let g = 0; g < kinds.length; g++) if (!kinds[g]) this.lying[cellAt(this.grains[2 * g], this.grains[2 * g + 1])]++;
    this.moved++;
  }

  get count() {
    return this.grains.length / 2;
  }

  /** A random number between -1 and 1. */
  private random() {
    let seed = this.seed;
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    this.seed = seed;
    return seed / 2147483648;
  }

  /** Lets a grain fall anywhere on the plate. */
  private sprinkle(g: number) {
    const { grains } = this;
    do {
      grains[2 * g] = this.random();
      grains[2 * g + 1] = this.random();
    } while (!this.inside(grains[2 * g], grains[2 * g + 1]));
  }

  /** Sprinkles all the sand anew, evenly. */
  sprinkleAll() {
    this.lying.fill(0);
    for (let g = 0; g < this.count; g++) {
      this.sprinkle(g);
      if (!this.kinds[g]) this.lying[cellAt(this.grains[2 * g], this.grains[2 * g + 1])]++;
    }
    this.before.set(this.grains);
    this.moved++;
  }

  /** Puts the plate under the sand that a new one says lies on it: what does not lie on it is sprinkled on anew. */
  replace(inside: (x: number, y: number) => boolean) {
    this.inside = inside;
    this.sprinkleAll();
  }

  /**
   * Shakes the plate for a step: it swings as in a figure, with that many times the acceleration of gravity on average
   * over it, and gravity is that many times the earth's.
   */
  shake(figure: Figure, force: number, gravity = 1) {
    const { grains, before, lying, kinds } = this;
    before.set(grains);
    this.moved++;
    if (force <= 0) return;
    // Thrown up with speed v a grain is in the air for a time ~ v / g, and tossed to the side by ~ v² / g on each of
    // its landings, of which there are ~ g / v in a step: a random walk of ~ v^1.5 / √g.
    const weaker = 1 / Math.sqrt(gravity);
    const reach = 2 * TOSS * figure.gap * Math.min(force / DRIVE, 2) * weaker;
    const furthest = Math.min(2 * FURTHEST * figure.gap * weaker, 0.5);
    const stream = 2 * STREAM * figure.gap * figure.gap * Math.min(force / DRIVE, 2);
    const whirl = 2 * WHIRL * figure.gap * Math.min(force / DRIVE, 2);
    const count = this.count;
    // the random numbers are drawn right here: this runs for every grain
    let seed = this.seed;
    for (let g = 0; g < count; g++) {
      const x = grains[2 * g];
      const y = grains[2 * g + 1];
      const swing = swingAt(figure, x, y);
      if (kinds[g]) {
        // up the slope of the shaking (swing²), and whirled about
        const sx = (swingAt(figure, x + NEAR, y) - swingAt(figure, x - NEAR, y)) / (2 * NEAR);
        const sy = (swingAt(figure, x, y + NEAR) - swingAt(figure, x, y - NEAR)) / (2 * NEAR);
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        const stir = whirl * Math.sqrt(swing);
        let dx = 2 * swing * stream * sx + ((seed >> 16) / 32768) * stir;
        let dy = 2 * swing * stream * sy + (((seed << 16) >> 16) / 32768) * stir;
        const step = Math.sqrt(dx * dx + dy * dy);
        const most = 0.3 * figure.gap;
        if (step > most) {
          dx *= most / step;
          dy *= most / step;
        }
        // the air does not carry it over the edge
        if (this.inside(x + dx, y + dy)) {
          grains[2 * g] = x + dx;
          grains[2 * g + 1] = y + dy;
        }
        continue;
      }
      const cell = cellAt(x, y);
      let far = ROLL;
      if (swing * force > gravity) {
        far = Math.min(reach * swing * Math.sqrt(swing), furthest);
      } else if (lying[cell] <= PILE) {
        // slower than gravity pulls: it stays on the plate
        continue;
      }
      let dx = 0;
      let dy = 0;
      do {
        seed ^= seed << 13;
        seed ^= seed >>> 17;
        seed ^= seed << 5;
        // two numbers from one: 16 bits each
        dx = (seed >> 16) / 32768;
        dy = ((seed << 16) >> 16) / 32768;
      } while (dx * dx + dy * dy > 1);
      grains[2 * g] = x + dx * far;
      grains[2 * g + 1] = y + dy * far;
      if (!this.inside(grains[2 * g], grains[2 * g + 1])) {
        // over the edge: another one is sprinkled for it
        this.seed = seed;
        this.sprinkle(g);
        seed = this.seed;
        before[2 * g] = grains[2 * g];
        before[2 * g + 1] = grains[2 * g + 1];
      }
      lying[cell]--;
      lying[cellAt(grains[2 * g], grains[2 * g + 1])]++;
    }
    this.seed = seed;
  }
}
