import { generalizedEigen } from './eigen';
import { allPolynomials, polynomials } from './legendre';
import { Shape } from './shapes';
import { harmonicsOf, Waveform } from './waveform';

/**
 * A Chladni plate: a thin elastic (Kirchhoff) plate with free edges, held in its middle by a shaker that plays it one
 * tone. Its modes are found with the Ritz method: of all sums of products of even polynomials in x and y (in y all of
 * them, if the plate is not mirrored up and down), those for which the energy of the bent plate is stationary. Free edges need nothing of the polynomials, so any shape works,
 * once the energies are integrated over it. The plate answers a tone with all of its modes, each the more the nearer
 * it is to the tone.
 */

/** Metal: Poisson's ratio, and the share of its swing that the plate loses. */
export const POISSON = 0.33;
export const DAMPING = 0.005;
/** How heavy and stiff the plate is, as one number: the tone in Hz per unit of λ = ω a² √(ρh/D), with a the side of a
 * square of the same area. With it the square resonates where Nigel Stanford's plate in 'Cymatics' does. */
export const HZ = 6.37;
/** Polynomials per direction. With them the tones of all shapes are exact to 0.01% up to 7 kHz; above about 8 kHz
 * the circle and the hexagon find modes that are not there. A plate that is not mirrored up and down (the triangle)
 * needs more to be exact up to 6 kHz: with 14 it finds modes that are not there from 5 kHz on. */
const TERMS = 14;
const TERMS_HALF = 16;
/** The tones the shaker can play (Hz), and up to which tone the modes take part in the plate's answer. */
export const TONES = { from: 100, to: 6000 };
const TAKEN = 8000;
/** Up to which tone the modes are exact for all shapes: overtones above it are left out. */
const EXACT = 7000;
/** Cells across a quarter of the picture, on which a figure is kept (twice as many down, when the plate is not
 * mirrored up and down). */
export const GRID = 128;

export interface Mode {
  /** frequency parameter λ = ω a² √(ρh/D) */
  lambda: number;
  /** its tone in Hz */
  tone: number;
  /** how far it swings in the middle of the plate, where the shaker holds it */
  middle: number;
  /** its swing on the right half of the picture (or its lower right quarter), rows x grid cells */
  shape: Float32Array;
}

export interface SolvedPlate {
  shape: Shape;
  modes: Mode[];
  /** the picture shows the plate from -1 to 1 each way: a unit on it is so much on the plate */
  scale: number;
  poisson: number;
  /** which cells of the half or quarter lie on the plate */
  inside: Uint8Array;
  grid: number;
  rows: number;
}

export interface SolveOptions {
  terms?: number;
  poisson?: number;
  grid?: number;
}

