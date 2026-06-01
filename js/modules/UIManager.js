/**
 * UIManager.js
 * DOM 조작, 화면 전환, 명단 파싱, 레이블 렌더링, 당첨자 하이라이트
 */
import { PLAYER_COLORS } from './AnimationEngine.js';

const DEFAULT_NAMES  = ['이상훈', '오홍택', '손호율', '박종록', '김보성', '오승민', '박현서', '양윤길', '안대현'];
const DEFAULT_PRIZES = ['1등', '2등', '3등', '꽝', '꽝', '꽝', '당번', '간식', '꽝'];

export class UIManager {
  constructor() {
    // 화면
    this.$setup = document.getElementById('setup-screen');
    this.$game  = document.getElementById('game-screen');

    // 설정 화면
    this.$namesInput  = document.getElementById('names-input');
    this.$prizesInput = document.getElementById('prizes-input');
    this.$startBtn    = document.getElementById('start-btn');
    this.$soundToggle = document.getElementById('sound-toggle');

    // 게임 화면
    this.$topLabels      = document.getElementById('top-labels');
    this.$bottomLabels   = document.getElementById('bottom-labels');
    this.$canvas         = document.getElementById('ladder-canvas');
    this.$phaseLabel     = document.getElementById('phase-label');
    this.$resetBtn       = document.getElementById('reset-btn');
    this.$winnersOverlay = document.getElementById('winners-overlay');
    this.$replayHint     = document.getElementById('replay-hint');
    this.$canvasWrapper  = document.querySelector('.canvas-wrapper');

    // 기본값 설정
    this.$namesInput.value  = DEFAULT_NAMES.join(', ');
    this.$prizesInput.value = DEFAULT_PRIZES.join(', ');
  }

  // ─── 입력 파싱 ────────────────────────────────────────────────────────────────

  parseNames() {
    return this._splitInput(this.$namesInput.value);
  }

  parsePrizes() {
    return this._splitInput(this.$prizesInput.value);
  }

  _splitInput(raw) {
    return raw
      .split(/[,\n]/)
      .map(s => s.trim())
      .filter(Boolean);
  }

  // ─── 화면 전환 ────────────────────────────────────────────────────────────────

  showGame() {
    this.$setup.classList.add('hidden');
    this.$game.classList.remove('hidden');
    // 게임 화면 등장 애니메이션
    requestAnimationFrame(() => {
      this.$game.classList.add('visible');
    });
  }

  showSetup() {
    this.$game.classList.remove('visible');
    setTimeout(() => {
      this.$game.classList.add('hidden');
      this.$setup.classList.remove('hidden');
    }, 350);
  }

  // ─── 레이블 렌더링 ────────────────────────────────────────────────────────────

  /**
   * 상단 참가자 이름 레이블 생성
   * @param {string[]} names
   */
  renderTopLabels(names) {
    this.$topLabels.innerHTML = '';
    names.forEach((name, i) => {
      const el = document.createElement('div');
      el.className   = 'player-label top-label';
      el.textContent = name;
      el.dataset.index = i;
      el.style.setProperty('--color', PLAYER_COLORS[i % PLAYER_COLORS.length]);
      this.$topLabels.appendChild(el);
    });
  }

  /**
   * 하단 당첨 결과 레이블 생성
   * @param {string[]} prizes
   */
  renderBottomLabels(prizes) {
    this.$bottomLabels.innerHTML = '';
    prizes.forEach((prize, i) => {
      const el = document.createElement('div');
      el.className   = 'prize-label bottom-label';
      el.textContent = prize;
      el.dataset.index = i;
      this.$bottomLabels.appendChild(el);
    });
  }

  // ─── 당첨자 하이라이트 ────────────────────────────────────────────────────────

  /**
   * 경로 결과에 따라 이름 레이블과 결과 레이블을 연결하여 하이라이트
   * @param {number[]} results  results[i] = i번 참가자가 도달한 prize 인덱스
   * @param {string[]} names
   * @param {string[]} prizes
   */
  highlightResults(results, names, prizes) {
    results.forEach((prizeIdx, nameIdx) => {
      const color = PLAYER_COLORS[nameIdx % PLAYER_COLORS.length];

      // 상단 이름 레이블
      const topEl = this.$topLabels.querySelector(`[data-index="${nameIdx}"]`);
      if (topEl) {
        topEl.classList.add('highlighted');
        topEl.style.setProperty('--color', color);
      }

      // 하단 결과 레이블 — 해당 열에 색상 적용
      const botEl = this.$bottomLabels.querySelector(`[data-index="${prizeIdx}"]`);
      if (botEl) {
        botEl.classList.add('highlighted');
        botEl.style.setProperty('--color', color);
        botEl.dataset.winner = names[nameIdx];
      }
    });

    // 결과 팝오버 순차 등장
    this._showResultsSequentially(results, names, prizes);
  }

