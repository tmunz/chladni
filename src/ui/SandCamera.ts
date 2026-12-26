import {
  AddEquation,
  Camera,
  CustomBlending,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  BufferAttribute,
  Mesh,
  OneFactor,
  RGFormat,
  Scene,
  ShaderMaterial,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import type { Sand } from '../physics/sand';

/** How large a grain looks, as a share of the picture's side, with as many grains as these: more are smaller. */
const GRAIN = 1 / 270;
const GRAINS = 20000;
/** For which share of a step the camera exposes: that much of a grain's way is on the picture. */
const EXPOSURE = 0.4;
/** How bright a single grain is on the picture, so that piles are brighter. */
const BRIGHT = 0.45;

const vertexShader = `
  attribute vec2 now;
  attribute vec2 before;
  attribute float kind;
  uniform float radius;
  varying vec2 vAt;
  varying float vLength;
  varying float vKind;

  void main() {
    vKind = kind;
    // powder is finer
    float size = radius * (kind > .5 ? .6 : 1.);
    vec2 way = (before - now) * vec2(1., -1.) * ${EXPOSURE};
    float far = length(way);
    vec2 along = far > 0. ? way / far : vec2(1., 0.);
    // in grain radii: along the streak from where the grain is now, and across it
    vLength = far / size;
    vAt = vec2(position.x > 0. ? vLength + 1. : -1., position.y);
    vec2 at = now * vec2(1., -1.) + (along * vAt.x + vec2(-along.y, along.x) * vAt.y) * size;
    gl_Position = vec4(at, 0., 1.);
  }
`;

const fragmentShader = `
  precision highp float;
  varying vec2 vAt;
  varying float vLength;
  varying float vKind;

  void main() {
    float away = length(vec2(vAt.x - clamp(vAt.x, 0., vLength), vAt.y));
    float bright = max(1. - away, 0.) * ${BRIGHT} / (1. + vLength * .3);
    gl_FragColor = vec4(bright * (1. - vKind), bright * vKind, 0., 1.);
  }
`;

/**
 * Sees the sand from above the plate as a camera does: a grain that lies there is a dot, one that is tossed a streak,
 * the fainter the longer. Its picture says how high the sand (red) and the powder (green) are at each point.
 */
export class SandCamera {
  private target = new WebGLRenderTarget(1, 1, { format: RGFormat, depthBuffer: false });
  private geometry = new InstancedBufferGeometry();
  private material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: { radius: { value: GRAIN } },
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
  });
  private scene = new Scene();
  private camera = new Camera();
  private grains: InstancedBufferAttribute[];
  private kinds: InstancedBufferAttribute;
  /** which move of the sand is on the picture */
  private seen = -1;

  /** how large the grains look, against the plate the tones were worked out for: on a smaller plate they are larger */
  scale = 1;
  private seenScale = 1;

  constructor(private sand: Sand) {
    this.grains = [sand.grains, sand.before].map(places => new InstancedBufferAttribute(places, 2));
    this.geometry.instanceCount = sand.grains.length / 2;
    this.geometry.setAttribute(
      'position',
      new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)
    );
    this.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.geometry.setAttribute('now', this.grains[0]);
    this.geometry.setAttribute('before', this.grains[1]);
    this.kinds = new InstancedBufferAttribute(sand.kinds, 1);
    this.geometry.setAttribute('kind', this.kinds);
    const mesh = new Mesh(this.geometry, this.material);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
  }

  /** The picture of the plate as it is now, so many pixels wide and high. */
  photograph(renderer: WebGLRenderer, side: number) {
    const { target, sand, material } = this;
    if (target.width === side && this.seen === sand.moved && this.seenScale === this.scale) return target.texture;
    this.seenScale = this.scale;
    target.setSize(side, side);
    // at least two pixels wide
    material.uniforms.radius.value = Math.max(GRAIN * this.scale * Math.min(Math.max(Math.sqrt(GRAINS / sand.count), 0.6), 1.6), 2 / side);
    this.grains.forEach(places => (places.needsUpdate = true));
    this.kinds.needsUpdate = true;
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(before);
    this.seen = sand.moved;
    return target.texture;
  }

  dispose() {
    this.target.dispose();
    this.geometry.dispose();
    this.material.dispose();
    this.seen = -1;
  }
}
