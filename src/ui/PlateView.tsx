import { useEffect, useRef, useState } from 'react';
import { Mesh, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderer } from 'three';
import { Simulation } from '../simulation';
import { MaterialId } from '../physics/material';
import { ShapeId } from '../physics/shapes';
import { SandCamera } from './SandCamera';

/** How the shader draws a plate's outline: a box, a circle, a hexagon with corners left and right, a triangle with its
 * tip at the top. */
const OUTLINE: Record<ShapeId, number> = { square: 0, rectangle: 0, circle: 1, hexagon: 2, triangle: 3 };

type Color = [number, number, number];

/** What each plate looks like: its surface, always dark enough for the sand and the powder to stand out, and how much
 * brighter it is at its rim. Glass and acrylic are clear: the dark shows through, and their edges catch the light. */
const LOOKS: Record<MaterialId, { surface: Color; rim: Color }> = {
  steel: { surface: [0.13, 0.148, 0.17], rim: [0.09, 0.1, 0.12] },
  aluminium: { surface: [0.2, 0.2, 0.2], rim: [0.1, 0.1, 0.1] },
  brass: { surface: [0.33, 0.245, 0.09], rim: [0.2, 0.15, 0.06] },
  copper: { surface: [0.36, 0.175, 0.11], rim: [0.2, 0.1, 0.07] },
  glass: { surface: [0.055, 0.1, 0.088], rim: [0.3, 0.6, 0.5] },
  acrylic: { surface: [0.08, 0.09, 0.135], rim: [0.4, 0.5, 0.72] },
};

const fragmentShader = `
  precision highp float;
  varying vec2 vUv;

  uniform sampler2D sand;
  uniform float pixel;
  uniform int outline;
  // half the plate's width and height on the picture (-1 to 1)
  uniform vec2 extent;
  uniform vec3 surface;
  uniform vec3 rim;

  const vec3 BACKGROUND = vec3(0.);
  const vec3 SAND = vec3(.97, .955, .92);
  // lycopodium: the pale yellow spores of club moss
  const vec3 POWDER = vec3(.95, .82, .36);
  const vec3 LIGHT = normalize(vec3(.45, .55, .8));
  // a little room around the plate
  const float MARGIN = 1.06;

  float _sand(vec2 uv) {
    vec2 both = texture2D(sand, uv).rg;
    return both.r + both.g;
  }

  float _random(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  // how far a point lies outside the plate (inside: below 0)
  float _outside(vec2 p) {
    vec2 q = abs(p);
    if (outline == 1) return length(q) - extent.x;
    if (outline == 2) return max(q.y - extent.y, dot(q, vec2(.8660254, .5)) - extent.y);
    // y points down: the tip at -extent.y
    if (outline == 3) {
      float slanted = (2. * extent.y * q.x - extent.x * (p.y + extent.y)) / length(vec2(2. * extent.y, extent.x));
      return max(p.y - extent.y, slanted);
    }
    return max(q.x - extent.x, q.y - extent.y);
  }

  void main() {
    vec2 uv = (vUv - .5) * MARGIN + .5;
    vec2 p = vec2(uv.x * 2. - 1., 1. - uv.y * 2.);
    float edge = _outside(p);
    if (edge > 0.) {
      gl_FragColor = vec4(BACKGROUND, 1.);
      return;
    }

    // the plate: dull and dark, it shines where it mirrors the light and is brighter at its rim
    float shine = exp(-dot(p - vec2(-.25, .35), p - vec2(-.25, .35)) * .7);
    vec3 color = surface * (.86 + .25 * shine);
    color *= .985 + .03 * _random(floor(uv / pixel));
    color += rim * smoothstep(-.01, -.006, edge);

    // the sand and its shadow
    float next = max(pixel, .0011);
    float height = _sand(uv);
    float shadow = _sand(uv + LIGHT.xy * next * 2.5);
    color *= 1. - .5 * smoothstep(0., .5, shadow);
    vec2 slope = vec2(
      _sand(uv + vec2(next, 0.)) - _sand(uv - vec2(next, 0.)),
      _sand(uv + vec2(0., next)) - _sand(uv - vec2(0., next))
    );
    float lit = dot(normalize(vec3(-slope * 1.4, 1.)), LIGHT) / LIGHT.z;
    vec2 both = texture2D(sand, uv).rg;
    vec3 grain = mix(SAND, POWDER, both.g / max(both.r + both.g, 1e-4));
    color = mix(color, grain * clamp(.3 + .5 * lit + .2 * height, .3, 1.03), smoothstep(.02, .34, height));

    // a soft edge against the background
    gl_FragColor = vec4(mix(color, BACKGROUND, smoothstep(-pixel * 2., 0., edge)), 1.);
  }
`;

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }
`;

export interface PlateViewProps {
  simulation: Simulation;
  /** how long the side of the picture is on the screen (CSS pixels) */
  size: number;
  /** what the plate is made of, which gives it its colour */
  material: MaterialId;
  /** how large the grains look, 1 as usual */
  grain?: number;
}

/** The plate seen from above, with the sand on it. Runs the simulation while it is on the screen. */
export const PlateView = ({ simulation, size, material: madeOf, grain = 1 }: PlateViewProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const grainRef = useRef(grain);
  grainRef.current = grain;
  const [failed, setFailed] = useState(false);
  const lookRef = useRef(LOOKS[madeOf]);
  lookRef.current = LOOKS[madeOf];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ canvas, antialias: false });
    } catch {
      // the browser has no WebGL: it is turned off, or the graphics card has crashed too often
      setFailed(true);
      return;
    }
    const camera = new SandCamera(simulation.sand);
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        sand: { value: null },
        pixel: { value: 1 },
        outline: { value: 0 },
        extent: { value: [1, 1] },
        surface: { value: lookRef.current.surface },
        rim: { value: lookRef.current.rim },
      },
      depthTest: false,
      depthWrite: false,
    });
    const quad = new Mesh(new PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    const scene = new Scene();
    scene.add(quad);
    const view = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

    let frame = 0;
    let last = performance.now();
    const draw = (now: number) => {
      simulation.advance(Math.min((now - last) / 1000, 0.25));
      last = now;
      const ratio = window.devicePixelRatio || 1;
      const side = Math.max(1, Math.round(canvas.clientWidth * ratio));
      if (canvas.width !== side || canvas.height !== side) renderer.setSize(side, side, false);
      const { shape, scale } = simulation;
      camera.scale = grainRef.current;
      material.uniforms.sand.value = camera.photograph(renderer, side);
      material.uniforms.pixel.value = 1.06 / side;
      material.uniforms.outline.value = OUTLINE[shape.id];
      material.uniforms.extent.value = [shape.half.x / scale, shape.half.y / scale];
      material.uniforms.surface.value = lookRef.current.surface;
      material.uniforms.rim.value = lookRef.current.rim;
      renderer.render(scene, view);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      camera.dispose();
      material.dispose();
      quad.geometry.dispose();
      renderer.dispose();
    };
  }, [simulation]);

  if (failed) {
    return (
      <p className="no-webgl" role="alert">
        The plate is drawn with WebGL, which this browser does not offer right now. It usually helps to restart the
        browser, or to turn on hardware acceleration in its settings.
      </p>
    );
  }
  return <canvas ref={canvasRef} className="plate" style={{ width: size, height: size }} />;
};
