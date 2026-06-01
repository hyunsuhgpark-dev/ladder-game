/**
 * AnimationEngine.js
 * Canvas 기반 단계별 애니메이션 엔진
 *
 * Phase 1 — VERTICALS : 세로줄 0.5s 간격 순차 등장
 * Phase 2 — CHAOS     : 3초간 랜덤 가로줄 깜빡임
 * Phase 3 — SETTLE    : 2초간 최종 사다리 수렴
 * Phase 4 — TRACE     : 경로 추적 (3초)
 * Phase 5 — FINALE    : Confetti 파티클
 */

// 참가자별 고유 비비드 색상 팔레트
export const PLAYER_COLORS = [
  '#FF4D6D', '#FF9F1C', '#FFED4A', '#2EC4B6',
  '#3A86FF', '#8338EC', '#FB5607', '#06D6A0',
  '#F72585', '#4CC9F0', '#CAFFBF', '#FFADAD',
];

const EASING = {
  easeOutQuart: t => 1 - Math.pow(1 - t, 4),
  easeInOutCubic: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  linear: t => t,
};

export class AnimationEngine {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {import('./LadderLogic.js').LadderLogic} ladder
   * @param {import('./SoundController.js').SoundController} sound
   */
  constructor(canvas, ladder, sound) {
    this.canvas  = canvas;
    this.ctx     = canvas.getContext('2d');
    this.ladder  = ladder;
    this.sound   = sound;
    this.raf     = null;
    this.phase   = 'IDLE';

    // 레이아웃 계산
    this._layout = null;

    // Phase 2 — 카오스용 임시 상태
    this._chaosRungs    = [];
    this._chaosTargets  = [];
    this._chaosStart    = 0;

    // Phase 3 — 정착
    this._settleStart   = 0;

    // Phase 4 — 경로 추적
    this._traceStart    = 0;
    this._traceProgress = []; // 각 경로의 0~1 진행도

    // Phase 5 — Confetti
    this._confetti      = [];

    // 리플레이
    this._replayActive  = false;
    this._replayStart   = 0;

    // 외부 콜백
    this.onPhaseChange  = null; // (phase) => void
    this.onFinale       = null; // () => void
  }

  // ─── 공개 API ────────────────────────────────────────────────────────────────

  /** 애니메이션 전체 시작 */
  start() {
    this._calcLayout();
    this.phase = 'VERTICALS';
    this._runVerticals();
  }

  /** 캔버스 리사이즈 시 레이아웃 재계산 후 재드로우 */
  resize() {
    this._calcLayout();
    if (this.phase !== 'IDLE') this._drawCurrentFrame();
  }

  stop() {
    this._replayActive = false;
    cancelAnimationFrame(this.raf);
    this.phase = 'IDLE';
  }

  /** 피날레 완성 상태를 정적으로 그린다 */
  drawFinaleStatic() {
    cancelAnimationFrame(this.raf);
    this._calcLayout();
    this._clear();
    this._drawLadder(0.25);
    for (let i = 0; i < this.ladder.cols; i++) {
      this._drawPathProgress(i, 1);
    }
  }

  /**
   * 경로 추적을 천천히(5초) 무한 반복 재생
   * stopReplay() 호출 전까지 루프
   */
  startReplay() {
    cancelAnimationFrame(this.raf); // 진행 중인 피날레/기타 루프 취소
    this._replayActive = true;
    this._replayCycle();
  }

  stopReplay() {
    this._replayActive = false;
    cancelAnimationFrame(this.raf);
    this.drawFinaleStatic();
  }

  _replayCycle() {
    if (!this._replayActive) return;
    this._replayStart = performance.now();
    this.raf = requestAnimationFrame(this._animReplay.bind(this));
  }

  _animReplay(now) {
    if (!this._replayActive) return;
    const DURATION = 5000;
    const elapsed  = now - this._replayStart;
    const t        = Math.min(elapsed / DURATION, 1);
    const eased    = EASING.easeInOutCubic(t);

    this._clear();
    this._drawLadder(0.5);
    for (let i = 0; i < this.ladder.cols; i++) {
      this._drawPathProgress(i, eased);
    }

    if (t < 1) {
      this.raf = requestAnimationFrame(this._animReplay.bind(this));
    } else {
      // 완주 후 1.5초 멈춤 뒤 재시작
      setTimeout(() => this._replayCycle(), 1500);
    }
  }

  // ─── 레이아웃 계산 ────────────────────────────────────────────────────────────

  _calcLayout() {
    const { width, height } = this.canvas;
    const cols = this.ladder.cols;
    const rows = this.ladder.rows;

    const paddingX = width  * 0.06;
    const paddingY = height * 0.05;
    const usableW  = width  - paddingX * 2;
    const usableH  = height - paddingY * 2;

    this._layout = {
      paddingX, paddingY,
      colGap: usableW / (cols - 1),
      rowGap: usableH / (rows + 1),  // +1 for top/bottom margin
      cols, rows,

      // 열 x좌표
      colX: i => paddingX + i * (usableW / (cols - 1)),
      // 행 y좌표 (row -1 = 상단, row = rows = 하단)
      rowY: r => paddingY + (r + 1) * (usableH / (rows + 1)),
    };
  }