/** Works out the modes of a plate of a shape. */
export const solvePlate = (
  shape: Shape,
  { terms = shape.mirrored ? TERMS : TERMS_HALF, poisson = POISSON, grid = GRID }: SolveOptions = {}
) => {
  const t = terms;
  const { mirrored } = shape;
  // even polynomials in y when mirrored, else all up to the same degree
  const ty = mirrored ? t : 2 * t;
  const along = mirrored ? polynomials : allPolynomials;
  const n = t * ty;
  const { x: hx, y: hy } = shape.half;
  const stiffness = new Float64Array(n * n);
  const mass = new Float64Array(n * n);
  const { x: xs, y: ys, weight } = shape.part(2 * t + 1);
  // per point: the four parts of the bending energy and the mass, each scaled by the root of its weight
  const u = new Float64Array(n);
  const bx = new Float64Array(n);
  const by = new Float64Array(n);
  const bxy = new Float64Array(n);
  const v = new Float64Array(n);
  for (let p = 0; p < weight.length; p++) {
    const w = weight[p];
    const px = polynomials(t, xs[p] / hx);
    const py = along(ty, ys[p] / hy);
    const root = Math.sqrt(w);
    const rp = Math.sqrt(w * poisson);
    const rq = Math.sqrt(w * (1 - poisson));
    for (let i = 0; i < t; i++) {
      for (let j = 0; j < ty; j++) {
        const k = i * ty + j;
        const xx = (px.bend[i] / (hx * hx)) * py.value[j];
        const yy = (px.value[i] * py.bend[j]) / (hy * hy);
        u[k] = rp * (xx + yy);
        bx[k] = rq * xx;
        by[k] = rq * yy;
        bxy[k] = rq * Math.SQRT2 * ((px.slope[i] / hx) * (py.slope[j] / hy));
        v[k] = root * px.value[i] * py.value[j];
      }
    }
    for (let a = 0; a < n; a++) {
      const ua = u[a];
      const xa = bx[a];
      const ya = by[a];
      const za = bxy[a];
      const va = v[a];
      const row = a * n;
      for (let b = a; b < n; b++) {
        stiffness[row + b] += ua * u[b] + xa * bx[b] + ya * by[b] + za * bxy[b];
        mass[row + b] += va * v[b];
      }
    }
  }
  for (let a = 0; a < n; a++) {
    for (let b = 0; b < a; b++) {
      stiffness[a * n + b] = stiffness[b * n + a];
      mass[a * n + b] = mass[b * n + a];
    }
  }
  const { values, vectors, count } = generalizedEigen(stiffness, mass, n);

  // the picture: -1 to 1 each way holds the plate's longer side
  const scale = Math.max(hx, hy);
  const across = Array.from({ length: grid }, (_, c) => (c / (grid - 1)) * scale);
  const down = mirrored ? across : Array.from({ length: 2 * grid - 1 }, (_, r) => (r / (grid - 1) - 1) * scale);
  const tall = down.length;
  const columns = across.map(x => polynomials(t, x / hx).value);
  const rows = down.map(y => along(ty, y / hy).value);
  const middle = polynomials(t, 0).value;
  const held = along(ty, shape.holder / hy).value;
  const inside = new Uint8Array(tall * grid);
  for (let r = 0; r < tall; r++) for (let c = 0; c < grid; c++) inside[r * grid + c] = shape.inside(across[c], down[r]) ? 1 : 0;

  // the lowest is no swing but the whole plate moving up and down: it takes part, too
  let taken = 1;
  while (taken < count && 4 * Math.sqrt(Math.max(values[taken], 0)) * HZ <= TAKEN) taken++;
  const modes: Mode[] = [];
  const sums = new Float64Array(t * tall);
  for (let mode = 0; mode < taken; mode++) {
    const coefficient = (i: number, j: number) => vectors[(i * ty + j) * count + mode];
    // the sum over j first, for each row, then over i
    for (let r = 0; r < tall; r++) {
      for (let i = 0; i < t; i++) {
        let sum = 0;
        for (let j = 0; j < ty; j++) sum += coefficient(i, j) * rows[r][j];
        sums[r * t + i] = sum;
      }
    }
    const shapeOf = new Float32Array(tall * grid);
    for (let r = 0; r < tall; r++) {
      for (let c = 0; c < grid; c++) {
        let sum = 0;
        for (let i = 0; i < t; i++) sum += sums[r * t + i] * columns[c][i];
        shapeOf[r * grid + c] = sum;
      }
    }
    let atMiddle = 0;
    for (let i = 0; i < t; i++) for (let j = 0; j < ty; j++) atMiddle += coefficient(i, j) * middle[i] * held[j];
    const lambda = 4 * Math.sqrt(Math.max(values[mode], 0));
    modes.push({ lambda, tone: lambda * HZ, middle: atMiddle, shape: shapeOf });
  }
  return { shape, modes, scale, inside, grid, rows: tall, poisson } as SolvedPlate;
};

export interface Figure {
  tone: number;
  damping: number;
  waveform: Waveform;
  /** how far the plate swings on the right half of the picture (or its lower right quarter, when it is mirrored up and
   * down), rows x grid cells, the rest mirrors it; 1 on average over the plate */
  swing: Float32Array;
  /** how far it swings on average, for the same force of the shaker */
  strength: number;
  /** the distance from one line where the plate stands still to the next, on the picture (of the overtone that shakes
   * the plate most) */
  gap: number;
  grid: number;
  rows: number;
}

/** How much a mode answers the shaker at a tone, in step with it and behind it. */
const answerOf = (mode: Mode, lambda: number, damping: number) => {
  const off = mode.lambda * mode.lambda - lambda * lambda;
  const loss = damping * (mode.lambda * mode.lambda + lambda * lambda);
  const answer = mode.middle / (off * off + loss * loss);
  return { inStep: answer * off, behind: answer * loss };
};

/** How far the plate swings on average when the shaker plays it a tone, for the same force (the modes have a mass of
 * one, so their shares add up). */
