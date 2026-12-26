/**
 * Eigenvalues and eigenvectors of a symmetric n x n matrix (row by row), by Householder reduction to a tridiagonal
 * matrix and the implicit QL method (as in EISPACK's tred2 and tql2). Returns the eigenvalues, lowest first, and the
 * eigenvectors as the columns of an n x n matrix.
 */
export const symmetricEigen = (matrix: Float64Array, n: number) => {
  const v = Float64Array.from(matrix);
  const d = new Float64Array(n);
  const e = new Float64Array(n);
  const at = (i: number, j: number) => i * n + j;

  // Householder: v becomes the product of the reflections, d and e the tridiagonal matrix
  for (let j = 0; j < n; j++) d[j] = v[at(n - 1, j)];
  for (let i = n - 1; i > 0; i--) {
    let scale = 0;
    let h = 0;
    for (let k = 0; k < i; k++) scale += Math.abs(d[k]);
    if (scale === 0) {
      e[i] = d[i - 1];
      for (let j = 0; j < i; j++) {
        d[j] = v[at(i - 1, j)];
        v[at(i, j)] = 0;
        v[at(j, i)] = 0;
      }
    } else {
      for (let k = 0; k < i; k++) {
        d[k] /= scale;
        h += d[k] * d[k];
      }
      let f = d[i - 1];
      let g = Math.sqrt(h);
      if (f > 0) g = -g;
      e[i] = scale * g;
      h -= f * g;
      d[i - 1] = f - g;
      for (let j = 0; j < i; j++) e[j] = 0;
      for (let j = 0; j < i; j++) {
        f = d[j];
        v[at(j, i)] = f;
        g = e[j] + v[at(j, j)] * f;
        for (let k = j + 1; k <= i - 1; k++) {
          g += v[at(k, j)] * d[k];
          e[k] += v[at(k, j)] * f;
        }
        e[j] = g;
      }
      f = 0;
      for (let j = 0; j < i; j++) {
        e[j] /= h;
        f += e[j] * d[j];
      }
      const hh = f / (h + h);
      for (let j = 0; j < i; j++) e[j] -= hh * d[j];
      for (let j = 0; j < i; j++) {
        f = d[j];
        g = e[j];
        for (let k = j; k <= i - 1; k++) v[at(k, j)] -= f * e[k] + g * d[k];
        d[j] = v[at(i - 1, j)];
        v[at(i, j)] = 0;
      }
    }
    d[i] = h;
  }
  for (let i = 0; i < n - 1; i++) {
    v[at(n - 1, i)] = v[at(i, i)];
    v[at(i, i)] = 1;
    const h = d[i + 1];
    if (h !== 0) {
      for (let k = 0; k <= i; k++) d[k] = v[at(k, i + 1)] / h;
      for (let j = 0; j <= i; j++) {
        let g = 0;
        for (let k = 0; k <= i; k++) g += v[at(k, i + 1)] * v[at(k, j)];
        for (let k = 0; k <= i; k++) v[at(k, j)] -= g * d[k];
      }
    }
    for (let k = 0; k <= i; k++) v[at(k, i + 1)] = 0;
  }
  for (let j = 0; j < n; j++) {
    d[j] = v[at(n - 1, j)];
    v[at(n - 1, j)] = 0;
  }
  v[at(n - 1, n - 1)] = 1;
  e[0] = 0;

  // QL on the tridiagonal matrix
  for (let i = 1; i < n; i++) e[i - 1] = e[i];
  e[n - 1] = 0;
  let f = 0;
  let tst1 = 0;
  const eps = 2 ** -52;
  for (let l = 0; l < n; l++) {
    tst1 = Math.max(tst1, Math.abs(d[l]) + Math.abs(e[l]));
    let m = l;
    while (m < n && Math.abs(e[m]) > eps * tst1) m++;
    if (m > l) {
      do {
        let g = d[l];
        let p = (d[l + 1] - g) / (2 * e[l]);
        let r = Math.hypot(p, 1);
        if (p < 0) r = -r;
        d[l] = e[l] / (p + r);
        d[l + 1] = e[l] * (p + r);
        const dl1 = d[l + 1];
        let h = g - d[l];
        for (let i = l + 2; i < n; i++) d[i] -= h;
        f += h;
        p = d[m];
        let c = 1;
        let c2 = c;
        let c3 = c;
        const el1 = e[l + 1];
        let s = 0;
        let s2 = 0;
        for (let i = m - 1; i >= l; i--) {
          c3 = c2;
          c2 = c;
          s2 = s;
          g = c * e[i];
          h = c * p;
          r = Math.hypot(p, e[i]);
          e[i + 1] = s * r;
          s = e[i] / r;
          c = p / r;
          p = c * d[i] - s * g;
          d[i + 1] = h + s * (c * g + s * d[i]);
          for (let k = 0; k < n; k++) {
            h = v[at(k, i + 1)];
            v[at(k, i + 1)] = s * v[at(k, i)] + c * h;
            v[at(k, i)] = c * v[at(k, i)] - s * h;
          }
        }
        p = (-s * s2 * c3 * el1 * e[l]) / dl1;
        e[l] = s * p;
        d[l] = c * p;
      } while (Math.abs(e[l]) > eps * tst1);
    }
    d[l] += f;
    e[l] = 0;
  }

  // lowest first
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => d[a] - d[b]);
  const values = Float64Array.from(order, i => d[i]);
  const vectors = new Float64Array(n * n);
  order.forEach((from, to) => {
    for (let k = 0; k < n; k++) vectors[at(k, to)] = v[at(k, from)];
  });
  return { values, vectors };
};

