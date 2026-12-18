import * as THREE from 'three';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { PhotoFilterId, PhotoSettings } from './types';

export interface PhotoFilterPreset {
  id: PhotoFilterId;
  label: string;
  swatch: string;
  // Shader grade uniforms
  contrast: number;
  saturation: number;
  brightness: number;
  tint: [number, number, number];
  tintStrength: number;
  warmth: number; // -1 cool .. +1 warm
  fade: number; // lifted blacks 0..0.18
  // CSS filter equivalent (for software WebGL preview + 2D screenshot compositor)
  cssFilter: string;
}

export const PHOTO_FILTERS: PhotoFilterPreset[] = [
  {
    id: 'none',
    label: 'Natural',
    swatch: '#9cb0be',
    contrast: 1.0,
    saturation: 1.0,
    brightness: 1.0,
    tint: [1, 1, 1],
    tintStrength: 0,
    warmth: 0,
    fade: 0,
    cssFilter: 'none',
  },
  {
    id: 'cinematic',
    label: 'Teal & Amber',
    swatch: '#d98a3c',
    contrast: 1.16,
    saturation: 1.08,
    brightness: 1.02,
    tint: [1.04, 0.98, 0.92],
    tintStrength: 0.25,
    warmth: 0.14,
    fade: 0.03,
    cssFilter: 'contrast(1.15) saturate(1.08) sepia(0.14)',
  },
  {
    id: 'chinook_gold',
    label: 'Chinook Gold',
    swatch: '#e8a83c',
    contrast: 1.12,
    saturation: 1.24,
    brightness: 1.05,
    tint: [1.14, 0.96, 0.72],
    tintStrength: 0.36,
    warmth: 0.32,
    fade: 0.02,
    cssFilter: 'contrast(1.12) saturate(1.22) sepia(0.28) brightness(1.04)',
  },
  {
    id: 'alpine_noir',
    label: 'Alpine Noir',
    swatch: '#d8dfe6',
    contrast: 1.32,
    saturation: 0.0,
    brightness: 0.98,
    tint: [0.98, 0.99, 1.03],
    tintStrength: 0.12,
    warmth: -0.05,
    fade: 0.04,
    cssFilter: 'grayscale(1) contrast(1.32) brightness(0.98)',
  },
  {
    id: 'vintage_film',
    label: '35mm Film',
    swatch: '#c29b6f',
    contrast: 1.04,
    saturation: 0.86,
    brightness: 1.03,
    tint: [1.08, 0.99, 0.86],
    tintStrength: 0.28,
    warmth: 0.2,
    fade: 0.09,
    cssFilter: 'contrast(1.04) saturate(0.86) sepia(0.22) brightness(1.03)',
  },
  {
    id: 'cyber_403',
    label: '403 Night',
    swatch: '#4fb8f0',
    contrast: 1.22,
    saturation: 1.32,
    brightness: 0.96,
    tint: [0.84, 0.98, 1.18],
    tintStrength: 0.32,
    warmth: -0.22,
    fade: 0.02,
    cssFilter: 'contrast(1.2) saturate(1.3) hue-rotate(-14deg) brightness(0.96)',
  },
  {
    id: 'warm_sepia',
    label: 'Stampede',
    swatch: '#b57b45',
    contrast: 1.08,
    saturation: 0.45,
    brightness: 1.0,
    tint: [1.14, 0.92, 0.68],
    tintStrength: 0.48,
    warmth: 0.38,
    fade: 0.06,
    cssFilter: 'sepia(0.68) contrast(1.08) brightness(0.98)',
  },
  {
    id: 'frost_blue',
    label: 'Bow Frost',
    swatch: '#7cc6e8',
    contrast: 1.14,
    saturation: 0.92,
    brightness: 1.04,
    tint: [0.82, 0.96, 1.14],
    tintStrength: 0.34,
    warmth: -0.32,
    fade: 0.03,
    cssFilter: 'contrast(1.14) saturate(0.9) hue-rotate(12deg) brightness(1.04)',
  },
];

export const DEFAULT_PHOTO_SETTINGS: PhotoSettings = {
  filter: 'cinematic',
  dofEnabled: true,
  focusDistance: 24,
  aperture: 38,
  fov: 35,
  exposure: 1.04,
  vignette: 28,
  grain: 12,
  letterbox: true,
  showGrid: false,
  frozen: true,
  showUi: true,
};

export function getPhotoFilterPreset(id: PhotoFilterId): PhotoFilterPreset {
  return PHOTO_FILTERS.find((p) => p.id === id) ?? PHOTO_FILTERS[0];
}

const PhotoGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uExposure: { value: 1.0 },
    uContrast: { value: 1.0 },
    uSaturation: { value: 1.0 },
    uBrightness: { value: 1.0 },
    uTint: { value: new THREE.Vector3(1, 1, 1) },
    uTintStrength: { value: 0.0 },
    uWarmth: { value: 0.0 },
    uFade: { value: 0.0 },
    uVignette: { value: 0.25 },
    uGrain: { value: 0.08 },
    uTime: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uExposure;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uBrightness;
    uniform vec3 uTint;
    uniform float uTintStrength;
    uniform float uWarmth;
    uniform float uFade;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uTime;
    varying vec2 vUv;

    float randHash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb * uExposure * uBrightness;

      // Split warmth (highlights warm, shadows subtly cool for cinematic look)
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 warmVec = vec3(0.08, 0.02, -0.07) * uWarmth;
      vec3 coolVec = vec3(-0.04, 0.01, 0.06) * uWarmth;
      col += mix(coolVec, warmVec, smoothstep(0.18, 0.85, luma));

      // Saturation
      col = mix(vec3(luma), col, uSaturation);

      // Tint blend
      col = mix(col, col * uTint, uTintStrength);

      // Contrast around mid-grey
      col = (col - 0.5) * uContrast + 0.5;

      // Lifted film blacks (fade)
      col = mix(vec3(uFade), col, 1.0 - uFade * 0.55);

      // Optical Vignette
      vec2 centered = (vUv - 0.5) * vec2(1.18, 1.0);
      float dist = length(centered);
      float vig = smoothstep(0.36, 0.92, dist);
      col *= 1.0 - vig * uVignette * 0.78;

      // Subtle animated film grain
      if (uGrain > 0.001) {
        float g = (randHash(vUv * 1200.0 + uTime) - 0.5) * uGrain * 0.16;
        col += g;
      }

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), tex.a);
    }
  `,
};

export class PhotoModePipeline {
  private composer: EffectComposer | null = null;
  private renderPass: RenderPass | null = null;
  private bokehPass: BokehPass | null = null;
  private gradePass: ShaderPass | null = null;
  private active = false;

  constructor(
    private renderer: THREE.WebGLRenderer,
    private scene: THREE.Scene,
    private camera: THREE.PerspectiveCamera,
    private isSoftwareGl: boolean,
  ) {
    // Only allocate multi-pass GPU composer when hardware WebGL is present
    if (!this.isSoftwareGl) {
      const size = new THREE.Vector2();
      this.renderer.getSize(size);
      const w = Math.max(1, size.x);
      const h = Math.max(1, size.y);

      const composer = new EffectComposer(this.renderer);
      const renderPass = new RenderPass(this.scene, this.camera);
      const bokehPass = new BokehPass(this.scene, this.camera, {
        focus: 24.0,
        aperture: 0.00018,
        maxblur: 0.006,
      });
      const gradePass = new ShaderPass(PhotoGradeShader);

      composer.addPass(renderPass);
      composer.addPass(bokehPass);
      composer.addPass(gradePass);

      composer.setSize(w, h);
      composer.setPixelRatio(this.renderer.getPixelRatio());

      this.composer = composer;
      this.renderPass = renderPass;
      this.bokehPass = bokehPass;
      this.gradePass = gradePass;
    }
  }

  public setSize(width: number, height: number): void {
    if (!this.composer) return;
    this.composer.setSize(Math.max(1, width), Math.max(1, height));
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
  }

  public applySettings(settings: PhotoSettings, elapsedSec: number): void {
    this.active = true;
    const preset = getPhotoFilterPreset(settings.filter);

    if (this.bokehPass) {
      this.bokehPass.enabled = settings.dofEnabled && settings.aperture > 1;
      const uniforms = this.bokehPass.uniforms as Record<string, { value: number }>;
      if (uniforms.focus) uniforms.focus.value = settings.focusDistance;
      if (uniforms.aperture) {
        // Scale aperture slider (0..100) into visually crisp optical BokehPass range
        uniforms.aperture.value = 0.00004 + (settings.aperture / 100) * 0.00055;
      }
      if (uniforms.maxblur) {
        uniforms.maxblur.value = 0.001 + (settings.aperture / 100) * 0.011;
      }
    }

    if (this.gradePass) {
      const u = this.gradePass.uniforms;
      u.uExposure.value = settings.exposure;
      u.uContrast.value = preset.contrast;
      u.uSaturation.value = preset.saturation;
      u.uBrightness.value = preset.brightness;
      (u.uTint.value as THREE.Vector3).set(preset.tint[0], preset.tint[1], preset.tint[2]);
      u.uTintStrength.value = preset.tintStrength;
      u.uWarmth.value = preset.warmth;
      u.uFade.value = preset.fade;
      u.uVignette.value = settings.vignette / 100;
      u.uGrain.value = settings.grain / 100;
      u.uTime.value = elapsedSec;
    }
  }

  public render(): void {
    if (this.active && this.composer) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public setInactive(): void {
    this.active = false;
  }

  /**
   * Captures the exact current frame to a high-res PNG data URL.
   * On GPU WebGL, renders the EffectComposer synchronously right before readback
   * so depth-of-field blur, grading, vignette, and grain are baked straight into the PNG.
   * On software WebGL, composites the CSS filter equivalent + radial edge DOF + vignette
   * + grain on an offscreen 2D canvas so captured PNGs still match the live preview.
   */
  public captureScreenshot(settings: PhotoSettings): string {
    this.applySettings(settings, performance.now() * 0.001);
    this.render();

    const srcCanvas = this.renderer.domElement;
    const outW = srcCanvas.width;
    const outH = srcCanvas.height;

    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const ctx = out.getContext('2d');
    if (!ctx) return srcCanvas.toDataURL('image/png');

    const preset = getPhotoFilterPreset(settings.filter);

    if (this.composer) {
      // GPU composer already baked DOF, filter, exposure, vignette, and grain
      ctx.drawImage(srcCanvas, 0, 0, outW, outH);
    } else {
      // Software fallback compositor: apply filter grade + exposure + radial DOF blur
      const expFilter = `brightness(${settings.exposure.toFixed(2)})`;
      ctx.filter = preset.cssFilter === 'none' ? expFilter : `${preset.cssFilter} ${expFilter}`;
      ctx.drawImage(srcCanvas, 0, 0, outW, outH);

      if (settings.dofEnabled && settings.aperture > 4) {
        const blurPx = Math.max(1, (settings.aperture / 100) * 11 * (outW / 1280));
        const blurred = document.createElement('canvas');
        blurred.width = outW;
        blurred.height = outH;
        const bctx = blurred.getContext('2d');
        if (bctx) {
          bctx.filter = `${ctx.filter} blur(${blurPx.toFixed(1)}px)`;
          bctx.drawImage(srcCanvas, 0, 0, outW, outH);

          // Mask out clear center focal circle
          bctx.filter = 'none';
          bctx.globalCompositeOperation = 'destination-out';
          const grad = bctx.createRadialGradient(
            outW / 2,
            outH / 2,
            Math.min(outW, outH) * 0.16,
            outW / 2,
            outH / 2,
            Math.max(outW, outH) * 0.58,
          );
          grad.addColorStop(0, 'rgba(0,0,0,1)');
          grad.addColorStop(0.55, 'rgba(0,0,0,0.45)');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          bctx.fillStyle = grad;
          bctx.fillRect(0, 0, outW, outH);
          bctx.globalCompositeOperation = 'source-over';

          ctx.filter = 'none';
          ctx.drawImage(blurred, 0, 0);
        }
      }

      ctx.filter = 'none';
      if (settings.vignette > 0) {
        const vGrad = ctx.createRadialGradient(
          outW / 2,
          outH / 2,
          Math.min(outW, outH) * 0.30,
          outW / 2,
          outH / 2,
          Math.max(outW, outH) * 0.68,
        );
        vGrad.addColorStop(0, 'rgba(0,0,0,0)');
        vGrad.addColorStop(1, `rgba(0,0,0,${((settings.vignette / 100) * 0.72).toFixed(3)})`);
        ctx.fillStyle = vGrad;
        ctx.fillRect(0, 0, outW, outH);
      }
    }

    // Optional 2.39:1 cinematic anamorphic letterbox bars
    if (settings.letterbox) {
      const targetAspect = 2.39;
      const currentAspect = outW / Math.max(1, outH);
      if (currentAspect < targetAspect) {
        const desiredH = outW / targetAspect;
        const barH = Math.round((outH - desiredH) / 2);
        ctx.fillStyle = '#07090c';
        ctx.fillRect(0, 0, outW, barH);
        ctx.fillRect(0, outH - barH, outW, barH);
      }
    }

    return out.toDataURL('image/png');
  }

  public dispose(): void {
    this.bokehPass?.dispose();
    this.renderPass?.dispose();
    this.composer?.dispose();
  }
}
