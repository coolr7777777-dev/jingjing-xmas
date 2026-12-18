export type FormationMode = 'tree' | 'galaxy' | 'text' | 'heart';

// Deterministic PRNG so layout looks balanced and sculptural every load
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates realistic tiered Noble Fir Christmas tree foliage & fairy ribbon particle targets.
 * Tree spans y in [-5.4, +5.4], base radius ~4.4, tapering to apex at +5.55.
 */
export function generateTreeParticlePositions(count: number): {
  positions: Float32Array;
  roles: Float32Array; // 0..0.72 pine foliage, 0.72..0.90 fairy spiral ribbon, 0.90..1.0 floor astral rings
} {
  const rand = mulberry32(20261225);
  const positions = new Float32Array(count * 3);
  const roles = new Float32Array(count);

  const foliageEnd = Math.floor(count * 0.72);
  const ribbonEnd = Math.floor(count * 0.89);

  const tiers = 9;
  const yBottom = -4.25;
  const yTop = 4.35;
  const height = yTop - yBottom;

  // 1. Tiered scalloped Noble Fir foliage
  for (let i = 0; i < foliageEnd; i++) {
    // Bias slightly toward lower thicker boughs so density stays uniform
    const u = 1 - Math.pow(rand(), 0.68);
    const tierFloat = u * tiers;
    const tierIdx = Math.min(tiers - 1, Math.floor(tierFloat));
    const tierLocal = tierFloat - tierIdx; // 0 at bottom tip of bough, 1 near trunk attachment

    const theta = rand() * Math.PI * 2;
    const branchLobes = 7 + (tierIdx % 3);
    const scallop = 0.88 + 0.14 * Math.cos(theta * branchLobes + tierIdx * 1.1);

    const coneProfile = Math.pow(1 - u, 0.86) * 3.85;
    const tierSkirt = 1.08 - 0.34 * tierLocal;
    const maxR = Math.max(0.12, coneProfile * tierSkirt * scallop);

    // Concentrate more needles toward outer glowing bough tips while keeping inner volume lush
    const radialShell = 0.32 + 0.68 * Math.pow(rand(), 0.45);
    const r = maxR * radialShell;

    // Gentle natural downward droop at branch tips
    const droop = -0.22 * Math.pow(radialShell, 1.8) * (1 - u * 0.6);
    const y = yBottom + u * height + droop + (rand() - 0.5) * 0.15;

    positions[i * 3] = Math.cos(theta) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(theta) * r;
    roles[i] = (radialShell > 0.86 ? 0.55 : 0.15) + rand() * 0.15;
  }

  // 2. Double-helix glowing champagne & rose fairy-light ribbons wrapping the tree
  for (let i = foliageEnd; i < ribbonEnd; i++) {
    const t = (i - foliageEnd) / Math.max(1, ribbonEnd - foliageEnd);
    const strand = i % 2;
    const u = Math.pow(t, 0.92);
    const turns = 6.5;
    const angle = u * Math.PI * 2 * turns + strand * Math.PI + (rand() - 0.5) * 0.14;
    const baseR = Math.pow(1 - u, 0.85) * 3.92 + 0.12;
    const spread = (rand() - 0.5) * 0.18;
    const r = Math.max(0.08, baseR + spread);
    const y = yBottom + 0.12 + u * (height - 0.18) + (rand() - 0.5) * 0.12;

    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(angle) * r;
    roles[i] = 0.8 + (strand === 0 ? 0.0 : 0.08);
  }

  // 3. Four concentric golden astral stardust rings on the crystal floor (y = -4.48)
  const ringRadii = [4.45, 5.6, 6.8, 8.05];
  for (let i = ribbonEnd; i < count; i++) {
    const ringIdx = i % ringRadii.length;
    const rBase = ringRadii[ringIdx];
    const angle = rand() * Math.PI * 2;
    const rJitter = (rand() - 0.5) * 0.22;
    const r = rBase + rJitter;
    const y = -4.48 + (rand() - 0.5) * 0.05;

    positions[i * 3] = Math.cos(angle) * r;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(angle) * r;
    roles[i] = 0.95;
  }

  return { positions, roles };
}

