import * as THREE from 'three';

interface FireworkBurst {
  points: THREE.Points;
  velocities: Float32Array;
  ages: Float32Array;
  lifetimes: Float32Array;
  elapsed: number;
  maxLife: number;
}

function createSparkTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.28, 'rgba(255, 240, 200, 0.92)');
  g.addColorStop(0.65, 'rgba(245, 185, 120, 0.28)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export class WillowFireworksSystem {
  private group = new THREE.Group();
  private bursts: FireworkBurst[] = [];
  private sparkTex: THREE.CanvasTexture;

  constructor(parent: THREE.Scene) {
    this.sparkTex = createSparkTexture();
    parent.add(this.group);
  }

  public launchSalvo(paletteColors: [string, string, string]): void {
    const spots: Array<[number, number, number]> = [
      [-4.8 + (Math.random() - 0.5) * 1.6, 5.2 + Math.random() * 2.2, -4.5 - Math.random() * 2],
      [4.8 + (Math.random() - 0.5) * 1.6, 5.6 + Math.random() * 2.0, -4.5 - Math.random() * 2],
      [(Math.random() - 0.5) * 2.5, 7.1 + Math.random() * 1.6, -5.8 - Math.random() * 1.8],
    ];

    spots.forEach((pos, idx) => {
      window.setTimeout(() => {
        this.spawnBurst(
          new THREE.Vector3(pos[0], pos[1], pos[2]),
          paletteColors[idx % paletteColors.length],
          paletteColors[(idx + 1) % paletteColors.length]
        );
      }, idx * 210);
    });
  }

  public spawnBurst(origin: THREE.Vector3, colorHexA: string, colorHexB: string): void {
    const count = 260;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const ages = new Float32Array(count);
    const lifetimes = new Float32Array(count);

    const colA = new THREE.Color(colorHexA);
    const colB = new THREE.Color(colorHexB);
    const white = new THREE.Color('#fffaf0');

    for (let i = 0; i < count; i++) {
      positions[i * 3] = origin.x;
      positions[i * 3 + 1] = origin.y;
      positions[i * 3 + 2] = origin.z;

      // Double-shell golden willow firework burst
      const shell = i < count * 0.72 ? 1.0 : 0.52;
      const phi = Math.acos(2 * Math.random() - 1);
      const theta = Math.random() * Math.PI * 2;
      const speed = (3.4 + Math.random() * 2.8) * shell;

      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      velocities[i * 3 + 1] = Math.cos(phi) * speed + 0.85;
      velocities[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;

      const mixCol = colA.clone().lerp(colB, Math.random()).lerp(white, 0.25);
      colors[i * 3] = mixCol.r;
      colors[i * 3 + 1] = mixCol.g;
      colors[i * 3 + 2] = mixCol.b;

      ages[i] = 0;
      lifetimes[i] = 1.45 + Math.random() * 0.85;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.34,
      map: this.sparkTex,
      vertexColors: true,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });

    const points = new THREE.Points(geom, mat);
    this.group.add(points);
    this.bursts.push({
      points,
      velocities,
      ages,
      lifetimes,
      elapsed: 0,
      maxLife: 2.35,
    });
  }

  public update(dt: number): void {
    for (let b = this.bursts.length - 1; b >= 0; b--) {
      const burst = this.bursts[b];
      burst.elapsed += dt;
      if (burst.elapsed >= burst.maxLife) {
        this.group.remove(burst.points);
        burst.points.geometry.dispose();
        (burst.points.material as THREE.PointsMaterial).dispose();
        this.bursts.splice(b, 1);
        continue;
      }

      const posAttr = burst.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const drag = Math.pow(0.28, dt);

      for (let i = 0; i < burst.ages.length; i++) {
        burst.ages[i] += dt;
        burst.velocities[i * 3] *= drag;
        burst.velocities[i * 3 + 1] = burst.velocities[i * 3 + 1] * drag - 2.6 * dt; // Willow droop
        burst.velocities[i * 3 + 2] *= drag;

        arr[i * 3] += burst.velocities[i * 3] * dt;
        arr[i * 3 + 1] += burst.velocities[i * 3 + 1] * dt;
        arr[i * 3 + 2] += burst.velocities[i * 3 + 2] * dt;
      }

      posAttr.needsUpdate = true;
      const fade = 1 - Math.pow(burst.elapsed / burst.maxLife, 1.65);
      const twinkle = 0.88 + 0.12 * Math.sin(burst.elapsed * 28);
      (burst.points.material as THREE.PointsMaterial).opacity = Math.max(0, fade * twinkle);
    }
  }
}
