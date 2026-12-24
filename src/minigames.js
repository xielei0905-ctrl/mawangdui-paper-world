// src/minigames.js
// 3 Authentic Western Han Traditional Games (zero VRAM bloat, pure Canvas/DOM):
//   1. touhu  : 东北家宴 · 汉代投壶 (Timing + aiming arc throw into bronze pot/ears!)
//   2. liubo  : 西南游园 · 马王堆六博棋 (Authentic Mawangdui 6-rod dice + TLV board race!)
//   3. scoop  : 西北灶房 · 漆盘捞瓜子 (20s chopsticks scoop on spinning Junxingshi plate!)

export function createHanGames({ audio, onWin }) {
  const modal = document.getElementById('hanGameModal');
  const titleEl = document.getElementById('hanGameTitle');
  const bodyEl = document.getElementById('hanGameBody');
  const btnBack = document.getElementById('btnHanBack');
  const btnClose = document.getElementById('btnHanClose');
  const btnHub = document.getElementById('btnHanGames');

  let rafId = 0;
  let current = 'hub';
  const wonSet = new Set();

  function stopAnim() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  function close() {
    stopAnim();
    modal?.classList.remove('visible');
    current = 'hub';
  }

  function open(mode = 'hub') {
    if (!modal || !bodyEl) return;
    audio.unlock();
    modal.classList.add('visible');
    render(mode);
  }

  function isOpen() {
    return modal?.classList.contains('visible') || false;
  }

  function render(mode) {
    stopAnim();
    current = mode;
    if (btnBack) btnBack.style.display = mode === 'hub' ? 'none' : 'inline-flex';
    if (mode === 'hub') renderHub();
    else if (mode === 'touhu') renderTouhu();
    else if (mode === 'liubo') renderLiubo();
    else if (mode === 'scoop') renderScoop();
  }

  function markWin(id, label) {
    wonSet.add(id);
    audio.chime([62, 66, 69, 74, 78, 81]);
    if (onWin) onWin(id, label);
  }

  // -------------------------------------------------------------------------
  // HUB: 3 Han Traditional Games
  // -------------------------------------------------------------------------
  function renderHub() {
    titleEl.textContent = '🎮 汉代游艺馆（马王堆传统三戏）';
    const items = [
      { id: 'touhu', zone: '东北 · 家宴', icon: '🏺', name: '汉代投壶', desc: '看准晃动的箭矢与蓄力条投箭入壶！投入壶口 +10 分，精准贯耳 +25 分，5 箭 ≥ 30 分即胜。' },
      { id: 'liubo', zone: '西南 · 游园', icon: '🎲', name: '马王堆六博棋', desc: '还原马王堆三号墓出土真实六博棋具！掷 6 枚竹箸走曲道，率先登上中宫「枭」位即胜。' },
      { id: 'scoop', zone: '西北 · 灶房', icon: '🥣', name: '漆盘捞瓜子', desc: '20 秒内点击旋转「君幸食」漆盘里的甜瓜子用竹箸夹起，小心别夹到游过的小鱼！' },
    ];
    bodyEl.innerHTML = `
      <div class="hg-grid">
        ${items.map((it) => `
          <button class="hg-card ${wonSet.has(it.id) ? 'won' : ''}" data-gm="${it.id}">
            <div class="hg-top"><span>${it.zone}</span>${wonSet.has(it.id) ? '<b class="hg-ok">✓ 已胜</b>' : '<span>可游玩</span>'}</div>
            <div class="hg-name">${it.icon} ${it.name}</div>
            <div class="hg-desc">${it.desc}</div>
          </button>
        `).join('')}
      </div>
    `;
    bodyEl.querySelectorAll('[data-gm]').forEach((b) => {
      b.addEventListener('click', () => { audio.flap(0.5, true, 0); render(b.dataset.gm); });
    });
  }

  // -------------------------------------------------------------------------
  // GAME 1: 汉代投壶 (Timing & Aiming Bronze Pot Throw!)
  // -------------------------------------------------------------------------
  function renderTouhu() {
    titleEl.textContent = '🏺 东北家宴 · 汉代投壶';
    bodyEl.innerHTML = `
      <div class="hg-bar">
        <span>剩余箭矢 <b id="thArrows">5</b> 支</span>
        <span>得分 <b id="thScore">0</b> 分（30分通关）</span>
        <span id="thMsg" style="color:#a83428;font-weight:700;">看准壶口点击「投箭」</span>
      </div>
      <canvas id="thCanvas" width="460" height="270" class="hg-canvas"></canvas>
      <div class="hg-actions">
        <button class="paper-btn active" id="thThrow">🏹 投箭 (Space)</button>
        <button class="paper-btn" id="thReset">重新开始</button>
      </div>
    `;
    const cv = bodyEl.querySelector('#thCanvas');
    const g = cv.getContext('2d');
    const arrowsEl = bodyEl.querySelector('#thArrows');
    const scoreEl = bodyEl.querySelector('#thScore');
    const msgEl = bodyEl.querySelector('#thMsg');

    let arrows = 5, score = 0, aimT = 0, flying = null;
    const landed = [];

    const throwArrow = () => {
      if (flying || arrows <= 0) return;
      arrows--;
      arrowsEl.textContent = String(arrows);
      const aimX = 230 + Math.sin(aimT * 2.5) * 145;
      flying = { x0: aimX, y0: 252, tx: aimX, ty: 108, p: 0 };
      audio.flap(0.6, true, 0);
    };

    bodyEl.querySelector('#thThrow')?.addEventListener('click', throwArrow);
    bodyEl.querySelector('#thReset')?.addEventListener('click', () => render('touhu'));

    const loop = () => {
      if (current !== 'touhu') return;
      rafId = requestAnimationFrame(loop);
      aimT += 0.025;

      // Warm Han banquet backdrop
      g.fillStyle = '#f7eedc';
      g.fillRect(0, 0, 460, 270);
      g.fillStyle = '#e5cfa8';
      g.fillRect(0, 210, 460, 60);

      // Draw Bronze Touhu Pot (center x=230, mouth width 48, left ear 188, right ear 272)
      g.fillStyle = '#3e6e68';
      g.beginPath(); g.ellipse(230, 188, 44, 52, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#4c8078';
      g.fillRect(208, 102, 44, 58);
      // Left & Right Ears (贯耳 +25!)
      g.strokeStyle = '#d8a648'; g.lineWidth = 5;
      g.strokeRect(184, 112, 20, 22);
      g.strokeRect(256, 112, 20, 22);
      // Mouth rim
      g.fillStyle = '#2c1e12';
      g.beginPath(); g.ellipse(230, 102, 23, 7, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#d8a648'; g.lineWidth = 3;
      g.stroke();

      // Landed arrows
      for (const a of landed) {
        g.strokeStyle = '#a83428'; g.lineWidth = 3;
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(a.x + a.dx, a.y - 46); g.stroke();
        g.fillStyle = '#d8a648';
        g.fillRect(a.x + a.dx - 4, a.y - 50, 8, 6);
      }

      // Flying arrow
      if (flying) {
        flying.p += 0.055;
        const t = Math.min(1, flying.p);
        const ax = flying.x0;
        const ay = flying.y0 + (flying.ty - flying.y0) * t - Math.sin(t * Math.PI) * 58;
        g.strokeStyle = '#a83428'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax, ay + 32); g.stroke();
        if (t >= 1) {
          const dx = Math.abs(ax - 230);
          if (dx <= 21) {
            score += 10;
            landed.push({ x: ax, y: 105, dx: (ax - 230) * 0.25 });
            msgEl.textContent = '🎯 正中壶口！+10 分！';
            audio.chime([69, 74, 78]);
          } else if (dx >= 26 && dx <= 47) {
            score += 25;
            landed.push({ x: ax, y: 116, dx: ax < 230 ? -6 : 6 });
            msgEl.textContent = '👑 绝妙贯耳！+25 分！';
            audio.chime([74, 78, 81, 86]);
          } else {
            msgEl.textContent = '💨 偏了一点，再瞄准！';
            audio.flap(0.7, false, 0);
          }
          scoreEl.textContent = String(score);
          flying = null;
          if (arrows === 0) {
            if (score >= 30) {
              msgEl.textContent = `🏆 投壶大胜（${score}分）！宾客齐声喝彩！`;
              markWin('touhu', '🏺 汉代投壶大胜！');
            } else {
              msgEl.textContent = `本局 ${score} 分（需 ≥ 30 分），再试一局！`;
            }
          }
        }
      } else if (arrows > 0) {
        // Swaying aim indicator at bottom
        const aimX = 230 + Math.sin(aimT * 2.5) * 145;
        g.strokeStyle = 'rgba(168, 52, 40, 0.45)'; g.setLineDash([4, 4]);
        g.beginPath(); g.moveTo(aimX, 245); g.lineTo(aimX, 95); g.stroke();
        g.setLineDash([]);
        g.strokeStyle = '#a83428'; g.lineWidth = 4;
        g.beginPath(); g.moveTo(aimX, 224); g.lineTo(aimX, 260); g.stroke();
        g.fillStyle = '#d8a648';
        g.beginPath(); g.moveTo(aimX, 218); g.lineTo(aimX - 5, 228); g.lineTo(aimX + 5, 228); g.closePath(); g.fill();
      }
    };
    loop();
  }

  // -------------------------------------------------------------------------
  // GAME 2: 马王堆六博棋 (Authentic 6-Rod Han Dice Race to Center "枭"!)
  // -------------------------------------------------------------------------
  function renderLiubo() {
    titleEl.textContent = '🎲 西南游园 · 马王堆六博棋';
    const GOAL = 16;
    let pPos = 0, aiPos = 0, over = false;
    let rods = [1, 0, 1, 0, 1, 0];
    let log = '马王堆三号汉墓出土真实六博棋具！掷 6 枚竹箸，率先抵达 16 格中宫「枭」位即胜。';

    const draw = () => {
      const cells = [];
      for (let i = 0; i <= GOAL; i++) {
        const isBonus = i === 4 || i === 9 || i === 13;
        const isGoal = i === GOAL;
        const hasP = pPos === i, hasAi = aiPos === i;
        cells.push(`
          <div class="lb-cell ${isBonus ? 'bonus' : ''} ${isGoal ? 'goal' : ''}">
            <span class="lb-idx">${isGoal ? '枭' : (isBonus ? '博' : i)}</span>
            <div class="lb-toks">
              ${hasP ? '<span class="lb-p">🐱</span>' : ''}
              ${hasAi ? '<span class="lb-ai">🎭</span>' : ''}
            </div>
          </div>
        `);
      }
      bodyEl.innerHTML = `
        <div class="hg-bar">
          <span>🐱 你的小狸：<b>${pPos}/${GOAL}</b></span>
          <span>🎭 汉代棋灵：<b>${aiPos}/${GOAL}</b></span>
        </div>
        <div class="lb-board">${cells.join('')}</div>
        <div class="lb-rods">
          <span>六枚竹箸：</span>
          ${rods.map((r) => `<span class="lb-rod ${r ? 'up' : ''}">${r ? '阳' : '阴'}</span>`).join('')}
        </div>
        <div class="hg-hint">${log}</div>
        <div class="hg-actions">
          <button class="paper-btn active" id="lbRoll" ${over ? 'disabled' : ''}>🎲 掷六箸</button>
          <button class="paper-btn" id="lbReset">重新对弈</button>
        </div>
      `;
      bodyEl.querySelector('#lbRoll')?.addEventListener('click', () => {
        if (over) return;
        rods = Array.from({ length: 6 }, () => (Math.random() < 0.5 ? 1 : 0));
        const sum = rods.reduce((a, b) => a + b, 0);
        const step = sum === 0 ? 4 : (sum === 6 ? 5 : Math.max(1, Math.min(3, Math.ceil(sum / 2))));
        pPos = Math.min(GOAL, pPos + step);
        audio.chime([69 + step * 2, 74 + step]);
        let extra = '';
        if (pPos === 4 || pPos === 9 || pPos === 13) { pPos = Math.min(GOAL, pPos + 1); extra = '（踩中「博」位再进 1 步！）'; }
        if (pPos >= GOAL) {
          over = true;
          log = `🏆 你掷出 ${sum} 阳进 ${step} 步，率先登临中宫「枭」位！六博大胜！`;
          markWin('liubo', '🎲 马王堆六博棋大胜！');
          draw();
          return;
        }
        // AI turn
        const aiStep = 1 + Math.floor(Math.random() * 3);
        aiPos = Math.min(GOAL, aiPos + aiStep);
        if (aiPos >= GOAL) {
          over = true;
          log = `你进 ${step} 步${extra}；汉代棋灵进 ${aiStep} 步抢先登「枭」，再来一局吧！`;
        } else {
          log = `你掷出 ${sum} 阳前进 ${step} 步${extra}；汉代棋灵前进 ${aiStep} 步。`;
        }
        draw();
      });
      bodyEl.querySelector('#lbReset')?.addEventListener('click', () => render('liubo'));
    };
    draw();
  }

  // -------------------------------------------------------------------------
  // GAME 3: 西北灶房 · 漆盘捞瓜子 (20s Chopsticks Scoop on Spinning Plate!)
  // -------------------------------------------------------------------------
  function renderScoop() {
    titleEl.textContent = '🥣 西北灶房 · 漆盘捞瓜子';
    bodyEl.innerHTML = `
      <div class="hg-bar">
        <span>倒计时 <b id="scTime">20s</b></span>
        <span>已捞甜瓜子 <b id="scScore">0</b> / 15 粒</span>
        <span id="scMsg" style="color:#a83428;font-weight:700;">点击瓜子夹起，别点小鱼！</span>
      </div>
      <canvas id="scCanvas" width="420" height="270" class="hg-canvas" style="cursor:crosshair;"></canvas>
      <div class="hg-actions">
        <button class="paper-btn" id="scReset">再来一局</button>
      </div>
    `;
    const cv = bodyEl.querySelector('#scCanvas');
    const g = cv.getContext('2d');
    const timeEl = bodyEl.querySelector('#scTime');
    const scoreEl = bodyEl.querySelector('#scScore');
    const msgEl = bodyEl.querySelector('#scMsg');

    let timeLeft = 20, score = 0, angle = 0, lastT = performance.now(), done = false;
    const items = [];
    const spawnItem = (isFish = false) => {
      items.push({
        r: 22 + Math.random() * 78,
        a: Math.random() * Math.PI * 2,
        isFish,
        alive: true,
      });
    };
    for (let i = 0; i < 12; i++) spawnItem(false);
    for (let i = 0; i < 3; i++) spawnItem(true);

    cv.addEventListener('click', (e) => {
      if (done) return;
      const rect = cv.getBoundingClientRect();
      const mx = (e.clientX - rect.left) * (cv.width / rect.width);
      const my = (e.clientY - rect.top) * (cv.height / rect.height);
      for (const it of items) {
        if (!it.alive) continue;
        const ix = 210 + Math.cos(it.a + angle) * it.r;
        const iy = 135 + Math.sin(it.a + angle) * it.r;
        if (Math.hypot(mx - ix, my - iy) < 18) {
          it.alive = false;
          if (it.isFish) {
            score = Math.max(0, score - 2);
            msgEl.textContent = '🐟 夹到小鱼滑掉了！-2 粒';
            audio.flap(0.8, false, 0);
            spawnItem(true);
          } else {
            score++;
            msgEl.textContent = `🌻 夹起甜瓜子！+1（${score}/15）`;
            audio.chime([74 + (score % 4) * 2]);
            spawnItem(false);
          }
          scoreEl.textContent = String(score);
          if (score >= 15 && !done) {
            done = true;
            msgEl.textContent = '🏆 捞瓜子通关！辛追夫人赞你筷功了得！';
            markWin('scoop', '🥣 漆盘捞瓜子通关！');
          }
          break;
        }
      }
    });
    bodyEl.querySelector('#scReset')?.addEventListener('click', () => render('scoop'));

    const loop = (now) => {
      if (current !== 'scoop') return;
      rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      if (!done) {
        timeLeft = Math.max(0, timeLeft - dt);
        timeEl.textContent = `${Math.ceil(timeLeft)}s`;
        angle += dt * 0.95;
        if (timeLeft <= 0) {
          done = true;
          msgEl.textContent = score >= 15 ? '🏆 通关！' : `时间到！共捞到 ${score} 粒，再试一次！`;
        }
      }

      // Draw spinning Junxingshi black-and-vermilion lacquer plate
      g.fillStyle = '#f7eedc';
      g.fillRect(0, 0, 420, 270);
      g.save();
      g.translate(210, 135);
      g.fillStyle = '#a83428';
      g.beginPath(); g.arc(0, 0, 118, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#241810';
      g.beginPath(); g.arc(0, 0, 106, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#d8a648'; g.lineWidth = 3;
      g.beginPath(); g.arc(0, 0, 100, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(216, 166, 72, 0.25)';
      g.font = 'bold 26px serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('君 幸 食', 0, 0);
      g.restore();

      for (const it of items) {
        if (!it.alive) continue;
        const ix = 210 + Math.cos(it.a + angle) * it.r;
        const iy = 135 + Math.sin(it.a + angle) * it.r;
        g.save();
        g.translate(ix, iy);
        g.rotate(it.a + angle);
        if (it.isFish) {
          g.fillStyle = '#e06c44';
          g.beginPath(); g.ellipse(0, 0, 12, 6, 0, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.moveTo(-10, 0); g.lineTo(-17, -6); g.lineTo(-17, 6); g.closePath(); g.fill();
        } else {
          g.fillStyle = '#f3dca4';
          g.strokeStyle = '#6e4c28'; g.lineWidth = 1.5;
          g.beginPath(); g.ellipse(0, 0, 9, 4.5, 0, 0, Math.PI * 2); g.fill(); g.stroke();
        }
        g.restore();
      }
    };
    loop(performance.now());
  }

  btnBack?.addEventListener('click', () => render('hub'));
  btnClose?.addEventListener('click', close);
  btnHub?.addEventListener('click', () => open('hub'));
  modal?.addEventListener('click', (e) => { if (e.target === modal) close(); });

  return { open, close, isOpen };
}