/**
 * Generates an airy, cinematic spiral galaxy nebula around the viewer (hollow center so lens stays crisp).
 */
export function generateGalaxyPositions(count: number, seedOffset = 0): Float32Array {
  const rand = mulberry32(884812 + seedOffset);
  const out = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    const arm = i % 3;
    const u = rand();
    if (u < 0.68) {
      // Spiral galaxy disc arms tilted gracefully in 3D space
      const dist = 3.2 + Math.pow(rand(), 0.72) * 14.5;
      const swirl = dist * 0.46 + (arm * Math.PI * 2) / 3 + (rand() - 0.5) * 0.65;
      const lx = Math.cos(swirl) * dist;
      const lz = Math.sin(swirl) * dist;
      const ly = (rand() - 0.5) * (3.6 - Math.min(2.4, dist * 0.12));

      // Tilt galaxy plane by 24 deg for dramatic depth
      const tilt = 0.42;
      out[i * 3] = lx;
      out[i * 3 + 1] = ly * Math.cos(tilt) - lz * Math.sin(tilt) * 0.38;
      out[i * 3 + 2] = ly * Math.sin(tilt) + lz * Math.cos(tilt);
    } else {
      // Outer celestial stardust dome
      const phi = Math.acos(2 * rand() - 1);
      const theta = rand() * Math.PI * 2;
      const r = 7.5 + rand() * 11.5;
      out[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      out[i * 3 + 1] = r * Math.cos(phi) * 0.75;
      out[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
  }

  return out;
}

/**
 * Generates a romantic 3D volumetric Heart crowned with planetary stardust rings.
 */
export function generateHeartPositions(count: number, seedOffset = 0): Float32Array {
  const rand = mulberry32(5201314 + seedOffset);
  const out = new Float32Array(count * 3);
  const heartLimit = Math.floor(count * 0.76);

  for (let i = 0; i < heartLimit; i++) {
    const t = rand() * Math.PI * 2;
    // Parametric heart curve with volumetric 3D pillowed depth
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy =
      13 * Math.cos(t) -
      5 * Math.cos(2 * t) -
      2 * Math.cos(3 * t) -
      Math.cos(4 * t);

    // Fill both shell and lush glowing interior
    const fill = Math.pow(rand(), 0.36);
    const scale = 0.255;
    const x = hx * scale * fill;
    const y = (hy * scale * fill) + 0.55;

    // Smooth pillow thickness greatest near heart lobes, tapering toward edges
    const edgeFactor = Math.sqrt(Math.max(0.02, 1 - fill * fill * 0.82));
    const zSide = rand() < 0.5 ? -1 : 1;
    const z = zSide * edgeFactor * 1.65 * Math.pow(rand(), 0.45) + (rand() - 0.5) * 0.22;

    out[i * 3] = x;
    out[i * 3 + 1] = y;
    out[i * 3 + 2] = z;
  }

  // Tilted planetary crown rings embracing the heart
  for (let i = heartLimit; i < count; i++) {
    const angle = rand() * Math.PI * 2;
    const band = i % 2 === 0 ? 5.8 : 7.1;
    const r = band + (rand() - 0.5) * 0.42;
    const lx = Math.cos(angle) * r;
    const lz = Math.sin(angle) * r;
    const ly = (rand() - 0.5) * 0.16;

    const pitch = 0.38;
    const roll = -0.24;
    const y1 = ly * Math.cos(pitch) - lz * Math.sin(pitch);
    const z1 = ly * Math.sin(pitch) + lz * Math.cos(pitch);
    const x2 = lx * Math.cos(roll) - y1 * Math.sin(roll);
    const y2 = lx * Math.sin(roll) + y1 * Math.cos(roll);

    out[i * 3] = x2;
    out[i * 3 + 1] = y2 - 0.35;
    out[i * 3 + 2] = z1;
  }

  return out;
}

/**
 * Splits custom blessing text cleanly into 1 or 2 balanced lines for 3D particle sculpture.
 */
function splitBlessingLines(raw: string): string[] {
  const cleaned = raw.trim() || '晶晶 圣诞快乐';
  if (cleaned.includes('\n')) {
    return cleaned
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 2);
  }
  const spaceParts = cleaned.split(/\s+/).filter(Boolean);
  if (spaceParts.length >= 2) {
    const mid = Math.ceil(spaceParts.length / 2);
    return [spaceParts.slice(0, mid).join(' '), spaceParts.slice(mid).join(' ')];
  }
  // Long Chinese or continuous string: split gently into 2 balanced rows if > 5 chars
  const chars = Array.from(cleaned);
  if (chars.length > 5) {
    const half = Math.ceil(chars.length / 2);
    return [chars.slice(0, half).join(''), chars.slice(half).join('')];
  }
  return [cleaned];
}

/**
 * Rasterizes Chinese & English blessing text at high resolution and maps it into crisp 3D extruded diamond coordinates.
 */
export function generateText3DPositions(
  text: string,
  particleCount: number,
  ornamentCount: number
): {
  particlePositions: Float32Array;
  ornamentPositions: Float32Array;
} {
  const rand = mulberry32(991225);
  const lines = splitBlessingLines(text);

  const canvas = document.createElement('canvas');
  const W = 1280;
  const H = 640;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const hasCJK = /[\u4e00-\u9fff]/.test(text);
  const maxLineChars = Math.max(...lines.map((l) => Array.from(l).length));

  let fontSize = lines.length === 1 ? 210 : 168;
  if (hasCJK) {
    fontSize = lines.length === 1 ? Math.min(220, Math.floor(1040 / Math.max(2, maxLineChars))) : Math.min(182, Math.floor(1040 / Math.max(2, maxLineChars)));
  } else {
    fontSize = lines.length === 1 ? Math.min(185, Math.floor(1650 / Math.max(4, maxLineChars))) : Math.min(154, Math.floor(1680 / Math.max(4, maxLineChars)));
  }
  fontSize = Math.max(76, fontSize);

  const fontStack = hasCJK
    ? `700 ${fontSize}px "PingFang SC", "Songti SC", "Hiragino Sans GB", "Microsoft YaHei", serif`
    : `700 ${fontSize}px "Georgia", "Didot", "Times New Roman", serif`;
  ctx.font = fontStack;

  if (lines.length === 1) {
    ctx.fillText(lines[0], W / 2, H / 2);
  } else {
    const gap = fontSize * 0.64;
    ctx.fillText(lines[0], W / 2, H / 2 - gap);
    ctx.fillText(lines[1], W / 2, H / 2 + gap);
  }

  const img = ctx.getImageData(0, 0, W, H).data;
  const litPixels: Array<{ x: number; y: number; edge: boolean }> = [];
  let minX = W;
  let maxX = 0;
  let minY = H;
  let maxY = 0;

  const step = 2;
  for (let y = step; y < H - step; y += step) {
    for (let x = step; x < W - step; x += step) {
      const a = img[(y * W + x) * 4];
      if (a > 128) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        const left = img[(y * W + (x - step)) * 4] > 128;
        const right = img[(y * W + (x + step)) * 4] > 128;
        const up = img[((y - step) * W + x) * 4] > 128;
        const down = img[((y + step) * W + x) * 4] > 128;
        const edge = !(left && right && up && down);
        litPixels.push({ x, y, edge });
      }
    }
  }

  if (litPixels.length < 20) {
    return {
      particlePositions: generateTreeParticlePositions(particleCount).positions,
      ornamentPositions: generateGalaxyPositions(ornamentCount, 7),
    };
  }

  const spanX = Math.max(120, maxX - minX);
  const spanY = Math.max(80, maxY - minY);
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;

  // Fit neatly inside camera frustum on both desktop wide and mobile portrait screens
  const worldScale = Math.min(11.6 / spanX, 6.2 / spanY);

  const particlePositions = new Float32Array(particleCount * 3);
  const activeTextCount = Math.floor(particleCount * 0.88);

  for (let i = 0; i < activeTextCount; i++) {
    const p = litPixels[Math.floor(rand() * litPixels.length)];
    const jitterX = (rand() - 0.5) * step * 0.95;
    const jitterY = (rand() - 0.5) * step * 0.95;
    const wx = (p.x + jitterX - cx) * worldScale;
    const wy = -(p.y + jitterY - cy) * worldScale + 0.35;
    // Extrude 3D beveled jewel thickness so orbiting slightly shows real 3D sculptural relief!
    const thickness = p.edge ? 0.48 : 0.32;
    const wz = (rand() - 0.5) * thickness;

    particlePositions[i * 3] = wx;
    particlePositions[i * 3 + 1] = wy;
    particlePositions[i * 3 + 2] = wz;
  }

  // Gentle surrounding ambient stardust frame for remaining 12% particles
  for (let i = activeTextCount; i < particleCount; i++) {
    const angle = rand() * Math.PI * 2;
    const rx = 7.4 + rand() * 4.5;
    const ry = 4.2 + rand() * 3.4;
    particlePositions[i * 3] = Math.cos(angle) * rx + (rand() - 0.5) * 1.5;
    particlePositions[i * 3 + 1] = Math.sin(angle) * ry + 0.35;
    particlePositions[i * 3 + 2] = -1.2 - rand() * 3.5;
  }

  // Ornaments embed along the 3D lettering strokes like inlaid rubies & champagne pearls
  const ornamentPositions = new Float32Array(ornamentCount * 3);
  for (let i = 0; i < ornamentCount; i++) {
    const p = litPixels[(i * 97 + Math.floor(rand() * 29)) % litPixels.length];
    const wx = (p.x - cx) * worldScale + (rand() - 0.5) * 0.06;
    const wy = -(p.y - cy) * worldScale + 0.35 + (rand() - 0.5) * 0.06;
    const wz = (rand() - 0.5) * 0.24;
    ornamentPositions[i * 3] = wx;
    ornamentPositions[i * 3 + 1] = wy;
    ornamentPositions[i * 3 + 2] = wz;
  }

  return { particlePositions, ornamentPositions };
}

