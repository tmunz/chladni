/**
 * The shape of the force with which the shaker pushes the plate. All but the sine bring overtones: whole multiples of
 * the tone, each with its share of the force (Fourier series), and each makes the plate swing as at its own tone.
 */
export type Waveform = 'sine' | 'square' | 'triangle' | 'sawtooth';
export const WAVEFORMS: Waveform[] = ['sine', 'square', 'triangle', 'sawtooth'];

/** The overtones taken, at most: above them the shares are small, and the plate's modes are not exact. */
const MOST = 16;

/** The tone and its overtones up to a tone, as multiples of the tone with their share of the force. */
export const harmonicsOf = (waveform: Waveform, tone: number, highest: number) => {
  const harmonics: { order: number; share: number }[] = [];
  for (let order = 1; order <= MOST && (order === 1 || order * tone <= highest); order++) {
    const odd = order % 2 === 1;
    const share =
      waveform === 'sine'
        ? Number(order === 1)
        : waveform === 'square'
          ? Number(odd) / order
          : waveform === 'triangle'
            ? Number(odd) / (order * order)
            : 1 / order;
    if (share > 0) harmonics.push({ order, share });
  }
  return harmonics;
};
