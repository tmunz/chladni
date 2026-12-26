import { hzOf, pitchOf, USUAL } from './material';

describe('material', () => {
  it('rings the usual plate at the tones the plates were worked out for', () => {
    expect(pitchOf(USUAL)).toBeCloseTo(1, 1);
  });

  it('rings twice as high when twice as thick, a quarter as high when twice as large', () => {
    expect(hzOf({ ...USUAL, thickness: 2 * USUAL.thickness }) / hzOf(USUAL)).toBeCloseTo(2, 6);
    expect(hzOf({ ...USUAL, size: 2 * USUAL.size }) / hzOf(USUAL)).toBeCloseTo(0.25, 6);
    // steel and aluminium are about as stiff for their weight; acrylic is much lower
    expect(hzOf({ ...USUAL, material: 'steel' }) / hzOf(USUAL)).toBeCloseTo(1, 1);
    expect(hzOf({ ...USUAL, material: 'acrylic' }) / hzOf(USUAL)).toBeLessThan(0.7);
  });
});
