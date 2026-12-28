(function () {
  "use strict";

  const BW = (window.BW = window.BW || {});
  const M = BW.Math;
  const E = BW.Entities;

  const STORAGE_KEY = "breezeworks_progress_v1";
  const MACHINE_SCORE = 100;
  const LEVEL_CLEAR_BONUS = 250;
  const POINTS_PER_REMAINING_SECOND = 10;

  class Game {
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.renderer = new BW.Renderer(this.canvas);
      this.windSolver = new BW.WindSolver();

      this.mode = "title"; // 'title' | 'playing' | 'paused' | 'win' | 'timeout'
      this.levelsOpen = false;
      this.levelIndex = 0;
      this.state = null;
      this.progress = this._loadProgress();

      this.time = 0;
      this.levelTime = 0;
      this.gustsUsed = 0;
      this.levelScore = 0;
      this.scoredMachines = new Set();
      this.gustBoost = 0; // active burst 0..1
      this.gustCooldown = 0; // remaining cooldown seconds
      this.gustMaxCooldown = 2.0;

      this.showHints = false;
      this.hasInteracted = false;
      this.lastFrameAt = 0;
      this.accumulator = 0;
      this.fixedDt = 1 / 60;

      this._cacheDom();
      this.input = new BW.InputController(this.canvas, this.renderer, {
        getState: () => this.state,
        isOverlayOpen: () => this.mode !== "playing" || this.levelsOpen,
        isLevelsOpen: () => this.levelsOpen,
        onInteract: () => {
          if (!this.hasInteracted) {
            this.hasInteracted = true;
            this.dom.hudBottom.classList.add("faded");
          }
        },
        onGust: () => this.triggerGust(),
        onReset: () => this.loadLevel(this.levelIndex),
        onNext: () => {
          if (this.levelIndex < BW.LEVELS.length - 1 && this.isLevelUnlocked(this.levelIndex + 1)) {
            this.loadLevel(this.levelIndex + 1);
          }
        },
        onPrev: () => {
          if (this.levelIndex > 0) this.loadLevel(this.levelIndex - 1);
        },
        onToggleHint: () => this.toggleHint(),
        onToggleMute: () => this.toggleMute(),
        onToggleLevels: () => this.toggleLevelsModal(),
        onTogglePause: () => this.togglePause(),
      });

      this._bindUi();
      window.addEventListener("resize", () => this.renderer.resize());

      // Load level 1 live behind the title screen!
      this.loadLevel(0, true);
      this.lastFrameAt = performance.now();
      requestAnimationFrame((t) => this._loop(t));
    }

    _cacheDom() {
      this.dom = {
        hudTop: document.getElementById("hud-top"),
        hudBottom: document.getElementById("hud-bottom"),
        hudLevelNum: document.getElementById("hud-level-num"),
        hudLevelTotal: document.getElementById("hud-level-total"),
        hudLevelTitle: document.getElementById("hud-level-title"),
        hudObjectives: document.getElementById("hud-objectives"),
        btnPrev: document.getElementById("btn-prev"),
        btnNext: document.getElementById("btn-next"),
        btnGust: document.getElementById("btn-gust"),
        btnPause: document.getElementById("btn-pause"),
        iconPause: document.getElementById("icon-pause"),
        iconResume: document.getElementById("icon-resume"),
        gustFill: document.getElementById("gust-cooldown-fill"),
        btnHint: document.getElementById("btn-hint"),
        btnReset: document.getElementById("btn-reset"),
        btnLevels: document.getElementById("btn-levels"),
        btnMenu: document.getElementById("btn-menu"),
        btnMute: document.getElementById("btn-mute"),
        iconSoundOn: document.getElementById("icon-sound-on"),
        iconSoundOff: document.getElementById("icon-sound-off"),
        overlayTitle: document.getElementById("overlay-title"),
        btnPlay: document.getElementById("btn-play"),
        btnTitleLevels: document.getElementById("btn-title-levels"),
        overlayLevels: document.getElementById("overlay-levels"),
        btnCloseLevels: document.getElementById("btn-close-levels"),
        levelsGrid: document.getElementById("levels-grid"),
        overlayPause: document.getElementById("overlay-pause"),
        btnResume: document.getElementById("btn-resume"),
        btnPauseRestart: document.getElementById("btn-pause-restart"),
        btnPauseMenu: document.getElementById("btn-pause-menu"),
        overlayWin: document.getElementById("overlay-win"),
        winCard: document.querySelector(".win-card"),
        winBadge: document.getElementById("win-badge"),
        winTitle: document.getElementById("win-title"),
        winStars: document.getElementById("win-stars"),
        winTime: document.getElementById("win-time"),
        winGusts: document.getElementById("win-gusts"),
        winScore: document.getElementById("win-score"),
        btnWinReplay: document.getElementById("btn-win-replay"),
        btnWinNext: document.getElementById("btn-win-next"),
        btnWinMenu: document.getElementById("btn-win-menu"),
      };
      this.dom.hudLevelTotal.textContent = String(BW.LEVELS.length).padStart(2, "0");
    }

    _bindUi() {
      this.dom.btnPlay.addEventListener("click", () => {
        BW.Audio.unlock();
        this.mode = "playing";
        this.dom.overlayTitle.classList.add("hidden");
        this.dom.hudTop.classList.remove("hidden");
        this.dom.hudBottom.classList.remove("hidden");
        this.loadLevel(this.levelIndex);
      });

      this.dom.btnTitleLevels.addEventListener("click", () => {
        BW.Audio.unlock();
        this.openLevelsModal();
      });

      this.dom.btnPause.addEventListener("click", () => this.togglePause());
      this.dom.btnResume.addEventListener("click", () => this.resumeGame());
      this.dom.btnPauseRestart.addEventListener("click", () => this.loadLevel(this.levelIndex));
      this.dom.btnPauseMenu.addEventListener("click", () => this.showMainMenu());
      this.dom.btnMenu.addEventListener("click", () => this.showMainMenu());
      this.dom.btnWinMenu.addEventListener("click", () => this.showMainMenu());

      document.addEventListener("click", (event) => {
        const button = event.target instanceof Element ? event.target.closest("button") : null;
        if (!button || button.disabled || button.id === "btn-gust" || button.id === "btn-hint") return;
        BW.Audio.unlock();
        BW.Audio.playButton();
      });

      this.dom.btnLevels.addEventListener("click", () => this.toggleLevelsModal());
      this.dom.btnCloseLevels.addEventListener("click", () => this.closeLevelsModal());
      this.dom.overlayLevels.addEventListener("click", (e) => {
        if (e.target === this.dom.overlayLevels) this.closeLevelsModal();
      });

      this.dom.btnPrev.addEventListener("click", () => {
        if (this.levelIndex > 0) this.loadLevel(this.levelIndex - 1);
      });
      this.dom.btnNext.addEventListener("click", () => {
        if (this.levelIndex < BW.LEVELS.length - 1 && this.isLevelUnlocked(this.levelIndex + 1)) {
          this.loadLevel(this.levelIndex + 1);
        }
      });
      this.dom.btnGust.addEventListener("click", () => {
        BW.Audio.unlock();
        this.triggerGust();
      });
      this.dom.btnHint.addEventListener("click", () => this.toggleHint());
      this.dom.btnReset.addEventListener("click", () => this.loadLevel(this.levelIndex));
      this.dom.btnMute.addEventListener("click", () => this.toggleMute());

      this.dom.btnWinReplay.addEventListener("click", () => this.loadLevel(this.levelIndex));
      this.dom.btnWinNext.addEventListener("click", () => {
        if (this.mode === "timeout") {
          this.loadLevel(this.levelIndex);
          return;
        }
        if (this.levelIndex < BW.LEVELS.length - 1) {
          if (this.isLevelUnlocked(this.levelIndex + 1)) {
            this.loadLevel(this.levelIndex + 1);
          }
        } else {
          this.openLevelsModal();
        }
      });
    }

    togglePause() {
      if (this.levelsOpen) {
        this.closeLevelsModal();
      } else if (this.mode === "playing") {
        this.mode = "paused";
        this.dom.overlayPause.classList.remove("hidden");
        this._updatePauseButton();
        BW.Audio.updateWind(0, 0);
      } else if (this.mode === "paused") {
        this.resumeGame();
      }
    }

    resumeGame() {
      if (this.mode !== "paused") return;
      this.mode = "playing";
      this.dom.overlayPause.classList.add("hidden");
      this._updatePauseButton();
    }

    _updatePauseButton() {
      const paused = this.mode === "paused";
      this.dom.btnPause.setAttribute("aria-label", paused ? "Resume game" : "Pause game");
      this.dom.btnPause.title = paused ? "Resume game" : "Pause game";
      this.dom.btnPause.setAttribute("aria-pressed", String(paused));
      this.dom.iconPause.classList.toggle("hidden", paused);
      this.dom.iconResume.classList.toggle("hidden", !paused);
    }

    showMainMenu() {
      this.mode = "title";
      this.levelsOpen = false;
      this.loadLevel(0, true);
      this.dom.overlayTitle.classList.remove("hidden");
      this.dom.overlayLevels.classList.add("hidden");
      this.dom.overlayPause.classList.add("hidden");
      this.dom.overlayWin.classList.add("hidden");
      this.dom.hudTop.classList.add("hidden");
      this.dom.hudBottom.classList.add("hidden");
      this._updatePauseButton();
    }

    _loadProgress() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : {};
      } catch (_e) {
        return {};
      }
    }

    _saveProgress() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
      } catch (_e) {
        // Ignore storage errors
      }
    }

    isLevelUnlocked(index) {
      if (!Number.isInteger(index) || index < 0 || index >= BW.LEVELS.length) return false;
      if (index === 0) return true;

      // Require a continuous completion chain so stale or edited progress cannot skip levels.
      for (let i = 0; i < index; i++) {
        const completed = this.progress[BW.LEVELS[i].id];
        if (!completed || completed.stars < 1) return false;
      }
      return true;
    }

    loadLevel(index, keepTitleMode = false) {
      if (!Number.isInteger(index) || !this.isLevelUnlocked(index)) return false;
      this.levelIndex = index;
      const def = BW.LEVELS[this.levelIndex];

      this.state = {
        id: def.id,
        title: def.title,
        parTime: def.parTime || 20,
        timeLimit: def.timeLimit || null,
        isTutorial: Boolean(def.isTutorial),
        objectiveText: def.objectiveText || null,
        emitters: (def.emitters || []).map(E.createEmitter),
        windmills: (def.windmills || []).map(E.createWindmill),
        vanes: (def.vanes || []).map(E.createVane),
        obstacles: (def.obstacles || []).map(E.createObstacle),
        gates: (def.gates || []).map(E.createGate),
        orbs: (def.orbs || []).map(E.createOrb),
        pads: (def.pads || []).map(E.createPad),
        valves: (def.valves || []).map(E.createValve),
        gears: (def.gears || []).map(E.createGear),
        conduits: (def.conduits || []).map(E.createConduit),
        hints: def.hints || [],
        channels: {},
        confetti: [],
        toasts: [],
      };

      this.windSolver.resetParticles();
      this.input.clearSelection();

      this.levelTime = 0;
      this.gustsUsed = 0;
      this.levelScore = 0;
      this.scoredMachines.clear();
      this.gustBoost = 0;
      this.gustCooldown = 0;
      this.showHints = false;
      this.dom.btnHint.classList.remove("active");

      this.dom.overlayWin.classList.add("hidden");
      this.dom.overlayPause.classList.add("hidden");
      this.dom.btnWinReplay.classList.remove("hidden");
      if (this.dom.winCard) this.dom.winCard.classList.remove("final-win");
      this.closeLevelsModal();

      if (!keepTitleMode) {
        this.mode = "playing";
        this.dom.overlayTitle.classList.add("hidden");
        this.dom.hudTop.classList.remove("hidden");
        this.dom.hudBottom.classList.remove("hidden");
      }
      this._updatePauseButton();

      // On title screen preview, pre-aim level 1's redirector windmill down so the live background hums beautifully!
      if (keepTitleMode && this.levelIndex === 0 && this.state.windmills[0]) {
        this.state.windmills[0].windAngle = M.degToRad(90);
        this.state.windmills[0].outSpool = 1;
        this.state.windmills[0].angularVelocity = 8.2;
      }

      // Auto-select the first rotatable windmill so beginners see the highlight,
      // direction badge, drag handle, and aim preview immediately!
      if (!keepTitleMode) {
        const firstRot = this.state.windmills.find((w) => w.rotatable);
        if (firstRot) this.input.selected = firstRot;
      }

      this._updateHudMeta();
      this._buildObjectivePips();

      // Immediate solve so frame 1 already shows wind beams
      this.windSolver.solve(this.state, 0);
      return true;
    }

    _updateHudMeta() {
      this.dom.hudLevelNum.textContent = String(this.levelIndex + 1).padStart(2, "0");
      this.dom.hudLevelTitle.textContent = this.state.title;
      this.dom.btnPrev.disabled = this.levelIndex === 0;
      this.dom.btnNext.disabled =
        this.levelIndex === BW.LEVELS.length - 1 || !this.isLevelUnlocked(this.levelIndex + 1);
    }

    _buildObjectivePips() {
      const container = this.dom.hudObjectives;
      container.innerHTML = "";
      this.objPips = [];

      const score = document.createElement("div");
      score.className = "obj-pip score-pip";
      score.setAttribute("aria-label", "Current level score");
      score.setAttribute("aria-live", "polite");
      score.setAttribute("aria-atomic", "true");
      score.innerHTML = `<span class="obj-label"></span>`;
      container.appendChild(score);
      this.scoreLabel = score.querySelector(".obj-label");
      this._updateScoreDisplay();

      this.timeLimitEl = null;
      const timer = document.createElement("div");
      timer.className = "obj-pip time-pip";
      timer.innerHTML = `<span class="obj-label"></span>`;
      container.appendChild(timer);
      this.timeLimitEl = timer;

      const goals = this.state.windmills.filter((w) => w.isGoal);
      const r = 9;
      const circ = 2 * Math.PI * r;

      goals.forEach((wm, idx) => {
        const ch = BW.CHANNELS[wm.channel] || BW.CHANNELS.teal;
        const pip = document.createElement("div");
        pip.className = "obj-pip machine-pip remaining";
        pip.setAttribute("aria-label", `Dynamo D${idx + 1} remaining`);
        pip.innerHTML = `
          <div class="obj-ring">
            <svg viewBox="0 0 24 24" width="24" height="24">
              <circle cx="12" cy="12" r="${r}" fill="none" stroke="rgba(34,48,60,0.14)" stroke-width="3.2"/>
              <circle class="obj-arc" cx="12" cy="12" r="${r}" fill="none" stroke="${ch.main}" stroke-width="3.2" stroke-linecap="round"
                stroke-dasharray="${circ}" stroke-dashoffset="${circ}"/>
            </svg>
          </div>
          <span class="obj-label">D${idx + 1} · 0%</span>
        `;
        container.appendChild(pip);
        this.objPips.push({
          wm,
          el: pip,
          arc: pip.querySelector(".obj-arc"),
          label: pip.querySelector(".obj-label"),
          circ,
          color: ch.main,
          idx: idx + 1,
        });
      });
      this._updateObjectivePips();
    }

    _updateObjectivePips() {
      if (this.timeLimitEl) {
        const countdown = Boolean(this.state.timeLimit);
        const seconds = countdown
          ? Math.max(0, this.state.timeLimit - this.levelTime)
          : this.levelTime;
        const timeText = this._formatClock(seconds, countdown);
        this.timeLimitEl.querySelector(".obj-label").textContent =
          `${countdown ? "LEFT" : "TIME"} · ${timeText}`;
        this.timeLimitEl.classList.toggle("time-warning", countdown && seconds <= 10);
        this.timeLimitEl.setAttribute(
          "aria-label",
          countdown ? `${timeText} remaining` : `Elapsed time ${timeText}`
        );
      }
      for (const p of this.objPips) {
        const pct = Math.round(p.wm.charge * 100);
        const offset = p.circ * (1 - p.wm.charge);
        p.arc.style.strokeDashoffset = offset;
        const full = p.wm.charge >= 1;
        p.arc.setAttribute("stroke", full ? "#26a87b" : p.color);
        p.el.classList.toggle("charged", full);
        p.el.classList.toggle("activated", full);
        p.el.classList.toggle("remaining", !full);
        p.el.classList.toggle("charging", !full && p.wm.active);
        p.el.setAttribute(
          "aria-label",
          full
            ? `Dynamo D${p.idx} activated`
            : `Dynamo D${p.idx} remaining, ${pct}% charged`
        );
        p.label.textContent = full
          ? `D${p.idx} · ACTIVE`
          : `D${p.idx} · ${p.wm.active ? "CHARGING" : "WAITING"}`;
      }
    }

    _formatClock(seconds, roundUp = false) {
      const total = Math.max(0, roundUp ? Math.ceil(seconds) : Math.floor(seconds));
      const minutes = Math.floor(total / 60);
      const remainder = total % 60;
      return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
    }

    _updateScoreDisplay() {
      if (this.scoreLabel) {
        this.scoreLabel.textContent = `SCORE · ${this.levelScore.toLocaleString()}`;
      }
    }

    triggerGust() {
      if (this.mode !== "playing" || this.levelsOpen) return;
      if (this.gustCooldown > 0) return;

      this.gustBoost = 1.0;
      this.gustCooldown = this.gustMaxCooldown;
      this.gustsUsed += 1;
      BW.Audio.playGust();
    }

    toggleHint() {
      this.showHints = !this.showHints;
      this.dom.btnHint.classList.toggle("active", this.showHints);
      BW.Audio.playTick(this.showHints ? 1.2 : 0.85);
    }

    toggleMute() {
      const muted = BW.Audio.toggleMute();
      this.dom.iconSoundOn.classList.toggle("hidden", muted);
      this.dom.iconSoundOff.classList.toggle("hidden", !muted);
    }

    toggleLevelsModal() {
      if (this.levelsOpen) this.closeLevelsModal();
      else this.openLevelsModal();
    }

    openLevelsModal() {
      this.levelsOpen = true;
      this.dom.overlayLevels.classList.remove("hidden");
      this._renderLevelsGrid();
    }

    closeLevelsModal() {
      this.levelsOpen = false;
      this.dom.overlayLevels.classList.add("hidden");
    }

    _renderLevelsGrid() {
      const grid = this.dom.levelsGrid;
      grid.innerHTML = "";
      BW.LEVELS.forEach((lvl, idx) => {
        const saved = this.progress[lvl.id];
        const stars = saved ? saved.stars : 0;
        const unlocked = this.isLevelUnlocked(idx);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className =
          "level-tile" +
          (idx === this.levelIndex ? " current" : "") +
          (stars > 0 ? " done" : "") +
          (!unlocked ? " locked" : "");
        btn.disabled = !unlocked;
        if (!unlocked) {
          btn.setAttribute(
            "aria-label",
            `Level ${lvl.id}, locked. Complete level ${lvl.id - 1} to unlock.`
          );
          btn.title = `Complete level ${lvl.id - 1} to unlock`;
        }
        const badge = unlocked ? "★".repeat(stars) + "☆".repeat(3 - stars) : "LOCKED";
        btn.innerHTML = `
          <span class="tile-num">${String(lvl.id).padStart(2, "0")}</span>
          <span class="tile-name">${lvl.title}</span>
          ${
            unlocked
              ? `<span class="tile-stars">${badge}</span>`
              : `<span class="tile-lock"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="8" rx="1.5"/><path d="M5 7V5a3 3 0 0 1 6 0v2"/></svg><span>${badge}</span></span>`
          }
        `;
        if (unlocked) {
          btn.addEventListener("click", () => {
            BW.Audio.unlock();
            this.loadLevel(idx);
          });
        }
        grid.appendChild(btn);
      });
    }

    _spawnConfetti() {
      const colors = ["#1796a4", "#eea01c", "#e56b4f", "#26a87b", "#f7d46c", "#7c63c9"];
      const goals = this.state.windmills.filter((w) => w.isGoal);
      for (const wm of goals) {
        for (let i = 0; i < 36; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 120 + Math.random() * 260;
          this.state.confetti.push({
            x: wm.x,
            y: wm.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 120,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 10,
            w: 6 + Math.random() * 6,
            h: 4 + Math.random() * 4,
            color: colors[i % colors.length],
            life: 1.6 + Math.random() * 0.9,
          });
        }
      }
    }

    _triggerWin() {
      this.mode = "win";
      BW.Audio.playWin();
      this._spawnConfetti();

      const par = this.state.parTime;
      let stars = 1;
      if (this.levelTime <= par * 2.2) stars = 2;
      if (this.levelTime <= par * 1.45 && this.gustsUsed <= 2) stars = 3;
      if (this.showHints) stars = Math.min(stars, 2);

      const scoreTimeLimit = this.state.timeLimit || this.state.parTime;
      const timeBonus =
        Math.floor(Math.max(0, scoreTimeLimit - this.levelTime) * POINTS_PER_REMAINING_SECOND);
      this.levelScore += LEVEL_CLEAR_BONUS + timeBonus;
      this._updateScoreDisplay();

      const prev = this.progress[this.state.id];
      if (!prev || stars > prev.stars || (stars === prev.stars && this.levelTime < prev.time)) {
        this.progress[this.state.id] = { stars, time: this.levelTime };
        this._saveProgress();
      }

      const isFinal = this.levelIndex === BW.LEVELS.length - 1;
      this.dom.winCard.classList.toggle("final-win", isFinal);
      this.dom.winBadge.textContent = isFinal ? "Victory — Windmaster!" : "Level Completed";
      this.dom.winTitle.textContent = isFinal ? "All Machines Awakened" : this.state.title;
      this.dom.winTime.textContent = this.levelTime.toFixed(1) + "s";
      this.dom.winGusts.textContent = String(this.gustsUsed);
      this.dom.winScore.textContent = this.levelScore.toLocaleString();
      this.dom.winStars.innerHTML = [1, 2, 3]
        .map((n) => `<span class="${n <= stars ? "star-on" : "star-off"}">★</span>`)
        .join("");

      this.dom.btnWinNext.querySelector("span").textContent = isFinal ? "All Levels" : "Continue";

      // Small celebratory beat before showing the victory card
      setTimeout(() => {
        if (this.mode === "win") {
          this.dom.overlayWin.classList.remove("hidden");
        }
      }, 520);
    }

    _triggerTimeout() {
      if (this.mode !== "playing") return;
      this.mode = "timeout";
      BW.Audio.playDefeat();
      BW.Audio.updateWind(0, 0);
      this.dom.winBadge.textContent = "Game Over";
      this.dom.winTitle.textContent = "Time ran out";
      this.dom.winTime.textContent = this.levelTime.toFixed(1) + "s";
      this.dom.winGusts.textContent = String(this.gustsUsed);
      this.dom.winScore.textContent = this.levelScore.toLocaleString();
      this.dom.winStars.innerHTML = [1, 2, 3]
        .map(() => `<span class="star-off">★</span>`)
        .join("");
      this.dom.btnWinReplay.classList.add("hidden");
      this.dom.btnWinNext.querySelector("span").textContent = "Restart Level";
      this.dom.overlayWin.classList.remove("hidden");
    }

    _stepPhysics(dt) {
      const s = this.state;
      if (!s || this.mode === "paused" || this.mode === "timeout") return;

      if (this.mode === "playing" && !this.levelsOpen) {
        this.levelTime += dt;
        if (s.timeLimit && this.levelTime >= s.timeLimit) {
          this._triggerTimeout();
          return;
        }
      }

      // Move pistons and storm hazards; rotate timing barriers around their pivots.
      for (const obs of s.obstacles) {
        obs.prevCurX = obs.curX;
        obs.prevCurY = obs.curY;
        obs.prevAngle = obs.angle;
        if (obs.kind === "moving" || obs.kind === "hazard") {
          obs.phase += (2 * Math.PI / obs.period) * dt;
          const travel = 0.5 - 0.5 * Math.cos(obs.phase);
          obs.curX = obs.x + obs.moveDx * travel;
          obs.curY = obs.y + obs.moveDy * travel;
        }
        if (obs.kind === "rotating") {
          obs.angle += obs.angularSpeed * dt;
        }
      }

      // Decay gust burst & cooldown
      if (this.gustBoost > 0) this.gustBoost = Math.max(0, this.gustBoost - dt * 1.15);
      if (this.gustCooldown > 0) this.gustCooldown = Math.max(0, this.gustCooldown - dt);

      // 1. Solve unified wind beams, torque on windmills, and force on orbs
      this.windSolver.solve(s, this.gustBoost);

      // 2. Update windmills angular physics & charge
      const chMap = {};
      let activeFlowSum = 0;

      for (const wm of s.windmills) {
        const targetVel = M.clamp(wm.torqueInput, 0, 1.35) * wm.maxAngularVelocity;
        const accel = targetVel > wm.angularVelocity ? 3.8 : 1.7;
        wm.angularVelocity = M.damp(wm.angularVelocity, targetVel, accel, dt);
        wm.angle += wm.angularVelocity * dt;
        wm.power = M.clamp(wm.angularVelocity / wm.maxAngularVelocity, 0, 1);
        wm.active = wm.power >= wm.threshold;
        if (wm.activateFlash > 0) {
          wm.activateFlash = Math.max(0, wm.activateFlash - dt * 1.55);
        }

        // Immediate tactile & visual feedback the moment a machine gets sufficient wind!
        if (wm.active && !wm.wasActive) {
          wm.activateFlash = 1.0;
          if (this.mode === "playing") {
            BW.Audio.playMachineActive();
            const label = wm.isGoal ? "CHARGING!" : wm.canRedirect ? "WIND ON!" : "ACTIVE!";
            s.toasts.push({
              x: wm.x,
              y: wm.y - wm.radius - 16,
              text: label,
              color: "#26a87b",
              life: 1.05,
            });
          }
        }
        wm.wasActive = wm.active;

        if (wm.canRedirect) {
          // Only spool outgoing wind when actively receiving real upstream wind and spinning
          const targetOut = wm.receivingWind && wm.active ? 1 : 0;
          wm.outSpool = M.damp(wm.outSpool, targetOut, targetOut ? 6.5 : 4.2, dt);
        }
        activeFlowSum += wm.power;

        if (!wm.isGoal && wm.outputChannel && wm.active) {
          chMap[wm.outputChannel] = true;
        }

        if (wm.isGoal) {
          const prevFull = wm.charge >= 1;
          if (wm.active) {
            wm.charge = Math.min(1, wm.charge + dt / wm.chargeTime);
          } else if (this.mode !== "win") {
            wm.charge = Math.max(0, wm.charge - dt * 0.28);
          }
          if (wm.charge >= 1 && !prevFull && this.mode === "playing") {
            BW.Audio.playDynamoCharged();
            if (!this.scoredMachines.has(wm.id)) {
              this.scoredMachines.add(wm.id);
              this.levelScore += MACHINE_SCORE;
              this._updateScoreDisplay();
            }
          }
        }
      }

      // 3. Update valves & collect their channel outputs
      for (const valve of s.valves) {
        valve.anim = M.damp(valve.anim, valve.on ? 1 : 0, 14, dt);
        if (valve.on && valve.outputChannel) {
          chMap[valve.outputChannel] = true;
        }
      }

      // 4. Update rolling brass orbs & pressure pads using shared BW.PHYSICS constants
      const P = BW.PHYSICS;
      for (const orb of s.orbs) {
        orb.vy += P.GRAVITY * dt;
        orb.vx += orb.windFx * P.ORB_WIND_ACCEL * dt;
        orb.vy += orb.windFy * (P.ORB_WIND_ACCEL * 0.48) * dt;

        orb.vx *= Math.exp((orb.grounded ? -P.ORB_GROUND_DRAG : -P.ORB_AIR_DRAG) * dt);
        orb.vy *= Math.exp(-0.22 * dt);

        orb.x += orb.vx * dt;
        orb.y += orb.vy * dt;
        orb.grounded = false;

        // Collide against obstacles (walls AND grates block orbs!)
        for (const obs of s.obstacles) {
          if (obs.kind === "damper") continue;
          const hit = M.circleRectResolve(orb.x, orb.y, orb.radius, obs.x, obs.y, obs.w, obs.h);
          if (hit) {
            orb.x += hit.nx * hit.depth;
            orb.y += hit.ny * hit.depth;
            const vn = orb.vx * hit.nx + orb.vy * hit.ny;
            if (vn < 0) {
              if (Math.abs(vn) > 65) BW.Audio.playBounce(Math.min(1, Math.abs(vn) / 280));
              orb.vx -= 1.28 * vn * hit.nx;
              orb.vy -= 1.28 * vn * hit.ny;
            }
            if (hit.ny < -0.5) orb.grounded = true;
          }
        }

        // Collide against blast gates
        for (const gate of s.gates) {
          const hit = M.circleRectResolve(orb.x, orb.y, orb.radius, gate.curX, gate.curY, gate.w, gate.h);
          if (hit) {
            orb.x += hit.nx * hit.depth;
            orb.y += hit.ny * hit.depth;
            const vn = orb.vx * hit.nx + orb.vy * hit.ny;
            if (vn < 0) {
              orb.vx -= 1.25 * vn * hit.nx;
              orb.vy -= 1.25 * vn * hit.ny;
            }
            if (hit.ny < -0.5) orb.grounded = true;
          }
        }

        // Stage side bounds
        if (orb.x - orb.radius < 38) {
          orb.x = 38 + orb.radius;
          orb.vx = Math.abs(orb.vx) * 0.4;
        }
        if (orb.x + orb.radius > BW.WORLD_W - 38) {
          orb.x = BW.WORLD_W - 38 - orb.radius;
          orb.vx = -Math.abs(orb.vx) * 0.4;
        }
        if (orb.y + orb.radius > BW.WORLD_H - 36) {
          orb.y = BW.WORLD_H - 36 - orb.radius;
          orb.vy = -Math.abs(orb.vy) * 0.25;
          orb.grounded = true;
        }

        // Realistic visual roll angle
        orb.angle += (orb.vx * dt) / orb.radius;
      }

      for (const pad of s.pads) {
        let pressed = false;
        for (const orb of s.orbs) {
          const overlapX = orb.x >= pad.x - orb.radius * 0.5 && orb.x <= pad.x + pad.w + orb.radius * 0.5;
          const overlapY = orb.y + orb.radius >= pad.y - 6 && orb.y - orb.radius <= pad.y + pad.h + 4;
          if (overlapX && overlapY) {
            pressed = true;
            break;
          }
        }
        if (pressed && !pad.pressed) BW.Audio.playSwitch(true);
        pad.pressed = pressed;
        pad.depress = M.damp(pad.depress, pressed ? 1 : 0, 14, dt);
        if (pressed && pad.outputChannel) {
          chMap[pad.outputChannel] = true;
        }
      }

      s.channels = chMap;

      // 5. Update booster fans, blast gates, conduits, dampers, and gears
      for (const em of s.emitters) {
        if (em.isBooster) {
          const targetOn = Boolean(em.triggerChannel && chMap[em.triggerChannel]);
          em.active = targetOn;
          em.spool = M.damp(em.spool, targetOn ? 1 : 0, targetOn ? 4.5 : 2.2, dt);
        }
      }

      for (const gate of s.gates) {
        const powered = Boolean(gate.triggerChannel && chMap[gate.triggerChannel]);
        const shouldOpen = gate.invert ? !powered : powered;
        if (shouldOpen !== gate.wasOpen) {
          if (this.mode === "playing") BW.Audio.playGate(shouldOpen);
          gate.wasOpen = shouldOpen;
        }
        gate.openAmount = M.damp(gate.openAmount, shouldOpen ? 1 : 0, 5.2, dt);
        gate.curX = gate.x + gate.openDx * gate.openAmount;
        gate.curY = gate.y + gate.openDy * gate.openAmount;
      }

      for (const conduit of s.conduits) {
        conduit.active = Boolean(conduit.triggerChannel && chMap[conduit.triggerChannel]);
      }

      for (const obs of s.obstacles) {
        if (obs.kind === "damper") {
          obs.flapOpen = M.damp(obs.flapOpen, obs.flapTarget, 10, dt);
        }
      }

      for (const gear of s.gears) {
        if (gear.linkedWindmill) {
          const wm = s.windmills.find((w) => w.id === gear.linkedWindmill);
          if (wm) {
            gear.angle += wm.angularVelocity * gear.ratio * dt;
            continue;
          }
        }
        if (gear.triggerChannel && chMap[gear.triggerChannel]) {
          gear.angle += 2.8 * gear.ratio * dt;
        }
      }

      // 6. Update particles & celebration confetti
      this.windSolver.updateParticles(dt, this.gustBoost, s);

      for (let i = s.confetti.length - 1; i >= 0; i--) {
        const c = s.confetti[i];
        c.life -= dt;
        if (c.life <= 0) {
          s.confetti.splice(i, 1);
          continue;
        }
        c.vy += 420 * dt;
        c.vx *= 0.985;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.rot += c.vrot * dt;
      }

      for (let i = s.toasts.length - 1; i >= 0; i--) {
        const t = s.toasts[i];
        t.life -= dt;
        t.y -= 34 * dt;
        if (t.life <= 0) s.toasts.splice(i, 1);
      }

      // Ambient wind audio swell
      const normWind = M.clamp(activeFlowSum / Math.max(1, s.windmills.length), 0, 1);
      BW.Audio.updateWind(this.mode === "title" ? 0.15 : normWind, this.gustBoost);

      // 7. Check victory condition (all Dynamo windmills at 100%)
      if (this.mode === "playing") {
        const goals = s.windmills.filter((w) => w.isGoal);
        if (goals.length > 0 && goals.every((w) => w.charge >= 1)) {
          this._triggerWin();
        }
      }
    }

    _loop(now) {
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastFrameAt) / 1000));
      this.lastFrameAt = now;
      this.time += rawDt;

      this.accumulator += rawDt;
      while (this.accumulator >= this.fixedDt) {
        this._stepPhysics(this.fixedDt);
        this.accumulator -= this.fixedDt;
      }

      // Update live HUD widgets
      if (this.mode !== "title") {
        this._updateObjectivePips();
        const readyFrac = 1 - this.gustCooldown / this.gustMaxCooldown;
        this.dom.gustFill.style.transform = `scaleX(${M.clamp(readyFrac, 0, 1)})`;
        this.dom.btnGust.disabled = this.gustCooldown > 0;
      }

      this.renderer.render(
        this.state,
        this.windSolver,
        {
          hovered: this.input.hovered,
          selected: this.input.selected,
          showHints: this.showHints,
          gustBoost: this.gustBoost,
          hasInteracted: this.hasInteracted,
          showTutorial: this.mode === "playing" && !this.levelsOpen,
        },
        this.time
      );

      requestAnimationFrame((t) => this._loop(t));
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    BW.game = new Game();
  });
})();