  _showResultsSequentially(results, names, prizes) {
    results.forEach((prizeIdx, nameIdx) => {
      setTimeout(() => {
        const botEl = this.$bottomLabels.querySelector(`[data-index="${prizeIdx}"]`);
        if (botEl) {
          botEl.classList.add('reveal');
          botEl.title = `${names[nameIdx]} → ${prizes[prizeIdx]}`;
        }
      }, 200 + nameIdx * 120);
    });
  }

  // ─── 당첨자 발표 오버레이 ──────────────────────────────────────────────────────

  /**
   * 꽝을 제외한 당첨자 목록을 대형 폰트로 순차 표시
   * @param {{ name: string, prize: string, color: string }[]} winners
   */
  showWinnersOverlay(winners) {
    const el = this.$winnersOverlay;
    el.innerHTML = '';
    el.classList.remove('hidden');

    // 타이틀
    const title = document.createElement('div');
    title.className = 'winners-title';
    title.textContent = '🎉 당첨자 발표 🎉';
    el.appendChild(title);

    // 각 당첨자 카드 순차 등장
    winners.forEach(({ name, prize, color }, i) => {
      const card = document.createElement('div');
      card.className = 'winner-card';
      card.style.setProperty('--color', color);
      card.style.animationDelay = `${0.3 + i * 0.35}s`;

      const namePart  = document.createElement('span');
      namePart.className   = 'winner-name';
      namePart.textContent = name;

      const arrow = document.createElement('span');
      arrow.className   = 'winner-arrow';
      arrow.textContent = '→';

      const prizePart = document.createElement('span');
      prizePart.className   = 'winner-prize';
      prizePart.textContent = prize;

      card.appendChild(namePart);
      card.appendChild(arrow);
      card.appendChild(prizePart);
      el.appendChild(card);
    });

    // 클릭 유도 힌트
    const hint = document.createElement('div');
    hint.className = 'overlay-click-hint';
    hint.textContent = '🪜 탭하여 사다리 확인';
    el.appendChild(hint);
  }

  /** 오버레이 초기화 (다시하기 시) */
  clearWinnersOverlay() {
    this.$winnersOverlay.innerHTML = '';
    this.$winnersOverlay.classList.add('hidden');
  }

  /** 리플레이 힌트 버튼 표시 */
  showReplayHint() {
    this.$replayHint.classList.remove('hidden');
  }

  /** 리플레이 힌트 버튼 숨김 */
  hideReplayHint() {
    this.$replayHint.classList.add('hidden');
  }

  /**
   * 캔버스 영역 클릭 핸들러 등록 (토글용)
   * @param {Function} fn
   */
  onWrapperClick(fn) {
    this._wrapperClickFn = fn;
    this.$canvasWrapper.addEventListener('click', fn);
    this.$canvasWrapper.style.cursor = 'pointer';
  }

  /** 캔버스 영역 클릭 핸들러 해제 */
  offWrapperClick() {
    if (this._wrapperClickFn) {
      this.$canvasWrapper.removeEventListener('click', this._wrapperClickFn);
      this._wrapperClickFn = null;
    }
    this.$canvasWrapper.style.cursor = '';
  }

  // ─── 페이즈 레이블 ────────────────────────────────────────────────────────────

  setPhaseLabel(text) {
    this.$phaseLabel.textContent = text;
    this.$phaseLabel.classList.remove('pulse');
    // 리플로우 강제 → 재시작
    void this.$phaseLabel.offsetWidth;
    this.$phaseLabel.classList.add('pulse');
  }

  // ─── 이벤트 바인딩 헬퍼 ──────────────────────────────────────────────────────

  onStart(fn)  { this.$startBtn.addEventListener('click', fn); }
  onReset(fn)  { this.$resetBtn.addEventListener('click', fn); }
  onSound(fn)  { this.$soundToggle.addEventListener('click', fn); }

  setSoundIcon(enabled) {
    this.$soundToggle.textContent = enabled ? '🔊' : '🔇';
    this.$soundToggle.title       = enabled ? '사운드 끄기' : '사운드 켜기';
  }

  /** Canvas 크기를 컨테이너에 맞게 조정 */
  resizeCanvas() {
    const container = this.$canvas.parentElement;
    const rect = container.getBoundingClientRect();
    this.$canvas.width  = rect.width;
    this.$canvas.height = rect.height;
  }
}