  // ─── Canvas 클리어 ───────────────────────────────────────────────────────────

  _clear() {
    const { ctx, canvas } = this;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  // ─── 기본 요소 드로우 헬퍼 ───────────────────────────────────────────────────

  /** 세로줄들 중 visibleCount개만 그리기 */
  _drawVerticals(visibleCount, alpha = 1) {
    const { ctx } = this;
    const { colX, rowY, cols, rows } = this._layout;
    const topY    = rowY(-1);
    const bottomY = rowY(rows);

    for (let i = 0; i < Math.min(visibleCount, cols); i++) {
      const x = colX(i);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#C8D6E5';
      ctx.lineWidth   = 2.5;
      ctx.shadowColor = 'rgba(200,214,229,0.4)';
      ctx.shadowBlur  = 6;
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x, bottomY);
      ctx.stroke();
      ctx.restore();
    }
  }

  /** 가로줄 목록 그리기 */
  _drawRungs(rungs, alpha = 1, glowColor = null) {
    const { ctx } = this;
    const { colX, rowY } = this._layout;

    for (const { row, col } of rungs) {
      const x1 = colX(col);
      const x2 = colX(col + 1);
      const y  = rowY(row);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = glowColor ?? '#7FDBFF';
      ctx.lineWidth   = 2.5;
      if (glowColor) {
        ctx.shadowColor = glowColor;
        ctx.shadowBlur  = 10;
      }
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();
      ctx.restore();
    }
  }

  /** 전체 사다리 (세로 + 가로줄) 정적 드로우 */
  _drawLadder(alpha = 1) {
    this._drawVerticals(this.ladder.cols, alpha);
    this._drawRungs(this.ladder.rungs, alpha);
  }

  // ─── Phase 1: VERTICALS ──────────────────────────────────────────────────────

  _runVerticals() {
    this._notify('VERTICALS');
    let drawn = 0;
    const drawNext = () => {
      if (drawn >= this.ladder.cols) {
        setTimeout(() => this._startChaos(), 300);
        return;
      }
      this._clear();
      drawn++;
      this._drawVerticals(drawn);
      this.sound?.playTang();
      setTimeout(drawNext, 500);
    };
    drawNext();
  }

  // ─── Phase 2: CHAOS ──────────────────────────────────────────────────────────

  _startChaos() {
    this.phase = 'CHAOS';
    this._notify('CHAOS');
    this._chaosRungs   = this.ladder.randomRungs();
    this._chaosTargets = this.ladder.randomRungs();
    this._chaosStart   = performance.now();
    this.raf = requestAnimationFrame(this._animChaos.bind(this));
  }

  _animChaos(now) {
    const elapsed  = now - this._chaosStart;
    const DURATION = 3000;

    // 0.4초마다 새 타겟 생성
    if (elapsed % 400 < 20) {
      this._chaosRungs   = this._chaosTargets;
      this._chaosTargets = this.ladder.randomRungs();
    }

    this._clear();
    this._drawVerticals(this.ladder.cols);

    // 현재 카오스 가로줄 — 깜빡임 효과 (sin 기반)
    const flicker = 0.5 + 0.5 * Math.sin(elapsed * 0.02);
    this._drawRungs(this._chaosRungs, 0.4 + 0.5 * flicker, '#FF9F1C');

    if (elapsed < DURATION) {
      this.raf = requestAnimationFrame(this._animChaos.bind(this));
    } else {
      this._startSettle();
    }
  }

  // ─── Phase 3: SETTLE ─────────────────────────────────────────────────────────

  _startSettle() {
    this.phase = 'SETTLE';
    this._notify('SETTLE');
    this._settleStart = performance.now();
    this.raf = requestAnimationFrame(this._animSettle.bind(this));
  }

  _animSettle(now) {
    const elapsed  = now - this._settleStart;
    const DURATION = 2000;
    const t = Math.min(elapsed / DURATION, 1);
    const eased = EASING.easeOutQuart(t);

    this._clear();
    this._drawVerticals(this.ladder.cols);

    // 카오스 가로줄 → 최종 가로줄 페이드 전환
    const chaosAlpha = (1 - eased) * 0.6;
    const finalAlpha = eased;

    if (chaosAlpha > 0.01) {
      this._drawRungs(this._chaosRungs, chaosAlpha, '#FF9F1C');
    }
    this._drawRungs(this.ladder.rungs, finalAlpha, '#7FDBFF');

    if (t < 1) {
      this.raf = requestAnimationFrame(this._animSettle.bind(this));
    } else {
      // 정착 완료 — 선명하게 재드로우
      this._clear();
      this._drawLadder();
      setTimeout(() => this._startTrace(), 500);
    }
  }

  // ─── Phase 4: TRACE ──────────────────────────────────────────────────────────

