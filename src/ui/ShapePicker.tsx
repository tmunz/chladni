import { SHAPE_IDS, SHAPES, ShapeId } from '../physics/shapes';

/** Each plate drawn as it is, all of the same area. */
const outlineOf = (id: ShapeId) => {
  const { half } = SHAPES[id];
  const size = 12 / 1.2;
  if (id === 'circle') return <circle cx={12} cy={12} r={half.x * size * 0.75} />;
  if (id === 'triangle') {
    const w = half.x * size * 0.75;
    const h = half.y * size * 0.75;
    return <polygon points={`12,${12 - h} ${12 + w},${12 + h} ${12 - w},${12 + h}`} />;
  }
  if (id === 'hexagon') {
    const r = half.x * size * 0.75;
    const points = Array.from({ length: 6 }, (_, i) => {
      const angle = (i * Math.PI) / 3;
      return `${12 + r * Math.cos(angle)},${12 + r * Math.sin(angle)}`;
    });
    return <polygon points={points.join(' ')} />;
  }
  const w = half.x * size * 0.75;
  const h = half.y * size * 0.75;
  return <rect x={12 - w} y={12 - h} width={2 * w} height={2 * h} />;
};

export interface ShapePickerProps {
  value: ShapeId;
  /** the plate that is still being solved */
  solving?: ShapeId;
  onChange: (id: ShapeId) => void;
}

export const ShapePicker = ({ value, solving, onChange }: ShapePickerProps) => (
  <div className="shapes" role="radiogroup" aria-label="plate">
    {SHAPE_IDS.map(id => (
      <button
        type="button"
        key={id}
        role="radio"
        aria-checked={id === value}
        title={SHAPES[id].name}
        className={`${id === value ? 'active' : ''} ${id === solving ? 'solving' : ''}`}
        onClick={() => onChange(id)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {outlineOf(id)}
        </svg>
        <span>{SHAPES[id].name.toLowerCase()}</span>
      </button>
    ))}
  </div>
);
