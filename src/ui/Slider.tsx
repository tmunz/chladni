import { ReactNode } from 'react';

export interface Mark {
  value: number;
  label: string;
}

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  /** the slider moves on a logarithmic scale */
  log?: boolean;
  /** rounds what is set to that many steps */
  step?: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
  marks?: Mark[];
  /** drawn behind the slider, across its full width */
  children?: ReactNode;
}

/** Where on the slider (0 to 1) a value lies, and back. */
const toShare = (value: number, { min, max, log }: Pick<SliderProps, 'min' | 'max' | 'log'>) =>
  log ? Math.log(value / min) / Math.log(max / min) : (value - min) / (max - min);
const fromShare = (share: number, { min, max, log }: Pick<SliderProps, 'min' | 'max' | 'log'>) =>
  log ? min * (max / min) ** share : min + (max - min) * share;

const RESOLUTION = 1000;

export const Slider = ({ label, value, format, onChange, marks, step, children, ...scale }: SliderProps) => {
  const round = (next: number) => (step ? Math.round(next / step) * step : next);
  return (
    <label className="slider">
      <span className="slider-head">
        <span>{label}</span>
        <output>{format(value)}</output>
      </span>
      <span className="slider-track">
        {children}
        <input
          type="range"
          min={0}
          max={RESOLUTION}
          value={Math.round(toShare(value, scale) * RESOLUTION)}
          onChange={event => onChange(round(fromShare(Number(event.target.value) / RESOLUTION, scale)))}
        />
      </span>
      {marks && (
        <span className="slider-marks">
          {marks.map(mark => (
            <button
              type="button"
              key={mark.label}
              className={Math.abs(mark.value - value) < 1e-9 ? 'active' : ''}
              style={{ left: `${toShare(mark.value, scale) * 100}%` }}
              onClick={() => onChange(mark.value)}
            >
              {mark.label}
            </button>
          ))}
        </span>
      )}
    </label>
  );
};

export { toShare };
