/* Khối Rubik: trạng thái, phép xoay, nhận diện chặng và bộ giải theo từng tầng.
   Trạng thái là chuỗi 54 ký tự theo thứ tự mặt U R F D L B, mỗi ký tự là tên mặt mà ô màu đó thuộc về.
   Quy ước cầm khối: U vàng, D trắng, F xanh lá, B xanh dương, R cam, L đỏ. */
(function (root) {
  const FACES = 'URFDLB';
  const NORMAL = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
  // Trên hình trải phẳng: hướng sang phải và hướng xuống dưới của từng mặt.
  const NET = {
    U: [[1, 0, 0], [0, 0, 1]], R: [[0, 0, -1], [0, -1, 0]], F: [[1, 0, 0], [0, -1, 0]],
    D: [[1, 0, 0], [0, 0, -1]], L: [[0, 0, 1], [0, -1, 0]], B: [[-1, 0, 0], [0, -1, 0]]
  };
  const SOLVED = [...FACES].map(f => f.repeat(9)).join('');
  const key = (p, n) => p.join() + '|' + n.join();

  const STICKERS = [];
  const INDEX = {};
  const AT = {}; // vị trí mảnh -> danh sách ô màu
  for (const f of FACES) for (let i = 0; i < 9; i++) {
    const [a, b] = NET[f], n = NORMAL[f], c = i % 3 - 1, r = (i / 3 | 0) - 1;
    const p = n.map((v, k) => v + a[k] * c + b[k] * r);
    INDEX[key(p, n)] = STICKERS.length;
    (AT[p.join()] ||= []).push(STICKERS.length);
    STICKERS.push({ i: STICKERS.length, f, p, n });
  }

  // Xoay vectơ q lần 90 độ theo quy tắc bàn tay phải quanh trục 0, 1 hoặc 2.
  function spin([x, y, z], axis, q) {
    for (let k = ((q % 4) + 4) % 4; k > 0; k--)
      [x, y, z] = axis === 0 ? [x, -z, y] : axis === 1 ? [z, y, -x] : [-y, x, z];
    return [x + 0, y + 0, z + 0];
  }

  const ALL = [-1, 0, 1];
  const BASE = {
    U: [1, [1], -1], D: [1, [-1], 1], R: [0, [1], -1], L: [0, [-1], 1], F: [2, [1], -1], B: [2, [-1], 1],
    M: [0, [0], 1], E: [1, [0], 1], S: [2, [0], -1], x: [0, ALL, -1], y: [1, ALL, -1], z: [2, ALL, -1]
  };
  const COUNT = { '': 1, '2': 2, "'": -1 };
  const MOVE = {}, SRC = {}, DST = {};
  for (const b in BASE) for (const s in COUNT) {
    const [axis, layers, q0] = BASE[b], q = q0 * COUNT[s], src = [], dst = [];
    for (const t of STICKERS) {
      const on = layers.includes(t.p[axis]);
      const j = on ? INDEX[key(spin(t.p, axis, q), spin(t.n, axis, q))] : t.i;
      src[j] = t.i; dst[t.i] = j;
    }
    MOVE[b + s] = { axis, layers, q }; SRC[b + s] = src; DST[b + s] = dst;
  }

  const parse = a => Array.isArray(a) ? a : a.trim().split(/\s+/).filter(Boolean);
  const inv = t => t[0] + { '': "'", "'": '', '2': '2' }[t[1] || ''];
  const inverse = a => parse(a).map(inv).reverse();
  function permute(s, src) { let r = ''; for (let j = 0; j < 54; j++) r += s[src[j]]; return r; }
  function apply(s, a) { for (const t of parse(a)) s = permute(s, SRC[t]); return s; }

  // Tên phép xoay ứng với một lớp vừa được kéo tay.
  function nameOf(axis, layer, q) {
    q = ((q % 4) + 4) % 4;
    if (!q) return null;
    for (const b in BASE) {
      const [a, l, q0] = BASE[b];
      if (a !== axis || l.length !== 1 || l[0] !== layer) continue;
      if (q === 2) return b + '2';
      return b + (((q0 + 4) % 4) === q ? '' : "'");
    }
  }

  function simplify(list) {
    const out = [];
    for (const t of list) {
      const last = out[out.length - 1];
      if (last && last[0] === t[0]) {
        const n = (((COUNT[last[1] || ''] + COUNT[t[1] || '']) % 4) + 4) % 4;
        out.pop();
        if (n) out.push(t[0] + ['', '', '2', "'"][n]);
      } else out.push(t);
    }
    return out;
  }

  // 24 tư thế cầm khối.
  const ROT = [];
  {
    const seen = new Set(), queue = [[]];
    while (queue.length) {
      const seq = queue.shift();
      let src = [...Array(54).keys()], face = {};
      for (const t of seq) src = SRC[t].map(j => src[j]);
      const id = src.join();
      if (seen.has(id)) continue;
      seen.add(id);
      for (const f of FACES) {
        let v = NORMAL[f];
        for (const t of seq) v = spin(v, MOVE[t].axis, MOVE[t].q);
        face[f] = FACES[[...FACES].findIndex(g => NORMAL[g].join() === v.join())];
      }
      ROT.push({ seq, src, face, id: ROT.length });
      for (const t of ['x', 'y', 'z']) queue.push([...seq, t]);
    }
    for (const r of ROT) r.inv = ROT.find(o => [...FACES].every(f => o.face[r.face[f]] === f));
  }
  const SLICE = { M: 'L', E: 'D', S: 'F' };
  const SLICE_OF = { L: ['M', 1], R: ['M', -1], D: ['E', 1], U: ['E', -1], F: ['S', 1], B: ['S', -1] };
  function mapMove(t, rot) {
    const b = t[0], s = t[1] || '';
    if (rot.face[b]) return rot.face[b] + s;
    const [m, d] = SLICE_OF[rot.face[SLICE[b]]];
    return d > 0 ? m + s : inv(m + s);
  }
  const rotate = (s, rot) => permute(s, rot.src);
  const CENTER = [4, 13, 22, 31, 40, 49];
  // Đưa khối về tư thế có tâm đúng chỗ (cần khi lớp giữa đã bị xoay).
  function normalize(s) {
    const rot = ROT.find(r => CENTER.every((c, k) => s[r.src[c]] === FACES[k]));
    return { s: rotate(s, rot), rot };
  }
  const Y = [0, 1, 2, 3].map(i => ROT.find(r => r.face.U === 'U' && r.face.F === 'FLBR'[i]));

  /* ---------- Bảy chặng ---------- */
  const at = (...f) => AT[f.reduce((v, g) => v.map((c, k) => c + NORMAL[g][k]), [0, 0, 0]).join()];
  const own = i => STICKERS[i].f;
  const D_EDGES = ['F', 'R', 'B', 'L'].map(f => at('D', f));
  const D_CORNERS = [['F', 'R'], ['R', 'B'], ['B', 'L'], ['L', 'F']].map(f => at('D', ...f));
  const M_EDGES = [['F', 'R'], ['R', 'B'], ['B', 'L'], ['L', 'F']].map(f => at(...f));
  const U_EDGES = ['F', 'R', 'B', 'L'].map(f => at('U', f));
  const U_CORNERS = [['F', 'R'], ['R', 'B'], ['B', 'L'], ['L', 'F']].map(f => at('U', ...f));
  const fits = (s, list) => list.every(p => p.every(i => s[i] === own(i)));
  const upOf = p => p.find(i => own(i) === 'U');
  const TESTS = [
    s => fits(s, D_EDGES),
    s => fits(s, D_CORNERS),
    s => fits(s, M_EDGES),
    s => U_EDGES.every(p => s[upOf(p)] === 'U'),
    s => fits(s, U_EDGES),
    s => U_CORNERS.every(p => p.map(i => s[i]).sort().join() === p.map(own).sort().join()),
    s => fits(s, U_CORNERS)
  ];
  function stageOfNormal(s) { let k = 0; while (k < 7 && TESTS[k](s)) k++; return k; }
  const stageOf = s => stageOfNormal(normalize(s).s);
  const isSolved = s => [0, 9, 18, 27, 36, 45].every(o => s.slice(o, o + 9) === s[o].repeat(9));

  /* ---------- Bộ giải ---------- */
  const ALG = {
    insertR: "U R U' R' U' F' U F", insertL: "U' L' U L U F U' F'",
    line: "F R U R' U' F'", hook: "F U R U' R' F'",
    edges: "R U R' U R U2 R'", corners: "U R U' L' U R' U' L", cornersBack: "L' U R U' L U R' U'",
    twist: "R' D' R D"
  };
  const FACE_TURNS = [...FACES].flatMap(f => [f, f + '2', f + "'"]);
  const U_TURNS = ['U', 'U2', "U'"];
  const mapAll = (a, rot) => parse(a).map(t => mapMove(t, rot));
  // Vị trí hiện tại của ô màu `lead` trên mảnh có đúng các màu `colors`.
  function locate(s, colors, lead) {
    for (const k in AT) {
      const p = AT[k];
      if (p.length === colors.length && colors.every(c => p.some(i => s[i] === c))) return p.find(i => s[i] === lead);
    }
  }
  const track = (loc, a) => { for (const t of a) loc = DST[t][loc]; return loc; };

  // Đưa một cạnh trắng về đáy mà không phá những cạnh đã xong.
  function crossSearch(locs, goals) {
    const code = l => l.reduce((v, x) => v * 54 + x, 0), goal = code(goals), start = code(locs);
    if (goal === start) return [];
    const from = new Map([[start, null]]);
    let layer = [locs];
    while (layer.length) {
      const next = [];
      for (const l of layer) {
        const lc = code(l);
        for (const t of FACE_TURNS) {
          const d = DST[t], n = l.map(x => d[x]), nc = code(n);
          if (from.has(nc)) continue;
          from.set(nc, [lc, t]);
          if (nc === goal) {
            const path = [];
            for (let c = nc; from.get(c); c = from.get(c)[0]) path.unshift(from.get(c)[1]);
            return path;
          }
          next.push(n);
        }
      }
      layer = next;
    }
  }

  // Dijkstra trên các cụm công thức; `node` là số hoặc chuỗi, chi phí là số lượt xoay.
  function macroSearch(start, macros, step, done) {
    const best = new Map([[start, 0]]), from = new Map(), open = [[0, start]];
    while (open.length) {
      let m = 0;
      for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i;
      const [c, n] = open.splice(m, 1)[0];
      if (c > best.get(n)) continue;
      if (done(n)) {
        const path = [];
        for (let k = n; from.has(k); k = from.get(k)[0]) path.unshift(from.get(k)[1]);
        return path;
      }
      for (const mc of macros) {
        const k = step(n, mc), cost = c + mc.a.length;
        if (best.has(k) && best.get(k) <= cost) continue;
        best.set(k, cost); from.set(k, [n, mc]); open.push([cost, k]);
      }
    }
  }
  const uMacros = U_TURNS.map(t => ({ a: [t], u: true }));
  const COLOR_OF = { U: 'vàng', D: 'trắng', F: 'xanh lá', B: 'xanh dương', R: 'cam', L: 'đỏ' };

  // Trả về danh sách nhóm {stage, moves, y, note}; y là số lần xoay cả khối để công thức nằm ở mặt trước bên phải.
  function solveNormal(cur, upto) {
    const out = [];
    const add = (stage, moves, y, note) => {
      moves = simplify(moves);
      if (!moves.length) return;
      cur = apply(cur, moves); out.push({ stage, moves, y, note });
    };
    const addPath = (stage, path, note) => {
      let pre = [];
      for (const m of path) {
        if (m.u) { pre.push(...m.a); continue; }
        add(stage, [...pre, ...m.a], m.y || 0, note); pre = [];
      }
      if (pre.length) add(stage, pre, out.length ? out[out.length - 1].y : 0, 'Xoay tầng trên cho khớp màu');
    };

    // 1. Chữ thập trắng
    const sideOf = p => own(p.find(i => own(i) !== 'D')), downOf = p => p.find(i => own(i) === 'D');
    for (;;) {
      const ok = D_EDGES.filter(p => fits(cur, [p])), rest = D_EDGES.filter(p => !ok.includes(p));
      if (!rest.length) break;
      let best = null;
      for (const p of rest) {
        const set = [...ok, p];
        const path = crossSearch(set.map(q => locate(cur, ['D', sideOf(q)], 'D')), set.map(downOf));
        if (!best || path.length < best.path.length) best = { path, p };
      }
      add(1, best.path, 0, `Đưa cạnh trắng và ${COLOR_OF[sideOf(best.p)]} về đáy`);
    }

    // 2. Góc trắng, 3. Tầng giữa
    const slotWork = (stage, slots, lead, algs) => {
      if (stage > upto) return;
      for (;;) {
        const rest = slots.map((p, i) => i).filter(i => !fits(cur, [slots[i]]));
        if (!rest.length) return;
        const macros = [...uMacros];
        for (const [a, off] of algs) for (let y = 0; y < 4; y++) {
          const slot = (y + off) % 4;
          if (rest.includes(slot)) macros.push({ a: mapAll(a, Y[(4 - y) % 4]), y });
        }
        let best = null;
        for (const i of rest) {
          const home = slots[i].find(k => lead(own(k))), colors = slots[i].map(own);
          const path = macroSearch(locate(cur, colors, own(home)), macros, (n, m) => track(n, m.a), n => n === home);
          const cost = path.reduce((s, m) => s + m.a.length, 0);
          if (!best || cost < best.cost) best = { path, cost, colors };
        }
        const names = best.colors.map(c => COLOR_OF[c]);
        addPath(stage, best.path, `${stage === 2 ? 'Góc' : 'Cạnh'} ${names.join(', ').replace(/, ([^,]*)$/, ' và $1')}`);
      }
    };
    slotWork(2, D_CORNERS, c => c === 'D',
      ["R U R'", "R U' R'", "R U2 R'", "F' U' F", "F' U F", "F' U2 F"].map(a => [a, 0]));
    slotWork(3, M_EDGES, c => c === 'F' || c === 'B', [[ALG.insertR, 0], [ALG.insertL, 3]]);

    // 4, 5, 6: tầng vàng, luôn thao tác từ mặt trước
    const last = (stage, algs, view, note) => {
      if (stage > upto || stageOfNormal(cur) >= stage) return;
      const macros = [...uMacros, ...algs.map(a => ({ a: parse(a), y: 0 }))];
      const seen = new Map([[view(cur), cur]]);
      const path = macroSearch(view(cur), macros, (n, m) => {
        const s = apply(seen.get(n), m.a), k = view(s);
        if (!seen.has(k)) seen.set(k, s);
        return k;
      }, n => stageOfNormal(seen.get(n)) >= stage);
      addPath(stage, path, note);
    };
    const pick = list => s => list.map(i => s[i]).join('');
    last(4, [ALG.line, ALG.hook], s => U_EDGES.map(p => s[upOf(p)] === 'U' ? 1 : 0).join(''), 'Lật các cạnh vàng ngửa lên');
    last(5, [ALG.edges], pick(U_EDGES.flat()), 'Đổi chỗ các cạnh vàng');
    last(6, [ALG.corners, ALG.cornersBack],
      s => pick(U_EDGES.flat())(s) + U_CORNERS.map(p => p.map(i => s[i]).sort().join('')).join(), 'Đổi chỗ ba góc vàng');

    // 7. Xoay góc vàng
    if (upto >= 7) for (const g of twistCorners(cur) || []) add(7, g.moves, 0, g.note);
    return out;
  }

  const URF_UP = upOf(U_CORNERS[0]);
  function twistCorners(s) {
    const out = [], twist = parse(ALG.twist);
    for (let guard = 0; guard < 8; guard++) {
      const bad = U_TURNS_FROM0.find(u => apply(s, u)[URF_UP] !== 'U');
      if (bad === undefined) {
        const fix = U_TURNS_FROM0.find(u => apply(s, u) === SOLVED);
        if (fix === undefined) return null;
        if (fix.length) out.push({ moves: fix, note: 'Xoay tầng trên cho khớp màu' });
        return out;
      }
      const moves = [...bad];
      s = apply(s, bad);
      for (let k = 0; k < 6 && s[URF_UP] !== 'U'; k++) { s = apply(s, twist); moves.push(...twist); }
      if (s[URF_UP] !== 'U') return null;
      out.push({ moves, note: 'Ngửa mặt vàng của góc trước bên phải' });
    }
    return null;
  }
  const U_TURNS_FROM0 = [[], ['U'], ['U2'], ["U'"]];

  function solve(state, upto = 7) {
    const { s, rot } = normalize(state);
    return solveNormal(s, upto).map(g => ({ ...g, moves: g.moves.map(t => mapMove(t, rot.inv)) }));
  }
  const size = plan => plan.reduce((n, g) => n + g.moves.length, 0);

  // Mọi công thức đang dạy, dùng để nhận ra người chơi đang làm dở công thức nào.
  const TAUGHT = [ALG.insertR, ALG.insertL, ALG.line, ALG.hook, ALG.edges, ALG.edges + ' U', ALG.corners, ALG.cornersBack,
    "R U R' U'", "R U R'", "F' U' F", "R U2 R' U' R U R'", "U' R' F R"].map(parse);

  // Lộ trình gợi ý: giữ nguyên tiến độ `reached` nếu người chơi đang ở giữa một công thức.
  function advise(state, hist, reached) {
    const { s, rot } = normalize(state), now = stageOfNormal(s);
    const back = g => ({ ...g, moves: g.moves.map(t => mapMove(t, rot.inv)) });
    const undo = simplify(inverse(hist));
    if (undo.length <= 8 && isSolved(apply(state, undo))) {
      const direct = solve(state);
      if (undo.length <= size(direct)) return undo.length ? [{ stage: 7, moves: undo, y: 0, note: 'Đường ngắn nhất về đích' }] : [];
    }
    if (now >= reached) return solve(state);
    const found = [];
    if (reached >= 6) for (const pre of [[], ['D'], ['R', 'D'], ["D'", 'R', 'D']]) {
      const rest = twistCorners(apply(s, pre));
      if (!rest) continue;
      const plan = rest.map(g => ({ stage: 7, y: 0, ...g }));
      if (pre.length) plan.unshift({ stage: 7, y: 0, moves: pre, note: 'Làm nốt công thức đang dở' });
      found.push(plan.map(back));
    }
    const tried = [];
    for (const a of TAUGHT) for (let y = 0; y < 4; y++) for (let k = 1; k < a.length; k++) {
      const tail = a.slice(k).map(t => mapMove(t, Y[(4 - y) % 4])), t = apply(s, tail);
      if (stageOfNormal(t) >= reached) tried.push({ tail, y, t });
    }
    tried.sort((a, b) => a.tail.length - b.tail.length);
    for (const { tail, y, t } of tried.slice(0, 6))
      found.push([{ stage: reached + 1, moves: tail, y, note: 'Làm nốt công thức đang dở' }, ...solveNormal(t, 7)].map(back));
    for (let k = 1; k <= Math.min(16, hist.length); k++) {
      const u = simplify(inverse(hist.slice(-k))), t = apply(state, u);
      if (stageOf(t) < reached) continue;
      found.push([{ stage: reached, moves: u, y: 0, note: 'Lùi lại chỗ vừa lạc đường' }, ...solve(t)].filter(g => g.moves.length));
      break;
    }
    if (!found.length) return solve(state);
    return found.sort((a, b) => size(a) - size(b))[0];
  }

  function scramble(n, rnd = Math.random) {
    const out = [], axis = t => MOVE[t].axis;
    while (out.length < n) {
      const t = FACE_TURNS[rnd() * 18 | 0], a = out[out.length - 1], b = out[out.length - 2];
      if (a && a[0] === t[0]) continue;
      if (a && b && axis(a) === axis(t) && axis(b) === axis(t)) continue;
      out.push(t);
    }
    return out;
  }

  /* ---------- Kiểm tra khối nhập tay ---------- */
  function check(s) {
    for (const f of FACES) {
      const n = [...s].filter(c => c === f).length;
      if (n !== 9) return `Màu ${COLOR_OF[f]} đang có ${n} ô, cần đúng 9 ô.`;
    }
    if (!CENTER.every((c, k) => s[c] === FACES[k])) return 'Ô tâm phải giữ nguyên màu.';
    const parity = p => { let n = 0; for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) if (p[j] > p[i]) n++; return n % 2; };
    const slots = n => Object.values(AT).filter(p => p.length === n);
    const read = (list, what) => {
      const perm = [];
      for (const p of list) {
        const c = p.map(i => s[i]).sort().join(), k = list.findIndex(q => q.map(own).sort().join() === c);
        if (k < 0) return { err: `Có mảnh ${what} mang màu ${[...new Set(p.map(i => COLOR_OF[s[i]]))].join(', ')}, khối thật không có mảnh này.` };
        if (perm.includes(k)) return { err: `Mảnh ${what} ${p.map(i => COLOR_OF[s[i]]).join(', ')} xuất hiện hai lần.` };
        perm.push(k);
      }
      return { perm };
    };
    const E = slots(2), C = slots(3), e = read(E, 'cạnh'), c = read(C, 'góc');
    if (e.err || c.err) return e.err || c.err;
    // Thứ tự các ô của một góc, theo chiều kim đồng hồ, bắt đầu từ ô U hoặc D.
    const cw = p => {
      const [a, b, d] = [p.find(i => 'UD'.includes(own(i))), ...p.filter(i => !'UD'.includes(own(i)))];
      const A = NORMAL[own(a)], B = NORMAL[own(b)], G = NORMAL[own(d)];
      const det = A[0] * (B[1] * G[2] - B[2] * G[1]) - A[1] * (B[0] * G[2] - B[2] * G[0]) + A[2] * (B[0] * G[1] - B[1] * G[0]);
      return det < 0 ? [a, b, d] : [a, d, b];
    };
    let twist = 0, flip = 0;
    for (const p of C) {
      const o = cw(p), k = o.findIndex(i => 'UD'.includes(s[i])), t = [0, 1, 2].map(j => s[o[(k + j) % 3]]).join();
      if (!C.some(q => cw(q).map(own).join() === t)) return `Góc ${o.map(i => COLOR_OF[s[i]]).join(', ')} bị ngược thứ tự màu.`;
      twist += k;
    }
    const lead = l => l.find(c => 'UD'.includes(c)) || l.find(c => 'FB'.includes(c));
    for (const p of E) flip += lead(p.map(own)) === own(p.find(i => s[i] === lead(p.map(j => s[j])))) ? 0 : 1;
    if (twist % 3) return 'Một góc đang bị vặn sai chiều. Kiểm tra lại các ô góc.';
    if (flip % 2) return 'Một cạnh đang bị lật ngược. Kiểm tra lại các ô cạnh.';
    if (parity(e.perm) !== parity(c.perm)) return 'Có hai mảnh bị đổi chỗ cho nhau. Kiểm tra lại màu các ô.';
    return null;
  }

  root.Cube = { FACES, NORMAL, NET, SOLVED, STICKERS, AT, MOVE, ROT, Y, ALG, COLOR_OF, CENTER, spin, parse, inv, inverse, apply,
    nameOf, simplify, mapMove, mapAll, rotate, normalize, stageOf, isSolved, solve, advise, size, scramble, check };
})(typeof window === 'undefined' ? globalThis : window);
