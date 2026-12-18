import * as THREE from 'three';

export interface PolaroidEntry {
  index: number;
  caption: string;
  dataUrl: string;
  texture: THREE.CanvasTexture;
}

const DEFAULT_CARDS: Array<{
  caption: string;
  title: string;
  sub: string;
  bgA: string;
  bgB: string;
  accent: string;
  motif: 'tree' | 'star' | 'crown' | 'aurora' | 'gift' | 'moon' | 'snow' | 'heart' | 'bell' | 'firework';
}> = [
  {
    caption: '致晶晶 · 愿今夜万千星辰皆为你闪烁',
    title: '晶晶专属',
    sub: 'MERRY CHRISTMAS',
    bgA: '#142246',
    bgB: '#080e22',
    accent: '#f5d491',
    motif: 'crown',
  },
  {
    caption: '愿晶晶岁岁常欢愉 · 年年皆胜意',
    title: '岁岁欢愉',
    sub: 'FOR JINGJING',
    bgA: '#2f162c',
    bgB: '#100818',
    accent: '#f5adc0',
    motif: 'heart',
  },
  {
    caption: '冬日有暖阳 · 眼底有星河',
    title: '星河长明',
    sub: 'WINTER WISHES',
    bgA: '#0e2d38',
    bgB: '#06131c',
    accent: '#95ebe3',
    motif: 'aurora',
  },
  {
    caption: '平安喜乐 · 好运与浪漫如期而至',
    title: '平安喜乐',
    sub: 'PEACE & JOY',
    bgA: '#2c1720',
    bgB: '#12080d',
    accent: '#f3cb83',
    motif: 'tree',
  },
  {
    caption: '把一整年的温柔与惊喜都挂满枝头',
    title: '万事胜意',
    sub: 'GOLDEN NIGHT',
    bgA: '#1e1b3a',
    bgB: '#0a091b',
    accent: '#f6d89e',
    motif: 'gift',
  },
  {
    caption: '愿所有美好都在新岁奔向晶晶',
    title: '新岁序开',
    sub: 'BRIGHT FUTURE',
    bgA: '#281d18',
    bgB: '#0f0a08',
    accent: '#f4be74',
    motif: 'star',
  },
  {
    caption: '初雪落肩头 · 钟声敲响冬夜童话',
    title: '冬夜童话',
    sub: 'SNOWY MELODY',
    bgA: '#162844',
    bgB: '#070f20',
    accent: '#dceeff',
    motif: 'snow',
  },
  {
    caption: '月色与雪色之间 · 你是第三种绝色',
    title: '月华如练',
    sub: 'MOONLIT GRACE',
    bgA: '#231938',
    bgB: '#0b0818',
    accent: '#f3cfe0',
    motif: 'moon',
  },
  {
    caption: '八音盒叮咚作响 · 每一拍都是祝福',
    title: '铃音颂歌',
    sub: 'SWEET CAROLS',
    bgA: '#152d26',
    bgB: '#071410',
    accent: '#f2cf88',
    motif: 'bell',
  },
  {
    caption: '烟花向星辰 · 所愿皆成真',
    title: '所愿皆成',
    sub: 'STARLIGHT BLOOM',
    bgA: '#2a1632',
    bgB: '#0c0716',
    accent: '#f7c59f',
    motif: 'firework',
  },
];

