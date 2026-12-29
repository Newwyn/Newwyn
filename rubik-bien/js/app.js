/* Luật chơi, giao diện và lưu trữ. */
{
  const C = window.Cube, Map7 = window.Chart, Sea = window.Sea, Snd = window.Sound;
  const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const LV = ['Thường', 'Khó', 'Siêu khó'];
  // tide: tổng giây trước khi chìm; gust: [chu kỳ, báo trước]; light: [chu kỳ, thời gian sáng]; peek/memo cho Bịt mắt; spare/pace cho Vừa đủ lượt
  const MODES = {
    tide: { name: 'Thuỷ triều', pal: 'sunset', line: 'Nước dâng dần theo đồng hồ. Giải xong trước khi khối chìm.', lv: [{ tide: 300, t: '5 phút' }, { tide: 120, t: '2 phút' }, { tide: 45, t: '45 giây' }] },
    exact: { name: 'Vừa đủ lượt', pal: 'day', line: 'Khối bị xáo bao nhiêu lượt, bạn chỉ có chừng ấy lượt để giải. Mỗi ải thêm một lượt xáo.', lv: [{ spare: 2, t: 'Dư 2 lượt' }, { spare: 0, t: 'Đúng số lượt' }, { spare: 0, pace: 12, t: 'Đúng số lượt, 12 giây mỗi lượt' }] },
    blind: { name: 'Bịt mắt', pal: 'sunset', line: 'Nhìn kỹ rồi ghi nhớ. Xoay lượt đầu tiên là mọi màu biến mất.', lv: [{ peek: 5, t: 'Hé mắt 5 lần' }, { peek: 1, t: 'Hé mắt 1 lần' }, { peek: 0, memo: 120, t: 'Không hé mắt, nhớ trong 2 phút' }] },
    storm: { name: 'Bão biển', pal: 'storm', storm: 1, line: 'Cứ vài giây, một con sóng lại xoay trộm một mặt của khối.', lv: [{ gust: [30, 1], t: '30 giây một sóng, có báo trước' }, { gust: [15, 1], t: '15 giây một sóng, có báo trước' }, { gust: [8, 0], t: '8 giây một sóng, không báo' }] },
    light: { name: 'Hải đăng', pal: 'night', line: 'Đêm tối đen. Chỉ thấy màu trong lúc đèn hải đăng quét qua.', lv: [{ light: [5, 2.4], t: 'Sáng 2,4 giây trong mỗi 5 giây' }, { light: [7, 1.5], t: 'Sáng 1,5 giây trong mỗi 7 giây' }, { light: [9, .8], t: 'Sáng 0,8 giây trong mỗi 9 giây' }] },
    kraken: { name: 'Kraken', pal: 'kraken', storm: .55, kraken: 1, line: 'Nước dâng, bóng tối và xúc tu xoay trộm, tất cả cùng lúc.', lv: [{ tide: 360, gust: [30, 1], light: [5, 2.6], t: '6 phút, 30 giây một đòn' }, { tide: 180, gust: [20, 1], light: [6, 1.8], t: '3 phút, 20 giây một đòn' }, { tide: 90, gust: [12, 0], light: [7, 1.2], t: '90 giây, 12 giây một đòn, không báo' }] }
  };
  const SKY = ['day', 'sunset', 'night'], SKYNAME = ['Buổi sáng', 'Hoàng hôn', 'Đêm trăng'];

  /* ---------- Lưu trữ ---------- */
  const KEY = 'rubik-bien-1';
  const S = { sky: 0, sound: true, lv: 2, speed: 340, rec: {}, solves: [], exact: [3, 3, 3] };
  const fresh = (mode = 'free', lv = 0) => ({ mode, lv, s: C.SOLVED, start: C.SOLVED, scr: [], hist: [], redo: [], n: 0, t: 0, on: false, over: false, aided: false, reached: 7, low: 0, stage: 0, peeks: 0 });
  let G = fresh(), stash = null, sel = 1, plan = null, dev = 0, auto = null, autoId = 0, queue = [], mixing = false, peekT = 0, gustT = 0, gustTok = null, lightT = 0, paceT = 0, memoT = 0, painting = null, ready3d = false, tab = 'map', lastSave = 0;
  const pack = () => ({ G: stash || G, S });
  function save() { if (mixing) return; lastSave = performance.now(); try { localStorage.setItem(KEY, JSON.stringify(pack())); } catch { } }
  function load(hot) {
    let d = hot; if (!d?.G) try { d = JSON.parse(localStorage.getItem(KEY)); } catch { }
    if (!d || !d.G) return false;
    Object.assign(S, d.S); if (typeof d.G.s !== 'string' || d.G.s.length !== 54 || d.G.over) return false;
    G = { ...fresh(), ...d.G, on: false }; return !C.isSolved(G.s);
  }
  const rule = () => MODES[G.mode]?.lv[G.lv] || {}, dare = () => !!MODES[G.mode], secret = () => !G.over && (G.mode === 'blind' && G.on || G.mode === 'light' || G.mode === 'kraken');

  /* ---------- Tiện ích ---------- */
  const fmt = (t, d = 1) => { const u = Math.floor(t * 10 ** d + 1e-6) / 10 ** d, m = Math.floor(u / 60), s = (u - m * 60).toFixed(d); return `${m}:${s.padStart(d ? 3 + d : 2, '0')}`; };
  let toastT = 0;
  function say(t, bad) { const e = $('toast'); e.textContent = t; e.className = 'show' + (bad ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(() => { e.className = ''; }, 2600); }
  const compose = (a, b) => C.ROT.find(r => [...C.FACES].every(f => r.face[f] === b.face[a.face[f]]));
  const spinOf = t => C.ROT.find(r => r.seq.length === 1 && r.seq[0] === t) || C.ROT.find(r => C.apply(C.SOLVED, [t]) === C.rotate(C.SOLVED, r));
  const inView = t => C.mapMove(t, Sea.rot), fromView = t => C.mapMove(t, Sea.rot.inv);
  const goHome = (y = 0) => { const r = compose(C.normalize(G.s).rot, C.Y[y]); Sea.view(r); return r; };
  const paint = () => ready3d && Sea.paint(G.s);

  /* ---------- Xoay ---------- */
  function push(tok, src) { queue.push({ tok, src }); pump(); }
  function pump() {
    if (!queue.length || Sea.busy) return;
    const q = queue.shift(); begin(q);
    const n = queue.length, ms = q.src === 'mix' ? 62 : q.src === 'auto' ? S.speed : q.src === 'gust' ? 420 : Math.max(70, 235 / (1 + n * .7));
    if (!ready3d) { commit(q); return; }
    Sea.turn(q.tok, q.tok[1] === '2' ? ms * 1.35 : ms, () => commit(q), q.src !== 'auto' && q.src !== 'mix' && !n);
  }
  function begin(q) {
    if (q.src === 'mix' || G.mode === 'demo') return;
    if (!G.on && !G.over && q.src !== 'gust') {
      G.on = true; gustT = gustT || rule().gust?.[0] || 0; paceT = rule().pace || 0;
      if (G.mode === 'blind') { Sea.hide(true); draw(); }
    }
  }
  function commit(q) {
    const { tok, src } = q; G.s = C.apply(G.s, [tok]); paint();
    if (src === 'mix') { if (!queue.length) mixed(); else pump(); return; }
    if (src === 'undo') { G.redo.push(tok); G.n--; } else { G.hist.push(tok); if (src !== 'gust') G.n++; if (src !== 'redo') G.redo = []; }
    if (src === 'gust') { Snd.gust(); if (G.mode === 'kraken') Sea.lash(); else Sea.jolt(); } else { Snd.turn(); try { if (src === 'user') navigator.vibrate?.(8); } catch { } }
    if (src === 'auto' || src === 'help') G.aided = true;
    paceT = rule().pace || 0;
    if (plan) follow(tok);
    progress(); draw();
    if (G.mode === 'demo') { if (auto) next(); return; }
    if (performance.now() - lastSave > 700) save();
    if (C.isSolved(G.s)) return win();
    if (G.mode === 'exact' && G.n >= G.max) return lose('Hết lượt rồi', 'Khối vẫn chưa về đúng màu. Thử lại đúng thế xáo này, đường ra vẫn còn đó.');
    if (auto) next(); else pump();
  }
  function progress() {
    const k = C.stageOf(G.s);
    if (G.mode === 'demo') return;
    if (k > G.reached) {
      if (!secret() && k < 7) { say(`Cập bến: ${Map7.STAGES[k - 1].name}`); Snd.stage(); }
      G.reached = k; sel = Math.min(7, k + 1); G.low = 0; map();
      if (G.stage && k >= G.stage) { stopAuto(); setTimeout(() => finishStage(), 350); }
    } else if (k < G.reached) { if (++G.low > 40 && !plan) { G.reached = k; G.low = 0; map(); } } else G.low = 0;
  }
  function user(viewTok) { if (!canTurn()) return; stopAuto(); push(fromView(viewTok), 'user'); }
  const canTurn = () => !mixing && !G.over && G.mode !== 'demo' && !painting;

  /* ---------- Ván mới ---------- */
  function reset(g) {
    stopAuto(); queue = []; if (ready3d) Sea.flush(); queue = []; closeHint(true); stash = null; stopPaint();
    G = g; peekT = 0; gustT = 0; gustTok = null; lightT = 0; memoT = 0; setMood(); paint();
    if (ready3d) { Sea.arrow(null); Sea.tide(0); Sea.hide(false); goHome(); }
    if ($('end').open) $('end').close(); if ($('modes').open) $('modes').close();
  }
  function setMood() {
    if (!ready3d) return;
    const m = MODES[G.mode]; const p = m ? m.pal : SKY[S.sky];
    if (setMood.p !== p) { Sea.palette(p); setMood.p = p; }
    Sea.mood({ storm: m?.storm || 0, kraken: m?.kraken || 0 }); Snd.storm(m?.storm);
    if (!rule().light) Sea.beam(null);
  }
  function mix(mode = 'free', lv = 0, again) {
    const g = fresh(mode, lv), n = mode === 'exact' ? S.exact[lv] : 25;
    do g.scr = again || C.scramble(n); while (C.isSolved(C.apply(C.SOLVED, g.scr)));
    reset(g); g.max = mode === 'exact' ? g.scr.length + rule().spare : 0; g.peeks = rule().peek || 0;
    if (calm || !ready3d) { G.s = C.apply(C.SOLVED, g.scr); paint(); return mixed(); }
    mixing = true; draw(); queue = g.scr.map(tok => ({ tok, src: 'mix' })); pump();
  }
  function mixed() {
    mixing = false; G.start = G.s; G.reached = C.stageOf(G.s); G.low = 0; sel = Math.min(7, G.reached + 1); memoT = rule().memo || 0;
    if (dare()) say(G.mode === 'exact' ? `Ải ${G.scr.length - 2}: giải trong ${G.max} lượt` : `${MODES[G.mode].name}, mức ${LV[G.lv]}. Đồng hồ chạy khi bạn xoay lượt đầu.`);
    map(true); draw(); save();
  }
  function practice(k) {
    let s = C.apply(C.SOLVED, C.scramble(25)); for (const g of C.solve(s, k - 1)) s = C.apply(s, g.moves);
    if (C.stageOf(s) >= k) return practice(k);
    const g = fresh('free'); g.s = g.start = s; g.stage = k; g.aided = true; reset(g); G.reached = k - 1; sel = k; map(); draw(); save();
    say(`Luyện chặng ${k}: ${Map7.STAGES[k - 1].name}`);
  }

  /* ---------- Gợi ý và tự giải ---------- */
  function makePlan() { plan = C.advise(G.s, [...G.scr, ...G.hist], G.reached).map(g => ({ ...g, i: 0 })); dev = 0; if (C.stageOf(G.s) >= G.reached || !plan.length) G.low = 0; }
  function openHint() { if (dare() || G.over || mixing) return; if (C.isSolved(G.s)) return say('Khối đã xong. Bấm Xáo khối để chơi ván mới.'); makePlan(); if (innerWidth <= 860) sheet(false); showHint(); }
  function closeHint(quiet) { plan = null; if (ready3d) Sea.arrow(null); $('hint').hidden = true; if (!quiet) draw(); fit(); }
  function follow(t) {
    const g = plan[0]; if (!g) return;
    const e = g.moves[g.i];
    if (t === e) g.i++;
    else if ('MES'.includes(t[0])) { makePlan(); return showHint(); }
    else {
      const rem = C.simplify([C.inv(t), e]);
      if (rem.length === 1) g.moves[g.i] = rem[0];
      else if (++dev > 3) { makePlan(); return showHint(); }
      else plan.unshift({ note: 'Quay lại bước vừa lệch', y: g.y, stage: g.stage, moves: [C.inv(t)], i: 0 });
    }
    while (plan[0] && plan[0].i >= plan[0].moves.length && (G.mode !== 'demo' || plan.length > 1)) plan.shift();
    if (!plan.length) closeHint(); else showHint();
  }
  const SIDE = { U: 'mặt trên', D: 'mặt đáy', L: 'mặt bên trái', R: 'mặt bên phải', F: 'mặt trước', B: 'mặt sau', M: 'lớp giữa dọc', E: 'lớp giữa ngang', S: 'lớp giữa sau mặt trước' };
  const tell = t => `${t} là xoay ${SIDE[t[0]]} ${t[1] === '2' ? 'nửa vòng' : t[1] ? 'ngược chiều kim đồng hồ' : 'theo chiều kim đồng hồ'}`;
  function showHint() {
    const g = plan?.[0]; if (!g) return; const demo = G.mode === 'demo', end = g.i >= g.moves.length;
    goHome(g.y); const e = g.moves[g.i];
    $('hint').hidden = false;
    $('hintNote').textContent = demo ? g.note : `${g.note}. ${tell(inView(e))}.`;
    $('hintMoves').innerHTML = g.moves.map((m, i) => `<span class="${i < g.i ? 'past' : i === g.i ? 'now' : ''}">${inView(m)}</span>`).join('');
    $('hintDo').textContent = demo ? 'Xem lại' : 'Làm bước này'; $('hintRun').textContent = auto ? 'Dừng' : demo ? 'Chạy tiếp' : 'Tự chạy'; $('hintRun').hidden = demo && end; $('hintEnd').textContent = demo ? 'Về ván của bạn' : 'Đóng';
    if (ready3d) Sea.arrow(auto || end ? null : e); fit();
  }
  function run(until = 7) {
    if (!plan) { if (dare() || G.over || mixing || C.isSolved(G.s)) return; makePlan(); }
    auto = { until }; if (G.mode !== 'demo') G.aided = true; showHint(); next();
  }
  function next() {
    const id = ++autoId, g = plan?.[0];
    if (!auto || !g || g.i >= g.moves.length) { stopAuto(); return; }
    if (g.i === 0 && G.mode !== 'demo' && auto.until < 7 && C.stageOf(G.s) >= auto.until) { stopAuto(); return; }
    const was = Sea.rot, r = goHome(g.y);
    setTimeout(() => { if (auto && id === autoId && plan?.[0]) push(plan[0].moves[plan[0].i], 'auto'); }, was !== r ? 420 : G.mode === 'demo' ? S.speed * .45 : 25);
  }
  function stopAuto() { if (!auto) return; auto = null; autoId++; if (plan) showHint(); }
  function demo(k, i) {
    if (dare() && !G.over || mixing) return;
    stopAuto(); Sea.flush(); queue = []; if (!stash) stash = { ...G, on: false };
    const [note, alg] = Map7.STAGES[k - 1].cases[i], moves = C.parse(alg);
    closeHint(true); G = { ...fresh('demo'), s: C.apply(C.SOLVED, C.inverse(alg)) }; G.reached = stash.reached; paint(); goHome();
    plan = [{ note, y: 0, stage: k, moves, i: 0 }]; G.alg = [k, i]; auto = { until: 7 }; draw(); showHint(); setTimeout(() => auto && next(), 650);
    if (innerWidth <= 860) sheet(false);
  }
  function endDemo() { stopAuto(); Sea.flush(); queue = []; closeHint(true); if (stash) G = stash; stash = null; paint(); goHome(); map(true); draw(); }

  /* ---------- Kết thúc ván ---------- */
  function finishStage() {
    if (!G.stage || G.over) return; const k = G.stage; if (k === 7) return;
    G.over = true; G.on = false; closeHint(true); Snd.win();
    card('day', `Xong chặng ${k}`, `${Map7.STAGES[k - 1].name} đã vào chỗ.`, [[fmt(G.t), 'thời gian'], [G.n, 'lượt'], [k + '/7', 'chặng']],
      [['Luyện thế khác', () => practice(k), 1], k < 7 && ['Giải tiếp từ đây', () => { G.over = false; G.stage = 0; $('end').close(); draw(); }]]);
  }
  function win() {
    if (G.over) return; G.over = true; G.on = false; stopAuto(); closeHint(true); queue = []; Sea.arrow(null); Sea.hide(false); Sea.beam(null); Sea.tide(0); Sea.party(); Snd.win(); G.reached = 7; map();
    const nums = [[fmt(G.t, 2), 'thời gian'], [G.n, 'lượt'], [(G.t ? G.n / G.t : 0).toFixed(1).replace('.', ','), 'lượt mỗi giây']];
    let title = 'Về đích!', text, acts;
    if (dare()) {
      const id = G.mode + G.lv, r = S.rec[id] ||= { wins: 0, best: 0 }, { mode, lv } = G; r.wins++;
      const best = !r.best || G.t < r.best; if (best) r.best = G.t;
      title = lv === 2 ? 'Siêu khó mà vẫn thắng!' : 'Vượt qua thử thách!';
      text = `${MODES[mode].name}, mức ${LV[lv]}. ${best ? 'Đây là thời gian tốt nhất của bạn.' : `Tốt nhất vẫn là ${fmt(r.best, 2)}.`}`;
      if (mode === 'exact') { S.exact[lv] = Math.min(20, S.exact[lv] + 1); text = `Ải ${G.scr.length - 2}, mức ${LV[lv]}, giải trong ${G.n} trên ${G.max} lượt cho phép.`; acts = [['Ải tiếp theo', () => mix(mode, lv), 1], ['Đổi thử thách', choose]]; } else acts = [lv < 2 ? [`Thử mức ${LV[lv + 1]}`, () => mix(mode, lv + 1), 1] : ['Chơi lại', () => mix(mode, lv), 1], ['Đổi thử thách', choose]];
    } else {
      if (G.stage) text = 'Bạn vừa hoàn thành chặng cuối cùng của hải trình.';
      else if (G.aided) text = 'Ván này có trợ giúp nên không tính vào kỷ lục.';
      else { const old = Math.min(...S.solves.map(x => x.t)); S.solves.push({ t: G.t, n: G.n }); S.solves = S.solves.slice(-100); text = G.t < old ? 'Kỷ lục mới của bạn!' : `Kỷ lục của bạn là ${fmt(old, 2)}.`; }
      acts = [['Xáo ván mới', () => mix(), 1], ['Thử thách khó hơn', choose]];
    }
    save(); draw(); setTimeout(() => G.over && card(MODES[G.mode] ? G.mode : 'free', title, text, nums, acts), calm ? 0 : 1700);
  }
  function lose(title, text) {
    if (G.over) return; const g = G; G.over = true; G.on = false; queue = []; closeHint(true); Sea.arrow(null); Sea.hide(false); Sea.beam(null); Snd.lose(); save(); draw();
    const acts = [[g.mode === 'exact' ? 'Thử lại thế này' : 'Chơi lại', () => mix(g.mode, g.lv, g.mode === 'exact' ? g.scr : null), 1], g.lv && g.mode !== 'exact' ? [`Hạ xuống mức ${LV[g.lv - 1]}`, () => mix(g.mode, g.lv - 1)] : ['Đổi thử thách', choose]];
    setTimeout(() => G === g && card(g.mode, title, text, [[fmt(g.t), 'đã chơi'], [g.n, 'lượt'], [g.reached + '/7', 'chặng đã qua']], acts), calm ? 0 : 900);
  }
  function card(pic, title, text, nums, acts) {
    $('endBody').innerHTML = `${art(pic, 'pic')}<h2 id="endT">${title}</h2><p>${text}</p><div class="nums">${nums.map(n => `<div><b>${n[0]}</b><span>${n[1]}</span></div>`).join('')}</div><div class="row"></div>`;
    for (const a of acts.filter(Boolean)) { const b = document.createElement('button'); b.textContent = a[0]; if (a[2]) b.className = 'main'; b.onclick = () => { $('end').close(); a[1](); }; $('endBody').lastChild.append(b); }
    if (!$('end').open) $('end').showModal();
  }

  /* ---------- Nhịp trò chơi ---------- */
  function tick(dt) {
    if (mixing || painting) return;
    const r = rule(), live = !G.over && G.mode !== 'demo' && !$('modes').open;
    if (live && G.on) {
      G.t += dt;
      if (r.tide) { const left = r.tide - G.t; Sea.tide(Math.pow(Math.min(1, G.t / r.tide), 1.5)); if (left <= 0) { Sea.tide(1.7); return lose(G.mode === 'kraken' ? 'Kraken kéo khối xuống đáy' : 'Khối đã chìm', 'Nước dâng nhanh hơn tay bạn một chút. Hít một hơi rồi thử lại.'); } if (left < 10 && Math.ceil(left) !== Math.ceil(left + dt)) Snd.tick(); }
      if (r.gust) {
        gustT -= dt;
        if (r.gust[1] && gustT < 2.4 && !gustTok) { gustTok = pickGust(); Sea.arrow(gustTok, '#ff4a36'); say(G.mode === 'kraken' ? 'Xúc tu sắp quật!' : 'Sóng lớn sắp tới!', 1); }
        if (gustT <= 0 && !Sea.busy && !queue.length) { const t = gustTok || pickGust(); gustTok = null; gustT = r.gust[0]; Sea.arrow(null); push(t, 'gust'); }
      }
      if (r.pace) { paceT -= dt; if (paceT <= 0 && !Sea.busy) return lose('Chậm mất rồi', 'Mỗi lượt chỉ có 12 giây. Tính trước vài lượt rồi hãy xoay lượt đầu.'); }
    }
    if (live && memoT > 0 && !G.on) { memoT -= dt; if (memoT <= 0) { memoT = 0; G.on = true; Sea.hide(true); say('Hết giờ ghi nhớ. Bắt đầu xoay!'); draw(); } }
    if (peekT > 0) { peekT -= dt; if (peekT <= 0 && !G.over) { Sea.hide(true); draw(); } }
    if (live && r.light) { lightT += dt; const [P, L] = r.light, ph = ((lightT / P + .5) % 1 + 1) % 1 - .5, d = Math.abs(ph) * P; Sea.beam(ph, Math.max(0, Math.min(1, (L / 2 - d) / .12 + 1))); }
    clock();
  }
  const pickGust = () => { let t; do t = C.scramble(1)[0]; while (t[1] === '2' || t[0] === G.hist[G.hist.length - 1]?.[0]); return t; };
  let shown = '';
  function clock() {
    const r = rule(), left = r.tide ? Math.max(0, r.tide - G.t) : memoT > 0 && !G.on ? memoT : null, txt = G.mode === 'demo' ? 'Xem mẫu' : fmt(left ?? G.t);
    if (txt !== shown) { $('clock').textContent = shown = txt; }
    let k = null, warn = false;
    if (r.tide) { k = left / r.tide; warn = left < 15; } else if (r.gust) { k = G.on ? Math.max(0, gustT / r.gust[0]) : 1; warn = !!gustTok; } else if (r.pace) { k = G.on ? Math.max(0, paceT / r.pace) : 1; warn = G.on && paceT < 4; } else if (memoT > 0) { k = memoT / r.memo; warn = memoT < 15; }
    $('meter').hidden = k === null; if (k !== null) $('meter').firstChild.style.transform = `scaleX(${k.toFixed(3)})`;
    $('hud').classList.toggle('warn', warn && !G.over);
  }

  /* ---------- Vẽ giao diện ---------- */
  function draw() {
    const m = MODES[G.mode];
    $('mode').textContent = m ? `${m.name}, ${LV[G.lv]}` : G.mode === 'demo' ? 'Công thức' : G.stage ? `Luyện chặng ${G.stage}` : 'Tự do';
    $('count').textContent = G.mode === 'exact' && G.max ? `còn ${Math.max(0, G.max - G.n)} lượt` : G.mode === 'demo' ? '' : `${G.n} lượt`;
    const h = $('help'), lab = G.mode === 'blind' ? `Hé mắt (${G.peeks})` : 'Gợi ý'; h.lastChild.textContent = lab;
    h.disabled = mixing || G.over || G.mode === 'demo' || (dare() && !(G.mode === 'blind' && G.on && G.peeks > 0 && peekT <= 0));
    $('undo').disabled = dare() || mixing || G.over || G.mode === 'demo' || !G.hist.length; $('redo').disabled = dare() || mixing || G.over || G.mode === 'demo' || !G.redo.length;
    $('mix').disabled = mixing;
    pad(); if (tab === 'net') net(); if (tab === 'log') log(); clock();
  }
  function pad() {
    const c = [...'UDLRFB'].map(f => Map7.HUE[G.s[C.CENTER[C.FACES.indexOf(fromView(f)[0])]]]);
    if (pad.k === c.join() + secret()) return; pad.k = c.join() + secret();
    if (!$('pad').children.length) { $('pad').innerHTML = ['', "'"].map(s => [...'UDLRFB'].map(f => `<button data-t="${f}${s}" aria-label="${tell(f + s)}">${f}${s}<i></i></button>`).join('')).join(''); }
    [...$('pad').children].forEach((b, i) => { b.lastChild.style.background = secret() ? '#5b7a86' : c[i % 6]; });
  }
  function map(quick) {
    if (!$('chart')) $('mapBox').innerHTML = Map7.chart();
    for (let k = 1; k <= 7; k++) { const e = $('isle' + k); e.classList.toggle('done', k <= G.reached); e.classList.toggle('next', k === G.reached + 1); e.classList.toggle('sel', k === sel); }
    Map7.sail(G.reached, quick || calm); detail();
  }
  function detail() {
    const st = Map7.STAGES[sel - 1], off = dare() && !G.over;
    $('detail').innerHTML = `<h2>Chặng ${sel}: ${st.name}</h2><p>${st.goal}</p><ol>${st.how.map(h => `<li>${h}</li>`).join('')}</ol>
      ${st.cases.map((c, i) => `<div class="case">${Map7.casePic(sel - 1, c[1])}<div><p>${c[0]}</p><b>${c[1]}</b></div><button data-demo="${i}" ${off ? 'disabled' : ''}>Xem mẫu</button></div>`).join('')}
      <div class="row"><button id="drill" class="main" ${off ? 'disabled' : ''}>Luyện chặng này</button><button id="carry" ${off || G.reached >= sel || G.over ? 'disabled' : ''}>Tự chạy đến hết chặng</button></div>${off ? '<p class="fine">Đang trong thử thách nên hải đồ chỉ để tham khảo.</p>' : ''}`;
  }
  const CELL = { U: [2, 1], L: [1, 2], F: [2, 2], R: [3, 2], B: [4, 2], D: [2, 3] };
  function net() {
    const s = painting || C.rotate(G.s, Sea.rot || C.Y[0]), hid = !painting && secret();
    $('net').className = painting ? 'edit' : '';
    $('net').innerHTML = [...C.FACES].map((f, k) => `<div class="face" style="grid-column:${CELL[f][0]};grid-row:${CELL[f][1]}">${[...Array(9)].map((_, i) => {
      const c = s[k * 9 + i], bg = hid && i !== 4 || c === '.' ? '#36525e' : hid ? '#5b7a86' : Map7.HUE[c], w = 'BLF'.includes(c) ? ' w' : '';
      return i === 4 ? `<span class="c${w}" style="background:${bg}">${f}</span>` : painting ? `<button data-i="${k * 9 + i}" aria-label="${SIDE[f]}, ô ${i + 1}, ${C.COLOR_OF[c] || 'chưa tô'}" style="background:${bg}"></button>` : `<span style="background:${bg}"></span>`;
    }).join('')}</div>`).join('');
  }
  function log() {
    const s = S.solves, ts = s.map(x => x.t), last5 = ts.slice(-5), ao = last5.length === 5 ? (last5.reduce((a, b) => a + b, 0) - Math.max(...last5) - Math.min(...last5)) / 3 : null, top = Math.min(...ts), max = Math.max(...ts), bars = ts.slice(-20);
    $('p-log').innerHTML = `<h2>Chế độ tự do</h2><div class="nums"><div><b class="${s.length ? '' : 'none'}">${s.length ? fmt(top, 2) : 'Chưa có'}</b><span>nhanh nhất</span></div><div><b class="${ao ? '' : 'none'}">${ao ? fmt(ao, 2) : 'Chưa có'}</b><span>trung bình 5 ván</span></div><div><b>${s.length}</b><span>ván đã giải</span></div></div>
      ${bars.length ? `<div id="bars" role="img" aria-label="Thời gian ${bars.length} ván gần nhất">${bars.map(t => `<i class="${t === top ? 'top' : ''}" style="height:${Math.max(6, t / max * 100)}%" title="${fmt(t, 2)}"></i>`).join('')}</div>` : ''}
      <h2>Thử thách</h2><table><thead><tr><th></th>${LV.map(l => `<th>${l}</th>`).join('')}</tr></thead><tbody>${Object.entries(MODES).map(([id, m]) => `<tr><td>${m.name}</td>${LV.map((_, l) => { const r = S.rec[id + l], x = id === 'exact' ? r && `Ải ${S.exact[l] - 3}` : r && fmt(r.best); return `<td class="${r ? 'win' : 'no'}">${x || 'chưa'}</td>`; }).join('')}</tr>`).join('')}</tbody></table><p class="fine">Kỷ lục được lưu trên trình duyệt này.</p>`;
  }
  function show(t) { tab = t; for (const k of ['map', 'net', 'log', 'how']) { $('p-' + k).hidden = k !== t; $('tab-' + k).setAttribute('aria-selected', k === t); } if (painting && t !== 'net') { stopPaint(); draw(); } if (t === 'net') net(); if (t === 'log') log(); }
  function sheet(v) { document.body.classList.toggle('sheet', v); $('open').setAttribute('aria-expanded', v); $('open').lastChild.textContent = v ? 'Đóng' : 'Hải đồ'; fit(); }
  function fit() { if (!ready3d) return; const r = $('stage').getBoundingClientRect(); Sea.area(r.left, r.top, r.width, r.height); }

  /* ---------- Tranh nhỏ cho từng thử thách ---------- */
  function art(id, cls = '') {
    const sk = { free: ['#1b78d2', '#a5e3f2', '#0fa7b5'], day: ['#1b78d2', '#a5e3f2', '#0fa7b5'], tide: ['#4b3a8c', '#ff9f5e', '#b2467e'], exact: ['#1b78d2', '#bdeaf4', '#0fa7b5'], blind: ['#c9558a', '#ffc27a', '#6a3f8f'], storm: ['#1c2c37', '#7c989e', '#21525c'], light: ['#040a22', '#1f5073', '#07304a'], kraken: ['#020d10', '#3b9c76', '#04342f'] }[id];
    const tw = C.apply(C.SOLVED, id === 'free' || id === 'day' ? 'x2 x2' : "R U F' L2 D"), dark = id === 'light' || id === 'kraken';
    const cube = (x, y, z, show = () => true, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})">${Map7.iso(tw, show, z)}</g>`;
    const wave = (y, c, o = 1) => `<path d="M-10 ${y}q15-9 30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0t30 0V160H-10Z" fill="${c}" opacity="${o}"/>`;
    const arm = (x, s) => `<g transform="translate(${x} 130) scale(${s} 1)"><path d="M0 10Q-8-40 18-62Q38-78 48-60Q52-48 40-46" fill="none" stroke="#6b2a68" stroke-width="13" stroke-linecap="round"/><path d="M5 6Q-1-38 21-58Q36-70 44-59" fill="none" stroke="#f0a0a8" stroke-width="3.5" stroke-dasharray="1 7" stroke-linecap="round"/></g>`;
    const inner = {
      free: () => cube(120, 62, 13) + wave(112, sk[2]), day: () => cube(120, 62, 13) + wave(112, sk[2]),
      tide: () => `<circle cx="188" cy="62" r="19" fill="#ffe3a6"/>` + cube(112, 74, 13, undefined, -8) + wave(76, sk[2], .82) + wave(98, '#6d2f74', .9) + `<path d="M34 112V52M24 62l10-12 10 12" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
      exact: () => cube(120, 52, 11.5) + wave(116, sk[2]) + [0, 1, 2, 3, 4].map(i => `<rect x="${88 + i * 13.4}" y="95" width="9" height="30" rx="4.5" fill="${i < 3 ? '#fff' : '#0b4a60'}" ${i < 3 ? '' : 'opacity=".45"'}/>`).join(''),
      blind: () => wave(112, sk[2]) + cube(120, 62, 13, p => p.length < 1) + `<path d="M66 50Q120 34 174 50L172 74Q120 58 68 74Z" fill="#17303c"/><path d="M174 50L204 38L198 58L212 72L172 74Z" fill="#0c2029"/>`,
      storm: () => `<path d="M10 28q12-22 40-14q18-18 44-2q30-10 38 12q30-6 34 12H12Q0 38 10 28Z" fill="#33474f"/><path d="M182 6L160 46H176L162 84L202 36H184L196 6Z" fill="#fff2b0"/>` + cube(104, 74, 12, undefined, 14) + wave(98, sk[2]) + `<path d="M196 96Q236 60 214 44Q250 60 236 112Z" fill="#cfe6e8"/>` + wave(114, '#12343d'),
      light: () => `<path d="M58 34L250-6V104Z" fill="#fff0b0" opacity=".5"/>` + cube(136, 66, 12, (p, c, i) => i % 9 !== 2) + wave(108, sk[2]) + `<path d="M44 112L49 42H63L68 112Z" fill="#fff"/><path d="M46.500 82L48 62H64.500L66 82Z" fill="#e03c2d"/><path d="M48 42V28H64V42Z" fill="#ffe28a"/><path d="M45 28L56 16L67 28Z" fill="#17303c"/>` + wave(118, '#042338'),
      kraken: () => arm(28, 1) + `<g transform="translate(240 0) scale(-1 1)">${arm(28, 1)}</g>` + cube(120, 66, 12.500, (p, c, i) => i % 4 === 1, -5) + wave(110, sk[2]) + `<ellipse cx="104" cy="122" rx="7" ry="5" fill="#ffe28a"/><ellipse cx="138" cy="122" rx="7" ry="5" fill="#ffe28a"/><path d="M104 118v8M138 118v8" stroke="#020d10" stroke-width="3"/>`
    }[id]();
    return `<svg class="${cls}" viewBox="0 0 240 140" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="g-${id}${cls}" x2="0" y2="1"><stop offset="0" stop-color="${sk[0]}"/><stop offset=".8" stop-color="${sk[1]}"/></linearGradient></defs><rect width="240" height="140" fill="url(#g-${id}${cls})"/>${inner}</svg>`;
  }
  function choose() {
    if ($('end').open) $('end').close(); levels(); if (!$('modes').open) $('modes').showModal();
  }
  function levels() {
    $('level').innerHTML = LV.map((l, i) => `<button role="radio" data-l="${i}" aria-checked="${i === S.lv}">${l}</button>`).join('');
    $('cards').innerHTML = Object.entries(MODES).map(([id, m]) => { const r = S.rec[id + S.lv]; return `<button class="card" data-m="${id}">${art(id)}<h3>${m.name}</h3><p>${m.line}</p><b>${m.lv[S.lv].t}</b><small>${id === 'exact' ? `Đang ở ải ${S.exact[S.lv] - 2}` : r ? `Tốt nhất ${fmt(r.best)}` : 'Chưa vượt qua'}</small></button>`; }).join('');
  }

  /* ---------- Nhập khối thật ---------- */
  let ink = 'U';
  function startPaint() {
    if (mixing) return; if (G.mode === 'demo') endDemo(); stopAuto(); closeHint(true); goHome();
    painting = [...C.SOLVED].map((c, i) => i % 9 === 4 ? c : '.'); $('colors').hidden = $('paintOk').hidden = $('paintNo').hidden = false; $('paint').hidden = true;
    if (ready3d) { Sea.view(C.Y[0]); Sea.paint(painting); } inks(); net(); note('Cầm khối thật sao cho tâm vàng hướng lên và tâm xanh lá hướng về bạn. Chọn màu rồi chạm vào từng ô.');
  }
  const note = (t, bad) => { $('netSay').textContent = t; $('netSay').className = bad ? 'bad' : ''; };
  function inks() { $('colors').innerHTML = [...C.FACES].map(f => `<button data-c="${f}" class="${'BLF'.includes(f) ? 'w' : ''}" aria-pressed="${f === ink}" aria-label="Màu ${C.COLOR_OF[f]}" style="background:${Map7.HUE[f]}">${painting.filter(c => c === f).length}/9</button>`).join(''); }
  function stopPaint() { if (!painting) return; painting = null; $('colors').hidden = $('paintOk').hidden = $('paintNo').hidden = true; $('paint').hidden = false; note('Hình trải phẳng của khối theo góc bạn đang nhìn, cập nhật sau mỗi lượt xoay.'); paint(); goHome(); net(); }
  function usePaint() {
    const left = painting.filter(c => c === '.').length; if (left) return note(`Còn ${left} ô chưa tô màu.`, 1);
    const s = painting.join(''), e = C.check(s); if (e) return note(e, 1);
    if (C.isSolved(s)) return note('Khối này đã hoàn thành sẵn rồi.', 1);
    const g = fresh('free'); g.s = g.start = s; g.aided = true; reset(g); G.reached = C.stageOf(s); sel = Math.min(7, G.reached + 1); map(); draw(); save(); openHint(); say('Đã nạp khối của bạn. Làm theo từng bước gợi ý nhé.');
  }

  /* ---------- Sự kiện ---------- */
  const click = (id, f) => { $(id).onclick = f; };
  click('mix', () => mix()); click('dare', choose); click('home', () => goHome());
  click('help', () => {
    if (G.mode === 'blind') { if (G.peeks > 0 && G.on) { G.peeks--; peekT = 3; Sea.hide(false); say('Nhìn nhanh, 3 giây thôi!'); draw(); } return; }
    if (plan) closeHint(); else openHint();
  });
  const undo = () => { if ($('undo').disabled) return; stopAuto(); const t = G.hist.pop(); plan && closeHint(true); push(C.inv(t), 'undo'); };
  const redo = () => { if ($('redo').disabled) return; stopAuto(); const t = G.redo.pop(); push(C.inv(t), 'redo'); };
  click('undo', undo); click('redo', redo);
  click('hintDo', () => { if (G.mode === 'demo') return demo(...G.alg); stopAuto(); const g = plan?.[0]; if (g && !Sea.busy && !queue.length) push(g.moves[g.i], 'help'); });
  click('hintRun', () => { if (auto) stopAuto(); else run(); }); click('hintEnd', () => { if (G.mode === 'demo') endDemo(); else { stopAuto(); closeHint(); } });
  $('speed').onchange = e => { S.speed = +e.target.value; save(); };
  click('open', () => sheet(!document.body.classList.contains('sheet'))); click('shut', () => sheet(false));
  click('scene', () => { if (dare() && !G.over) return say('Thử thách có khung cảnh riêng.'); S.sky = (S.sky + 1) % 3; setMood(); say(SKYNAME[S.sky]); save(); });
  click('sound', () => { S.sound = !S.sound; Snd.set(S.sound); $('sound').setAttribute('aria-pressed', S.sound); save(); });
  click('paint', startPaint); click('paintNo', () => { stopPaint(); draw(); }); click('paintOk', usePaint);
  $('tabs').onclick = e => { const b = e.target.closest('[role=tab]'); if (b) show(b.id.slice(4)); };
  $('tabs').onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; const t = ['map', 'net', 'log', 'how'], k = t[(t.indexOf(tab) + d + 4) % 4]; show(k); $('tab-' + k).focus(); e.stopPropagation(); };
  $('pad').onclick = e => { const b = e.target.closest('[data-t]'); if (b) user(b.dataset.t); };
  const pickIsle = e => { const g = e.target.closest('.isle'); if (!g) return; sel = +g.dataset.k; map(true); $('detail').scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' }); };
  $('mapBox').onclick = pickIsle; $('mapBox').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pickIsle(e); } };
  $('detail').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.demo) return demo(sel, +b.dataset.demo); if (b.id === 'drill') practice(sel); if (b.id === 'carry') { if (G.mode === 'demo') endDemo(); run(sel); } if (innerWidth <= 860) sheet(false); };
  $('net').onclick = e => { const b = e.target.closest('[data-i]'); if (!b || !painting) return; const i = +b.dataset.i; painting[i] = painting[i] === ink ? '.' : ink; if (ready3d) Sea.paint(painting); net(); inks(); $('net').querySelector(`[data-i="${i}"]`)?.focus({ preventScroll: true }); };
  $('colors').onclick = e => { const b = e.target.closest('[data-c]'); if (b) { ink = b.dataset.c; inks(); } };
  $('level').onclick = e => { const b = e.target.closest('[data-l]'); if (b) { S.lv = +b.dataset.l; levels(); save(); $('level').children[S.lv].focus(); } };
  $('cards').onclick = e => { const b = e.target.closest('[data-m]'); if (b) { if (innerWidth <= 860) sheet(false); mix(b.dataset.m, S.lv); } };
  for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || e.target.matches('select,input')) return;
    Snd.start(); const k = e.key, c = e.ctrlKey || e.metaKey;
    if (c && k.toLowerCase() === 'z') { e.preventDefault(); return e.shiftKey ? redo() : undo(); } if (c && k.toLowerCase() === 'y') { e.preventDefault(); return redo(); }
    if (c || e.altKey) return;
    const code = /^Key([UDLRFBMES])$/.exec(e.code); if (code && !e.repeat) return user(code[1] + (e.shiftKey ? "'" : ''));
    if (e.target.matches('button') && (k === ' ' || k === 'Enter')) return;
    if (k === ' ') { e.preventDefault(); if (!mixing && !e.repeat && !dare()) mix(); return; }
    if (e.code === 'KeyH') return $('help').disabled || $('help').click(); if (k === 'Home') return goHome();
    const a = { ArrowLeft: 'y', ArrowRight: "y'", ArrowUp: 'x', ArrowDown: "x'" }[k]; if (a && ready3d && !e.target.closest?.('#panel')) { e.preventDefault(); Sea.view(compose(Sea.rot, spinOf(a))); }
  });
  addEventListener('pointerdown', () => Snd.start(), true);
  addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => document.hidden && save());
  const stageRO = new ResizeObserver(fit); stageRO.observe($('stage')); addEventListener('resize', fit);

  /* ---------- Chạy ---------- */
  function start(hot) {
    const had = load(hot); Snd.set(S.sound); $('sound').setAttribute('aria-pressed', S.sound); $('speed').value = S.speed;
    try {
      Sea.init($('sea'), { tick, canTurn, touch: () => Snd.start(), grab: stopAuto, idle: pump, bolt: () => Snd.thunder(), viewed: () => { pad(); if (tab === 'net' && !painting) net(); if (plan && !auto) relabel(); },
        turned: (axis, layer, q) => { const t = { tok: C.nameOf(axis, layer, q), src: 'user' }; begin(t); commit(t); } });
      ready3d = true; $('load').remove(); if (calm) Sea.still(true);
    } catch (e) {
      console.warn(e); for (const k of ['paint', 'area', 'still', 'palette', 'mood', 'tide', 'hide', 'beam', 'arrow', 'lash', 'jolt', 'party']) Sea[k] = () => {};
      $('load').textContent = window.THREE ? 'Máy này không mở được đồ hoạ 3D (WebGL). Bạn vẫn chơi được bằng phím và hình mặt trải.' : 'Không tải được thư viện 3D. Kiểm tra mạng rồi mở lại trang.'; tab = 'net';
    }
    setMood(); show(tab); if (innerWidth <= 860 && innerWidth >= 600 && innerHeight >= 760) sheet(true); fit();
    if (had) { sel = Math.min(7, G.reached + 1); if (G.mode === 'blind' && G.hist.length) Sea.hide(true); memoT = G.hist.length ? 0 : rule().memo || 0; paint(); map(true); draw(); say('Chơi tiếp ván đang dở'); } else { G = fresh(); G.reached = 0; map(true); draw(); setTimeout(() => mix(), ready3d && !calm ? 900 : 0); }
  }
  function relabel() { const g = plan[0]; if (!g) return; const e = g.moves[g.i]; if (!e) return; $('hintNote').textContent = G.mode === 'demo' ? g.note : `${g.note}. ${tell(inView(e))}.`; [...$('hintMoves').children].forEach((x, i) => { x.textContent = inView(g.moves[i]); }); }
  window.claude?.hot?.snapshot?.(pack);
  if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data);
}
