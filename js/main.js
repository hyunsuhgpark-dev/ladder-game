/**
 * main.js
 * 애플리케이션 진입점 — 모듈 통합 및 게임 흐름 조율
 */
import { LadderLogic }                    from './modules/LadderLogic.js';
import { AnimationEngine, PLAYER_COLORS } from './modules/AnimationEngine.js';
import { SoundController }                from './modules/SoundController.js';
import { UIManager }                      from './modules/UIManager.js';

const PHASE_MESSAGES = {
  VERTICALS : '사다리 생성 중...',
  CHAOS     : '운명을 섞는 중...',
  SETTLE    : '사다리 확정 중...',
  TRACE     : '경로 추적 중!',
  FINALE    : '결과 발표!',
};

class LadderGame {
  constructor() {
    this.ui       = new UIManager();
    this.sound    = new SoundController();
    this.engine   = null;
    this.ladder   = null;

    // 토글 상태
    this._viewMode   = null; // 'winners' | 'replay' | null
    this._winnersData = null;

    this._bindEvents();
  }

  _bindEvents() {
    this.ui.onStart(() => this._startGame());
    this.ui.onReset(() => this._resetGame());
    this.ui.onSound(() => {
      const enabled = this.sound.toggle();
      this.ui.setSoundIcon(enabled);
    });

    window.addEventListener('resize', () => {
      if (this.engine) {
        this.ui.resizeCanvas();
        this.engine.resize();
      }
    });
  }

  _startGame() {
    this.sound.init();

    const names  = this.ui.parseNames();
    const prizes = this.ui.parsePrizes();

    if (names.length < 2) {
      alert('참가자를 2명 이상 입력해주세요.');
      return;
    }

    const count = names.length;
    const paddedPrizes = Array.from({ length: count }, (_, i) =>
      prizes[i] ?? `${i + 1}번`
    );

    this.ladder = new LadderLogic(names, paddedPrizes);
    this.ladder.generate();

    this.ui.showGame();
    this.ui.renderTopLabels(names);
    this.ui.renderBottomLabels(paddedPrizes);

    setTimeout(() => {
      this.ui.resizeCanvas();
      this._runAnimation(names, paddedPrizes);
    }, 100);
  }

  _runAnimation(names, prizes) {
    const canvas = document.getElementById('ladder-canvas');
    this.engine  = new AnimationEngine(canvas, this.ladder, this.sound);

    this.engine.onPhaseChange = phase => {
      const msg = PHASE_MESSAGES[phase];
      if (msg) this.ui.setPhaseLabel(msg);
    };

    this.engine.onFinale = () => {
      const results = this.ladder.getResults();
      this.ui.highlightResults(results, names, prizes);
      document.getElementById('reset-btn').classList.remove('hidden');

      // 꽝 제외 당첨자 목록
      const winners = results
        .map((prizeIdx, nameIdx) => ({
          name:  names[nameIdx],
          prize: prizes[prizeIdx],
          color: PLAYER_COLORS[nameIdx % PLAYER_COLORS.length],
        }))
        .filter(w => w.prize.trim() !== '꽝');

      if (winners.length > 0) {
        setTimeout(() => {
          this._winnersData = winners;
          this._viewMode = 'winners';
          this.ui.showWinnersOverlay(winners);
          this._setupViewToggle();
        }, 1000);
      }
    };

    this.engine.start();
  }

  /**
   * 당첨자 발표 ↔ 사다리 리플레이 토글 설정
   * 클릭할 때마다 두 뷰를 전환한다
   */
  _setupViewToggle() {
    this.ui.onWrapperClick(() => {
      if (this._viewMode === 'winners') {
        // → 리플레이로 전환
        this._viewMode = 'replay';
        this.ui.clearWinnersOverlay();
        this.ui.showReplayHint();
        this.ui.setPhaseLabel('사다리 확인 중 — 탭하여 결과 보기');
        this.engine.startReplay();
      } else if (this._viewMode === 'replay') {
        // → 당첨자 발표로 전환
        this._viewMode = 'winners';
        this.engine.stopReplay();
        this.ui.hideReplayHint();
        this.ui.setPhaseLabel('결과 발표!');
        this.ui.showWinnersOverlay(this._winnersData);
      }
    });
  }

  _resetGame() {
    if (this.engine) {
      this.engine.stop();
      this.engine = null;
    }
    this.ladder = null;
    this._viewMode    = null;
    this._winnersData = null;

    document.getElementById('reset-btn').classList.add('hidden');
    this.ui.offWrapperClick();
    this.ui.clearWinnersOverlay();
    this.ui.hideReplayHint();
    this.ui.showSetup();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new LadderGame();
});
