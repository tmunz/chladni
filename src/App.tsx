import { RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { Build, MATERIAL_IDS, MATERIALS, pitchOf, USUAL } from './physics/material';
import { DAMPING, resonancesOf, SolvedPlate, TONES } from './physics/plate';
import { DRIVE } from './physics/sand';
import { SHAPE_IDS, ShapeId } from './physics/shapes';
import { Waveform, WAVEFORMS } from './physics/waveform';
import { plateOf } from './plates';
import { Settings, Simulation } from './simulation';
import { Info } from './ui/info/Info';
import { PlateView } from './ui/PlateView';
import { Response } from './ui/Response';
import { ShapePicker } from './ui/ShapePicker';
import { Slider } from './ui/Slider';
import { Tone } from './ui/tone';

const GRAVITIES = [
  { value: 0.165, label: 'moon' },
  { value: 0.38, label: 'mars' },
  { value: 1, label: 'earth' },
  { value: 2.53, label: 'jupiter' },
];
const GRAINS = { from: 2000, to: 80000, start: 20000 };
/** the sine is quiet: a pure tone at a few kHz is shrill; the others are louder for the same amplitude */
const VOLUMES: Record<Waveform, number> = { sine: 0.08, triangle: 0.07, square: 0.035, sawtooth: 0.04 };
/** what lies on the plate: the share of the grains that are fine powder */
const POWDERS = [
  { label: 'sand', powder: 0 },
  { label: 'lycopodium', powder: 1 },
  { label: 'both', powder: 0.5 },
];

/** each waveform drawn over two periods */
const WAVES: Record<Waveform, string> = {
  sine: 'M0,6 C2,0 4,0 6,6 S10,12 12,6 S16,0 18,6 S22,12 24,6',
  square: 'M0,6 V1 H6 V11 H12 V1 H18 V11 H24 V6',
  triangle: 'M0,6 L3,1 L9,11 L15,1 L21,11 L24,6',
  sawtooth: 'M0,6 L6,1 V11 L18,1 V11 L24,6',
};

/** From this width of the window on (CSS pixels) both drawers fit beside the plate; below, one closes the other. */
const BOTH_DRAWERS = 1200;

const hz = (tone: number) => (tone < 1000 ? `${Math.round(tone)} Hz` : `${(tone / 1000).toFixed(2)} kHz`);

/** The side of the plate's picture: 80% of the free space of an element, which follows it when it changes. */
const useSide = (ref: RefObject<HTMLElement | null>) => {
  const [side, setSide] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () => setSide(Math.floor(Math.min(element.clientWidth, element.clientHeight) * 0.8));
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => observer.disconnect();
  }, [ref]);
  return side;
};

