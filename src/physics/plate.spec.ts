import { figureOf, resonancesOf, shakingOf, solvePlate, swingAt } from './plate';
import { harmonicsOf } from './waveform';
import { rectangle, SHAPES } from './shapes';

/** a coarse plate is enough here, and much faster */
const COARSE = { terms: 10, grid: 48 };

/** Bessel functions J_n and the modified I_n of order 0 and 1, by their series. */
const bessel = (order: 0 | 1, x: number, modified: boolean) => {
  let term = order === 0 ? 1 : x / 2;
  let sum = term;
  for (let k = 1; k < 60; k++) {
    term *= ((modified ? 1 : -1) * (x * x)) / 4 / (k * (k + order));
    sum += term;
  }
  return sum;
};

/** The tones (as λ² = ω r² √(ρh/D)) at which a free circular plate swings in rings: the roots of
 * J0(λ)/J1(λ) + I0(λ)/I1(λ) = 2(1 - ν)/λ (Leissa 1969). */
const rings = (poisson: number, count: number) => {
  const f = (x: number) =>
    bessel(0, x, false) / bessel(1, x, false) + bessel(0, x, true) / bessel(1, x, true) - (2 * (1 - poisson)) / x;
  const found: number[] = [];
  let x = 0.5;
  let before = f(x);
  while (found.length < count && x < 30) {
    const next = x + 0.001;
    const value = f(next);
    // a root, not a pole of J0/J1 where the sign jumps through infinity
    if (Math.sign(value) !== Math.sign(before) && Math.abs(value) < 5 && Math.abs(before) < 5) {
      let [a, b] = [x, next];
      for (let i = 0; i < 60; i++) {
        const m = (a + b) / 2;
        if (Math.sign(f(m)) === Math.sign(f(a))) a = m;
        else b = m;
      }
      found.push(((a + b) / 2) ** 2);
    }
    x = next;
    before = value;
  }
  return found;
};

