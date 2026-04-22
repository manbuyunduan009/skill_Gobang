const BOARD_SIZE = 15;
const PLAYER = "player";
const AI = "ai";
const NORMAL = "normal";
const BROKEN = "broken";
const LOCK_DURATION = 2;
const INITIAL_FAULT_MOVE = 3;
const FAULT_INTERVAL = 3;

const playerSkills = [
  {
    id: "logic-lock",
    name: "逻辑锁死",
    cost: 20,
    description: "冻结一个 3x3 区域，2 轮内不能被搬动或复制。",
    detail: "点击任意格作为中心。",
    useCase: "防守流",
    timing: "对着红色高亮线路周围下，先把最危险的一块区域锁住。",
  },
  {
    id: "power-reboot",
    name: "拔电重启",
    cost: 25,
    description: "拆掉 1 枚敌方正常子，并有概率连带烧坏旁边一枚。",
    detail: "点击一枚敌方正常子。",
    useCase: "防守流",
    timing: "最适合直接点红色高亮那条 AI 线路里的棋子。",
  },
  {
    id: "hotfix",
    name: "热补丁",
    cost: 25,
    description: "修复 1 枚己方残子，或平移 1 枚己方棋子 1 格。",
    detail: "先点己方棋子；若是正常子，再点相邻空格。",
    useCase: "反打流",
    timing: "当你自己已有两三颗连线，或有残子可修时最值。",
  },
  {
    id: "thread-sneak",
    name: "偷跑线程",
    cost: 20,
    description: "在一个与己方相邻的空格偷偷写入 1 枚己方残子。",
    detail: "点击一个与己方棋子相邻的空格。",
    useCase: "进攻流",
    timing: "用来抢关键点，给下一手或热补丁提前做手势。",
  },
];

const aiFaults = [
  {
    id: "mirror",
    name: "镜像协议",
    description: "复制最近一手到中心对称位置，生成残子。",
  },
  {
    id: "drift",
    name: "指针漂移",
    description: "随机一枚棋子漂移 1 格。",
  },
  {
    id: "rollback",
    name: "缓存回滚",
    description: "最近两手中随机一手被撤销。",
  },
  {
    id: "crosswire",
    name: "端口串线",
    description: "随机交换一组相邻棋子的位置。",
  },
  {
    id: "sector-shuffle",
    name: "扇区洗牌",
    description: "随机旋转一个 3x3 区域内的棋子布局。",
  },
];

const introBroadcasts = [
  "对局已重置。先落子，再等它发病。",
  "棋盘已清空，这一局从第一手就开始算计。",
  "开局能量已注入，你现在就能动技能。",
];

const broadcastPools = {
  playerTurn: [
    "玩家回合。先顶住，再等它犯病。",
    "你还有窗口，别让它先算穿。",
  ],
  aiTurn: [
    "核心正在演算下一手。",
    "胜率推演中……结果并不值得信任。",
  ],
  faultWarning: [
    "警告：逻辑栈正在升温。",
    "警告：协议层出现异常抖动。",
    "警告：核心稳定度下降，故障即将发生。",
  ],
  invalid: [
    "该指令无法落在这里。",
    "目标不合法。请换一个更离谱的点。",
  ],
  danger: [
    "检测到敌方高危连线。",
    "局部区域已接近失控。",
  ],
  faultNoop: [
    "故障尝试写入失败，本轮只闪了一下。",
    "协议异常命中了空气，超算暂时逃过一劫。",
  ],
};

const skillBroadcasts = {
  "logic-lock": "区域已加锁，禁止二次污染。",
  "power-reboot": "外部供电已强制切断。",
  hotfix: "补丁写入成功，局部逻辑恢复。",
  format: "高权限擦除执行中……请勿断电。",
  "thread-sneak": "后台线程已偷跑写入。",
  mirror: "检测到未授权镜像写入。",
  drift: "坐标引用失效，正在重新定位。",
  rollback: "缓存异常，最近操作已撤销。",
  crosswire: "相邻通道发生错接。",
  "sector-shuffle": "存储扇区发生重排，局部布局已改写。",
};

const resultTexts = {
  win: [
    "你活过了它的最优解。",
    "本局结论：超算先疯了。",
    "它本可以赢，但它决定先出故障。",
  ],
  lose: [
    "你输给了它的棋力，不是输给了它的运气。",
    "核心仍在运行，建议再次接入。",
    "这次你没等到足够大的破绽。",
  ],
};

const state = {
  board: [],
  currentTurn: PLAYER,
  selectedSkillId: null,
  pendingAction: null,
  playerEnergy: 0,
  aiMoveCount: 0,
  nextFaultAt: INITIAL_FAULT_MOVE,
  lastAiFaultId: null,
  lastAiFaultDetail: "等待第一次发病",
  lastPlayerSkillText: "尚未释放",
  winner: null,
  roundCount: 0,
  faultCount: 0,
  moveHistory: [],
  lastWildEvent: "等待第一轮故障写入。",
  cellFx: new Map(),
};

const elements = {
  board: document.getElementById("board"),
  boardWrap: document.getElementById("board-wrap"),
  restartTopButton: document.getElementById("restart-top-button"),
  restartButton: document.getElementById("restart-button"),
  broadcast: document.getElementById("broadcast-bar"),
  broadcastTag: document.getElementById("broadcast-tag"),
  broadcastMessage: document.getElementById("broadcast-message"),
  turnText: document.getElementById("turn-text"),
  selectionText: document.getElementById("selection-text"),
  energyMeter: document.getElementById("energy-meter"),
  energyText: document.getElementById("energy-text"),
  playerTip: document.getElementById("player-tip"),
  lastPlayerSkill: document.getElementById("last-player-skill"),
  stabilityMeter: document.getElementById("stability-meter"),
  stabilityText: document.getElementById("stability-text"),
  faultCounter: document.getElementById("fault-counter"),
  lastAiFault: document.getElementById("last-ai-fault"),
  lastAiFaultDetail: document.getElementById("last-ai-fault-detail"),
  threatText: document.getElementById("threat-text"),
  playerSkillList: document.getElementById("player-skill-list"),
  aiSkillList: document.getElementById("ai-skill-list"),
  archivePlayerSkills: document.getElementById("archive-player-skills"),
  archiveAiSkills: document.getElementById("archive-ai-skills"),
  wildEventText: document.getElementById("wild-event-text"),
  resultModal: document.getElementById("result-modal"),
  resultKicker: document.getElementById("result-kicker"),
  resultTitle: document.getElementById("result-title"),
  resultSummary: document.getElementById("result-summary"),
  resultTurns: document.getElementById("result-turns"),
  resultFaults: document.getElementById("result-faults"),
  resultWild: document.getElementById("result-wild"),
};

function randomPick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function createEmptyCell(x, y) {
  return {
    x,
    y,
    pieceOwner: null,
    pieceType: null,
    lockedRounds: 0,
    isLastMove: false,
    effectTag: null,
    effectKind: null,
    effectOwner: null,
    effectTurns: 0,
  };
}

function createBoard() {
  return Array.from({ length: BOARD_SIZE }, (_, y) =>
    Array.from({ length: BOARD_SIZE }, (_, x) => createEmptyCell(x, y))
  );
}