export function App() {
  const [shape, setShape] = useState<ShapeId>('square');
  // the tone here in Hz: it stays when the plate changes, as on a real one
  const [settings, setSettings] = useState<Settings>({
    tone: 0,
    strength: DRIVE,
    gravity: 1,
    resonance: false,
    damping: DAMPING,
    waveform: 'sine',
    powder: 0,
  });
  const [build, setBuild] = useState<Build>(USUAL);
  const pitch = pitchOf(build);
  const { poisson } = MATERIALS[build.material];
  const [grains, setGrains] = useState(GRAINS.start);
  const [sound, setSound] = useState(false);
  const [editing, setEditing] = useState(false);
  const [informing, setInforming] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const size = useSide(mainRef);
  const tone = useRef(new Tone());

  // the plate shown: the one chosen once it is solved, until then the one before
  const [plate, setPlate] = useState<SolvedPlate | null>(null);
  useEffect(() => {
    let chosen = true;
    plateOf(shape, poisson).then(solved => chosen && setPlate(solved));
    return () => {
      chosen = false;
    };
  }, [shape, poisson]);
  // the others are solved after it, so that they are there when they are chosen
  useEffect(() => SHAPE_IDS.forEach(id => plateOf(id, poisson)), [poisson]);
  const solving = plate?.shape.id === shape && plate.poisson === poisson ? undefined : shape;

  const resonances = useMemo(
    () => (plate ? resonancesOf(plate).filter(at => at >= TONES.from && at <= TONES.to) : []),
    [plate]
  );
  // the tone for the plate the modes were solved for: a little above a resonance the figure is clear, right on it the
  // plate swings in two modes at once less often
  const settled = {
    ...settings,
    tone: settings.tone
      ? Math.min(Math.max(settings.tone / pitch, TONES.from), TONES.to)
      : (resonances[3] ?? 1000) * 1.002,
  };
  const hertz = settled.tone * pitch;

  const simulation = useMemo(() => (plate ? new Simulation(plate, grains, settled) : null), [grains, plate === null]);
  useEffect(() => {
    if (plate) simulation?.setPlate(plate);
  }, [simulation, plate]);
  useEffect(() => simulation?.update(settled));

  const { waveform } = settled;
  useEffect(() => {
    if (sound) tone.current.start(hertz, VOLUMES[waveform], waveform);
    else tone.current.stop();
  }, [sound]);
  useEffect(() => tone.current.set(hertz, VOLUMES[waveform], waveform), [hertz, waveform]);
  useEffect(() => () => tone.current.stop(), []);

  const change = (next: Partial<Settings>) => setSettings({ ...settled, ...next, tone: (next.tone ?? settled.tone) * pitch });
  const rebuild = (next: Partial<Build>) => {
    // the tone in Hz is kept
    setSettings({ ...settled, tone: hertz });
    setBuild(before => ({ ...before, ...next }));
  };
  const nearest = (direction: 1 | -1) => {
    const next = direction > 0 ? resonances.find(at => at > settled.tone * 1.01) : [...resonances].reverse().find(at => at < settled.tone / 1.01);
    if (next) change({ tone: next * 1.002 });
  };

  const toggleEditing = () => {
    setEditing(!editing);
    if (!editing && window.innerWidth < BOTH_DRAWERS) setInforming(false);
  };
  const toggleInforming = () => {
    setInforming(!informing);
    if (!informing && window.innerWidth < BOTH_DRAWERS) setEditing(false);
  };

  return (
    <div className={`chladni-view${editing ? ' edit-mode' : ''}${informing ? ' info-mode' : ''}`}>
      <button
        type="button"
        className={`drawer-button edit-button${editing ? ' active' : ''}`}
        title={editing ? 'close' : 'settings'}
        aria-expanded={editing}
        onClick={toggleEditing}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <line className="top" x1={4} y1={7} x2={20} y2={7} />
          <line className="middle" x1={4} y1={12} x2={20} y2={12} />
          <line className="bottom" x1={4} y1={17} x2={20} y2={17} />
        </svg>
      </button>
      <button
        type="button"
        className={`drawer-button info-button${informing ? ' active' : ''}`}
        title={informing ? 'close' : 'about the Chladni plate'}
        aria-expanded={informing}
        onClick={toggleInforming}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx={12} cy={12} r={10} />
          <line className="dot" x1={12} y1={6} x2={12} y2={8} />
          <line className="stem" x1={12} y1={11} x2={12} y2={17} />
        </svg>
      </button>

      <section className="sidebar controls">
        <ShapePicker value={shape} solving={solving} onChange={setShape} />

        <div className="tone">
          <Slider
            label="tone"
            value={hertz}
            min={TONES.from * pitch}
            max={TONES.to * pitch}
            log
            format={hz}
            onChange={value => change({ tone: value / pitch })}
          >
            {plate && <Response plate={plate} resonances={resonances} damping={settled.damping} waveform={waveform} />}
          </Slider>
          <div className="buttons">
            <button
              type="button"
              title="previous resonance"
              onClick={() => nearest(-1)}
              disabled={!resonances.some(at => at < settled.tone / 1.01)}
            >
              ←
            </button>
            <button type="button" className={sound ? 'active' : ''} onClick={() => setSound(!sound)}>
              {sound ? 'sound on' : 'sound off'}
            </button>
            <button
              type="button"
              title="next resonance"
              onClick={() => nearest(1)}
              disabled={!resonances.some(at => at > settled.tone * 1.01)}
            >
              →
            </button>
          </div>
          <div className="choices" role="radiogroup" aria-label="waveform">
            {WAVEFORMS.map(id => (
              <button
                type="button"
                key={id}
                role="radio"
                aria-checked={id === waveform}
                className={id === waveform ? 'active' : ''}
                onClick={() => change({ waveform: id })}
              >
                <svg viewBox="0 0 24 12" aria-hidden="true" className="wave">
                  <path d={WAVES[id]} />
                </svg>
                {id}
              </button>
            ))}
          </div>
        </div>

        <Slider
          label="strength"
          value={settled.strength}
          min={0}
          max={2 * DRIVE}
          step={0.1}
          format={value => `${value.toFixed(1)} g`}
          onChange={value => change({ strength: value })}
        />
        <label className="toggle">
          <input type="checkbox" checked={settled.resonance} onChange={event => change({ resonance: event.target.checked })} />
          <span>real resonance: the plate shakes harder near its resonances, and hardly between them</span>
        </label>

        <Slider
          label="gravity"
          value={settled.gravity}
          min={0.1}
          max={3}
          log
          format={value => `${value.toFixed(2)} g`}
          onChange={value => change({ gravity: value })}
          marks={GRAVITIES}
        />

        <Slider
          label="sand"
          value={grains}
          min={GRAINS.from}
          max={GRAINS.to}
          log
          step={1000}
          format={value => `${Math.round(value / 1000)}k grains`}
          onChange={setGrains}
        />
        <div className="choices" role="radiogroup" aria-label="powder">
          {POWDERS.map(({ label, powder }) => (
            <button
              type="button"
              key={label}
              role="radio"
              aria-checked={powder === settled.powder}
              className={powder === settled.powder ? 'active' : ''}
              onClick={() => change({ powder })}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="buttons">
          <button type="button" onClick={() => simulation?.sand.sprinkleAll()}>
            sprinkle anew
          </button>
        </div>

        <details className="advanced">
          <summary>plate</summary>
          <div className="advanced-body">
            <div className="choices materials" role="radiogroup" aria-label="material">
              {MATERIAL_IDS.map(id => (
                <button
                  type="button"
                  key={id}
                  role="radio"
                  aria-checked={id === build.material}
                  className={`${id === build.material ? 'active' : ''} ${id === build.material && solving ? 'solving' : ''}`}
                  onClick={() => rebuild({ material: id })}
                >
                  {MATERIALS[id].name}
                </button>
              ))}
            </div>
            <Slider
              label="thickness"
              value={build.thickness}
              min={0.5}
              max={5}
              log
              step={0.05}
              format={value => `${value.toFixed(2)} mm`}
              onChange={value => rebuild({ thickness: value })}
            />
            <Slider
              label="size"
              value={build.size}
              min={10}
              max={60}
              log
              step={0.5}
              format={value => `${value.toFixed(1)} cm`}
              onChange={value => rebuild({ size: value })}
            />
            <Slider
              label="damping"
              value={settled.damping}
              min={0.001}
              max={0.03}
              log
              format={value => `${(value * 100).toFixed(1)} %`}
              onChange={value => change({ damping: value })}
            />
            <p className="note">
              poisson ratio {poisson}. the figures ring {pitch.toFixed(2)} × as high as on {USUAL.thickness} mm{' '}
              {USUAL.material}, {USUAL.size} cm wide.
            </p>
            <div className="buttons">
              <button
                type="button"
                onClick={() => {
                  setBuild(USUAL);
                  setSettings({ ...settled, damping: DAMPING, tone: hertz });
                }}
              >
                as usual
              </button>
            </div>
          </div>
        </details>
        <footer>
          a thin plate, free at its edges and shaken in its middle: its modes are solved as a Kirchhoff plate. after
          Ernst Chladni, 1787.
        </footer>
      </section>
      <div className="divider" />
      <section className="main-content" ref={mainRef}>
        {simulation && size > 0 ? (
          <PlateView
            simulation={simulation}
            size={size}
            material={build.material}
            grain={Math.min(Math.max(USUAL.size / build.size, 0.6), 2)}
          />
        ) : (
          <div className="plate solving" style={{ width: size, height: size }} />
        )}
      </section>
      <div className="divider" />
      <section className="sidebar info">
        <Info />
      </section>
    </div>
  );
}
