/**
 * SoundController.js
 * Web Audio API 기반 사운드 합성 — 외부 파일 없음
 */
export class SoundController {
  constructor() {
    this._ctx = null;
    this._enabled = true;
  }

  /** 첫 사용자 인터랙션 후 AudioContext 초기화 (브라우저 정책) */
  init() {
    if (this._ctx) return;
    this._ctx = new (window.AudioContext || window.webkitAudioContext)();
  }

  /** 사운드 on/off 토글 */
  toggle() {
    this._enabled = !this._enabled;
    return this._enabled;
  }

  // ─── 탕! 타격음 ──────────────────────────────────────────────────────────────

  /**
   * 세로줄 등장 시 짧은 타격음
   * 삼각파 오실레이터 + 빠른 감쇠 (피치 드롭 포함)
   */
  playTang() {
    if (!this._enabled || !this._ctx) return;
    const ctx  = this._ctx;
    const now  = ctx.currentTime;

    // 주 음원
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(600, now);
    osc.frequency.exponentialRampToValueAtTime(80, now + 0.12);

    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.start(now);
    osc.stop(now + 0.18);

    // 짧은 노이즈 레이어 (타격감)
    this._playNoiseBurst(now, 0.08, 0.3);
  }

  /** 노이즈 버스트 헬퍼 */
  _playNoiseBurst(startTime, duration, volume) {
    const ctx    = this._ctx;
    const rate   = ctx.sampleRate;
    const frames = Math.floor(rate * duration);
    const buffer = ctx.createBuffer(1, frames, rate);
    const data   = buffer.getChannelData(0);

    for (let i = 0; i < frames; i++) {
      data[i] = (Math.random() * 2 - 1);
    }

    const src  = ctx.createBufferSource();
    const gain = ctx.createGain();
    const hpf  = ctx.createBiquadFilter();

    src.buffer = buffer;
    hpf.type   = 'highpass';
    hpf.frequency.value = 1200;

    src.connect(hpf);
    hpf.connect(gain);
    gain.connect(ctx.destination);

    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.start(startTime);
    src.stop(startTime + duration);
  }

  // ─── 팡파레 멜로디 ───────────────────────────────────────────────────────────

  /**
   * 피날레 승리 팡파레
   * C 장조 기반 상승 멜로디 + 화음 레이어
   */
  playFanfare() {
    if (!this._enabled || !this._ctx) return;
    const ctx = this._ctx;
    const now = ctx.currentTime;

    // 멜로디 음표: [주파수(Hz), 시작오프셋(s), 길이(s)]
    const notes = [
      [523.25, 0.00, 0.18],  // C5
      [659.25, 0.18, 0.18],  // E5
      [783.99, 0.36, 0.18],  // G5
      [1046.5, 0.54, 0.35],  // C6
      [1174.7, 0.89, 0.20],  // D6
      [1318.5, 1.09, 0.20],  // E6
      [1568.0, 1.29, 0.50],  // G6
    ];

    for (const [freq, offset, dur] of notes) {
      this._playTone(freq, now + offset, dur, 'square', 0.18);
    }

    // 화음 배경 (낮은 레이어)
    const chords = [
      [261.63, 329.63, 392.00], // C4, E4, G4
    ];
    for (const chord of chords) {
      for (const freq of chord) {
        this._playTone(freq, now + 0.54, 1.2, 'sine', 0.06);
      }
    }

    // 드럼 킥 (피날레 도입부)
    this._playKick(now);
    this._playKick(now + 0.36);
    this._playKick(now + 0.54);
  }

  /** 단순 사인/구형파 음표 재생 */
  _playTone(freq, startTime, duration, type = 'sine', volume = 0.15) {
    const ctx  = this._ctx;
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(volume, startTime + 0.02);
    gain.gain.setValueAtTime(volume, startTime + duration - 0.04);
    gain.gain.linearRampToValueAtTime(0.001, startTime + duration);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }

  /** 킥 드럼 사운드 */
  _playKick(startTime) {
    const ctx  = this._ctx;
    const osc  = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, startTime);
    osc.frequency.exponentialRampToValueAtTime(30, startTime + 0.1);

    gain.gain.setValueAtTime(0.7, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.15);

    osc.start(startTime);
    osc.stop(startTime + 0.15);
  }
}
