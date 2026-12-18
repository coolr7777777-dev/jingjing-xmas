import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { COUTURE_THEMES, type CoutureTheme } from './themes';
import {
  generateGalaxyPositions,
  generateHeartPositions,
  generateOrnamentSlots,
  generateText3DPositions,
  generateTreeParticlePositions,
  type FormationMode,
  type OrnamentSlot,
} from './formations';
import {
  applyImageToPolaroidEntry,
  createDefaultPolaroidEntries,
  type PolaroidEntry,
} from './polaroidArt';
import { WillowFireworksSystem } from './fireworks';

export interface SceneCallbacks {
  onPolaroidSelect: (entry: PolaroidEntry) => void;
  onHeroGiftClick: () => void;
  onFirstInteract: () => void;
}

const isMobileDevice = () =>
  window.innerWidth < 768 || /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

export class CoutureChristmasScene {
  public readonly canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;

  private themeIndex = 0;
  public currentTheme: CoutureTheme = COUTURE_THEMES[0];
  public currentMode: FormationMode = 'tree';
  public currentBlessingText = '晶晶 圣诞快乐';

  private readonly particleCount: number;
  private readonly ornamentCount: number;

  // Particle morph buffers & shader
  private particlePoints!: THREE.Points;
  private particleMaterial!: THREE.ShaderMaterial;
  private pSource!: Float32Array;
  private pTarget!: Float32Array;
  private pTree!: Float32Array;
  private pGalaxy!: Float32Array;
  private pHeart!: Float32Array;
  private pText!: Float32Array;
  private morphProgress = 1.0;
  private morphSpeed = 0.72;

  // Instanced couture ornaments (5 distinct sculpted families)
  private ornamentSlots: OrnamentSlot[] = [];
  private oTextPositions!: Float32Array;
  private oCurrentPositions!: Float32Array;
  private oSourcePositions!: Float32Array;
  private instancedMeshes: THREE.InstancedMesh[] = [];
  private bucketIndices: number[][] = [[], [], [], [], []];
  private matGoldSphere!: THREE.MeshStandardMaterial;
  private matJewelBauble!: THREE.MeshPhysicalMaterial;
  private matCrystalGem!: THREE.MeshPhysicalMaterial;
  private matGoldCharm!: THREE.MeshStandardMaterial;
  private matGiftCharm!: THREE.MeshStandardMaterial;

  // Crown Bethlehem Star, Aurora, Snow, Polaroids, Gifts
  private rootSpinGroup = new THREE.Group();
  private crownStarGroup = new THREE.Group();
  private starRingOuter!: THREE.Mesh;
  private starRingInner!: THREE.Mesh;
  private starCoreMat!: THREE.MeshStandardMaterial;
  private starLight!: THREE.PointLight;

  private auroraMaterial!: THREE.ShaderMaterial;
  private snowPoints!: THREE.Points;
  private snowVelocities!: Float32Array;

  public polaroidEntries: PolaroidEntry[] = [];
  private polaroidGroups: THREE.Group[] = [];
  private polaroidFrontMeshes: THREE.Mesh[] = [];

  private giftGroup = new THREE.Group();
  private heroGiftMeshTargets: THREE.Object3D[] = [];
  private heroGiftBoxGroup = new THREE.Group();

  public fireworks: WillowFireworksSystem;

  // Interaction & camera glide
  private raycaster = new THREE.Raycaster();
  private pointerDownPos = new THREE.Vector2();
  private hasInteracted = false;
  private cameraAlignActive = false;
  private desiredCamPos = new THREE.Vector3();
  private handSteerYaw = 0;
  private handSteerPitch = 0;
  private handSteeringActive = false;

  private clock = new THREE.Clock();
  private elapsed = 0;
  private musicPulse = 0;

  constructor(canvas: HTMLCanvasElement, private callbacks: SceneCallbacks) {
    this.canvas = canvas;
    const mobile = isMobileDevice();
    this.particleCount = mobile ? 11500 : 16500;
    this.ornamentCount = mobile ? 520 : 760;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !mobile,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.85 : 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#040818', 0.012);

    // High-jewelry studio PMREM HDR reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.scene.environmentIntensity = 1.05;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / window.innerHeight,
      0.1,
      180
    );
    this.updateIdealCameraVector(this.camera.position, 'tree');

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minDistance = 7.5;
    this.controls.maxDistance = 36;
    this.controls.maxPolarAngle = Math.PI * 0.64;
    this.controls.minPolarAngle = Math.PI * 0.24;
    this.controls.target.set(0, -0.15, 0);

    // Post-processing selective Unreal Bloom pipeline (only HDR > 0.92 sparkles glow!)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.42,
      0.36,
      0.92
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.scene.add(this.rootSpinGroup);

    this.setupLighting();
    this.setupAuroraAndSky();
    this.setupFallingSnow();
    this.setupMorphingParticles();
    this.setupCoutureOrnaments();
    this.setupBethlehemCrownStar();
    this.setupPolaroidMemories();
    this.setupLuxuryGiftCircle();

    this.fireworks = new WillowFireworksSystem(this.scene);