function drawMotif(
  ctx: CanvasRenderingContext2D,
  motif: string,
  cx: number,
  cy: number,
  accent: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 18;

  if (motif === 'crown') {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-68, 34);
    ctx.lineTo(-52, -26);
    ctx.lineTo(-22, 8);
    ctx.lineTo(0, -44);
    ctx.lineTo(22, 8);
    ctx.lineTo(52, -26);
    ctx.lineTo(68, 34);
    ctx.closePath();
    ctx.stroke();
    [-52, 0, 52].forEach((x, idx) => {
      ctx.beginPath();
      ctx.arc(x, idx === 1 ? -52 : -34, 5, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (motif === 'heart') {
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let t = 0; t <= Math.PI * 2; t += 0.04) {
      const x = 3.6 * 16 * Math.pow(Math.sin(t), 3);
      const y = -3.6 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  } else if (motif === 'tree') {
    ctx.lineWidth = 2.6;
    for (let tier = 0; tier < 3; tier++) {
      const yTop = -58 + tier * 28;
      const w = 34 + tier * 22;
      ctx.beginPath();
      ctx.moveTo(0, yTop);
      ctx.lineTo(-w, yTop + 42);
      ctx.lineTo(w, yTop + 42);
      ctx.closePath();
      ctx.stroke();
    }
  } else if (motif === 'moon') {
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0.35, Math.PI * 1.85);
    ctx.arc(18, -10, 40, Math.PI * 1.82, 0.38, true);
    ctx.closePath();
    ctx.fill();
  } else if (motif === 'snow') {
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -56);
      ctx.moveTo(0, -34);
      ctx.lineTo(-14, -46);
      ctx.moveTo(0, -34);
      ctx.lineTo(14, -46);
      ctx.stroke();
      ctx.restore();
    }
  } else if (motif === 'gift') {
    ctx.lineWidth = 2.8;
    ctx.strokeRect(-42, -22, 84, 68);
    ctx.strokeRect(-48, -36, 96, 14);
    ctx.beginPath();
    ctx.moveTo(0, -36);
    ctx.lineTo(0, 46);
    ctx.moveTo(-42, 10);
    ctx.lineTo(42, 10);
    ctx.ellipse(-16, -46, 16, 9, -0.4, 0, Math.PI * 2);
    ctx.ellipse(16, -46, 16, 9, 0.4, 0, Math.PI * 2);
    ctx.stroke();
  } else if (motif === 'aurora') {
    ctx.lineWidth = 3;
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.moveTo(-70, k * 14);
      ctx.bezierCurveTo(-24, k * 14 - 36, 24, k * 14 + 36, 70, k * 14 - 8);
      ctx.stroke();
    }
  } else {
    // 8-point star / firework / bell sparkle
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? (i % 4 === 0 ? 58 : 38) : 11;
      const a = (i * Math.PI) / 8;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

export function createDefaultPolaroidEntries(): PolaroidEntry[] {
  return DEFAULT_CARDS.map((card, index) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 600;
    const ctx = canvas.getContext('2d')!;

    // Warm champagne-ivory Polaroid paper frame (calibrated below bloom threshold so artwork stays razor-sharp!)
    const paperGrad = ctx.createLinearGradient(0, 0, 512, 600);
    paperGrad.addColorStop(0, '#eadbc0');
    paperGrad.addColorStop(1, '#d8c29d');
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, 512, 600);

    // Subtle gold foil outer border
    ctx.strokeStyle = '#d7b06a';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 492, 580);

    // Inner artwork window
    const ix = 34;
    const iy = 34;
    const iw = 444;
    const ih = 436;
    const bgGrad = ctx.createRadialGradient(256, 210, 20, 256, 250, 310);
    bgGrad.addColorStop(0, card.bgA);
    bgGrad.addColorStop(1, card.bgB);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(ix, iy, iw, ih);

    // Scattered stardust inside artwork
    for (let s = 0; s < 55; s++) {
      const sx = ix + ((s * 97 + index * 53) % iw);
      const sy = iy + ((s * 139 + index * 71) % ih);
      const sr = (s % 3) * 0.9 + 0.8;
      ctx.fillStyle = s % 4 === 0 ? card.accent : 'rgba(255,248,230,0.65)';
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gold hairline inner frame
    ctx.strokeStyle = 'rgba(245, 215, 158, 0.42)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ix + 14, iy + 14, iw - 28, ih - 28);

    // Center motif illustration
    drawMotif(ctx, card.motif, 256, 198, card.accent);

    // Artwork title & subtitle
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff7e6';
    ctx.font = '500 38px "Songti SC", "STZhongsong", Georgia, serif';
    ctx.fillText(card.title, 256, 356);

    ctx.fillStyle = card.accent;
    ctx.font = '400 15px "Didot", Georgia, serif';
    ctx.fillText(card.sub, 256, 392);

    // Polaroid bottom handwritten/serif signature strip
    ctx.fillStyle = '#473317';
    ctx.font = '500 22px "Songti SC", "STZhongsong", Georgia, serif';
    ctx.fillText('✦ 晶晶专属 · 冬日典藏 ✦', 256, 530);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.needsUpdate = true;

    return {
      index,
      caption: card.caption,
      dataUrl: canvas.toDataURL('image/jpeg', 0.9),
      texture,
    };
  });
}

export function applyImageToPolaroidEntry(
  entry: PolaroidEntry,
  img: HTMLImageElement,
  customCaption?: string
): void {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 600;
  const ctx = canvas.getContext('2d')!;

  const paperGrad = ctx.createLinearGradient(0, 0, 512, 600);
  paperGrad.addColorStop(0, '#fffaf0');
  paperGrad.addColorStop(1, '#f0dfc0');
  ctx.fillStyle = paperGrad;
  ctx.fillRect(0, 0, 512, 600);

  ctx.strokeStyle = '#d7b06a';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 580);

  const ix = 32;
  const iy = 32;
  const iw = 448;
  const ih = 442;

  // Center-crop image into square window
  const srcRatio = img.width / Math.max(1, img.height);
  const dstRatio = iw / ih;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;
  if (srcRatio > dstRatio) {
    sw = img.height * dstRatio;
    sx = (img.width - sw) * 0.5;
  } else {
    sh = img.width / dstRatio;
    sy = (img.height - sh) * 0.5;
  }

  ctx.save();
  ctx.beginPath();
  ctx.rect(ix, iy, iw, ih);
  ctx.clip();
  ctx.drawImage(img, sx, sy, sw, sh, ix, iy, iw, ih);
  ctx.restore();

  ctx.strokeStyle = 'rgba(215, 176, 106, 0.7)';
  ctx.lineWidth = 2;
  ctx.strokeRect(ix, iy, iw, ih);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#3e2b11';
  ctx.font = '500 22px "Songti SC", "STZhongsong", Georgia, serif';
  ctx.fillText(customCaption || '✦ 晶晶专属 · 美好定格 ✦', 256, 534);

  const newTex = new THREE.CanvasTexture(canvas);
  newTex.colorSpace = THREE.SRGBColorSpace;
  newTex.anisotropy = 4;
  newTex.needsUpdate = true;

  entry.texture.dispose();
  entry.texture = newTex;
  entry.dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  if (customCaption) {
    entry.caption = customCaption;
  }
}
