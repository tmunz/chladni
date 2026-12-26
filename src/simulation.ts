import { DAMPING, Figure, figureOf, shakingOf, SolvedPlate, TONES } from './physics/plate';
import { Sand } from './physics/sand';
import { Waveform } from './physics/waveform';

/** Steps of the sand per second, and at most so many in one picture (after a pause the sand does not race). */
const STEPS = 60;
const MOST = 4;
/** With real resonance: at most so many times as hard as the shaker shakes at a usual tone. */
const LOUDEST = 3;

export interface Settings {
  /** the tone the shaker plays, in Hz */
  tone: number;
  /** how hard it shakes, in times gravity on average over the plate */
  strength: number;
  /** gravity, in times the earth's */
  gravity: number;
  /** whether the plate shakes the harder the nearer the tone is to one of its resonances, as a real one does */
  resonance: boolean;
  /** the share of its swing the plate loses in a swing: the less, the sharper its resonances */
  damping: number;
  /** the shape of the shaker's push */
  waveform: Waveform;
  /** the share of the grains that are fine powder */
  powder: number;
}

/** How hard the plate shakes at tones from low to high (on a logarithmic scale), as a share of how it usually shakes. */
export const responseOf = (plate: SolvedPlate, count: number, damping = DAMPING, waveform: Waveform = 'sine') => {
  const tones = Array.from({ length: count }, (_, i) => TONES.from * (TONES.to / TONES.from) ** (i / (count - 1)));
  const values = tones.map(tone => shakingOf(plate, tone, damping, waveform));
  const usual = [...values].sort((a, b) => a - b)[Math.floor(count / 2)];
  return { tones, values: values.map(value => value / usual), usual };
};

/** The plate and its sand, run by the clock. */
export class Simulation {
  readonly sand: Sand;
  private figure: Figure;
  private usual: number;
  private left = 0;

  constructor(
    private plate: SolvedPlate,
    grains: number,
    public settings: Settings,
  ) {
    this.sand = new Sand(grains, this.insideOf(plate));
    this.sand.mix(settings.powder);
    this.figure = figureOf(plate, settings.tone, settings.damping, settings.waveform);
    this.usual = responseOf(plate, 200, settings.damping, settings.waveform).usual;
  }

  private insideOf(plate: SolvedPlate) {
    return (x: number, y: number) => plate.shape.inside(x * plate.scale, y * plate.scale);
  }

  get shape() {
    return this.plate.shape;
  }

  get scale() {
    return this.plate.scale;
  }

  /** Another plate under the same sand, which is sprinkled anew if the plate has another shape. */
  setPlate(plate: SolvedPlate) {
    if (plate === this.plate) return;
    // another Poisson ratio: the same shape, the sand stays on it
    if (plate.shape !== this.plate.shape) this.sand.replace(this.insideOf(plate));
    this.plate = plate;
    const { tone, damping, waveform } = this.settings;
    this.figure = figureOf(plate, tone, damping, waveform);
    this.usual = responseOf(plate, 200, damping, waveform).usual;
  }

  update(settings: Settings) {
    const { tone, damping, waveform, powder } = settings;
    const { figure } = this;
    if (damping !== figure.damping || waveform !== figure.waveform) {
      this.usual = responseOf(this.plate, 200, damping, waveform).usual;
    }
    if (tone !== figure.tone || damping !== figure.damping || waveform !== figure.waveform) {
      this.figure = figureOf(this.plate, tone, damping, waveform);
    }
    if (powder !== this.settings.powder) this.sand.mix(powder);
    this.settings = settings;
  }

  /** How hard the plate shakes now, in times gravity on average over it. */
  get force() {
    const { strength, resonance, tone } = this.settings;
    const { damping, waveform } = this.settings;
    return resonance ? strength * Math.min(shakingOf(this.plate, tone, damping, waveform) / this.usual, LOUDEST) : strength;
  }

  /** Lets so many seconds pass. */
  advance(seconds: number) {
    this.left = Math.min(this.left + seconds * STEPS, MOST);
    let moved = false;
    while (this.left >= 1) {
      this.sand.shake(this.figure, this.force, this.settings.gravity);
      this.left--;
      moved = true;
    }
    return moved;
  }
}