export interface OrnamentSlot {
  treePos: [number, number, number];
  galaxyPos: [number, number, number];
  heartPos: [number, number, number];
  kind: 0 | 1 | 2 | 3 | 4; // 0 gold sphere, 1 jewel bauble, 2 crystal diamond, 3 golden bell/ring, 4 gift micro-cube
  baseScale: number;
  phase: number;
}

export function generateOrnamentSlots(totalCount: number): OrnamentSlot[] {
  const rand = mulberry32(771225);
  const galaxyBuf = generateGalaxyPositions(totalCount, 33);
  const heartBuf = generateHeartPositions(totalCount, 66);

  const slots: OrnamentSlot[] = [];
  const yBottom = -4.15;
  const yTop = 4.15;
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < totalCount; i++) {
    // Even Fibonacci cone distribution so ornaments sit right on outer bough tips without clumping
    const t = i / totalCount;
    const u = 1 - Math.sqrt(1 - t * 0.97);
    const y = yBottom + u * (yTop - yBottom) + (rand() - 0.5) * 0.14;
    const tiers = 9;
    const tierLocal = (u * tiers) % 1;
    const tierSkirt = 1.07 - 0.25 * tierLocal;
    const coneR = Math.pow(1 - u, 0.85) * 3.84 * tierSkirt;
    const theta = i * goldenAngle * 1.7 + (rand() - 0.5) * 0.22;
    const r = Math.max(0.16, coneR * (0.93 + 0.11 * rand()));

    const roll = rand();
    let kind: 0 | 1 | 2 | 3 | 4 = 0;
    if (roll < 0.36) kind = 0; // Champagne gold mirror bauble
    else if (roll < 0.64) kind = 1; // Ruby / Rose velvet physical bauble
    else if (roll < 0.82) kind = 2; // Swarovski crystal octahedron gem
    else if (roll < 0.92) kind = 3; // Golden ring / bell charm
    else kind = 4; // Mini satin gift charm

    const sizeTaper = 1 - u * 0.32;
    const baseScale = (0.145 + rand() * 0.105) * sizeTaper;

    slots.push({
      treePos: [Math.cos(theta) * r, y, Math.sin(theta) * r],
      galaxyPos: [galaxyBuf[i * 3], galaxyBuf[i * 3 + 1], galaxyBuf[i * 3 + 2]],
      heartPos: [heartBuf[i * 3], heartBuf[i * 3 + 1], heartBuf[i * 3 + 2]],
      kind,
      baseScale,
      phase: rand() * Math.PI * 2,
    });
  }

  return slots;
}