    this.bindEvents();
  }

  private updateIdealCameraVector(out: THREE.Vector3, mode: FormationMode): void {
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    if (aspect < 0.85) {
      // Portrait phone framing: guarantee full tree width & full 3D text width fit inside viewport
      const portraitZ =
        mode === 'text' || mode === 'heart'
          ? THREE.MathUtils.clamp(13.2 / Math.max(0.42, aspect), 23.0, 29.2)
          : THREE.MathUtils.clamp(10.6 / Math.max(0.42, aspect), 20.0, 24.8);
      out.set(0, mode === 'tree' ? 0.35 : 0.2, portraitZ);
    } else {
      const desktopZ = mode === 'galaxy' ? 16.0 : mode === 'text' ? 16.8 : 17.6;
      out.set(0, mode === 'tree' ? 0.45 : 0.2, desktopZ);
    }
  }

  private setupLighting(): void {
    const ambient = new THREE.AmbientLight('#fff3dc', 0.45);
    this.scene.add(ambient);

    const keyLight = new THREE.DirectionalLight('#ffe6b8', 1.45);
    keyLight.position.set(8, 13, 10);
    this.scene.add(keyLight);

    const roseRim = new THREE.DirectionalLight('#ffadc2', 0.95);
    roseRim.position.set(-10, 6, -8);
    this.scene.add(roseRim);

    const warmBaseLight = new THREE.PointLight('#ffca7a', 2.2, 14, 1.8);
    warmBaseLight.position.set(0, -3.5, 4.2);
    this.rootSpinGroup.add(warmBaseLight);
  }

  private setupAuroraAndSky(): void {
    // Silky Northern Lights sky dome
    const skyGeo = new THREE.SphereGeometry(78, 40, 28);
    this.auroraMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color(this.currentTheme.auroraA) },
        uColorB: { value: new THREE.Color(this.currentTheme.auroraB) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = normalize(wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying vec3 vWorldPos;

        float wave(vec2 p) {
          return sin(p.x * 3.1 + sin(p.y * 2.4 + uTime * 0.22)) * 0.5 + 0.5;
        }

        void main() {
          float h = clamp(vWorldPos.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 nightBottom = vec3(0.012, 0.022, 0.058);
          vec3 nightTop = vec3(0.005, 0.009, 0.028);
          vec3 sky = mix(nightBottom, nightTop, smoothstep(0.35, 0.95, h));

          // Aurora ribbon band in upper hemisphere
          float band = smoothstep(0.46, 0.64, h) * (1.0 - smoothstep(0.68, 0.92, h));
          float w1 = wave(vWorldPos.xz * 2.2 + vec2(uTime * 0.04, -uTime * 0.03));
          float w2 = wave(vWorldPos.zx * 3.4 - vec2(uTime * 0.05, uTime * 0.02));
          float curtain = pow(w1 * w2, 1.65) * band;

          vec3 aurora = mix(uColorA, uColorB, w2) * curtain * 0.72;
          gl_FragColor = vec4(sky + aurora, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, this.auroraMaterial);
    this.scene.add(skyDome);

    // Distant diamond starfield
    const starCount = 1100;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 36 + Math.random() * 34;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: '#fff4dc',
      size: 0.16,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.scene.add(new THREE.Points(starGeo, starMat));
  }

  private setupFallingSnow(): void {
    const count = isMobileDevice() ? 650 : 1100;
    const positions = new Float32Array(count * 3);
    this.snowVelocities = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 32;
      positions[i * 3 + 1] = -8 + Math.random() * 24;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 32;

      this.snowVelocities[i * 3] = (Math.random() - 0.5) * 0.35;
      this.snowVelocities[i * 3 + 1] = -(0.55 + Math.random() * 0.75);
      this.snowVelocities[i * 3 + 2] = (Math.random() - 0.5) * 0.35;
    }

    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    g.addColorStop(0, 'rgba(255, 252, 245, 0.95)');
    g.addColorStop(0.45, 'rgba(240, 232, 255, 0.45)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const flakeTex = new THREE.CanvasTexture(c);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.22,
      map: flakeTex,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.snowPoints = new THREE.Points(geo, mat);
    this.scene.add(this.snowPoints);
  }

  private setupMorphingParticles(): void {
    const treeData = generateTreeParticlePositions(this.particleCount);
    this.pTree = treeData.positions;
    this.pGalaxy = generateGalaxyPositions(this.particleCount, 1);
    this.pHeart = generateHeartPositions(this.particleCount, 2);

    const textInit = generateText3DPositions(
      this.currentBlessingText,
      this.particleCount,
      this.ornamentCount
    );
    this.pText = textInit.particlePositions;
    this.oTextPositions = textInit.ornamentPositions;

    this.pSource = new Float32Array(this.pTree);
    this.pTarget = new Float32Array(this.pTree);

    const seeds = new Float32Array(this.particleCount);
    const sizes = new Float32Array(this.particleCount);
    for (let i = 0; i < this.particleCount; i++) {
      seeds[i] = Math.random();
      const role = treeData.roles[i];
      if (role > 0.92) {
        sizes[i] = 0.72 + Math.random() * 0.55; // Astral floor stardust
      } else if (role > 0.75) {
        sizes[i] = 1.15 + Math.random() * 0.85; // Glowing fairy light bulbs
      } else {
        sizes[i] = 0.62 + Math.random() * 0.65; // Shimmering pine & frost needles
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pTarget, 3));
    geo.setAttribute('aSource', new THREE.BufferAttribute(this.pSource, 3));
    geo.setAttribute('aTarget', new THREE.BufferAttribute(this.pTarget, 3));
    geo.setAttribute('aRole', new THREE.BufferAttribute(treeData.roles, 1));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));

    const t = this.currentTheme;
    this.particleMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uMorph: { value: 1.0 },
        uPulse: { value: 0 },
        uTextMode: { value: 0 },
        uPixelRatio: { value: this.renderer.getPixelRatio() },
        uFoliageDeep: { value: new THREE.Color(t.foliageDeep) },
        uFoliageMid: { value: new THREE.Color(t.foliageMid) },
        uFoliageTip: { value: new THREE.Color(t.foliageTip) },
        uFairyWarm: { value: new THREE.Color(t.fairyWarm) },
        uFairyAccent: { value: new THREE.Color(t.fairyAccent) },
        uRingGold: { value: new THREE.Color(t.ringGold) },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aSource;
        attribute vec3 aTarget;
        attribute float aRole;
        attribute float aSeed;
        attribute float aSize;

        uniform float uTime;
        uniform float uMorph;
        uniform float uPulse;
        uniform float uTextMode;
        uniform float uPixelRatio;

        varying float vRole;
        varying float vSeed;
        varying float vTwinkle;
        varying float vHeight;

        void main() {
          vRole = aRole;
          vSeed = aSeed;

          // Staggered cubic vortex morphing so transition swirls like golden stardust silk
          float delay = aSeed * 0.24;
          float localT = clamp((uMorph - delay) / (1.0 - 0.24), 0.0, 1.0);
          float ease = localT * localT * (3.0 - 2.0 * localT);

          vec3 pos = mix(aSource, aTarget, ease);

          // Add graceful swirl arc mid-transition
          float swirlAmp = sin(localT * 3.14159265) * 1.35;
          float swirlAngle = swirlAmp * (0.8 + aSeed * 1.2);
          float cs = cos(swirlAngle);
          float sn = sin(swirlAngle);
          pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;
          pos.y += swirlAmp * (aSeed - 0.45) * 0.9;

          // Gentle organic winter breeze shimmer
          float breezeScale = mix(0.055, 0.018, uTextMode);
          pos.x += sin(uTime * 1.3 + aSeed * 12.0 + pos.y) * breezeScale;
          pos.y += cos(uTime * 1.1 + aSeed * 9.0) * breezeScale * 0.8;
          pos.z += cos(uTime * 1.25 + aSeed * 15.0 + pos.x) * breezeScale;

          // Counter-rotate astral floor rings in tree mode
          if (aRole > 0.92 && uTextMode < 0.5 && uMorph > 0.85) {
            float ringSpin = uTime * (mod(floor(aSeed * 10.0), 2.0) == 0.0 ? 0.14 : -0.11);
            float rc = cos(ringSpin);
            float rs = sin(ringSpin);
            pos.xz = mat2(rc, -rs, rs, rc) * pos.xz;
          }

          vHeight = clamp((pos.y + 5.5) / 11.0, 0.0, 1.0);

          // Travelling musical light wave up the tree
          float wave = sin(vHeight * 12.0 - uTime * 3.4 + aSeed * 4.0) * 0.5 + 0.5;
          vTwinkle = (0.55 + 0.45 * sin(uTime * (2.2 + aSeed * 3.8) + aSeed * 25.0)) + wave * 0.35 + uPulse * 0.32;

          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          float basePt = aSize * (1.0 + uPulse * 0.14) * mix(1.0, 0.82, uTextMode);
          gl_PointSize = clamp(basePt * uPixelRatio * (64.0 / max(2.0, -mvPosition.z)), 1.4, 11.0);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uFoliageDeep;
        uniform vec3 uFoliageMid;
        uniform vec3 uFoliageTip;
        uniform vec3 uFairyWarm;
        uniform vec3 uFairyAccent;
        uniform vec3 uRingGold;
        uniform float uTextMode;

        varying float vRole;
        varying float vSeed;
        varying float vTwinkle;
        varying float vHeight;

        void main() {
          vec2 uv = gl_PointCoord - vec2(0.5);
          float d = length(uv);
          if (d > 0.48) discard;

          // Crisp micro-jewel disc with bright faceted center pinpoint
          float glow = smoothstep(0.48, 0.12, d);
          float core = smoothstep(0.2, 0.0, d);

          vec3 col;
          float intensity = 1.0;
          float alpha = glow * 0.88;

          if (uTextMode > 0.5) {
            // Crisp champagne gold & rose-diamond micro-gems in 3D Text mode (readable & razor-sharp!)
            col = mix(uFoliageTip, uFairyWarm, core * 0.75);
            if (vSeed > 0.74) col = mix(col, uFairyAccent, 0.72);
            // Only 15% star-glint facets exceed 0.92 bloom threshold so strokes never wash out!
            float glint = step(0.86, vSeed) * 0.55;
            intensity = 0.84 + core * 0.24 + glint;
            alpha = glow * 0.94;
          } else if (vRole > 0.92) {
            col = mix(uRingGold, uFairyWarm, core);
            intensity = 0.88 + vTwinkle * 0.38;
            alpha = glow * 0.85;
          } else if (vRole > 0.75) {
            // Double-helix fairy light pearls (selective HDR bloom!)
            col = vRole > 0.84 ? mix(uFairyAccent, uFairyWarm, core * 0.6) : uFairyWarm;
            intensity = 1.15 + vTwinkle * 0.55;
            alpha = glow * 0.95;
          } else if (vRole > 0.5) {
            // Frosted champagne bough tips
            col = mix(uFoliageMid, uFoliageTip, 0.45 + 0.35 * core);
            intensity = 0.64 + vTwinkle * 0.18;
            alpha = glow * 0.84;
          } else {
            // Rich dark Noble Fir inner foliage providing deep velvet contrast behind gold/ruby baubles!
            col = mix(uFoliageDeep, uFoliageMid, 0.32 + 0.62 * vHeight);
            col = mix(col, uFoliageTip, core * 0.16);
            intensity = 0.56 + vTwinkle * 0.14;
            alpha = glow * 0.84;
          }

          gl_FragColor = vec4(col * intensity, alpha);
        }
      `,
    });

    this.particlePoints = new THREE.Points(geo, this.particleMaterial);
    this.rootSpinGroup.add(this.particlePoints);
  }

  private setupCoutureOrnaments(): void {
    this.ornamentSlots = generateOrnamentSlots(this.ornamentCount);
    this.oCurrentPositions = new Float32Array(this.ornamentCount * 3);
    this.oSourcePositions = new Float32Array(this.ornamentCount * 3);

    this.ornamentSlots.forEach((slot, idx) => {
      this.bucketIndices[slot.kind].push(idx);
      this.oCurrentPositions[idx * 3] = slot.treePos[0];
      this.oCurrentPositions[idx * 3 + 1] = slot.treePos[1];
      this.oCurrentPositions[idx * 3 + 2] = slot.treePos[2];
    });
    this.oSourcePositions.set(this.oCurrentPositions);

    const t = this.currentTheme;

    // 0: 24K Mirror Champagne Gold Sphere
    const geoSphere = new THREE.SphereGeometry(1, 20, 16);
    this.matGoldSphere = new THREE.MeshStandardMaterial({
      color: t.goldMetal,
      metalness: 0.94,
      roughness: 0.15,
      envMapIntensity: 1.25,
    });

    // 1: Cartier Ruby / Rose Velvet Clearcoat Bauble
    this.matJewelBauble = new THREE.MeshPhysicalMaterial({
      color: t.jewelPrimary,
      metalness: 0.28,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.25,
    });

    // 2: Faceted Swarovski Crystal Diamond
    const geoDiamond = new THREE.OctahedronGeometry(1.08, 0);
    this.matCrystalGem = new THREE.MeshPhysicalMaterial({
      color: t.crystalTint,
      emissive: t.fairyWarm,
      emissiveIntensity: 0.15,
      metalness: 0.18,
      roughness: 0.06,
      clearcoat: 1.0,
      reflectivity: 1.0,
      envMapIntensity: 1.4,
    });

    // 3: Sculpted Golden Halo / Bell Ring Charm
    const geoRing = new THREE.TorusGeometry(0.85, 0.28, 12, 24);
    this.matGoldCharm = new THREE.MeshStandardMaterial({
      color: t.jewelSecondary,
      metalness: 0.9,
      roughness: 0.18,
      envMapIntensity: 1.25,
    });

    // 4: Mini Satin Gift Cube Charm
    const geoCube = new THREE.BoxGeometry(1.35, 1.35, 1.35);
    this.matGiftCharm = new THREE.MeshStandardMaterial({
      color: t.fairyAccent,
      metalness: 0.45,
      roughness: 0.24,
      envMapIntensity: 1.15,
    });

    const geometries = [geoSphere, geoSphere, geoDiamond, geoRing, geoCube];
    const materials = [
      this.matGoldSphere,
      this.matJewelBauble,
      this.matCrystalGem,
      this.matGoldCharm,
      this.matGiftCharm,
    ];

    for (let k = 0; k < 5; k++) {
      const count = this.bucketIndices[k].length;
      const im = new THREE.InstancedMesh(geometries[k], materials[k], Math.max(1, count));
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.rootSpinGroup.add(im);
      this.instancedMeshes.push(im);
    }

    this.updateOrnamentMatrices(1.0);
  }

  private setupBethlehemCrownStar(): void {
    const t = this.currentTheme;
    this.starCoreMat = new THREE.MeshStandardMaterial({
      color: t.starCore,
      emissive: t.starHalo,
      emissiveIntensity: 1.45,
      metalness: 0.72,
      roughness: 0.14,
    });

    // 4 Cardinal Diamond Spikes (North, South, East, West)
    const spikeLongGeo = new THREE.ConeGeometry(0.22, 1.25, 4);
    spikeLongGeo.translate(0, 0.625, 0);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(spikeLongGeo, this.starCoreMat);
      m.rotation.z = (i * Math.PI) / 2;
      m.rotation.y = Math.PI / 4;
      this.crownStarGroup.add(m);
    }

    // 4 Diagonal Secondary Spikes
    const spikeDiagGeo = new THREE.ConeGeometry(0.16, 0.82, 4);
    spikeDiagGeo.translate(0, 0.41, 0);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(spikeDiagGeo, this.starCoreMat);
      m.rotation.z = Math.PI / 4 + (i * Math.PI) / 2;
      m.rotation.y = Math.PI / 4;
      this.crownStarGroup.add(m);
    }

    // Front & Back Z-axis 3D Diamond Spikes
    for (const dir of [-1, 1]) {
      const m = new THREE.Mesh(spikeDiagGeo, this.starCoreMat);
      m.rotation.x = (dir * Math.PI) / 2;
      this.crownStarGroup.add(m);
    }

    // Central Octahedral Gem Core
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), this.starCoreMat);
    this.crownStarGroup.add(core);

    // Counter-rotating Golden Astrolabe Halo Rings
    const ringMat = new THREE.MeshStandardMaterial({
      color: t.goldMetal,
      emissive: t.starHalo,
      emissiveIntensity: 0.9,
      metalness: 0.9,
      roughness: 0.15,
    });
    this.starRingOuter = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.022, 10, 48), ringMat);
    this.starRingInner = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.018, 10, 48), ringMat);
    this.crownStarGroup.add(this.starRingOuter, this.starRingInner);

    this.starLight = new THREE.PointLight(t.starHalo, 6, 12, 1.5);
    this.crownStarGroup.add(this.starLight);

    this.crownStarGroup.position.set(0, 4.78, 0);
    this.crownStarGroup.scale.setScalar(0.86);
    this.rootSpinGroup.add(this.crownStarGroup);
  }

  private setupPolaroidMemories(): void {
    this.polaroidEntries = createDefaultPolaroidEntries();

    const frameBackGeo = new THREE.BoxGeometry(0.92, 1.08, 0.04);
    const frontPlaneGeo = new THREE.PlaneGeometry(0.88, 1.04);
    const clipRingGeo = new THREE.TorusGeometry(0.08, 0.018, 8, 18);

    const goldFrameMat = new THREE.MeshStandardMaterial({
      color: '#dfb86c',
      metalness: 0.76,
      roughness: 0.32,
    });

    this.polaroidEntries.forEach((entry, idx) => {
      const holder = new THREE.Group();

      const backMesh = new THREE.Mesh(frameBackGeo, goldFrameMat);
      holder.add(backMesh);

      const photoMat = new THREE.MeshBasicMaterial({
        map: entry.texture,
        color: '#e6dcc8',
      });
      const frontMesh = new THREE.Mesh(frontPlaneGeo, photoMat);
      frontMesh.position.z = 0.024;
      frontMesh.userData = { polaroidIndex: idx };
      holder.add(frontMesh);

      const clip = new THREE.Mesh(clipRingGeo, goldFrameMat);
      clip.position.y = 0.59;
      holder.add(clip);

      this.polaroidGroups.push(holder);
      this.polaroidFrontMeshes.push(frontMesh);
      this.rootSpinGroup.add(holder);
    });

    this.positionPolaroids(0, 1);
  }

  private positionPolaroids(time: number, morphEase: number): void {
    const count = this.polaroidGroups.length;
    for (let i = 0; i < count; i++) {
      const g = this.polaroidGroups[i];

      // Tree position: spiraled gracefully from lower-mid boughs up toward upper-mid
      const u = 0.11 + (i / count) * 0.66;
      const yTree = -3.45 + u * 6.25;
      const rTree = Math.pow(1 - u, 0.84) * 3.84 + 0.34;
      const thetaTree = i * 1.92 + 0.35;
      const tx = Math.cos(thetaTree) * rTree;
      const tz = Math.sin(thetaTree) * rTree;

      // Alternate formation position
      let ax = tx;
      let ay = yTree;
      let az = tz;
      let targetScale = 1.0;

      if (this.currentMode === 'galaxy') {
        const gAngle = (i / count) * Math.PI * 2 + time * 0.06;
        const gR = 6.2 + (i % 3) * 1.45;
        ax = Math.cos(gAngle) * gR;
        ay = Math.sin(i * 1.7 + time * 0.4) * 1.85;
        az = Math.sin(gAngle) * gR;
        targetScale = 1.42;
      } else if (this.currentMode === 'heart') {
        const hAngle = (i / count) * Math.PI * 2;
        ax = Math.cos(hAngle) * 6.45;
        ay = -0.35 + Math.sin(hAngle) * 1.35;
        az = Math.sin(hAngle) * 6.45;
        targetScale = 1.08;
      } else if (this.currentMode === 'text') {
        // Frame the 3D diamond blessing text cleanly in a lower/upper wide arc without covering letters
        const arcAngle = ((i / (count - 1)) - 0.5) * Math.PI * 0.92;
        ax = Math.sin(arcAngle) * 8.4;
        ay = -4.15 - Math.cos(arcAngle) * 0.55;
        az = Math.cos(arcAngle) * 1.8 - 1.5;
        targetScale = 0.88;
      }

      const blend = this.currentMode === 'tree' ? morphEase : 1.0;
      if (this.currentMode === 'tree') {
        g.position.set(tx, yTree, tz);
      } else {
        g.position.lerp(new THREE.Vector3(ax, ay, az), Math.min(1, 0.08 + morphEase * 0.12));
      }

      // Face outward from center (or face camera in text mode)
      if (this.currentMode === 'text') {
        g.rotation.set(0, 0, Math.sin(time * 1.4 + i) * 0.05);
      } else {
        const lookAngle = Math.atan2(g.position.x, g.position.z);
        g.rotation.y = lookAngle;
        g.rotation.x = this.currentMode === 'tree' ? -0.16 : 0;
        g.rotation.z = Math.sin(time * 1.5 + i * 1.3) * 0.06 * blend;
      }

      const s = THREE.MathUtils.lerp(g.scale.x, targetScale, 0.1);
      g.scale.setScalar(s);
    }
  }

  private setupLuxuryGiftCircle(): void {
    const boxColors = ['#9e142d', '#154736', '#d8b26e', '#261e47', '#b83d5e', '#efe2c6'];
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: '#f5d287',
      metalness: 0.92,
      roughness: 0.16,
    });

    // 11 surrounding luxury wrapped presents
    for (let i = 0; i < 11; i++) {
      const angle = ((i + 1) / 12) * Math.PI * 2 + 0.25;
      const r = 3.05 + (i % 3) * 0.46;
      const w = 0.58 + (i % 3) * 0.14;
      const h = 0.45 + ((i + 1) % 3) * 0.14;
      const d = 0.58 + ((i + 2) % 2) * 0.14;

      const box = this.buildWrappedGiftBox(w, h, d, boxColors[i % boxColors.length], ribbonMat, false);
      box.position.set(Math.cos(angle) * r, -4.48 + h * 0.5, Math.sin(angle) * r);
      box.rotation.y = angle + (i % 2) * 0.4;
      this.giftGroup.add(box);
    }

    // Front Hero "晶晶专属礼盒" (Interactive signature gift box!)
    const heroRibbonMat = new THREE.MeshStandardMaterial({
      color: '#fae0a0',
      emissive: '#d6a048',
      emissiveIntensity: 0.35,
      metalness: 0.92,
      roughness: 0.14,
    });
    this.heroGiftBoxGroup = this.buildWrappedGiftBox(
      0.94,
      0.76,
      0.94,
      '#b5193a',
      heroRibbonMat,
      true
    );
    this.heroGiftBoxGroup.position.set(0, -4.48 + 0.38, 3.72);
    this.heroGiftBoxGroup.rotation.y = 0.22;
    this.giftGroup.add(this.heroGiftBoxGroup);

    this.rootSpinGroup.add(this.giftGroup);
  }

  private buildWrappedGiftBox(
    w: number,
    h: number,
    d: number,
    boxHex: string,
    ribbonMat: THREE.Material,
    isHero: boolean
  ): THREE.Group {
    const g = new THREE.Group();
    const boxMat = new THREE.MeshPhysicalMaterial({
      color: boxHex,
      metalness: 0.22,
      roughness: 0.25,
      clearcoat: 0.85,
      emissive: isHero ? '#4d0818' : '#000000',
      emissiveIntensity: isHero ? 0.5 : 0,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), boxMat);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(w * 1.05, h * 0.18, d * 1.05), boxMat);
    lid.position.y = h * 0.44;

    const band1 = new THREE.Mesh(new THREE.BoxGeometry(w * 1.07, h * 1.04, d * 0.14), ribbonMat);
    const band2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.14, h * 1.04, d * 1.07), ribbonMat);

    const bowLoopGeo = new THREE.TorusGeometry(w * 0.16, w * 0.038, 8, 20);
    const bowL = new THREE.Mesh(bowLoopGeo, ribbonMat);
    bowL.position.set(-w * 0.13, h * 0.61, 0);
    bowL.rotation.z = 0.45;
    const bowR = new THREE.Mesh(bowLoopGeo, ribbonMat);
    bowR.position.set(w * 0.13, h * 0.61, 0);
    bowR.rotation.z = -0.45;

    g.add(body, lid, band1, band2, bowL, bowR);

    if (isHero) {
      // Floating mini diamond crest above Jingjing's exclusive gift box
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), ribbonMat);
      gem.position.y = h * 0.96;
      gem.name = 'hero-gem';
      g.add(gem);
      g.traverse((child) => {
        child.userData = { isHeroGift: true };
        if (child instanceof THREE.Mesh) {
          this.heroGiftMeshTargets.push(child);
        }
      });
    }

    return g;
  }

  public setFormation(mode: FormationMode): void {
    this.currentMode = mode;

    // Capture live blended particle positions as the new morph start
    const srcAttr = this.particlePoints.geometry.getAttribute('aSource') as THREE.BufferAttribute;
    const tgtAttr = this.particlePoints.geometry.getAttribute('aTarget') as THREE.BufferAttribute;
    const ease = this.morphProgress * this.morphProgress * (3 - 2 * this.morphProgress);

    for (let i = 0; i < this.particleCount * 3; i++) {
      this.pSource[i] = THREE.MathUtils.lerp(this.pSource[i], this.pTarget[i], ease);
    }

    const nextBuffer =
      mode === 'tree'
        ? this.pTree
        : mode === 'galaxy'
          ? this.pGalaxy
          : mode === 'heart'
            ? this.pHeart
            : this.pText;

    this.pTarget.set(nextBuffer);
    srcAttr.needsUpdate = true;
    tgtAttr.needsUpdate = true;

    this.oSourcePositions.set(this.oCurrentPositions);

    this.morphProgress = 0.0;
    this.particleMaterial.uniforms.uMorph.value = 0.0;
    this.particleMaterial.uniforms.uTextMode.value = mode === 'text' ? 1.0 : 0.0;

    // Smoothly align camera upright & front-centered so 3D text/heart is ALWAYS crystal-readable!
    this.updateIdealCameraVector(this.desiredCamPos, mode);
    this.cameraAlignActive = true;
  }

  public updateCustomBlessingText(text: string): void {
    this.currentBlessingText = text.trim() || '晶晶 圣诞快乐';
    const generated = generateText3DPositions(
      this.currentBlessingText,
      this.particleCount,
      this.ornamentCount
    );
    this.pText = generated.particlePositions;
    this.oTextPositions = generated.ornamentPositions;
    this.setFormation('text');
  }

  public cycleTheme(): CoutureTheme {
    this.themeIndex = (this.themeIndex + 1) % COUTURE_THEMES.length;
    const t = COUTURE_THEMES[this.themeIndex];
    this.currentTheme = t;

    const u = this.particleMaterial.uniforms;
    u.uFoliageDeep.value.set(t.foliageDeep);
    u.uFoliageMid.value.set(t.foliageMid);
    u.uFoliageTip.value.set(t.foliageTip);
    u.uFairyWarm.value.set(t.fairyWarm);
    u.uFairyAccent.value.set(t.fairyAccent);
    u.uRingGold.value.set(t.ringGold);

    this.auroraMaterial.uniforms.uColorA.value.set(t.auroraA);
    this.auroraMaterial.uniforms.uColorB.value.set(t.auroraB);

    this.matGoldSphere.color.set(t.goldMetal);
    this.matJewelBauble.color.set(t.jewelPrimary);
    this.matCrystalGem.color.set(t.crystalTint);
    this.matCrystalGem.emissive.set(t.fairyWarm);
    this.matGoldCharm.color.set(t.jewelSecondary);
    this.matGiftCharm.color.set(t.fairyAccent);

    this.starCoreMat.color.set(t.starCore);
    this.starCoreMat.emissive.set(t.starHalo);
    this.starLight.color.set(t.starHalo);

    return t;
  }

  public launchCelebrationFireworks(): void {
    const t = this.currentTheme;
    this.fireworks.launchSalvo([t.goldMetal, t.fairyAccent, t.starCore]);
  }

  public async mountUserPhotos(files: FileList, singleIndex?: number): Promise<number> {
    const list = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (list.length === 0) return 0;

    let mounted = 0;
    for (let i = 0; i < list.length; i++) {
      const file = list[i];
      const url = URL.createObjectURL(file);
      try {
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = url;
        });

        const targetIdx =
          singleIndex !== undefined ? singleIndex : i % this.polaroidEntries.length;
        const entry = this.polaroidEntries[targetIdx];
        applyImageToPolaroidEntry(entry, img, '✦ 晶晶专属 · 冬日美好记忆 ✦');

        // If user uploaded 1-3 photos in batch mode, mirror across interspersed frames so tree visibly updates everywhere
        if (singleIndex === undefined && list.length <= 3) {
          for (
            let mirror = targetIdx + list.length;
            mirror < this.polaroidEntries.length;
            mirror += list.length
          ) {
            applyImageToPolaroidEntry(
              this.polaroidEntries[mirror],
              img,
              '✦ 晶晶专属 · 冬日美好记忆 ✦'
            );
            const mMat = this.polaroidFrontMeshes[mirror].material as THREE.MeshBasicMaterial;
            mMat.map = this.polaroidEntries[mirror].texture;
            mMat.needsUpdate = true;
          }
        }

        const mat = this.polaroidFrontMeshes[targetIdx].material as THREE.MeshBasicMaterial;
        mat.map = entry.texture;
        mat.needsUpdate = true;
        mounted++;
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    return mounted;
  }

  public setHandSteering(normX: number, normY: number): void {
    this.handSteeringActive = true;
    this.handSteerYaw = normX * 1.4;
    this.handSteerPitch = normY * 0.25;
  }

  public clearHandSteering(): void {
    this.handSteeringActive = false;
  }

  private updateOrnamentMatrices(ease: number): void {
    const dummy = new THREE.Object3D();

    for (let k = 0; k < 5; k++) {
      const indices = this.bucketIndices[k];
      const mesh = this.instancedMeshes[k];

      for (let localIdx = 0; localIdx < indices.length; localIdx++) {
        const slotIdx = indices[localIdx];
        const slot = this.ornamentSlots[slotIdx];

        let tx: number;
        let ty: number;
        let tz: number;
        let modeScale = 1.0;

        if (this.currentMode === 'tree') {
          [tx, ty, tz] = slot.treePos;
        } else if (this.currentMode === 'galaxy') {
          [tx, ty, tz] = slot.galaxyPos;
          modeScale = 1.35;
        } else if (this.currentMode === 'heart') {
          [tx, ty, tz] = slot.heartPos;
          modeScale = 0.92;
        } else {
          tx = this.oTextPositions[slotIdx * 3];
          ty = this.oTextPositions[slotIdx * 3 + 1];
          tz = this.oTextPositions[slotIdx * 3 + 2];
          modeScale = 0.52;
        }

        const sx = this.oSourcePositions[slotIdx * 3];
        const sy = this.oSourcePositions[slotIdx * 3 + 1];
        const sz = this.oSourcePositions[slotIdx * 3 + 2];

        const cx = THREE.MathUtils.lerp(sx, tx, ease);
        const cy = THREE.MathUtils.lerp(sy, ty, ease);
        const cz = THREE.MathUtils.lerp(sz, tz, ease);

        this.oCurrentPositions[slotIdx * 3] = cx;
        this.oCurrentPositions[slotIdx * 3 + 1] = cy;
        this.oCurrentPositions[slotIdx * 3 + 2] = cz;

        const bob = Math.sin(this.elapsed * 1.8 + slot.phase) * 0.045;
        dummy.position.set(cx, cy + bob, cz);
        dummy.rotation.set(
          this.elapsed * 0.45 + slot.phase,
          this.elapsed * 0.65 + slot.phase,
          slot.phase * 0.5
        );

        const pulseBoost = 1 + this.musicPulse * 0.1;
        dummy.scale.setScalar(slot.baseScale * modeScale * pulseBoost);
        dummy.updateMatrix();
        mesh.setMatrixAt(localIdx, dummy.matrix);
      }

      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  public setMusicPulse(p: number): void {
    this.musicPulse = p;
  }

  public renderImmediateForCapture(): void {
    this.composer.render();
  }

  public tick(): void {
    const dt = Math.min(0.05, this.clock.getDelta());
    this.elapsed += dt;

    // Advance morph transition smoothly
    if (this.morphProgress < 1.0) {
      this.morphProgress = Math.min(1.0, this.morphProgress + dt * this.morphSpeed);
      this.particleMaterial.uniforms.uMorph.value = this.morphProgress;
    }
    const morphEase =
      this.morphProgress * this.morphProgress * (3 - 2 * this.morphProgress);

    // Update shaders
    this.particleMaterial.uniforms.uTime.value = this.elapsed;
    this.particleMaterial.uniforms.uPulse.value = this.musicPulse;
    this.auroraMaterial.uniforms.uTime.value = this.elapsed;

    // Gentle sculptural rotation (pauses spin in text mode so 3D Chinese/English characters stay front-facing & crisp!)
    if (this.handSteeringActive) {
      this.rootSpinGroup.rotation.y = THREE.MathUtils.lerp(
        this.rootSpinGroup.rotation.y,
        this.handSteerYaw,
        0.08
      );
      this.rootSpinGroup.rotation.x = THREE.MathUtils.lerp(
        this.rootSpinGroup.rotation.x,
        this.handSteerPitch,
        0.08
      );
    } else if (this.currentMode === 'text') {
      // Smoothly return rootSpinGroup to 0 mod 2PI so text faces upright front!
      const rem =
        ((this.rootSpinGroup.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) %
          (Math.PI * 2) -
        Math.PI;
      this.rootSpinGroup.rotation.y = rem * Math.pow(0.03, dt);
      this.rootSpinGroup.rotation.x *= Math.pow(0.04, dt);
    } else if (this.currentMode === 'heart') {
      this.rootSpinGroup.rotation.y += dt * 0.16;
      this.rootSpinGroup.rotation.x *= Math.pow(0.05, dt);
    } else {
      this.rootSpinGroup.rotation.y += dt * 0.18;
      this.rootSpinGroup.rotation.x *= Math.pow(0.05, dt);
    }

    // Smooth camera upright glide when switching modes
    if (this.cameraAlignActive) {
      this.camera.position.lerp(this.desiredCamPos, 0.065);
      this.controls.target.lerp(new THREE.Vector3(0, -0.15, 0), 0.08);
      if (this.camera.position.distanceTo(this.desiredCamPos) < 0.08) {
        this.cameraAlignActive = false;
      }
    }

    // Update Bethlehem Crown Star position & astrolabe rings
    const starTargetY =
      this.currentMode === 'tree'
        ? 4.78
        : this.currentMode === 'heart'
          ? 4.55
          : this.currentMode === 'text'
            ? 4.15
            : 0.0;
    this.crownStarGroup.position.y = THREE.MathUtils.lerp(
      this.crownStarGroup.position.y,
      starTargetY,
      0.08
    );
    const starScale = this.currentMode === 'text' ? 0.66 : 0.86 + this.musicPulse * 0.1;
    this.crownStarGroup.scale.lerp(new THREE.Vector3(starScale, starScale, starScale), 0.12);
    this.crownStarGroup.rotation.y = this.elapsed * 0.55;
    this.starRingOuter.rotation.x = this.elapsed * 0.8 + 0.5;
    this.starRingOuter.rotation.y = this.elapsed * 0.4;
    this.starRingInner.rotation.y = -this.elapsed * 0.9;
    this.starRingInner.rotation.z = this.elapsed * 0.5;

    // Gift boxes visibility transition (nestled under tree; softly tucked down in text/galaxy modes)
    const giftTargetScale = this.currentMode === 'tree' ? 1.0 : 0.001;
    const gs = THREE.MathUtils.lerp(this.giftGroup.scale.x, giftTargetScale, 0.1);
    this.giftGroup.scale.setScalar(gs);
    this.giftGroup.visible = gs > 0.02;

    const heroGem = this.heroGiftBoxGroup.getObjectByName('hero-gem');
    if (heroGem) {
      heroGem.rotation.y = this.elapsed * 2.1;
      heroGem.position.y = 0.82 + Math.sin(this.elapsed * 3.0) * 0.08;
    }

    // Update Instanced Couture Ornaments & Polaroid Frames
    this.updateOrnamentMatrices(morphEase);
    this.positionPolaroids(this.elapsed, morphEase);

    // Update Falling Snowflakes
    const snowAttr = this.snowPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const sArr = snowAttr.array as Float32Array;
    for (let i = 0; i < sArr.length / 3; i++) {
      sArr[i * 3] +=
        (this.snowVelocities[i * 3] + Math.sin(this.elapsed * 0.8 + i) * 0.18) * dt;
      sArr[i * 3 + 1] += this.snowVelocities[i * 3 + 1] * dt;
      sArr[i * 3 + 2] += this.snowVelocities[i * 3 + 2] * dt;

      if (sArr[i * 3 + 1] < -8.5) {
        sArr[i * 3 + 1] = 15.5;
        sArr[i * 3] = (Math.random() - 0.5) * 32;
        sArr[i * 3 + 2] = (Math.random() - 0.5) * 32;
      }
    }
    snowAttr.needsUpdate = true;

    // Update 3D Willow Fireworks
    this.fireworks.update(dt);

    this.controls.update();
    this.composer.render();
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);

    this.canvas.addEventListener('pointerdown', (e) => {
      this.pointerDownPos.set(e.clientX, e.clientY);
      this.cameraAlignActive = false; // Yield immediately when user manually drags
      if (!this.hasInteracted) {
        this.hasInteracted = true;
        this.callbacks.onFirstInteract();
      }
    });

    this.canvas.addEventListener('pointerup', (e) => {
      const moved = Math.hypot(
        e.clientX - this.pointerDownPos.x,
        e.clientY - this.pointerDownPos.y
      );
      if (moved > 7) return; // Was an orbit drag, not a tap

      const ndc = new THREE.Vector2(
        (e.clientX / window.innerWidth) * 2 - 1,
        -(e.clientY / window.innerHeight) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);

      // 1. Check Polaroid Memory Frames
      const polaroidHits = this.raycaster.intersectObjects(this.polaroidFrontMeshes, false);
      if (polaroidHits.length > 0) {
        const idx = polaroidHits[0].object.userData.polaroidIndex as number;
        this.callbacks.onPolaroidSelect(this.polaroidEntries[idx]);
        return;
      }

      // 2. Check Hero "晶晶专属礼盒"
      if (this.giftGroup.visible) {
        const giftHits = this.raycaster.intersectObjects(this.heroGiftMeshTargets, false);
        if (giftHits.length > 0) {
          this.callbacks.onHeroGiftClick();
          return;
        }
      }

      // 3. Tapping upper night sky launches a personalized wish firework at that sky direction!
      if (e.clientY < window.innerHeight * 0.42) {
        const dir = new THREE.Vector3(ndc.x * 6.5, 4.5 + ndc.y * 4.2, -5.2);
        this.fireworks.spawnBurst(
          dir,
          this.currentTheme.goldMetal,
          this.currentTheme.fairyAccent
        );
      }
    });
  }

  private handleResize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();

    const mobile = isMobileDevice();
    const pr = Math.min(window.devicePixelRatio, mobile ? 1.85 : 2);
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(w, h);
    this.particleMaterial.uniforms.uPixelRatio.value = pr;

    this.updateIdealCameraVector(this.desiredCamPos, this.currentMode);
    this.cameraAlignActive = true;
  };
}
