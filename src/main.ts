import './styles.css';
import { CoutureChristmasScene } from './christmasScene';
import { MusicBoxAudioEngine } from './audioEngine';
import { exportCommemorativePoster } from './posterExport';
import { AirGestureController } from './handGesture';
import type { FormationMode } from './formations';
import type { PolaroidEntry } from './polaroidArt';

const canvas = document.getElementById('webgl-canvas') as HTMLCanvasElement;
const introVeil = document.getElementById('intro-veil')!;
const orbitHint = document.getElementById('orbit-hint')!;
const toastBanner = document.getElementById('toast-banner')!;

const themeSubtitle = document.getElementById('theme-subtitle')!;
const themeBtnText = document.getElementById('theme-btn-text')!;

const btnMusic = document.getElementById('btn-music')!;
const musicLabel = document.getElementById('music-label')!;
const btnSong = document.getElementById('btn-song')!;
const songLabel = document.getElementById('song-label')!;
const btnGesture = document.getElementById('btn-gesture')!;
const btnClean = document.getElementById('btn-clean')!;
const btnExitClean = document.getElementById('btn-exit-clean')!;
const cleanWatermark = document.getElementById('clean-watermark')!;
const controlDock = document.getElementById('control-dock')!;

const textDrawer = document.getElementById('text-drawer')!;
const textForm = document.getElementById('text-form') as HTMLFormElement;
const customTextInput = document.getElementById('custom-text-input') as HTMLInputElement;
const chipBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.chip-btn'));
const modeTabs = Array.from(document.querySelectorAll<HTMLButtonElement>('.mode-tab'));

const btnGift = document.getElementById('btn-gift')!;
const btnFirework = document.getElementById('btn-firework')!;
const btnTheme = document.getElementById('btn-theme')!;
const btnUpload = document.getElementById('btn-upload')!;
const btnPoster = document.getElementById('btn-poster')!;

const photoFileInput = document.getElementById('photo-file-input') as HTMLInputElement;
const singlePhotoInput = document.getElementById('single-photo-input') as HTMLInputElement;

const photoModal = document.getElementById('photo-modal')!;
const closePhotoModal = document.getElementById('close-photo-modal')!;
const polaroidPreviewImg = document.getElementById('polaroid-preview-img') as HTMLImageElement;
const polaroidCaption = document.getElementById('polaroid-caption')!;
const replaceSinglePhoto = document.getElementById('replace-single-photo')!;

const giftModal = document.getElementById('gift-modal')!;
const closeGiftModal = document.getElementById('close-gift-modal')!;
const cardFireworkBtn = document.getElementById('card-firework-btn')!;

const gesturePanel = document.getElementById('gesture-panel')!;
const gestureVideo = document.getElementById('gesture-video') as HTMLVideoElement;
const gestureCanvas = document.getElementById('gesture-canvas') as HTMLCanvasElement;
const gestureBadge = document.getElementById('gesture-badge')!;

const audio = new MusicBoxAudioEngine();
let activePolaroidIndex = 0;
let toastTimer: number | null = null;

function showToast(msg: string): void {
  toastBanner.textContent = msg;
  toastBanner.classList.add('is-visible');
  if (toastTimer !== null) clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastBanner.classList.remove('is-visible');
  }, 2300);
}

function openPolaroidModal(entry: PolaroidEntry): void {
  activePolaroidIndex = entry.index;
  polaroidPreviewImg.src = entry.dataUrl;
  polaroidCaption.textContent = entry.caption;
  photoModal.classList.remove('is-hidden');
  audio.playMagicChime();
}

function openGiftCardModal(): void {
  giftModal.classList.remove('is-hidden');
  scene.launchCelebrationFireworks();
  audio.playMagicChime();
}

const scene = new CoutureChristmasScene(canvas, {
  onPolaroidSelect: (entry) => openPolaroidModal(entry),
  onHeroGiftClick: () => openGiftCardModal(),
  onFirstInteract: () => {
    orbitHint.classList.add('is-hidden');
    void audio.unlockAndStart();
  },
});