/**
 * The generalized eigenproblem K x = μ M x of a stiffness K and a mass M (symmetric, n x n, M positive). Directions
 * in which M is (nearly) zero, where the basis is all but dependent on the plate, are left out. Returns the eigenvalues,
 * lowest first, and the eigenvectors, normalized so that xᵀ M x = 1, as the columns of an n x m matrix.
 */
export const generalizedEigen = (stiffness: Float64Array, mass: Float64Array, n: number) => {
  const { values: masses, vectors: directions } = symmetricEigen(mass, n);
  const largest = masses[n - 1];
  const kept: number[] = [];
  for (let i = 0; i < n; i++) if (masses[i] > 1e-11 * largest) kept.push(i);
  const m = kept.length;
  // T = U S^-1/2: K becomes Tᵀ K T, M the identity
  const t = new Float64Array(n * m);
  kept.forEach((i, c) => {
    const scale = 1 / Math.sqrt(masses[i]);
    for (let k = 0; k < n; k++) t[k * m + c] = directions[k * n + i] * scale;
  });
  const kt = new Float64Array(n * m);
  for (let r = 0; r < n; r++) {
    for (let k = 0; k < n; k++) {
      const value = stiffness[r * n + k];
      if (value === 0) continue;
      for (let c = 0; c < m; c++) kt[r * m + c] += value * t[k * m + c];
    }
  }
  const reduced = new Float64Array(m * m);
  for (let k = 0; k < n; k++) {
    for (let r = 0; r < m; r++) {
      const value = t[k * m + r];
      if (value === 0) continue;
      for (let c = 0; c < m; c++) reduced[r * m + c] += value * kt[k * m + c];
    }
  }
  // even it out against rounding
  for (let r = 0; r < m; r++) {
    for (let c = r + 1; c < m; c++) {
      const mean = 0.5 * (reduced[r * m + c] + reduced[c * m + r]);
      reduced[r * m + c] = reduced[c * m + r] = mean;
    }
  }
  const { values, vectors: y } = symmetricEigen(reduced, m);
  const vectors = new Float64Array(n * m);
  for (let r = 0; r < n; r++) {
    for (let k = 0; k < m; k++) {
      const value = t[r * m + k];
      if (value === 0) continue;
      for (let c = 0; c < m; c++) vectors[r * m + c] += value * y[k * m + c];
    }
  }
  return { values, vectors, count: m };
};
