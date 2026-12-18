export function exportCommemorativePoster(
  webglCanvas: HTMLCanvasElement,
  subtitleText: string,
  customBlessing: string
): void {
  const srcW = webglCanvas.width;
  const srcH = webglCanvas.height;

  const poster = document.createElement('canvas');
  poster.width = srcW;
  poster.height = srcH;
  const ctx = poster.getContext('2d')!;

  // 1. Deep midnight velvet backdrop + live WebGL 3D bloom frame
  const bg = ctx.createRadialGradient(
    srcW * 0.5,
    srcH * 0.42,
    srcW * 0.05,
    srcW * 0.5,
    srcH * 0.5,
    Math.max(srcW, srcH) * 0.75
  );
  bg.addColorStop(0, '#0d1b3d');
  bg.addColorStop(0.58, '#050a1a');
  bg.addColorStop(1, '#02040c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, srcW, srcH);

  ctx.drawImage(webglCanvas, 0, 0, srcW, srcH);

  // 2. Editorial gold-foil double hairline frame
  const pad = Math.round(Math.min(srcW, srcH) * 0.032);
  ctx.strokeStyle = 'rgba(243, 212, 152, 0.52)';
  ctx.lineWidth = Math.max(1.5, Math.min(srcW, srcH) * 0.0022);
  ctx.strokeRect(pad, pad, srcW - pad * 2, srcH - pad * 2);

  const innerPad = pad + Math.round(Math.min(srcW, srcH) * 0.009);
  ctx.strokeStyle = 'rgba(243, 212, 152, 0.22)';
  ctx.lineWidth = 1;
  ctx.strokeRect(innerPad, innerPad, srcW - innerPad * 2, srcH - innerPad * 2);

  // 3. Top sculpted champagne-gold title & Jingjing signature crest
  const titleSize = Math.round(Math.min(srcW * 0.056, srcH * 0.052));
  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = 'rgba(235, 188, 104, 0.48)';
  ctx.shadowBlur = 22;
  const goldGrad = ctx.createLinearGradient(0, pad * 1.4, 0, pad * 1.4 + titleSize * 1.3);
  goldGrad.addColorStop(0, '#fffaf0');
  goldGrad.addColorStop(0.5, '#efd093');
  goldGrad.addColorStop(1, '#c99848');
  ctx.fillStyle = goldGrad;
  ctx.font = `400 ${titleSize}px "Didot", "Bodoni 72", "Times New Roman", Georgia, serif`;
  ctx.fillText('M E R R Y   C H R I S T M A S', srcW * 0.5, pad * 1.9 + titleSize * 0.85);
  ctx.restore();

  const subSize = Math.max(16, Math.round(titleSize * 0.36));
  ctx.fillStyle = '#fbeed5';
  ctx.font = `500 ${subSize}px "Songti SC", "STZhongsong", Georgia, serif`;
  ctx.fillText(
    `✦  晶 晶 专 属  ·  ${subtitleText}  ✦`,
    srcW * 0.5,
    pad * 1.9 + titleSize * 1.55
  );

  // 4. Bottom gold-foil commemorative seal
  const footY = srcH - pad * 1.55;
  const noteSize = Math.max(14, Math.round(subSize * 0.86));
  ctx.fillStyle = 'rgba(252, 238, 210, 0.86)';
  ctx.font = `400 ${noteSize}px "Songti SC", "STZhongsong", Georgia, serif`;
  ctx.fillText(
    `${customBlessing || '愿晶晶岁岁常欢愉 · 年年皆胜意'}   |   FOR JINGJING · WINTER EDITION`,
    srcW * 0.5,
    footY
  );

  const link = document.createElement('a');
  link.download = `晶晶专属_璀璨星愿圣诞树_${Date.now()}.png`;
  link.href = poster.toDataURL('image/png');
  link.click();
}