  _startTrace() {
    this.phase = 'TRACE';
    this._notify('TRACE');
    this._traceStart    = performance.now();
    this._traceProgress = new Array(this.ladder.cols).fill(0);
    this.raf = requestAnimationFrame(this._animTrace.bind(this));
  }

  _animTrace(now) {
    const elapsed  = now - this._traceStart;
    const DURATION = 3000;
    const t = Math.min(elapsed / DURATION, 1);
    const eased = EASING.easeInOutCubic(t);

    this._clear();
    this._drawLadder(0.35); // 배경 사다리를 희미하게

    // 각 참가자 경로 그리기
    for (let i = 0; i < this.ladder.cols; i++) {
      this._drawPathProgress(i, eased);
    }

    if (t < 1) {
      this.raf = requestAnimationFrame(this._animTrace.bind(this));
    } else {
      // 경로 도착 완료
      setTimeout(() => this._startFinale(), 400);
    }
  }

  /**
   * 특정 참가자(index)의 경로를 progress(0~1) 비율만큼 그린다
   */
  _drawPathProgress(index, progress) {
    const { ctx } = this;
    const path  = this.ladder.paths[index];
    const color = PLAYER_COLORS[index % PLAYER_COLORS.length];
    const { colX, rowY } = this._layout;

    // 경로 좌표를 Canvas 픽셀 좌표로 변환
    const points = path.map(({ col, row }) => ({
      x: colX(col),
      y: rowY(row),
    }));

    // 전체 경로 길이 계산
    let totalLen = 0;
    const segments = [];
    for (let i = 1; i < points.length; i++) {
      const dx  = points[i].x - points[i - 1].x;
      const dy  = points[i].y - points[i - 1].y;
      const len = Math.hypot(dx, dy);
      segments.push(len);
      totalLen += len;
    }

    const targetLen = totalLen * progress;
    let drawn = 0;

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth   = 4;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';
    ctx.shadowColor = color;
    ctx.shadowBlur  = 14;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);

    for (let i = 0; i < segments.length; i++) {
      const remaining = targetLen - drawn;
      if (remaining <= 0) break;

      if (remaining >= segments[i]) {
        ctx.lineTo(points[i + 1].x, points[i + 1].y);
        drawn += segments[i];
      } else {
        const ratio = remaining / segments[i];
        const px = points[i].x + (points[i + 1].x - points[i].x) * ratio;
        const py = points[i].y + (points[i + 1].y - points[i].y) * ratio;
        ctx.lineTo(px, py);
        drawn += remaining;

        // 선두 글로우 원
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.restore();
        return;
      }
    }

    ctx.stroke();
    ctx.restore();
  }

  // ─── Phase 5: FINALE ─────────────────────────────────────────────────────────

  _startFinale() {
    this.phase = 'FINALE';
    this._notify('FINALE');
    this._spawnConfetti();
    this.sound?.playFanfare();
    this.onFinale?.();
    this.raf = requestAnimationFrame(this._animFinale.bind(this));
  }

  _spawnConfetti() {
    const { width, height } = this.canvas;
    this._confetti = Array.from({ length: 180 }, () => ({
      x:       Math.random() * width,
      y:       Math.random() * -height * 0.5,
      vx:      (Math.random() - 0.5) * 4,
      vy:      Math.random() * 4 + 2,
      angle:   Math.random() * Math.PI * 2,
      spin:    (Math.random() - 0.5) * 0.2,
      w:       Math.random() * 10 + 6,
      h:       Math.random() * 5  + 3,
      color:   PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)],
      alpha:   1,
      gravity: Math.random() * 0.12 + 0.08,
    }));
  }

  _animFinale(now) {
    const { ctx, canvas } = this;

    this._clear();
    this._drawLadder(0.25);

    // 완성된 경로 그리기
    for (let i = 0; i < this.ladder.cols; i++) {
      this._drawPathProgress(i, 1);
    }

    // Confetti 업데이트 & 드로우
    let alive = false;
    for (const c of this._confetti) {
      c.x     += c.vx;
      c.y     += c.vy;
      c.vy    += c.gravity;
      c.angle += c.spin;
      c.alpha  = Math.max(0, c.alpha - 0.004);

      if (c.y < canvas.height + 20 && c.alpha > 0) alive = true;

      ctx.save();
      ctx.globalAlpha = c.alpha;
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      ctx.fillStyle = c.color;
      ctx.shadowColor = c.color;
      ctx.shadowBlur  = 6;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }

    if (alive) {
      this.raf = requestAnimationFrame(this._animFinale.bind(this));
    }
    // 피날레는 자연스럽게 종료 — 외부에서 다시하기 버튼으로 리셋
  }

  // ─── 유틸 ────────────────────────────────────────────────────────────────────

  _notify(phase) {
    this.phase = phase;
    this.onPhaseChange?.(phase);
  }

  _drawCurrentFrame() {
    switch (this.phase) {
      case 'SETTLE':
      case 'TRACE':
      case 'FINALE':
        this._clear();
        this._drawLadder();
        break;
    }
  }
}
