import { generalizedEigen, symmetricEigen } from './eigen';

/** a symmetric matrix of random numbers, the same each time */
const symmetric = (n: number, seed = 1) => {
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647 - 0.5;
  };
  const a = new Float64Array(n * n);
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) a[i * n + j] = a[j * n + i] = random();
  return a;
};

const times = (a: Float64Array, x: Float64Array, n: number, m: number, column: number) =>
  Array.from({ length: n }, (_, r) => {
    let sum = 0;
    for (let k = 0; k < n; k++) sum += a[r * n + k] * x[k * m + column];
    return sum;
  });

describe('symmetricEigen', () => {
  it('finds what a matrix only stretches, and by how much, lowest first', () => {
    const n = 30;
    const a = symmetric(n);
    const { values, vectors } = symmetricEigen(a, n);
    expect([...values].sort((x, y) => x - y)).toEqual([...values]);
    for (let c = 0; c < n; c++) {
      const ax = times(a, vectors, n, n, c);
      for (let r = 0; r < n; r++) expect(ax[r]).toBeCloseTo(values[c] * vectors[r * n + c], 9);
    }
    // orthonormal
    for (let c = 0; c < n; c++) {
      let length = 0;
      for (let r = 0; r < n; r++) length += vectors[r * n + c] ** 2;
      expect(length).toBeCloseTo(1, 9);
    }
  });

  it('knows a diagonal matrix', () => {
    const { values } = symmetricEigen(Float64Array.from([3, 0, 0, 0, 1, 0, 0, 0, 2]), 3);
    expect([...values]).toEqual([1, 2, 3]);
  });
});

describe('generalizedEigen', () => {
  it('solves K x = μ M x with xᵀ M x = 1', () => {
    const n = 12;
    const k = symmetric(n, 3);
    const b = symmetric(n, 7);
    // M = Bᵀ B + n: positive
    const m = new Float64Array(n * n);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        let sum = i === j ? n : 0;
        for (let l = 0; l < n; l++) sum += b[l * n + i] * b[l * n + j];
        m[i * n + j] = sum;
      }
    const { values, vectors, count } = generalizedEigen(k, m, n);
    expect(count).toBe(n);
    for (let c = 0; c < n; c++) {
      const kx = times(k, vectors, n, count, c);
      const mx = times(m, vectors, n, count, c);
      let norm = 0;
      for (let r = 0; r < n; r++) {
        expect(kx[r]).toBeCloseTo(values[c] * mx[r], 8);
        norm += vectors[r * count + c] * mx[r];
      }
      expect(norm).toBeCloseTo(1, 9);
    }
  });
});