function selectModeUI(mode: FormationMode): void {
  modeTabs.forEach((tab) => {
    const active = tab.dataset.mode === mode;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  textDrawer.classList.toggle('is-hidden', mode !== 'text');
  scene.setFormation(mode);
  audio.playMagicChime();
}

// Unlock WebAudio gently on first user click/touch anywhere
const unlockOnce = () => {
  void audio.unlockAndStart();
  window.removeEventListener('pointerdown', unlockOnce);
};
window.addEventListener('pointerdown', unlockOnce, { passive: true });

// Mode tabs
modeTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    const mode = tab.dataset.mode as FormationMode;
    selectModeUI(mode);
    const labelMap: Record<FormationMode, string> = {
      tree: '✦ 已归聚璀璨圣诞圣树',
      galaxy: '✦ 已化作漫天星河 · 可轻点漂浮相框',
      text: `✦ 星钻凝结 · ${scene.currentBlessingText}`,
      heart: '✦ 晶晶专属 · 星愿心冠',
    };
    showToast(labelMap[mode]);
  });
});

// Blessing preset chips & custom form
chipBtns.forEach((chip) => {
  chip.addEventListener('click', () => {
    const text = chip.dataset.preset || '晶晶 圣诞快乐';
    customTextInput.value = text;
    chipBtns.forEach((c) => c.classList.toggle('is-selected', c === chip));
    scene.updateCustomBlessingText(text);
    selectModeUI('text');
    showToast(`✦ 已凝结「${text}」`);
  });
});

textForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const val = customTextInput.value.trim() || '晶晶 圣诞快乐';
  chipBtns.forEach((c) => c.classList.toggle('is-selected', c.dataset.preset === val));
  scene.updateCustomBlessingText(val);
  selectModeUI('text');
  customTextInput.blur();
  showToast(`✦ 星钻已化作「${val}」`);
});

// Top audio & clean view actions
btnMusic.addEventListener('click', () => {
  const on = audio.toggle();
  btnMusic.classList.toggle('is-active', on);
  musicLabel.textContent = on ? '八音盒' : '静音';
  showToast(on ? `♪ 正在奏响《${audio.currentSongTitle}》` : '已暂停八音盒乐章');
});

btnSong.addEventListener('click', () => {
  const nextTitle = audio.nextSong();
  songLabel.textContent = nextTitle;
  btnMusic.classList.add('is-active');
  musicLabel.textContent = '八音盒';
  showToast(`♪ 切换八音盒曲目：《${nextTitle}》`);
});

const toggleCleanView = (enterClean: boolean) => {
  controlDock.classList.toggle('is-hidden', enterClean);
  cleanWatermark.classList.toggle('is-hidden', !enterClean);
  btnClean.classList.toggle('is-active', enterClean);
  orbitHint.classList.add('is-hidden');
};

btnClean.addEventListener('click', () => {
  const isNowClean = !controlDock.classList.contains('is-hidden');
  toggleCleanView(isNowClean);
});

btnExitClean.addEventListener('click', () => toggleCleanView(false));

// 5 Couture Magic Actions
btnGift.addEventListener('click', () => openGiftCardModal());

btnFirework.addEventListener('click', () => {
  scene.launchCelebrationFireworks();
  audio.playFireworkSparkle();
  showToast('🎆 为晶晶绽放冬夜许愿烟花');
});

btnTheme.addEventListener('click', () => {
  const next = scene.cycleTheme();
  themeSubtitle.textContent = next.subtitle;
  themeBtnText.textContent = next.name;
  audio.playMagicChime();
  showToast(`✦ 高定主题已切换：${next.name} · ${next.subtitle}`);
});

btnUpload.addEventListener('click', () => {
  photoFileInput.click();
});

photoFileInput.addEventListener('change', async () => {
  if (!photoFileInput.files || photoFileInput.files.length === 0) return;
  const count = await scene.mountUserPhotos(photoFileInput.files);
  photoFileInput.value = '';
  if (count > 0) {
    audio.playMagicChime();
    showToast(`📷 已将 ${count} 张珍贵照片挂上圣诞树相框`);
  }
});

replaceSinglePhoto.addEventListener('click', () => {
  singlePhotoInput.click();
});

