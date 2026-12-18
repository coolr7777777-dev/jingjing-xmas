import { FilesetResolver, HandLandmarker, type NormalizedLandmark } from '@mediapipe/tasks-vision';

export type AirGestureEvent =
  | { type: 'palm' }
  | { type: 'fist' }
  | { type: 'peace' }
  | { type: 'pinch' };

export interface AirGestureCallbacks {
  onGesture: (ev: AirGestureEvent) => void;
  onHandSteer: (normX: number, normY: number) => void;
  onStatus: (label: string) => void;
}

const HAND_CONNECTIONS: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
];

export class AirGestureController {
  private landmarker: HandLandmarker | null = null;
  private stream: MediaStream | null = null;
  private rafId: number | null = null;
  private active = false;
  private lastVideoTime = -1;
  private lastTriggered = '';
  private lastTriggerAt = 0;

  constructor(
    private videoEl: HTMLVideoElement,
    private canvasEl: HTMLCanvasElement,
    private callbacks: AirGestureCallbacks
  ) {}

  public get isActive(): boolean {
    return this.active;
  }

  public async start(): Promise<boolean> {
    if (this.active) return true;
    try {
      this.callbacks.onStatus('加载灵识模型…');
      if (!this.landmarker) {
        const vision = await FilesetResolver.forVisionTasks('./models/wasm');
        this.landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath: './models/hand_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numHands: 1,
          minHandDetectionConfidence: 0.55,
          minTrackingConfidence: 0.55,
        });
      }

      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 } },
        audio: false,
      });

      this.videoEl.srcObject = this.stream;
      await this.videoEl.play();
      this.active = true;
      this.callbacks.onStatus('抬手即可操控');
      this.loop();
      return true;
    } catch (err) {
      console.warn('Air gesture unavailable:', err);
      this.callbacks.onStatus('未获相机权限');
      this.stop();
      return false;
    }
  }

  public stop(): void {
    this.active = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    this.videoEl.srcObject = null;
  }

  private loop = (): void => {
    if (!this.active || !this.landmarker) return;

    const now = performance.now();
    if (this.videoEl.readyState >= 2 && this.videoEl.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.videoEl.currentTime;
      const result = this.landmarker.detectForVideo(this.videoEl, now);
      const ctx = this.canvasEl.getContext('2d')!;
      ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);

      if (result.landmarks && result.landmarks.length > 0) {
        const lm = result.landmarks[0];
        this.drawSkeleton(ctx, lm);
        // Palm center steering (mirrored X so moving hand right spins right naturally)
        const wrist = lm[0];
        const midMcp = lm[9];
        const cx = 1 - (wrist.x + midMcp.x) * 0.5;
        const cy = (wrist.y + midMcp.y) * 0.5;
        this.callbacks.onHandSteer((cx - 0.5) * 2, (cy - 0.5) * 2);

        const gesture = this.classify(lm);
        if (gesture) {
          const labelMap: Record<AirGestureEvent['type'], string> = {
            palm: '🖐 星河散落',
            fist: '✊ 归聚圣树',
            peace: '✌️ 晶晶字阵',
            pinch: '👌 绽放烟花',
          };
          this.callbacks.onStatus(labelMap[gesture]);
          if (
            (gesture !== this.lastTriggered && now - this.lastTriggerAt > 650) ||
            (gesture === 'pinch' && now - this.lastTriggerAt > 1100)
          ) {
            this.lastTriggered = gesture;
            this.lastTriggerAt = now;
            this.callbacks.onGesture({ type: gesture });
          }
        }
      } else {
        this.callbacks.onStatus('等待手势入镜…');
      }
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private drawSkeleton(ctx: CanvasRenderingContext2D, lm: NormalizedLandmark[]): void {
    const w = this.canvasEl.width;
    const h = this.canvasEl.height;
    ctx.strokeStyle = 'rgba(246, 216, 152, 0.85)';
    ctx.lineWidth = 2;
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.beginPath();
      ctx.moveTo(lm[a].x * w, lm[a].y * h);
      ctx.lineTo(lm[b].x * w, lm[b].y * h);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff5dc';
    for (const p of lm) {
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private classify(lm: NormalizedLandmark[]): AirGestureEvent['type'] | null {
    const dist = (a: NormalizedLandmark, b: NormalizedLandmark) =>
      Math.hypot(a.x - b.x, a.y - b.y);

    const palmScale = Math.max(0.05, dist(lm[0], lm[9]));
    const pinchDist = dist(lm[4], lm[8]) / palmScale;

    const indexUp = dist(lm[0], lm[8]) > dist(lm[0], lm[6]) * 1.18;
    const middleUp = dist(lm[0], lm[12]) > dist(lm[0], lm[10]) * 1.18;
    const ringUp = dist(lm[0], lm[16]) > dist(lm[0], lm[14]) * 1.16;
    const pinkyUp = dist(lm[0], lm[20]) > dist(lm[0], lm[18]) * 1.16;

    if (pinchDist < 0.34 && middleUp && ringUp) {
      return 'pinch';
    }
    if (indexUp && middleUp && ringUp && pinkyUp) {
      return 'palm';
    }
    if (!indexUp && !middleUp && !ringUp && !pinkyUp) {
      return 'fist';
    }
    if (indexUp && middleUp && !ringUp && !pinkyUp) {
      return 'peace';
    }
    return null;
  }
}
