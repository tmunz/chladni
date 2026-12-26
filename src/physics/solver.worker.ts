import { solvePlate } from './plate';
import { SHAPES, ShapeId } from './shapes';

export interface Request {
  id: ShapeId;
  poisson: number;
}

/** Solves plates away from the page, one after the other: the triangle takes a few seconds. */
const scope = self as unknown as {
  onmessage: (event: MessageEvent<Request>) => void;
  postMessage: (message: unknown, transfer: Transferable[]) => void;
};

scope.onmessage = ({ data: { id, poisson } }) => {
  // the shape has functions, which cannot be sent: the page has it, too
  const { shape, ...plate } = solvePlate(SHAPES[id], { poisson });
  scope.postMessage({ id: shape.id, ...plate }, [plate.inside.buffer, ...plate.modes.map(mode => mode.shape.buffer)]);
};