function getCell(x, y) {
  if (x < 0 || y < 0 || x >= BOARD_SIZE || y >= BOARD_SIZE) {
    return null;
  }
  return state.board[y][x];
}

function isCellEmpty(cell) {
  return cell && cell.pieceOwner === null;
}

function clampEnergy(value) {
  return Math.max(0, Math.min(100, value));
}

function clearLastMoveFlags() {
  state.board.flat().forEach((cell) => {
    cell.isLastMove = false;
  });
}

function markHistoryUnstable(x, y) {
  state.moveHistory.forEach((record) => {
    if (record.x === x && record.y === y) {
      record.stable = false;
    }
  });
}

function placePiece(x, y, owner, pieceType = NORMAL, options = {}) {
  const cell = getCell(x, y);
  if (!cell || cell.pieceOwner) {
    return false;
  }
  clearLastMoveFlags();
  cell.pieceOwner = owner;
  cell.pieceType = pieceType;
  cell.isLastMove = options.isLastMove ?? true;

  if (options.record !== false) {
    state.moveHistory.push({
      actor: owner,
      actionType: "place",
      x,
      y,
      pieceType,
      stable: true,
    });
  }

  return true;
}

function removePiece(x, y) {
  const cell = getCell(x, y);
  if (!cell || !cell.pieceOwner) {
    return false;
  }
  cell.pieceOwner = null;
  cell.pieceType = null;
  cell.isLastMove = false;
  markHistoryUnstable(x, y);
  return true;
}

function movePiece(fromX, fromY, toX, toY) {
  const fromCell = getCell(fromX, fromY);
  const toCell = getCell(toX, toY);
  if (
    !fromCell ||
    !toCell ||
    !fromCell.pieceOwner ||
    fromCell.lockedRounds > 0 ||
    toCell.pieceOwner ||
    toCell.lockedRounds > 0
  ) {
    return false;
  }
  toCell.pieceOwner = fromCell.pieceOwner;
  toCell.pieceType = fromCell.pieceType;
  toCell.isLastMove = false;
  fromCell.pieceOwner = null;
  fromCell.pieceType = null;
  fromCell.isLastMove = false;
  markHistoryUnstable(fromX, fromY);
  markHistoryUnstable(toX, toY);
  return true;
}

function swapPieces(first, second) {
  const cellA = getCell(first.x, first.y);
  const cellB = getCell(second.x, second.y);
  if (
    !cellA ||
    !cellB ||
    !cellA.pieceOwner ||
    !cellB.pieceOwner ||
    cellA.lockedRounds > 0 ||
    cellB.lockedRounds > 0
  ) {
    return false;
  }

  const a = { owner: cellA.pieceOwner, type: cellA.pieceType };
  const b = { owner: cellB.pieceOwner, type: cellB.pieceType };
  cellA.pieceOwner = b.owner;
  cellA.pieceType = b.type;
  cellA.isLastMove = false;
  cellB.pieceOwner = a.owner;
  cellB.pieceType = a.type;
  cellB.isLastMove = false;
  markHistoryUnstable(first.x, first.y);
  markHistoryUnstable(second.x, second.y);
  return true;
}

