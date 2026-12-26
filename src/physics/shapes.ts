import { quadrature } from './legendre';

/**
 * Plates of the same metal and the same area (4, as a square of half-side 1), so that their tones compare. Each one is
 * the same mirrored left and right, most of them also up and down: those are described by a quarter, the others by
 * their right half. Their middle (0, 0) is the middle of the box around them; y points down, as on the screen.
 */
export type ShapeId = 'square' | 'rectangle' | 'circle' | 'hexagon' | 'triangle';

export interface Points {
  x: Float64Array;
  y: Float64Array;
  weight: Float64Array;
}

export interface Shape {
  id: ShapeId;
  name: string;
  /** half the width and half the height of the plate */
  half: { x: number; y: number };
  /** whether a point lies on the plate (anywhere, its middle at 0, 0) */
  inside: (x: number, y: number) => boolean;
  /** whether it is the same mirrored up and down */
  mirrored: boolean;
  /** where on the line down its middle the shaker holds it: at its centre of mass */
  holder: number;
  /** points and weights that integrate polynomials of a degree up to 2 order - 1 over the right lower quarter (when
   * mirrored up and down) or the right half */
  part: (order: number) => Points;
}

const join = (parts: { x: number; y: number; weight: number }[]): Points => ({
  x: Float64Array.from(parts, p => p.x),
  y: Float64Array.from(parts, p => p.y),
  weight: Float64Array.from(parts, p => p.weight),
});

/** A part made of slices: from x0 to x1 the plate reaches from b (from b0 to b1, straight) to h (from h0 to h1), b 0
 * unless given. Exact for polynomials: a slanted slice needs more points along x. */
const slices = (
  pieces: { x0: number; x1: number; h0: number; h1: number; b0?: number; b1?: number }[],
  order: number
) => {
  const across = quadrature(order);
  const along = quadrature(2 * order);
  return join(
    pieces.flatMap(({ x0, x1, h0, h1, b0 = 0, b1 = 0 }) =>
      (h0 - b0 === h1 - b1 ? across : along).flatMap(a => {
        const t = (a.x + 1) / 2;
        const x = x0 + (x1 - x0) * t;
        const b = b0 + (b1 - b0) * t;
        const h = h0 + (h1 - h0) * t - b;
        return across.map(c => ({ x, y: b + (h * (c.x + 1)) / 2, weight: (a.weight * (x1 - x0) * c.weight * h) / 4 }));
      })
    )
  );
};

/** A quarter circle, in rings and spokes. */
const quarterCircle = (radius: number, order: number) => {
  const rings = quadrature(order + 1);
  const spokes = quadrature(2 * order + 8);
  return join(
    spokes.flatMap(a => {
      const angle = ((a.x + 1) * Math.PI) / 4;
      return rings.map(b => {
        const r = ((b.x + 1) * radius) / 2;
        return {
          x: r * Math.cos(angle),
          y: r * Math.sin(angle),
          weight: ((a.weight * Math.PI) / 4) * ((b.weight * radius) / 2) * r,
        };
      });
    })
  );
};

const RECTANGLE = 3 / 2;
const CIRCLE = 2 / Math.sqrt(Math.PI);
// a hexagon with corners to the left and right: the corner's distance from the middle, and the sides'
const HEXAGON = Math.sqrt(8 / (3 * Math.sqrt(3)));
const HEXAGON_SIDE = (HEXAGON * Math.sqrt(3)) / 2;
// an equilateral triangle standing on its side: half its side, and half its height
const TRIANGLE = Math.sqrt(4 / Math.sqrt(3));
const TRIANGLE_HEIGHT = (TRIANGLE * Math.sqrt(3)) / 2;

/** A rectangle so many times as wide as high. */
export const rectangle = (aspect: number): Shape => {
  const x = Math.sqrt(aspect);
  const y = 1 / x;
  return {
    id: 'rectangle',
    name: 'Rectangle',
    half: { x, y },
    inside: (px, py) => Math.abs(px) <= x && Math.abs(py) <= y,
    mirrored: true,
    holder: 0,
    part: order => slices([{ x0: 0, x1: x, h0: y, h1: y }], order),
  };
};

export const SHAPES: Record<ShapeId, Shape> = {
  square: {
    id: 'square',
    name: 'Square',
    half: { x: 1, y: 1 },
    inside: (x, y) => Math.abs(x) <= 1 && Math.abs(y) <= 1,
    mirrored: true,
    holder: 0,
    part: order => slices([{ x0: 0, x1: 1, h0: 1, h1: 1 }], order),
  },
  rectangle: rectangle(RECTANGLE),
  circle: {
    id: 'circle',
    name: 'Circle',
    half: { x: CIRCLE, y: CIRCLE },
    inside: (x, y) => x * x + y * y <= CIRCLE * CIRCLE,
    mirrored: true,
    holder: 0,
    part: order => quarterCircle(CIRCLE, order),
  },
  hexagon: {
    id: 'hexagon',
    name: 'Hexagon',
    half: { x: HEXAGON, y: HEXAGON_SIDE },
    inside: (x, y) =>
      Math.abs(y) <= HEXAGON_SIDE && (Math.abs(x) * Math.sqrt(3)) / 2 + Math.abs(y) / 2 <= HEXAGON_SIDE,
    mirrored: true,
    holder: 0,
    part: order =>
      slices(
        [
          { x0: 0, x1: HEXAGON / 2, h0: HEXAGON_SIDE, h1: HEXAGON_SIDE },
          { x0: HEXAGON / 2, x1: HEXAGON, h0: HEXAGON_SIDE, h1: 0 },
        ],
        order
      ),
  },
  triangle: {
    id: 'triangle',
    name: 'Triangle',
    half: { x: TRIANGLE, y: TRIANGLE_HEIGHT },
    // the tip at the top, at -TRIANGLE_HEIGHT
    inside: (x, y) => y <= TRIANGLE_HEIGHT && 2 * TRIANGLE_HEIGHT * Math.abs(x) <= TRIANGLE * (y + TRIANGLE_HEIGHT),
    mirrored: false,
    // a third of the height above the base
    holder: TRIANGLE_HEIGHT / 3,
    part: order =>
      slices([{ x0: 0, x1: TRIANGLE, b0: -TRIANGLE_HEIGHT, b1: TRIANGLE_HEIGHT, h0: TRIANGLE_HEIGHT, h1: TRIANGLE_HEIGHT }], order),
  },
};

export const SHAPE_IDS = Object.keys(SHAPES) as ShapeId[];
