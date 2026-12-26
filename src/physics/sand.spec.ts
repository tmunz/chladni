import { Figure, figureOf, resonancesOf, solvePlate, SolvedPlate, swingAt } from './plate';
import { Sand } from './sand';
import { SHAPES } from './shapes';

/** a pinch of sand on a coarse plate is enough to see where it goes */
const GRAINS = 2000;
const plates: Record<string, SolvedPlate> = {};
const plateOf = (id: keyof typeof SHAPES) => (plates[id] ??= solvePlate(SHAPES[id], { terms: 10, grid: 64 }));
const insideOf = (plate: SolvedPlate) => (x: number, y: number) =>
  plate.shape.inside(x * plate.scale, y * plate.scale);

/** The share of the grains that lie where a figure's plate (nearly) stands still. */
const onLines = ({ grains }: Sand, figure: Figure) => {
  let count = 0;
  for (let g = 0; g < grains.length; g += 2) if (swingAt(figure, grains[g], grains[g + 1]) < 0.25) count++;
  return (2 * count) / grains.length;
};

describe('sand', () => {
  it('gathers along the lines where the plate stands still, and stays on the plate', () => {
    for (const id of ['square', 'circle', 'hexagon', 'triangle'] as const) {
      const plate = plateOf(id);
      const sand = new Sand(GRAINS, insideOf(plate));
      const figure = figureOf(plate, resonancesOf(plate)[2] * 1.01);
      const before = onLines(sand, figure);
      for (let i = 0; i < 150; i++) sand.shake(figure, 7);
      expect(onLines(sand, figure)).toBeGreaterThan(Math.max(0.5, 1.5 * before));
      for (let g = 0; g < sand.grains.length; g += 2) {
        expect(insideOf(plate)(sand.grains[g], sand.grains[g + 1])).toBe(true);
      }
    }
  });

  it('lies still when the plate does not shake, or when gravity holds it down', () => {
    const plate = plateOf('square');
    const figure = figureOf(plate, 1000);
    const sand = new Sand(GRAINS, insideOf(plate));
    const before = Float32Array.from(sand.grains);
    sand.shake(figure, 0);
    expect(sand.grains).toEqual(before);
    // the plate swings at most a few times as much as on average: under a gravity that strong nothing is tossed
    let most = 0;
    figure.swing.forEach((value, i) => plate.inside[i] && (most = Math.max(most, value)));
    sand.shake(figure, 1, most + 0.1);
    expect(sand.grains).toEqual(before);
  });

  it('is tossed further on the moon than on the earth', () => {
    const plate = plateOf('square');
    const figure = figureOf(plate, 1000);
    const way = (gravity: number) => {
      const sand = new Sand(GRAINS, insideOf(plate));
      sand.shake(figure, 7, gravity);
      let sum = 0;
      for (let i = 0; i < sand.grains.length; i++) sum += Math.abs(sand.grains[i] - sand.before[i]);
      return sum;
    };
    expect(way(0.17)).toBeGreaterThan(1.5 * way(1));
  });

  it('carries fine powder to where the plate swings most, and sand to where it stands still', () => {
    const plate = plateOf('square');
    const figure = figureOf(plate, resonancesOf(plate)[2] * 1.01);
    const sand = new Sand(GRAINS, insideOf(plate));
    sand.mix(0.5);
    for (let i = 0; i < 300; i++) sand.shake(figure, 7);
    const swingOf = (kind: number) => {
      let sum = 0;
      let count = 0;
      for (let g = 0; g < sand.count; g++) {
        if (sand.kinds[g] !== kind) continue;
        sum += swingAt(figure, sand.grains[2 * g], sand.grains[2 * g + 1]);
        count++;
      }
      return sum / count;
    };
    expect(swingOf(1)).toBeGreaterThan(1.5);
    expect(swingOf(0)).toBeLessThan(0.5);
  });

  it('is sprinkled anew on another plate', () => {
    const circle = plateOf('circle');
    const sand = new Sand(GRAINS, insideOf(plateOf('square')));
    sand.replace(insideOf(circle));
    for (let g = 0; g < sand.grains.length; g += 2) {
      expect(insideOf(circle)(sand.grains[g], sand.grains[g + 1])).toBe(true);
    }
  });
});