function dedupePositions(positions) {
  const seen = new Set();
  return positions.filter((position) => {
    const key = `${position.x}-${position.y}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

function setBroadcastWithMode(message, mode = "system") {
  elements.broadcastMessage.textContent = message;
  elements.broadcast.classList.remove("mode-warning", "mode-fault", "mode-player");

  if (mode === "warning") {
    elements.broadcast.classList.add("mode-warning");
    elements.broadcastTag.textContent = "故障预警";
  } else if (mode === "fault") {
    elements.broadcast.classList.add("mode-fault");
    elements.broadcastTag.textContent = "协议异常";
  } else if (mode === "player") {
    elements.broadcast.classList.add("mode-player");
    elements.broadcastTag.textContent = "玩家动作";
  } else {
    elements.broadcastTag.textContent = "系统播报";
  }
}

function setBroadcast(message) {
  setBroadcastWithMode(message, "system");
}

function setWildEvent(message) {
  state.lastWildEvent = message;
  elements.wildEventText.textContent = message;
}

function triggerBoardMode(mode, duration = 700) {
  elements.boardWrap.classList.remove("mode-warning", "mode-fault", "mode-player");
  if (mode) {
    elements.boardWrap.classList.add(`mode-${mode}`);
  }
  window.setTimeout(() => {
    elements.boardWrap.classList.remove(`mode-${mode}`);
  }, duration);
}

function triggerCellFx(positions, type = "warning", duration = 900) {
  const unique = dedupePositions(positions);
  unique.forEach((position) => {
    state.cellFx.set(`${position.x}-${position.y}`, type);
  });
  renderBoard();

  window.setTimeout(() => {
    unique.forEach((position) => {
      state.cellFx.delete(`${position.x}-${position.y}`);
    });
    renderBoard();
  }, duration);
}

function triggerBoardFx(type, positions = []) {
  triggerBoardMode(type, type === "fault" ? 860 : 520);
  if (positions.length) {
    triggerCellFx(positions, type, type === "fault" ? 960 : 760);
  }
}

function resetState() {
  state.board = createBoard();
  state.currentTurn = PLAYER;
  state.selectedSkillId = null;
  state.pendingAction = null;
  state.playerEnergy = 35;
  state.aiMoveCount = 0;
  state.nextFaultAt = INITIAL_FAULT_MOVE;
  state.lastAiFaultId = null;
  state.lastAiFaultDetail = "等待第一次发病";
  state.lastPlayerSkillText = "尚未释放";
  state.winner = null;
  state.roundCount = 0;
  state.faultCount = 0;
  state.moveHistory = [];
  state.lastWildEvent = "等待第一轮故障写入。";
  state.cellFx = new Map();
}

function initializeArchive() {
  elements.archivePlayerSkills.innerHTML = "";
  elements.archiveAiSkills.innerHTML = "";

  playerSkills.forEach((skill) => {
    const item = document.createElement("article");
    item.className = "archive-skill";
    item.innerHTML = `
      <h4>${skill.name} · ${skill.cost}%</h4>
      <p>${skill.description}</p>
      <p>${skill.detail}</p>
    `;
    elements.archivePlayerSkills.appendChild(item);
  });

  aiFaults.forEach((fault) => {
    const item = document.createElement("article");
    item.className = "archive-skill";
    item.innerHTML = `
      <h4>${fault.name}</h4>
      <p>${fault.description}</p>
    `;
    elements.archiveAiSkills.appendChild(item);
  });
}

function createPlayerSkillButtons() {
  elements.playerSkillList.innerHTML = "";
  playerSkills.forEach((skill) => {
    const button = document.createElement("button");
    button.className = `skill-button skill-${skill.id}`;
    button.dataset.skillId = skill.id;
    button.innerHTML = `
      <strong><span>${skill.name}</span><span>${skill.cost}%</span></strong>
      <span class="skill-role">${skill.useCase}</span>
      <small>${skill.description}</small>
      <small class="skill-timing">适合：${skill.timing}</small>
      <span class="skill-recommendation"></span>
    `;
    button.addEventListener("click", () => handleSkillButton(skill.id));
    elements.playerSkillList.appendChild(button);
  });
}

function createAiFaultCards() {
  elements.aiSkillList.innerHTML = "";
  aiFaults.forEach((fault) => {
    const card = document.createElement("article");
    card.className = `fault-card fault-${fault.id}`;
    card.dataset.faultId = fault.id;
    card.innerHTML = `
      <strong><span>${fault.name}</span><span class="fault-chip">待命</span></strong>
      <small>${fault.description}</small>
    `;
    elements.aiSkillList.appendChild(card);
  });
}

function createBoardUI() {
  elements.board.innerHTML = "";
  state.board.flat().forEach((cell) => {
    const button = document.createElement("button");
    button.className = "cell";
    button.dataset.x = String(cell.x);
    button.dataset.y = String(cell.y);
    button.addEventListener("click", () => handleBoardClick(cell.x, cell.y));
    elements.board.appendChild(button);
  });
}

function startGame() {
  resetState();
  createBoardUI();
  render();
  closeResultModal();
  setBroadcast(randomPick(introBroadcasts));
}

function render() {
  renderBoard();
  renderStatus();
  renderPlayerSkills();
  renderAiFaultCards();
}

function renderBoard() {
  const threat = getThreatAssessment(AI);
  const threatKeys = new Set(threat.line.map((cell) => `${cell.x}-${cell.y}`));
  const threatTargetKeys = new Set(threat.targets.map((cell) => `${cell.x}-${cell.y}`));

  state.board.flat().forEach((cell) => {
    const index = cell.y * BOARD_SIZE + cell.x;
    const cellElement = elements.board.children[index];
    cellElement.className = "cell";
    cellElement.innerHTML = "";

    if (cell.lockedRounds > 0) {
      cellElement.classList.add("locked");
    }
    if (isSelectableCell(cell)) {
      cellElement.classList.add("selectable");
    }
    const fxType = state.cellFx.get(`${cell.x}-${cell.y}`);
    if (fxType) {
      cellElement.classList.add(`fx-${fxType}`);
    }
    if (threatKeys.has(`${cell.x}-${cell.y}`)) {
      cellElement.classList.add("ai-threat");
    }
    if (threatTargetKeys.has(`${cell.x}-${cell.y}`)) {
      cellElement.classList.add("ai-threat-target");
    }

    if (cell.effectTag && cell.effectTurns > 0) {
      cellElement.classList.add(cell.effectOwner === PLAYER ? "marked-player" : "marked-ai");
      if (cell.effectKind) {
        cellElement.classList.add(`effect-${cell.effectKind}`);
        const ring = document.createElement("div");
        ring.className = `effect-ring ${cell.effectKind} ${cell.effectOwner === PLAYER ? "player" : "ai"}`;
        cellElement.appendChild(ring);
      }
    }

    if (cell.pieceOwner) {
      const piece = document.createElement("div");
      piece.className = `piece ${cell.pieceOwner}`;
      if (cell.pieceType === BROKEN) {
        piece.classList.add("broken");
      }
      if (cell.isLastMove) {
        piece.classList.add("last");
      }
      cellElement.appendChild(piece);
    }

    if (cell.effectTag && cell.effectTurns > 0) {
      const badge = document.createElement("div");
      badge.className = `mark-badge ${cell.effectOwner === PLAYER ? "player" : "ai"}`;
      badge.textContent = cell.effectTag;
      cellElement.appendChild(badge);
    }
  });
}

function renderStatus() {
  const threat = getThreatAssessment(AI);
  elements.energyMeter.style.width = `${state.playerEnergy}%`;
  elements.energyText.textContent = `${state.playerEnergy}%`;
  elements.playerTip.textContent = getPlayerTip();

  const stability = Math.max(16, 100 - state.aiMoveCount * 10 - state.faultCount * 10);
  elements.stabilityMeter.style.width = `${stability}%`;
  elements.stabilityText.textContent = `${stability}%`;

  if (state.aiMoveCount < state.nextFaultAt) {
    elements.faultCounter.textContent = `第 ${state.nextFaultAt} 手`;
  } else {
    elements.faultCounter.textContent = "故障写入中";
  }

  const lastFault = aiFaults.find((fault) => fault.id === state.lastAiFaultId);
  elements.lastAiFault.textContent = lastFault ? lastFault.name : "尚未故障";
  elements.lastAiFaultDetail.textContent = state.lastAiFaultDetail;
  elements.threatText.textContent = getThreatLabel(threat);
  elements.lastPlayerSkill.textContent = state.lastPlayerSkillText;

  elements.turnText.textContent = state.winner
    ? "对局结束"
    : state.currentTurn === PLAYER
      ? "玩家回合"
      : "核心演算中";
  elements.selectionText.textContent = getSelectionHint();
  elements.wildEventText.textContent = state.lastWildEvent;
}

function applyEffectMarks(positions, owner, tag, turns = 2) {
  applyEffectMarksWithKind(positions, owner, tag, tag, turns);
}

function applyEffectMarksWithKind(positions, owner, tag, kind, turns = 2) {
  dedupePositions(positions).forEach((position) => {
    const cell = getCell(position.x, position.y);
    if (!cell) {
      return;
    }
    cell.effectOwner = owner;
    cell.effectTag = tag;
    cell.effectKind = kind;
    cell.effectTurns = Math.max(cell.effectTurns, turns);
  });
}

function decayEffectMarks() {
  state.board.flat().forEach((cell) => {
    if (cell.effectTurns > 0) {
      cell.effectTurns -= 1;
      if (cell.effectTurns <= 0) {
        cell.effectTurns = 0;
        cell.effectTag = null;
        cell.effectKind = null;
        cell.effectOwner = null;
      }
    }
  });
}

function renderPlayerSkills() {
  [...elements.playerSkillList.children].forEach((button) => {
    const skillId = button.dataset.skillId;
    const skill = playerSkills.find((item) => item.id === skillId);
    const affordable = state.playerEnergy >= skill.cost && state.currentTurn === PLAYER && !state.winner;
    const recommendation = getSkillRecommendation(skillId);
    const recommendationNode = button.querySelector(".skill-recommendation");
    button.classList.toggle("active", state.selectedSkillId === skillId);
    button.classList.toggle("disabled", !affordable);
    button.classList.toggle("ready", affordable && state.selectedSkillId !== skillId);
    button.classList.toggle("recommended", Boolean(recommendation) && affordable);
    if (recommendationNode) {
      recommendationNode.textContent = recommendation ? `推荐：${recommendation}` : "";
    }
  });
}

function renderAiFaultCards() {
  [...elements.aiSkillList.children].forEach((card) => {
    const faultId = card.dataset.faultId;
    const chip = card.querySelector(".fault-chip");
    const isLast = state.lastAiFaultId === faultId;
    card.classList.toggle("active", isLast);
    chip.textContent = isLast ? "刚触发" : "待命";
  });
}

function getPlayerTip() {
  if (state.winner) {
    return state.winner === PLAYER ? "反制成功" : "本局失利";
  }
  const topStrategy = getOverallStrategyHint();
  if (topStrategy) {
    return topStrategy;
  }
  if (state.playerEnergy >= 45) {
    return "你已经能开大技能了";
  }
  if (state.playerEnergy >= 20) {
    return "你可以开始反打";
  }
  return "先稳住局面";
}

function getOverallStrategyHint() {
  const threat = getThreatAssessment(AI);
  const aiMax = threat.length;
  const playerMax = getMaxLineLength(PLAYER, NORMAL);
  const brokenPlayer = countPieces((cell) => cell.pieceOwner === PLAYER && cell.pieceType === BROKEN);

  if (aiMax >= 4) {
    return "红色高亮那条就是 AI 的四连，先用拔电重启拆它。";
  }
  if (state.aiMoveCount + 1 >= state.nextFaultAt) {
    return "下一轮 AI 要发病了，优先对红色高亮周围用逻辑锁死。";
  }
  if (brokenPlayer > 0 && playerMax >= 2) {
    return "你有残子资源了，热补丁最容易把自己的线接起来。";
  }
  if (playerMax >= 3) {
    return "你已经有自己的线路了，现在更适合偷跑线程或热补丁继续压。";
  }
  return null;
}

function getSkillRecommendation(skillId) {
  const threat = getThreatAssessment(AI);
  const aiMax = threat.length;
  const playerMax = getMaxLineLength(PLAYER, NORMAL);
  const brokenPlayer = countPieces((cell) => cell.pieceOwner === PLAYER && cell.pieceType === BROKEN);

  if (skillId === "power-reboot") {
    if (aiMax >= 4) return "点红色高亮线路里的任意一子";
    if (aiMax >= 3) return "AI 已经起势，这招最稳";
  }
  if (skillId === "logic-lock") {
    if (state.aiMoveCount + 1 >= state.nextFaultAt) return "对着红色高亮周围下，防它故障后扩线";
    if (aiMax >= 3) return "封住红色高亮那条线旁边的空位";
  }
  if (skillId === "hotfix") {
    if (brokenPlayer > 0) return "你有残子可修，最容易直接形成手势";
    if (playerMax >= 3) return "挪一步就可能把自己的线接粗";
  }
  if (skillId === "thread-sneak") {
    if (playerMax >= 2) return "先偷偷卡位，给下一手做准备";
    if (hasAnyThreadSneakPoint()) return "现在就能提前抢一个关键点";
  }
  return "";
}

function getSelectionHint() {
  if (state.winner) {
    return "胜负已分，可以再接一局。";
  }
  if (state.currentTurn !== PLAYER) {
    return "AI 正在演算，请稍候。";
  }
  if (!state.selectedSkillId) {
    return "点击空位落子，或在右侧先选一个技能。";
  }
  if (state.pendingAction?.type === "hotfix-move") {
    return "热补丁已锁定棋子，请点击相邻空格完成平移。";
  }
  const skill = playerSkills.find((item) => item.id === state.selectedSkillId);
  return skill ? skill.detail : "请选择目标。";
}

function isSelectableCell(cell) {
  if (state.currentTurn !== PLAYER || state.winner) {
    return false;
  }
  if (!state.selectedSkillId) {
    return isCellEmpty(cell);
  }
  if (state.selectedSkillId === "logic-lock") {
    return true;
  }
  if (state.selectedSkillId === "power-reboot") {
    return cell.pieceOwner === AI && cell.pieceType === NORMAL;
  }
  if (state.selectedSkillId === "thread-sneak") {
    return isCellEmpty(cell) && hasAdjacentOwnedPiece(cell.x, cell.y, PLAYER);
  }
  if (state.selectedSkillId === "hotfix") {
    if (state.pendingAction?.type === "hotfix-move") {
      return isAdjacent(state.pendingAction.from, cell) && isCellEmpty(cell) && cell.lockedRounds === 0;
    }
    return cell.pieceOwner === PLAYER;
  }
  return false;
}

function handleSkillButton(skillId) {
  if (state.currentTurn !== PLAYER || state.winner) {
    return;
  }
  const skill = playerSkills.find((item) => item.id === skillId);
  if (!skill || state.playerEnergy < skill.cost) {
    setBroadcast(randomPick(broadcastPools.invalid));
    return;
  }
  state.selectedSkillId = state.selectedSkillId === skillId ? null : skillId;
  state.pendingAction = null;
  setBroadcastWithMode(`${skill.name} 已装载。${skill.detail}`, "player");
  render();
}

function handleBoardClick(x, y) {
  if (state.winner || state.currentTurn !== PLAYER) {
    return;
  }

  if (state.selectedSkillId) {
    handleSkillTarget(x, y);
    return;
  }

  const cell = getCell(x, y);
  if (!isCellEmpty(cell)) {
    setBroadcast(randomPick(broadcastPools.invalid));
    return;
  }

  placePiece(x, y, PLAYER, NORMAL, { isLastMove: true });
  state.playerEnergy = clampEnergy(state.playerEnergy + 20);
  state.roundCount += 1;
  triggerBoardFx("player", [{ x, y }]);
  setBroadcastWithMode(randomPick(broadcastPools.playerTurn), "player");

  if (checkWinnerFromMove(x, y, PLAYER)) {
    state.winner = PLAYER;
    finishGame();
    render();
    return;
  }

  state.currentTurn = AI;
  render();
  window.setTimeout(runAiTurn, 500);
}

function handleSkillTarget(x, y) {
  const skillId = state.selectedSkillId;
  const skill = playerSkills.find((item) => item.id === skillId);
  if (!skill || state.playerEnergy < skill.cost) {
    state.selectedSkillId = null;
    state.pendingAction = null;
    render();
    return;
  }

  const result =
    skillId === "logic-lock"
        ? useLogicLock(x, y)
        : skillId === "power-reboot"
          ? usePowerReboot(x, y)
          : skillId === "hotfix"
            ? useHotfix(x, y)
            : useThreadSneak(x, y);

  if (result === "pending") {
    render();
    return;
  }

  if (!result) {
    setBroadcast(randomPick(broadcastPools.invalid));
    render();
    return;
  }

  state.playerEnergy = clampEnergy(state.playerEnergy - skill.cost);
  state.roundCount += 1;
  const changedPositions = state.pendingAction?.changed ?? [{ x, y }];
  const effectTag = state.pendingAction?.tag ?? "技";
  const effectKind = state.pendingAction?.effectKind ?? "generic";
  const skillSummary = state.pendingAction?.summary ?? skill.name;
  state.lastPlayerSkillText = skillSummary;
  applyEffectMarksWithKind(changedPositions, PLAYER, effectTag, effectKind, 2);
  state.selectedSkillId = null;
  state.pendingAction = null;
  setBroadcastWithMode(skillBroadcasts[skillId], "player");
  triggerBoardFx("player", changedPositions);
  render();

  state.currentTurn = AI;
  render();
  window.setTimeout(runAiTurn, 500);
}

function useLogicLock(x, y) {
  const changed = [];
  for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
    for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
      const cell = getCell(x + offsetX, y + offsetY);
      if (cell) {
        cell.lockedRounds = Math.max(cell.lockedRounds, LOCK_DURATION);
        changed.push({ x: cell.x, y: cell.y });
      }
    }
  }
  if (!changed.length) {
    return false;
  }
  setWildEvent("玩家用逻辑锁死接管了一块关键区域。");
  state.pendingAction = {
    changed,
    tag: "锁",
    effectKind: "lock",
    summary: "逻辑锁死封住了关键区域",
  };
  return true;
}

function usePowerReboot(x, y) {
  const cell = getCell(x, y);
  if (!cell || cell.pieceOwner !== AI || cell.pieceType !== NORMAL || cell.isLastMove) {
    return false;
  }
  removePiece(x, y);
  const changed = [{ x, y }];
  const nearby = shuffle(
    [
      getCell(x + 1, y),
      getCell(x - 1, y),
      getCell(x, y + 1),
      getCell(x, y - 1),
    ].filter(Boolean)
  ).find((nearCell) => nearCell.pieceOwner === AI && nearCell.pieceType === NORMAL);
  if (nearby) {
    nearby.pieceType = BROKEN;
    changed.push({ x: nearby.x, y: nearby.y });
  }
  state.playerEnergy = clampEnergy(state.playerEnergy + 10);
  setWildEvent(nearby ? "拔电重启引发余震，附近一枚 AI 棋子也被烧坏了。" : "玩家直接拔掉了一颗关键 AI 棋子。");
  state.pendingAction = {
    changed,
    tag: "断",
    effectKind: "break",
    summary: nearby ? "拔电重启连带烧坏了一枚相邻棋子" : "拔电重启拆掉了关键棋子",
  };
  return true;
}

function useHotfix(x, y) {
  if (state.pendingAction?.type === "hotfix-move") {
    const cell = getCell(x, y);
    const validTarget =
      isAdjacent(state.pendingAction.from, { x, y }) &&
      isCellEmpty(cell) &&
      cell.lockedRounds === 0;
    if (!validTarget) {
      return false;
    }
    const from = state.pendingAction.from;
    const moved = movePiece(from.x, from.y, x, y);
    if (!moved) {
      return false;
    }
    applySkillProtection([{ x, y }]);
    setWildEvent("玩家用热补丁把阵型缝回来了。");
    state.pendingAction = {
      changed: [{ x, y }, from],
      tag: "补",
      effectKind: "patch",
      summary: "热补丁平移了一枚棋子",
    };
    return true;
  }

  const cell = getCell(x, y);
  if (!cell || cell.pieceOwner !== PLAYER) {
    return false;
  }

  if (cell.pieceType === BROKEN) {
    cell.pieceType = NORMAL;
    applySkillProtection([{ x, y }]);
    setWildEvent("一枚残子被热补丁勉强修回正常状态。");
    state.pendingAction = {
      changed: [{ x, y }],
      tag: "补",
      effectKind: "patch",
      summary: "热补丁修复了一枚残子",
    };
    return true;
  }

  state.pendingAction = {
    type: "hotfix-move",
    from: { x, y },
  };
  triggerCellFx([{ x, y }], "player");
  setBroadcastWithMode("热补丁已选定棋子。请点击相邻空格完成平移。", "player");
  return "pending";
}

function useFormat(x, y) {
  if (x >= BOARD_SIZE - 2 || y >= BOARD_SIZE - 2) {
    return false;
  }
  const changed = [];
  let touched = false;

  for (let offsetY = 0; offsetY <= 2; offsetY += 1) {
    for (let offsetX = 0; offsetX <= 2; offsetX += 1) {
      const cell = getCell(x + offsetX, y + offsetY);
      if (!cell) {
        continue;
      }
      if (cell.pieceType === BROKEN) {
        removePiece(cell.x, cell.y);
        touched = true;
        changed.push({ x: cell.x, y: cell.y });
      }
      if (cell.lockedRounds > 0) {
        cell.lockedRounds = 0;
        touched = true;
        changed.push({ x: cell.x, y: cell.y });
      }
    }
  }

  if (!touched) {
    return false;
  }

  setWildEvent("一块被污染的局部区域被越权清洗。");
  state.pendingAction = {
    changed,
    tag: "清",
    effectKind: "clean",
    summary: "越权格式化清掉了一整片异常区",
  };
  return true;
}

function useThreadSneak(x, y) {
  const cell = getCell(x, y);
  if (!cell || !isCellEmpty(cell) || !hasAdjacentOwnedPiece(x, y, PLAYER)) {
    return false;
  }
  placePiece(x, y, PLAYER, BROKEN, { isLastMove: false, record: false });
  setWildEvent("玩家让一枚偷跑线程悄悄落进了棋盘。");
  state.pendingAction = {
    changed: [{ x, y }],
    tag: "偷",
    effectKind: "sneak",
    summary: "偷跑线程写入了一枚己方残子",
  };
  return true;
}

function isAdjacent(first, second) {
  const dx = Math.abs(first.x - second.x);
  const dy = Math.abs(first.y - second.y);
  return dx <= 1 && dy <= 1 && (dx + dy > 0);
}

function hasAdjacentOwnedPiece(x, y, owner) {
  for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
    for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
      if (offsetX === 0 && offsetY === 0) {
        continue;
      }
      const cell = getCell(x + offsetX, y + offsetY);
      if (cell && cell.pieceOwner === owner) {
        return true;
      }
    }
  }
  return false;
}

function hasAnyThreadSneakPoint() {
  return state.board.flat().some((cell) => isCellEmpty(cell) && hasAdjacentOwnedPiece(cell.x, cell.y, PLAYER));
}

function countPieces(predicate) {
  return state.board.flat().filter(predicate).length;
}

function getMaxLineLength(owner, pieceType = NORMAL) {
  let best = 0;
  const directions = [
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 1, dy: 1 },
    { dx: 1, dy: -1 },
  ];

  state.board.flat().forEach((cell) => {
    if (cell.pieceOwner !== owner || cell.pieceType !== pieceType) {
      return;
    }
    directions.forEach(({ dx, dy }) => {
      const previous = getCell(cell.x - dx, cell.y - dy);
      if (previous && previous.pieceOwner === owner && previous.pieceType === pieceType) {
        return;
      }
      const line = collectLine(cell.x, cell.y, dx, dy, owner, pieceType);
      best = Math.max(best, line.length);
    });
  });

  return best;
}

function getThreatAssessment(owner) {
  let bestLine = [];
  let bestDirection = { dx: 1, dy: 0 };

  const directions = [
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 1, dy: 1 },
    { dx: 1, dy: -1 },
  ];

  state.board.flat().forEach((cell) => {
    if (cell.pieceOwner !== owner || cell.pieceType !== NORMAL) {
      return;
    }

    directions.forEach(({ dx, dy }) => {
      const previous = getCell(cell.x - dx, cell.y - dy);
      if (previous && previous.pieceOwner === owner && previous.pieceType === NORMAL) {
        return;
      }
      const line = collectLine(cell.x, cell.y, dx, dy, owner, NORMAL);
      if (line.length > bestLine.length) {
        bestLine = line;
        bestDirection = { dx, dy };
      }
    });
  });

  const targets = [];
  if (bestLine.length) {
    const first = bestLine[0];
    const last = bestLine[bestLine.length - 1];
    const before = getCell(first.x - bestDirection.dx, first.y - bestDirection.dy);
    const after = getCell(last.x + bestDirection.dx, last.y + bestDirection.dy);
    if (before && isCellEmpty(before)) {
      targets.push({ x: before.x, y: before.y });
    }
    if (after && isCellEmpty(after)) {
      targets.push({ x: after.x, y: after.y });
    }
  }

  return {
    length: bestLine.length,
    line: bestLine,
    targets,
  };
}

function getThreatLabel(threat) {
  if (threat.length >= 4) {
    return `红色高亮 ${threat.length} 连，必须先拆`;
  }
  if (threat.length === 3) {
    return "红色高亮是 AI 最危险的三连";
  }
  if (threat.length === 2) {
    return "AI 正在铺两连，暂时可控";
  }
  return "AI 还没连出明显威胁";
}

function runAiTurn() {
  if (state.winner) {
    return;
  }

  setBroadcast(randomPick(broadcastPools.aiTurn));
  const aiMove = chooseAiMove();
  if (!aiMove) {
    state.currentTurn = PLAYER;
    render();
    return;
  }

  placePiece(aiMove.x, aiMove.y, AI, NORMAL, { isLastMove: true });
  state.aiMoveCount += 1;
  triggerCellFx([{ x: aiMove }], "warning");

  const faultTurn = state.aiMoveCount >= state.nextFaultAt;
  if (faultTurn) {
    triggerBoardMode("warning", 900);
    setBroadcastWithMode(randomPick(broadcastPools.faultWarning), "warning");
    window.setTimeout(() => {
      triggerAiFault();
      finalizeAiTurn(aiMove);
    }, 420);
    return;
  }

  finalizeAiTurn(aiMove);
}

function finalizeAiTurn(aiMove) {
  if (aiMove && checkWinnerFromMove(aiMove.x, aiMove.y, AI)) {
    state.winner = AI;
    finishGame();
    render();
    return;
  }

  decayLocks();
  decayEffectMarks();
  state.currentTurn = PLAYER;
  assessDanger();
  render();
}

function triggerAiFault() {
  const validFaults = aiFaults.filter((fault) => canFaultApply(fault.id));
  const chosenFault = validFaults.length ? randomPick(validFaults) : null;

  state.faultCount += 1;
  state.nextFaultAt += FAULT_INTERVAL;

  if (!chosenFault) {
    state.lastAiFaultId = null;
    state.lastAiFaultDetail = "这轮故障只打出了一个空响。";
    setBroadcastWithMode(randomPick(broadcastPools.faultNoop), "fault");
    triggerBoardMode("fault", 860);
    render();
    return;
  }

  state.lastAiFaultId = chosenFault.id;
  const result = runFault(chosenFault.id);
  const changedPositions = result.positions;
  applyEffectMarksWithKind(changedPositions, AI, result.tag, result.effectKind ?? "fault", 2);
  state.lastAiFaultDetail = result.summary;
  setBroadcastWithMode(skillBroadcasts[chosenFault.id], "fault");
  triggerBoardFx("fault", changedPositions);
  setWildEvent(buildFaultWildEvent(chosenFault.id));
  render();
}

function canFaultApply(faultId) {
  if (faultId === "mirror") {
    return Boolean(getMirrorTarget());
  }
  if (faultId === "drift") {
    return Boolean(getDriftMove());
  }
  if (faultId === "rollback") {
    return getRollbackTarget() !== null;
  }
  if (faultId === "crosswire") {
    return getCrosswirePair() !== null;
  }
  if (faultId === "sector-shuffle") {
    return getSectorShuffleTarget() !== null;
  }
  return false;
}

function runFault(faultId) {
  if (faultId === "mirror") {
    return runMirrorFault();
  }
  if (faultId === "drift") {
    return runDriftFault();
  }
  if (faultId === "rollback") {
    return runRollbackFault();
  }
  if (faultId === "crosswire") {
    return runCrosswireFault();
  }
  if (faultId === "sector-shuffle") {
    return runSectorShuffleFault();
  }
  return { positions: [], tag: "乱", summary: "没有产生有效改动" };
}

function getMirrorTarget() {
  const lastMove = [...state.moveHistory].reverse().find((record) => record.actionType === "place");
  if (!lastMove) {
    return null;
  }
  const sourceCell = getCell(lastMove.x, lastMove.y);
  const centerX = BOARD_SIZE - 1 - lastMove.x;
  const centerY = BOARD_SIZE - 1 - lastMove.y;
  if (!sourceCell || sourceCell.lockedRounds > 0) {
    return null;
  }
  const candidates = [];
  for (let radius = 0; radius <= 2; radius += 1) {
    for (let offsetY = -radius; offsetY <= radius; offsetY += 1) {
      for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
        const targetCell = getCell(centerX + offsetX, centerY + offsetY);
        if (targetCell && !targetCell.pieceOwner && targetCell.lockedRounds === 0) {
          candidates.push({ x: targetCell.x, y: targetCell.y, radius });
        }
      }
    }
    if (candidates.length) {
      break;
    }
  }
  if (!candidates.length) {
    return null;
  }
  const target = candidates.sort((a, b) => a.radius - b.radius)[0];
  return { lastMove, targetX: target.x, targetY: target.y };
}

function runMirrorFault() {
  const target = getMirrorTarget();
  if (!target) {
    return { positions: [], tag: "镜", summary: "镜像协议没找到可写入位置" };
  }
  placePiece(target.targetX, target.targetY, target.lastMove.actor, BROKEN, {
    isLastMove: false,
    record: false,
  });
  applySkillProtection([{ x: target.targetX, y: target.targetY }]);
  return {
    positions: [
      { x: target.targetX, y: target.targetY },
      { x: target.lastMove.x, y: target.lastMove.y },
    ],
    tag: "镜",
    effectKind: "mirror",
    summary: "镜像协议复制出了一枚残子",
  };
}

function getDriftMove() {
  const occupied = shuffle(state.board.flat().filter((cell) => cell.pieceOwner && cell.lockedRounds === 0));
  for (const cell of occupied) {
    const directions = shuffle([
      { x: -1, y: -1 },
      { x: 0, y: -1 },
      { x: 1, y: -1 },
      { x: -1, y: 0 },
      { x: 1, y: 0 },
      { x: -1, y: 1 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ]);
    for (const direction of directions) {
      const first = getCell(cell.x + direction.x, cell.y + direction.y);
      const second = getCell(cell.x + direction.x * 2, cell.y + direction.y * 2);
      const target =
        second && isCellEmpty(second) && second.lockedRounds === 0
          ? second
          : first && isCellEmpty(first) && first.lockedRounds === 0
            ? first
            : null;
      if (target) {
        return {
          from: { x: cell.x, y: cell.y },
          to: { x: target.x, y: target.y },
        };
      }
    }
  }
  return null;
}

function runDriftFault() {
  const driftMove = getDriftMove();
  if (!driftMove) {
    return { positions: [], tag: "漂", summary: "指针漂移没找到可挪动目标" };
  }
  movePiece(driftMove.from.x, driftMove.from.y, driftMove.to.x, driftMove.to.y);
  applySkillProtection([driftMove.to]);
  return {
    positions: [driftMove.from, driftMove.to],
    tag: "漂",
    effectKind: "drift",
    summary: "指针漂移把一枚棋子甩出了原位",
  };
}

function getRollbackTarget() {
  const candidates = [...state.moveHistory]
    .reverse()
    .filter((record) => {
      if (record.actionType !== "place" || record.pieceType !== NORMAL || !record.stable) {
        return false;
      }
      const cell = getCell(record.x, record.y);
      return cell && cell.pieceOwner === record.actor && cell.pieceType === NORMAL;
    })
    .slice(0, 3);

  return candidates.length ? randomPick(candidates) : null;
}

function runRollbackFault() {
  const target = getRollbackTarget();
  if (!target) {
    return { positions: [], tag: "撤", summary: "缓存回滚没抓到可撤销的落子" };
  }
  removePiece(target.x, target.y);
  target.stable = false;
  return {
    positions: [{ x: target.x, y: target.y }],
    tag: "撤",
    effectKind: "rollback",
    summary: "缓存回滚撤掉了最近的一手关键棋",
  };
}

function getCrosswirePair() {
  const pairs = [];
  state.board.flat().forEach((cell) => {
    if (!cell.pieceOwner || cell.lockedRounds > 0) {
      return;
    }
    for (let offsetY = -2; offsetY <= 2; offsetY += 1) {
      for (let offsetX = -2; offsetX <= 2; offsetX += 1) {
        if (offsetX === 0 && offsetY === 0) {
          continue;
        }
        const neighbor = getCell(cell.x + offsetX, cell.y + offsetY);
        if (neighbor && neighbor.pieceOwner && neighbor.lockedRounds === 0) {
          const distance = Math.max(Math.abs(offsetX), Math.abs(offsetY));
          if (distance >= 1 && distance <= 2) {
            const bonus = neighbor.pieceOwner !== cell.pieceOwner ? 1 : 0;
            pairs.push({
              pair: [
                { x: cell.x, y: cell.y },
                { x: neighbor.x, y: neighbor.y },
              ],
              bonus,
            });
          }
        }
      }
    }
  });
  if (!pairs.length) {
    return null;
  }
  const preferred = pairs.filter((entry) => entry.bonus === 1);
  return randomPick((preferred.length ? preferred : pairs)).pair;
}

function runCrosswireFault() {
  const pair = getCrosswirePair();
  if (!pair) {
    return { positions: [], tag: "串", summary: "端口串线没找到可交换的棋子" };
  }
  const [first, second] = pair;
  swapPieces(first, second);
  applySkillProtection([first, second]);
  return {
    positions: [first, second],
    tag: "串",
    effectKind: "crosswire",
    summary: "端口串线强行交换了两枚棋子",
  };
}

function getSectorShuffleTarget() {
  const candidates = [];
  for (let y = 0; y < BOARD_SIZE - 2; y += 1) {
    for (let x = 0; x < BOARD_SIZE - 2; x += 1) {
      const cells = [];
      let locked = false;
      let occupied = 0;
      for (let offsetY = 0; offsetY <= 2; offsetY += 1) {
        for (let offsetX = 0; offsetX <= 2; offsetX += 1) {
          const cell = getCell(x + offsetX, y + offsetY);
          if (!cell) {
            continue;
          }
          cells.push(cell);
          if (cell.lockedRounds > 0) {
            locked = true;
          }
          if (cell.pieceOwner) {
            occupied += 1;
          }
        }
      }
      if (!locked && occupied >= 3) {
        candidates.push({ x, y, cells });
      }
    }
  }
  return candidates.length ? randomPick(candidates) : null;
}

function runSectorShuffleFault() {
  const target = getSectorShuffleTarget();
  if (!target) {
    return { positions: [], tag: "洗", effectKind: "shuffle", summary: "扇区洗牌没找到可旋转的区域" };
  }

  const snapshots = target.cells.map((cell) => ({
    x: cell.x,
    y: cell.y,
    pieceOwner: cell.pieceOwner,
    pieceType: cell.pieceType,
  }));

  target.cells.forEach((cell) => {
    markHistoryUnstable(cell.x, cell.y);
  });

  target.cells.forEach((cell) => {
    const localX = cell.x - target.x;
    const localY = cell.y - target.y;
    const sourceX = target.x + localY;
    const sourceY = target.y + (2 - localX);
    const source = snapshots.find((item) => item.x === sourceX && item.y === sourceY);
    cell.pieceOwner = source?.pieceOwner ?? null;
    cell.pieceType = source?.pieceType ?? null;
    cell.isLastMove = false;
  });

  const changedPositions = target.cells.map((cell) => ({ x: cell.x, y: cell.y }));
  applySkillProtection(changedPositions);

  return {
    positions: changedPositions,
    tag: "洗",
    effectKind: "shuffle",
    summary: "扇区洗牌旋转了一整块局部布局",
  };
}

function buildFaultWildEvent(faultId) {
  const labels = {
    mirror: "镜像协议又复制出了一颗残子，局面突然歪了一下。",
    drift: "指针漂移把一枚棋子扯出了原来的线路。",
    rollback: "缓存回滚撤掉了最近的一步关键棋。",
    crosswire: "端口串线把两枚棋子接错了位。",
    "sector-shuffle": "扇区洗牌把一整块局部布局拧转了方向。",
  };
  return labels[faultId];
}

function decayLocks() {
  state.board.flat().forEach((cell) => {
    if (cell.lockedRounds > 0) {
      cell.lockedRounds -= 1;
    }
  });
}

function collectLine(x, y, dx, dy, owner, pieceType) {
  const cells = [{ x, y }];
  let step = 1;
  while (true) {
    const cell = getCell(x + dx * step, y + dy * step);
    if (!cell || cell.pieceOwner !== owner || cell.pieceType !== pieceType) {
      break;
    }
    cells.push({ x: cell.x, y: cell.y });
    step += 1;
  }
  step = 1;
  while (true) {
    const cell = getCell(x - dx * step, y - dy * step);
    if (!cell || cell.pieceOwner !== owner || cell.pieceType !== pieceType) {
      break;
    }
    cells.unshift({ x: cell.x, y: cell.y });
    step += 1;
  }
  return cells;
}

function checkWinnerFromMove(x, y, owner) {
  const directions = [
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 1, dy: 1 },
    { dx: 1, dy: -1 },
  ];
  return directions.some(({ dx, dy }) => collectLine(x, y, dx, dy, owner, NORMAL).length >= 5);
}

function applySkillProtection(changedPositions) {
  dedupePositions(changedPositions).forEach((position) => {
    const cell = getCell(position.x, position.y);
    if (!cell || !cell.pieceOwner || cell.pieceType !== NORMAL) {
      return;
    }
    const directions = [
      { dx: 1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 1, dy: 1 },
      { dx: 1, dy: -1 },
    ];
    const createsFive = directions.some(({ dx, dy }) =>
      collectLine(position.x, position.y, dx, dy, cell.pieceOwner, NORMAL).length >= 5
    );
    if (createsFive) {
      cell.pieceType = BROKEN;
    }
  });
}

function getCandidateCells() {
  const occupied = state.board.flat().filter((cell) => cell.pieceOwner);
  if (!occupied.length) {
    return [{ x: 7, y: 7 }];
  }
  const map = new Map();
  occupied.forEach((cell) => {
    for (let offsetY = -2; offsetY <= 2; offsetY += 1) {
      for (let offsetX = -2; offsetX <= 2; offsetX += 1) {
        const target = getCell(cell.x + offsetX, cell.y + offsetY);
        if (target && isCellEmpty(target)) {
          map.set(`${target.x}-${target.y}`, { x: target.x, y: target.y });
        }
      }
    }
  });
  return [...map.values()];
}

function analyzeDirection(x, y, dx, dy, owner) {
  let count = 1;
  let openEnds = 0;

  let step = 1;
  while (true) {
    const cell = getCell(x + dx * step, y + dy * step);
    if (!cell) {
      break;
    }
    if (cell.pieceOwner === owner && cell.pieceType === NORMAL) {
      count += 1;
      step += 1;
      continue;
    }
    if (isCellEmpty(cell)) {
      openEnds += 1;
    }
    break;
  }

  step = 1;
  while (true) {
    const cell = getCell(x - dx * step, y - dy * step);
    if (!cell) {
      break;
    }
    if (cell.pieceOwner === owner && cell.pieceType === NORMAL) {
      count += 1;
      step += 1;
      continue;
    }
    if (isCellEmpty(cell)) {
      openEnds += 1;
    }
    break;
  }

  return { count, openEnds };
}

function patternScore(count, openEnds) {
  if (count >= 5) return 100000;
  if (count === 4 && openEnds === 2) return 16000;
  if (count === 4 && openEnds === 1) return 6000;
  if (count === 3 && openEnds === 2) return 2200;
  if (count === 3 && openEnds === 1) return 600;
  if (count === 2 && openEnds === 2) return 180;
  if (count === 2 && openEnds === 1) return 50;
  return 12;
}

function evaluateMove(x, y, owner) {
  const cell = getCell(x, y);
  if (!cell || !isCellEmpty(cell)) {
    return -Infinity;
  }
  const directions = [
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 1, dy: 1 },
    { dx: 1, dy: -1 },
  ];
  return directions.reduce((score, { dx, dy }) => {
    const pattern = analyzeDirection(x, y, dx, dy, owner);
    return score + patternScore(pattern.count, pattern.openEnds);
  }, 0);
}

function wouldNormalMoveWin(x, y, owner) {
  const cell = getCell(x, y);
  if (!cell || !isCellEmpty(cell)) {
    return false;
  }
  const directions = [
    { dx: 1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 1, dy: 1 },
    { dx: 1, dy: -1 },
  ];
  return directions.some(({ dx, dy }) => analyzeDirection(x, y, dx, dy, owner).count >= 5);
}

function centerBiasScore(x, y) {
  const distance = Math.abs(7 - x) + Math.abs(7 - y);
  return Math.max(0, 18 - distance * 2);
}

function localPressureScore(x, y, owner) {
  let score = 0;
  for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
    for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
      if (offsetX === 0 && offsetY === 0) {
        continue;
      }
      const cell = getCell(x + offsetX, y + offsetY);
      if (!cell) {
        continue;
      }
      if (cell.pieceOwner === owner && cell.pieceType === NORMAL) {
        score += 18;
      } else if (cell.pieceOwner === owner && cell.pieceType === BROKEN) {
        score += 6;
      }
    }
  }
  return score;
}

function chooseBestScoredMove(candidates, primaryOwner, secondaryOwner, defenseWeight) {
  let best = candidates[0];
  let bestScore = -Infinity;
  candidates.forEach((candidate) => {
    const primaryScore = evaluateMove(candidate.x, candidate.y, primaryOwner);
    const secondaryScore = evaluateMove(candidate.x, candidate.y, secondaryOwner) * defenseWeight;
    const score = primaryScore + secondaryScore + centerBiasScore(candidate.x, candidate.y) + localPressureScore(candidate.x, candidate.y, primaryOwner);
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  });
  return best;
}

function chooseOpeningPressure(candidates) {
  if (state.aiMoveCount > 1) {
    return null;
  }
  const preferred = [
    { x: 7, y: 7 },
    { x: 7, y: 6 },
    { x: 8, y: 7 },
    { x: 6, y: 7 },
    { x: 7, y: 8 },
    { x: 8, y: 8 },
    { x: 6, y: 6 },
  ];
  return preferred.find((move) =>
    candidates.some((candidate) => candidate.x === move.x && candidate.y === move.y)
  );
}

function chooseAiMove() {
  const candidates = getCandidateCells();
  if (!candidates.length) {
    return { x: 7, y: 7 };
  }

  const winningMoves = candidates.filter((candidate) => wouldNormalMoveWin(candidate.x, candidate.y, AI));
  if (winningMoves.length) {
    return chooseBestScoredMove(winningMoves, AI, PLAYER, 1.15);
  }

  const blockingMoves = candidates.filter((candidate) => wouldNormalMoveWin(candidate.x, candidate.y, PLAYER));
  if (blockingMoves.length) {
    return chooseBestScoredMove(blockingMoves, AI, PLAYER, 1.3);
  }

  const openingMove = chooseOpeningPressure(candidates);
  if (openingMove) {
    return openingMove;
  }

  return chooseBestScoredMove(candidates, AI, PLAYER, 1);
}

function assessDanger() {
  const aiThreat = getCandidateCells().some((candidate) => evaluateMove(candidate.x, candidate.y, AI) >= 16000);
  if (aiThreat) {
    setBroadcast(randomPick(broadcastPools.danger));
  } else if (!state.selectedSkillId) {
    setBroadcast(randomPick(broadcastPools.playerTurn));
  }
}

function finishGame() {
  const won = state.winner === PLAYER;
  elements.resultKicker.textContent = won ? "目标已击穿" : "连接中断";
  elements.resultTitle.textContent = randomPick(won ? resultTexts.win : resultTexts.lose);
  elements.resultSummary.textContent = won
    ? "你靠棋力活到了它逻辑爆炸的窗口期，并成功完成了终结。"
    : "这次超算没给出足够大的破绽，但你已经更接近抓住它的故障节奏了。";
  elements.resultTurns.textContent = String(state.roundCount);
  elements.resultFaults.textContent = String(state.faultCount);
  elements.resultWild.textContent = state.lastWildEvent;
  elements.resultModal.classList.remove("hidden");
}

function closeResultModal() {
  elements.resultModal.classList.add("hidden");
}

function shuffle(list) {
  for (let index = list.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [list[index], list[randomIndex]] = [list[randomIndex], list[index]];
  }
  return list;
}

function bindEvents() {
  elements.restartTopButton.addEventListener("click", startGame);
  elements.restartButton.addEventListener("click", startGame);
  document.querySelectorAll("[data-close-modal]").forEach((button) => {
    button.addEventListener("click", () => {
      closeResultModal();
    });
  });
}

function boot() {
  initializeArchive();
  createPlayerSkillButtons();
  createAiFaultCards();
  bindEvents();
  startGame();
}

boot();
