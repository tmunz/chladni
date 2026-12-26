# Chladni

Sand on a vibrating plate draws the sound. Where the plate stands still, the sand stays.

The plate fills the middle of the screen. The button in the top-left corner opens the settings beside it (on a phone, over it), the one in the top-right corner the story of the Chladni plate.

- **plate**: square, rectangle (3 : 2), circle, hexagon or triangle, all of the same area. Each is shaken at its centre of mass
- **tone**: 100 Hz to 6 kHz on a logarithmic slider. The curve above it shows how strongly the plate responds; its peaks are the resonances, and the buttons jump from one to the next. The tone can also be played through the speakers
- **strength**: how hard the shaker shakes, in g. With **real resonance**, the plate shakes harder near its resonances and hardly at all between them
- **gravity**: from 0.1 g to 3 g, with marks for the Moon, Mars, Earth and Jupiter. Under low gravity the grains fly further and the lines are wider
- **waveform**: sine, square, triangle or sawtooth. Every waveform except the sine brings overtones (whole multiples of the tone, with their Fourier shares), and each one shakes the plate as it would at its own tone. When an overtone hits a resonance, its figure appears, often at a third or a fifth of the resonance's tone. The response curve shows these extra peaks. Overtones above 7 kHz are left out, because the modes are not exact there
- **sand**: 2,000 to 80,000 grains
- **powder**: sand, lycopodium or both. Lycopodium is too light to be tossed: the air the plate stirs carries it to where the plate swings most, and there it gathers in small whirling clouds. With both, the sand draws the still lines and the yellow lycopodium sits between them, as Faraday showed in 1831
- **plate** (advanced): material (steel, aluminium, brass, copper, glass, acrylic), thickness (0.5 to 5 mm), size (10 to 60 cm) and damping. The tone in Hz stays when these change, so the figure changes, as it would on a real plate. Material gives the plate its colour. It also changes the Poisson ratio, which needs a new solve, so the figures change a little. Thickness, size, stiffness and density only move the tones: f = λ / (2π a²) · h · √(E / (12 ρ (1 − ν²))). Less damping gives sharper resonances and cleaner figures

## The physics

The plate is a thin, free-edged Kirchhoff plate shaken at its middle. Its modes are solved with the Ritz method on products of even Legendre polynomials ([src/physics/plate.ts](src/physics/plate.ts)). Free edges need no constraints, so any shape works that is mirrored left to right. If it is also mirrored top to bottom, a quarter of the plate is enough. Otherwise (the triangle) all polynomials in y are used over the right half. The plates are solved in a Web Worker, because the triangle takes about 2 s. The tests check the tones against Porter (2017) for the square and against the exact Bessel equation for the circle. They also check that the hexagon and the triangle look the same after a sixth or a third of a turn.

By default the plate is 1.5 mm of aluminium, 24 cm wide. Tones scale with thickness / side² (twice the side means a quarter of the tone) while the figures stay the same.

The figure for a tone is the damped sum of all the modes. A grain is tossed in a random direction wherever the plate throws it up faster than gravity pulls it back. Its hop grows with the swing (to the power 1.5) and shrinks with the square root of gravity ([src/physics/sand.ts](src/physics/sand.ts)).

## Development

```sh
npm install
npm start       # http://localhost:8888
npm test
npm run check   # tsc
npm run build
```
