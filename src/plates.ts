import { SolvedPlate } from './physics/plate';
import { SHAPES, ShapeId } from './physics/shapes';

type Solved = Omit<SolvedPlate, 'shape'> & { id: ShapeId };

let worker: Worker | null = null;
const waiting = new Map<string, (plate: SolvedPlate) => void>();
const solved = new Map<string, Promise<SolvedPlate>>();
const keyOf = (id: ShapeId, poisson: number) => `${id} ${poisson}`;

/** The modes of a plate of a shape and a Poisson ratio, each solved once, in a worker, in the order they are asked for. */
export const plateOf = (id: ShapeId, poisson: number) => {
  if (!worker) {
    worker = new Worker(new URL('./physics/solver.worker.ts', import.meta.url));
    worker.onmessage = ({ data: { id: done, ...plate } }: MessageEvent<Solved>) =>
      waiting.get(keyOf(done, plate.poisson))?.({ ...plate, shape: SHAPES[done] });
  }
  const key = keyOf(id, poisson);
  let plate = solved.get(key);
  if (!plate) {
    plate = new Promise<SolvedPlate>(resolve => waiting.set(key, resolve));
    solved.set(key, plate);
    worker.postMessage({ id, poisson });
  }
  return plate;
};