export const strengthOf = ({ modes }: SolvedPlate, tone: number, damping = DAMPING) => {
  const lambda = tone / HZ;
  let sum = 0;
  modes.forEach(mode => {
    const { inStep, behind } = answerOf(mode, lambda, damping);
    sum += inStep * inStep + behind * behind;
  });
  return Math.sqrt(sum);
};

/** How hard the plate shakes when the shaker plays it a tone, for the same force: how far it swings on average times
 * how fast, with all the overtones of a waveform. */
export const shakingOf = (plate: SolvedPlate, tone: number, damping = DAMPING, waveform: Waveform = 'sine') => {
  let sum = 0;
  harmonicsOf(waveform, tone, EXACT).forEach(({ order, share }) => {
    const lambda = (order * tone) / HZ;
    sum += (share * strengthOf(plate, order * tone, damping) * lambda * lambda) ** 2;
  });
  return Math.sqrt(sum);
};

/**
 * How the plate shakes when the shaker plays it a tone (in Hz) in a waveform, and loses that share of its swing. For
 * the sand it is the shaking that counts, how fast it is thrown: with overtones, the plate's swing times the square of
 * how fast it swings, of each overtone, added as their squares (they are not in step).
 */
export const figureOf = (plate: SolvedPlate, tone: number, damping = DAMPING, waveform: Waveform = 'sine'): Figure => {
  const { modes, inside, scale, grid, rows } = plate;
  const size = inside.length;
  const power = new Float64Array(size);
  const inStep = new Float64Array(size);
  const behind = new Float64Array(size);
  let strongest = -1;
  let loudest = tone;
  harmonicsOf(waveform, tone, EXACT).forEach(({ order, share }) => {
    const lambda = (order * tone) / HZ;
    inStep.fill(0);
    behind.fill(0);
    modes.forEach(mode => {
      const { inStep: a, behind: b } = answerOf(mode, lambda, damping);
      const { shape } = mode;
      for (let i = 0; i < size; i++) {
        inStep[i] += a * shape[i];
        behind[i] += b * shape[i];
      }
    });
    const weight = (share * lambda * lambda) ** 2;
    let energy = 0;
    for (let i = 0; i < size; i++) {
      const square = weight * (inStep[i] * inStep[i] + behind[i] * behind[i]);
      power[i] += square;
      if (inside[i]) energy += square;
    }
    if (energy > strongest) {
      strongest = energy;
      loudest = order * tone;
    }
  });
  const swing = new Float32Array(size);
  let sum = 0;
  let cells = 0;
  for (let i = 0; i < size; i++) {
    swing[i] = Math.sqrt(power[i]);
    if (inside[i]) {
      sum += power[i];
      cells++;
    }
  }
  const average = Math.sqrt(sum / Math.max(cells, 1)) || 1;
  for (let i = 0; i < size; i++) swing[i] /= average;
  const gap = (2 * Math.PI) / Math.sqrt(loudest / HZ) / scale;
  return { tone, damping, waveform, swing, strength: strengthOf(plate, tone, damping), gap, grid, rows };
};

/** How far the plate swings at a point of the picture (-1 to 1 each way) when it shows a figure. */
export const swingAt = ({ swing, grid, rows }: Figure, x: number, y: number) => {
  const gx = Math.min(x < 0 ? -x : x, 1) * (grid - 1);
  // the rows from the middle down, or from the top
  const gy = rows === grid ? Math.min(y < 0 ? -y : y, 1) * (grid - 1) : Math.min(Math.max(y + 1, 0), 2) * (grid - 1);
  const c = Math.min(gx | 0, grid - 2);
  const r = Math.min(gy | 0, rows - 2);
  const at = r * grid + c;
  const top = swing[at] + (swing[at + 1] - swing[at]) * (gx - c);
  const bottom = swing[at + grid] + (swing[at + grid + 1] - swing[at + grid]) * (gx - c);
  return top + (bottom - top) * (gy - r);
};

/** The tones at which the plate resonates and that the shaker in its middle can play (in Hz), lowest first. */
export const resonancesOf = ({ modes }: SolvedPlate) => {
  const largest = Math.max(...modes.map(mode => Math.abs(mode.middle)));
  return modes.filter(mode => mode.lambda > 1 && Math.abs(mode.middle) > 1e-3 * largest).map(mode => mode.tone);
};