singlePhotoInput.addEventListener('change', async () => {
  if (!singlePhotoInput.files || singlePhotoInput.files.length === 0) return;
  const count = await scene.mountUserPhotos(singlePhotoInput.files, activePolaroidIndex);
  singlePhotoInput.value = '';
  if (count > 0) {
    const updated = scene.polaroidEntries[activePolaroidIndex];
    polaroidPreviewImg.src = updated.dataUrl;
    polaroidCaption.textContent = updated.caption;
    showToast('✦ 已更新这枚记忆相框');
  }
});

btnPoster.addEventListener('click', () => {
  scene.launchCelebrationFireworks();
  window.setTimeout(() => {
    scene.renderImmediateForCapture();
    exportCommemorativePoster(
      canvas,
      scene.currentTheme.subtitle,
      scene.currentBlessingText
    );
    showToast('🖼 已生成晶晶专属烫金纪念海报');
  }, 320);
});

// Modal close wiring
closePhotoModal.addEventListener('click', () => photoModal.classList.add('is-hidden'));
photoModal.addEventListener('click', (e) => {
  if (e.target === photoModal) photoModal.classList.add('is-hidden');
});

closeGiftModal.addEventListener('click', () => giftModal.classList.add('is-hidden'));
giftModal.addEventListener('click', (e) => {
  if (e.target === giftModal) giftModal.classList.add('is-hidden');
});

cardFireworkBtn.addEventListener('click', () => {
  giftModal.classList.add('is-hidden');
  scene.launchCelebrationFireworks();
  audio.playFireworkSparkle();
  showToast('✦ 烟花向星辰 · 愿晶晶所愿皆成真');
});

// Optional Air Gesture Controller (100% local WASM + task model)
const gestureCtrl = new AirGestureController(gestureVideo, gestureCanvas, {
  onStatus: (label) => {
    gestureBadge.textContent = label;
  },
  onHandSteer: (nx, ny) => {
    scene.setHandSteering(nx, ny);
  },
  onGesture: (ev) => {
    if (ev.type === 'palm') {
      selectModeUI('galaxy');
      showToast('🖐 隔空手势：漫天星河散落');
    } else if (ev.type === 'fist') {
      selectModeUI('tree');
      showToast('✊ 隔空手势：归聚璀璨圣诞树');
    } else if (ev.type === 'peace') {
      scene.updateCustomBlessingText('晶晶 圣诞快乐');
      selectModeUI('text');
      showToast('✌️ 隔空手势：晶晶专属星钻字阵');
    } else if (ev.type === 'pinch') {
      scene.launchCelebrationFireworks();
      audio.playFireworkSparkle();
      showToast('👌 隔空手势：点亮冬夜许愿烟花');
    }
  },
});

btnGesture.addEventListener('click', async () => {
  if (gestureCtrl.isActive) {
    gestureCtrl.stop();
    scene.clearHandSteering();
    btnGesture.classList.remove('is-active');
    gesturePanel.classList.add('is-hidden');
    showToast('已关闭隔空手势');
  } else {
    gesturePanel.classList.remove('is-hidden');
    const ok = await gestureCtrl.start();
    btnGesture.classList.toggle('is-active', ok);
    if (ok) {
      showToast('✋ 隔空手势已开启：张掌星河 · 握拳圣树 · 比耶字阵');
    } else {
      window.setTimeout(() => gesturePanel.classList.add('is-hidden'), 1400);
      showToast('未能开启摄像头，仍可用触屏/鼠标自由交互');
    }
  }
});

// Start main render loop & gently unveil after initial frames compile shaders
let frameCounter = 0;
function animate() {
  requestAnimationFrame(animate);
  const pulse = audio.getAndDecayPulse(1 / 60);
  scene.setMusicPulse(pulse);
  scene.tick();

  frameCounter++;
  if (frameCounter === 4) {
    introVeil.classList.add('is-faded');
    // Greet Jingjing with a gentle opening firework flourish!
    window.setTimeout(() => {
      scene.launchCelebrationFireworks();
    }, 550);
    window.setTimeout(() => {
      orbitHint.classList.add('is-hidden');
    }, 5200);
  }
}

animate();
