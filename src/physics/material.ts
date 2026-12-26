import { HZ } from './plate';

/**
 * What a plate is made of, and how thick and large it is. Its figures depend only on its shape and its Poisson ratio:
 * the rest sets at which tones they appear. A mode with the frequency parameter λ = ω a² √(ρh/D) rings at
 * f = λ / (2π a²) · h · √(E / (12 ρ (1 - ν²))), a the side of a square of the plate's area and h its thickness.
 */
export type MaterialId = 'steel' | 'aluminium' | 'brass' | 'copper' | 'glass' | 'acrylic';

export interface Material {
  name: string;
  /** Young's modulus (Pa), density (kg/m³), Poisson's ratio */
  stiffness: number;
  density: number;
  poisson: number;
}

export const MATERIALS: Record<MaterialId, Material> = {
  steel: { name: 'steel', stiffness: 200e9, density: 7850, poisson: 0.29 },
  aluminium: { name: 'aluminium', stiffness: 69e9, density: 2700, poisson: 0.33 },
  brass: { name: 'brass', stiffness: 100e9, density: 8500, poisson: 0.34 },
  copper: { name: 'copper', stiffness: 117e9, density: 8960, poisson: 0.34 },
  glass: { name: 'glass', stiffness: 70e9, density: 2500, poisson: 0.22 },
  acrylic: { name: 'acrylic', stiffness: 3.2e9, density: 1180, poisson: 0.37 },
};
export const MATERIAL_IDS = Object.keys(MATERIALS) as MaterialId[];

export interface Build {
  material: MaterialId;
  /** thickness, in mm */
  thickness: number;
  /** the side of a square of the same area, in cm */
  size: number;
}

/** About the plate in Nigel Stanford's 'Cymatics', for which the tones were first worked out. */
export const USUAL: Build = { material: 'aluminium', thickness: 1.5, size: 24 };

/** The tone (Hz) per unit of λ. */
export const hzOf = ({ material, thickness, size }: Build) => {
  const { stiffness, density, poisson } = MATERIALS[material];
  const side = size / 100;
  return ((thickness / 1000) * Math.sqrt(stiffness / (12 * density * (1 - poisson * poisson)))) / (2 * Math.PI * side * side);
};

/** How much higher a plate rings than the one the tones of the solved plates are given for (HZ per λ). */
export const pitchOf = (build: Build) => hzOf(build) / HZ;
