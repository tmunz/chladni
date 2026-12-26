/** The even Legendre polynomials P0, P2, ... at x, scaled to a norm of 1 over -1 to 1, with their first and second
 * derivatives. */
export const polynomials = (count: number, x: number) => {
  const p = [1, x];
  const d = [0, 1];
  const dd = [0, 0];
  for (let i = 2; i < 2 * count; i++) {
    p[i] = ((2 * i - 1) * x * p[i - 1] - (i - 1) * p[i - 2]) / i;
    d[i] = d[i - 2] + (2 * i - 1) * p[i - 1];
    dd[i] = dd[i - 2] + (2 * i - 1) * d[i - 1];
  }
  const even = (values: number[]) => Array.from({ length: count }, (_, i) => values[2 * i] * Math.sqrt(2 * i + 0.5));
  return { value: even(p), slope: even(d), bend: even(dd) };
};

/** Points and weights that integrate polynomials up to degree 2 count - 1 over -1 to 1 exactly (Gauss-Legendre). */
export const quadrature = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    let x = Math.cos((Math.PI * (i + 0.75)) / (count + 0.5));
    let slope = 1;
    for (let step = 0; step < 20; step++) {
      let before = 1;
      let p = x;
      for (let n = 2; n <= count; n++) [before, p] = [p, ((2 * n - 1) * x * p - (n - 1) * before) / n];
      slope = (count * (x * p - before)) / (x * x - 1);
      x -= p / slope;
    }
    return { x, weight: 2 / ((1 - x * x) * slope * slope) };
  });

/** All the Legendre polynomials P0, P1, ... at x, scaled to a norm of 1 over -1 to 1, with their first and second
 * derivatives. */
export const allPolynomials = (count: number, x: number) => {
  const p = [1, x];
  const d = [0, 1];
  const dd = [0, 0];
  for (let i = 2; i < count; i++) {
    p[i] = ((2 * i - 1) * x * p[i - 1] - (i - 1) * p[i - 2]) / i;
    d[i] = d[i - 2] + (2 * i - 1) * p[i - 1];
    dd[i] = dd[i - 2] + (2 * i - 1) * d[i - 1];
  }
  const scaled = (values: number[]) => Array.from({ length: count }, (_, i) => values[i] * Math.sqrt(i + 0.5));
  return { value: scaled(p), slope: scaled(d), bend: scaled(dd) };
};
