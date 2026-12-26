import { useMemo } from 'react';
import { SolvedPlate, TONES } from '../physics/plate';
import { Waveform } from '../physics/waveform';
import { responseOf } from '../simulation';
import { toShare } from './Slider';

const POINTS = 600;
/** the curve shows from a hundredth to a hundred times the usual answer */
const RANGE = 100;

/** How hard the plate answers the tones of the slider below: the peaks are its resonances. */
export interface ResponseProps {
  plate: SolvedPlate;
  resonances: number[];
  damping: number;
  waveform: Waveform;
}

export const Response = ({ plate, resonances, damping, waveform }: ResponseProps) => {
  const path = useMemo(() => {
    const { values } = responseOf(plate, POINTS, damping, waveform);
    return values
      .map((value, i) => {
        const level = Math.log(Math.min(Math.max(value, 1 / RANGE), RANGE)) / Math.log(RANGE);
        return `${i === 0 ? 'M' : 'L'}${((i / (POINTS - 1)) * 100).toFixed(2)},${(20 - level * 18).toFixed(2)}`;
      })
      .join('');
  }, [plate, damping, waveform]);
  const scale = { min: TONES.from, max: TONES.to, log: true };
  return (
    <svg className="response" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
      {resonances
        .filter(tone => tone <= TONES.to)
        .map(tone => {
          const x = toShare(tone, scale) * 100;
          return <line key={tone} className="resonance" x1={x} x2={x} y1={0} y2={40} />;
        })}
      <path d={path} />
    </svg>
  );
};
