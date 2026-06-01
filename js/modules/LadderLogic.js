/**
 * LadderLogic.js
 * 사다리 데이터 구조 생성 및 경로 추적 알고리즘
 */
export class LadderLogic {
  /**
   * @param {string[]} names   - 상단 참가자 이름 목록
   * @param {string[]} prizes  - 하단 당첨 결과 목록
   * @param {number}   rows    - 사다리 세로 칸 수 (기본: 참가자 수 × 1.5)
   */
  constructor(names, prizes, rows = null) {
    this.names  = [...names];
    this.prizes = [...prizes];
    this.cols   = names.length;
    this.rows   = rows ?? Math.max(8, Math.round(this.cols * 1.5));
    this.rungs  = [];   // { row, col } — col과 col+1 사이 가로줄
    this.paths  = [];   // 각 참가자의 경로 [{col, row}, ...]
  }

  /** 사다리 전체 생성 (가로줄 배치 + 경로 계산) */
  generate() {
    this._placeRungs();
    this._computePaths();
    return this;
  }

  // ─── 내부: 가로줄 배치 ───────────────────────────────────────────────────────

  _placeRungs() {
    this.rungs = [];
    // 각 행에서 허용된 열 집합을 추적하여 인접 가로줄 충돌 방지
    for (let row = 0; row < this.rows; row++) {
      const used = new Set();
      // 각 열 간격을 랜덤 순서로 시도
      const slots = this._shuffled(
        Array.from({ length: this.cols - 1 }, (_, i) => i)
      );
      for (const col of slots) {
        if (!used.has(col) && !used.has(col - 1) && !used.has(col + 1)) {
          // 밀도 조정: 약 40% 확률로 가로줄 배치
          if (Math.random() < 0.40) {
            this.rungs.push({ row, col });
            used.add(col);
          }
        }
      }
    }
  }

  // ─── 내부: 경로 계산 ─────────────────────────────────────────────────────────

  _computePaths() {
    this.paths = [];
    for (let startCol = 0; startCol < this.cols; startCol++) {
      this.paths.push(this.tracePath(startCol));
    }
  }

  /**
   * 특정 출발 열(startCol)에서 아래까지 내려가는 경로를 반환
   * @returns {{ col: number, row: number }[]}
   */
  tracePath(startCol) {
    const path = [{ col: startCol, row: -1 }]; // 상단 진입점
    let col = startCol;

    for (let row = 0; row < this.rows; row++) {
      // 현재 row에서 이 col이 왼쪽(col-1↔col) 또는 오른쪽(col↔col+1) 가로줄에 연결되는지 확인
      const leftRung  = this.rungs.find(r => r.row === row && r.col === col - 1);
      const rightRung = this.rungs.find(r => r.row === row && r.col === col);

      if (rightRung) {
        path.push({ col, row });
        col += 1;
        path.push({ col, row });
      } else if (leftRung) {
        path.push({ col, row });
        col -= 1;
        path.push({ col, row });
      } else {
        path.push({ col, row });
      }
    }

    path.push({ col, row: this.rows }); // 하단 도착점
    return path;
  }

  /**
   * 각 참가자가 도달하는 결과 인덱스 배열 반환
   * @returns {number[]}  resultIndices[i] = i번 참가자가 도달한 prize 인덱스
   */
  getResults() {
    return this.paths.map(path => path[path.length - 1].col);
  }

  // ─── 유틸: 피셔-예이츠 셔플 ─────────────────────────────────────────────────

  _shuffled(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /**
   * 랜덤 가로줄 스냅샷 생성 (카오스 Phase 2 용)
   * 실제 rungs 와 무관한 임시 배치 반환
   */
  randomRungs() {
    const temp = [];
    for (let row = 0; row < this.rows; row++) {
      const used = new Set();
      const slots = this._shuffled(
        Array.from({ length: this.cols - 1 }, (_, i) => i)
      );
      for (const col of slots) {
        if (!used.has(col) && !used.has(col - 1) && !used.has(col + 1)) {
          if (Math.random() < 0.45) {
            temp.push({ row, col });
            used.add(col);
          }
        }
      }
    }
    return temp;
  }
}