describe('plate', () => {
  it('finds the modes of a square plate with free edges as Porter (2017) does', () => {
    // Porter's Ritz computation, Table 1, Poisson 0.225: β = (λ/4)² of the first two modes that look the same from all
    // four sides
    const plate = solvePlate(SHAPES.square, { ...COARSE, poisson: 0.225 });
    const symmetric = plate.modes.filter(mode => Math.abs(mode.middle) > 1e-6 && mode.lambda > 1);
    expect((symmetric[0].lambda / 4) ** 2).toBeCloseTo(35.65, 1);
    expect((symmetric[1].lambda / 4) ** 2 / 269.44).toBeCloseTo(1, 3);
  });

  it('plays the tones of the plate in the video on the square, lowest first', () => {
    const plate = solvePlate(SHAPES.square, COARSE);
    const tones = plate.modes.map(mode => mode.tone);
    expect(tones[0]).toBeLessThan(0.05);
    expect([...tones].sort((a, b) => a - b)).toEqual(tones);
    // the same as in tmusic's plate (λ 24.4, 62.8)
    const resonances = resonancesOf(plate);
    expect(resonances[0] / 6.37).toBeCloseTo(24.4, 0);
    expect(resonances[1] / 6.37).toBeCloseTo(62.8, 0);
  });

  it('swings a circle in rings, at the tones of the exact solution', () => {
    const plate = solvePlate(SHAPES.circle, COARSE);
    const radius = plate.shape.half.x;
    // λ of a square of the same area, a = 2: λ² of the circle = ω r² √(ρh/D) = (λ / 4) r²
    const found = resonancesOf(plate).map(tone => ((tone / 6.37) / 4) * radius * radius);
    const exact = rings(0.33, 3);
    expect(exact[0]).toBeCloseTo(9.0, 0);
    found.slice(0, 3).forEach((value, i) => expect(value / exact[i]).toBeCloseTo(1, 2));
    // a ring: the same at the same distance from the middle
    const figure = figureOf(plate, resonancesOf(plate)[1] * 1.02);
    const r = 0.5;
    expect(swingAt(figure, r, 0)).toBeCloseTo(swingAt(figure, r * Math.SQRT1_2, r * Math.SQRT1_2), 1);
  });

  it('finds the same tones for a rectangle lying on its side, and those of the square for one as wide as high', () => {
    const tones = (aspect: number) => resonancesOf(solvePlate(rectangle(aspect), COARSE)).slice(0, 5);
    const wide = tones(1.5);
    tones(1 / 1.5).forEach((tone, i) => expect(tone / wide[i]).toBeCloseTo(1, 4));
    tones(1).forEach((tone, i) => expect(tone / resonancesOf(solvePlate(SHAPES.square, COARSE))[i]).toBeCloseTo(1, 4));
    expect(wide[0]).not.toBeCloseTo(tones(1)[0], 0);
  });

  it('draws a figure of the hexagon that looks the same after a sixth of a turn', () => {
    const plate = solvePlate(SHAPES.hexagon, COARSE);
    const figure = figureOf(plate, 1200);
    const turn = Math.PI / 3;
    for (const [x, y] of [
      [0.3, 0.1],
      [0.5, 0.2],
      [0.2, 0.45],
    ]) {
      const tx = x * Math.cos(turn) - y * Math.sin(turn);
      const ty = x * Math.sin(turn) + y * Math.cos(turn);
      expect(swingAt(figure, tx, ty)).toBeCloseTo(swingAt(figure, x, y), 0);
    }
  });

  it('finds the same tones with all polynomials in y over half a square as with the even ones over a quarter', () => {
    const quarter = SHAPES.square.part;
    const half = (order: number) => {
      const { x, y, weight } = quarter(order);
      return {
        x: Float64Array.from([...x, ...x]),
        y: Float64Array.from([...y, ...y.map(value => -value)]),
        weight: Float64Array.from([...weight, ...weight]),
      };
    };
    const tones = resonancesOf(solvePlate({ ...SHAPES.square, mirrored: false, part: half }, COARSE)).slice(0, 8);
    resonancesOf(solvePlate(SHAPES.square, COARSE))
      .slice(0, 8)
      .forEach((tone, i) => expect(tones[i] / tone).toBeCloseTo(1, 5));
  });

  it('draws a figure of the triangle that looks the same after a third of a turn about the shaker', () => {
    const plate = solvePlate(SHAPES.triangle, COARSE);
    const { scale, shape } = plate;
    const figure = figureOf(plate, 1200);
    // the picture's coordinates of the shaker, and of points around it
    const middle = shape.holder / scale;
    const turn = (2 * Math.PI) / 3;
    for (const [x, y] of [
      [0.1, 0.05],
      [0.25, -0.1],
      [0.05, 0.3],
    ]) {
      const tx = x * Math.cos(turn) - y * Math.sin(turn);
      const ty = x * Math.sin(turn) + y * Math.cos(turn);
      expect(swingAt(figure, tx, middle + ty)).toBeCloseTo(swingAt(figure, x, middle + y), 1);
    }
    // the sand on it lies within it
    expect(shape.inside(0, -0.99 * shape.half.y)).toBe(true);
    expect(shape.inside(0.1, -0.99 * shape.half.y)).toBe(false);
    expect(shape.inside(0.99 * shape.half.x, 0.99 * shape.half.y)).toBe(true);
  });

  it('brings out the figure of a resonance with an overtone of a third of its tone, in a square wave', () => {
    const plate = solvePlate(SHAPES.square, COARSE);
    const resonance = resonancesOf(plate)[3];
    const at = figureOf(plate, resonance);
    const sine = figureOf(plate, resonance / 3);
    const square = figureOf(plate, resonance / 3, undefined, 'square');
    // how alike two figures are, over the cells of the plate
    const alike = (a: Float32Array, b: Float32Array) => {
      let ab = 0;
      let aa = 0;
      let bb = 0;
      a.forEach((value, i) => {
        if (!plate.inside[i]) return;
        ab += value * b[i];
        aa += value * value;
        bb += b[i] * b[i];
      });
      return ab / Math.sqrt(aa * bb);
    };
    expect(alike(square.swing, at.swing)).toBeGreaterThan(0.95);
    expect(alike(sine.swing, at.swing)).toBeLessThan(alike(square.swing, at.swing) - 0.05);
    // and shakes it much harder there than a sine
    expect(shakingOf(plate, resonance / 3, undefined, 'square')).toBeGreaterThan(3 * shakingOf(plate, resonance / 3));
  });

  it('knows the overtones of the waveforms', () => {
    expect(harmonicsOf('sine', 100, 1000)).toEqual([{ order: 1, share: 1 }]);
    expect(harmonicsOf('square', 100, 500).map(h => h.order)).toEqual([1, 3, 5]);
    expect(harmonicsOf('triangle', 100, 300)[1].share).toBeCloseTo(1 / 9, 9);
    expect(harmonicsOf('sawtooth', 100, 400).map(h => h.share)).toEqual([1, 1 / 2, 1 / 3, 1 / 4]);
  });

  it('swings 1 on average over the plate, and much more strongly at a resonance than between two', () => {
    const plate = solvePlate(SHAPES.square, COARSE);
    const [first, second] = resonancesOf(plate);
    const at = figureOf(plate, first);
    const between = figureOf(plate, Math.sqrt(first * second));
    expect(at.strength).toBeGreaterThan(20 * between.strength);
    let sum = 0;
    let cells = 0;
    at.swing.forEach((value, i) => {
      if (plate.inside[i]) {
        sum += value * value;
        cells++;
      }
    });
    expect(Math.sqrt(sum / cells)).toBeCloseTo(1, 3);
  });
});
