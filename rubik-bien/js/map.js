/* Hải đồ bảy chặng: hình minh hoạ, lời hướng dẫn và công thức. */
(function () {
  const C = window.Cube, A = C.ALG;
  const HUE = { U: '#ffd000', D: '#ffffff', F: '#0fae4b', B: '#1458e0', R: '#ff7a00', L: '#e3122d' }, OFF = '#5b7a86';

  const STAGES = [
    { name: 'Chữ thập trắng', tag: 'Chữ thập trắng',
      goal: 'Bốn cạnh trắng ôm quanh tâm trắng ở đáy, màu bên của mỗi cạnh trùng với tâm mặt bên.',
      how: ['Cầm khối sao cho tâm vàng hướng lên.', 'Đưa bốn cạnh trắng lên quanh tâm vàng, trông như một bông cúc.', 'Xoay U đến khi màu bên của cạnh trùng tâm mặt bên, rồi xoay mặt đó nửa vòng để thả cạnh xuống đáy.'],
      cases: [['Cạnh ngửa trắng, màu bên đã khớp', 'F2'], ['Cạnh bị lật, mặt trắng quay ra trước', "U' R' F R"]] },
    { name: 'Bốn góc trắng', tag: 'Góc trắng',
      goal: 'Bốn góc trắng vào đúng chỗ, tầng đáy hoàn chỉnh.',
      how: ['Tìm một góc có màu trắng ở tầng trên.', 'Xoay U để góc đó nằm ngay trên chỗ cần lắp, ở phía trước bên phải.', 'Xem mặt trắng quay về đâu rồi chọn công thức bên dưới.', "Góc trắng kẹt sai chỗ ở đáy thì làm R U R' một lần để đưa nó lên."],
      cases: [['Mặt trắng quay sang phải', "R U R'"], ['Mặt trắng quay ra trước', "F' U' F"], ['Mặt trắng ngửa lên', "R U2 R' U' R U R'"]] },
    { name: 'Tầng giữa', tag: 'Tầng giữa',
      goal: 'Bốn cạnh không có màu vàng vào đúng chỗ ở tầng giữa.',
      how: ['Tìm ở tầng trên một cạnh không có màu vàng.', 'Xoay U để màu bên của cạnh trùng tâm mặt trước.', 'Màu ở mặt trên cho biết cạnh cần rẽ phải hay rẽ trái.', 'Cạnh kẹt sai chỗ ở tầng giữa thì làm công thức rẽ phải một lần để đẩy nó lên.'],
      cases: [['Cạnh cần rẽ phải', A.insertR], ['Cạnh cần rẽ trái', A.insertL]] },
    { name: 'Chữ thập vàng', tag: 'Chữ thập vàng',
      goal: 'Bốn cạnh tầng trên cùng ngửa mặt vàng. Màu bên chưa cần khớp.',
      how: ['Chỉ nhìn các cạnh, bỏ qua góc.', 'Thấy vạch vàng thì đặt nằm ngang, thấy chữ L thì đặt ở góc sau bên trái.', 'Chỉ có một chấm vàng thì làm công thức vạch ngang một lần rồi nhìn lại.'],
      cases: [['Vạch vàng nằm ngang', A.line], ['Chữ L ở góc sau bên trái', A.hook]] },
    { name: 'Bốn cạnh vàng', tag: 'Cạnh vàng',
      goal: 'Màu bên của bốn cạnh vàng trùng với tâm mặt bên.',
      how: ['Xoay U đến khi có ít nhất hai cạnh khớp tâm.', 'Hai cạnh khớp nằm kề nhau thì đặt một cạnh ở sau, một cạnh ở bên phải.', 'Hai cạnh khớp nằm đối nhau thì làm công thức một lần rồi tìm lại.'],
      cases: [['Cạnh đã khớp ở sau và bên phải', A.edges + ' U']] },
    { name: 'Vị trí góc vàng', tag: 'Vị trí góc',
      goal: 'Mỗi góc vàng nằm đúng chỗ, dù mặt vàng có thể chưa ngửa.',
      how: ['Góc đúng chỗ là góc mang đủ ba màu của ba tâm quanh nó.', 'Có một góc đúng thì đặt nó ở phía trước bên phải rồi làm công thức, lặp lại nếu cần.', 'Chưa góc nào đúng thì làm công thức một lần, sẽ xuất hiện một góc đúng.'],
      cases: [['Góc đúng ở phía trước bên phải', A.corners]] },
    { name: 'Xoay góc vàng', tag: 'Kho báu',
      goal: 'Ngửa mặt vàng của từng góc là khối hoàn thành.',
      how: ['Đặt góc chưa ngửa ở phía trước bên phải.', "Lặp R' D' R D hai hoặc bốn lần, đến khi mặt vàng của góc đó ngửa lên.", 'Chỉ xoay U để đưa góc tiếp theo vào, không xoay cả khối. Tầng dưới rối tạm thời và sẽ tự khớp lại ở góc cuối.'],
      cases: [['Làm hai lượt công thức cho một góc', A.twist + ' ' + A.twist]] }
  ];

  /* ---------- Khối vẽ phẳng kiểu phối cảnh đều ---------- */
  const EDGE = i => { const p = C.STICKERS[i].p; return C.AT[p.join()]; };
  function iso(state, show, size = 1) {
    let out = '';
    for (const f of ['U', 'F', 'R']) for (let k = 0; k < 9; k++) {
      const i = C.FACES.indexOf(f) * 9 + k, { p, n } = C.STICKERS[i], [a, b] = C.NET[f];
      const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
        const q = [0, 1, 2].map(j => p[j] + n[j] * .5 + a[j] * u * .43 + b[j] * v * .43);
        return `${((q[0] - q[2]) * .866 * size).toFixed(2)},${(((q[0] + q[2]) * .5 - q[1]) * size).toFixed(2)}`;
      }).join(' ');
      const piece = EDGE(i).map(j => state[j]).sort().join('');
      out += `<polygon points="${pts}" fill="${show(piece, state[i], i) ? HUE[state[i]] : OFF}"/>`;
    }
    const s = size, hull = [[0, -3], [2.6, -1.5], [2.6, 1.5], [0, 3], [-2.6, 1.5], [-2.6, -1.5]].map(q => q.map(v => (v * s).toFixed(2)).join()).join(' ');
    return `<polygon points="${hull}" fill="#0b1c24" stroke="#0b1c24" stroke-width="${(.22 * s).toFixed(2)}" stroke-linejoin="round"/>${out}`;
  }
  const has = (p, c) => p.includes(c), one = p => p.length === 1;
  const DONE = [
    p => one(p),
    p => one(p) || (p.length === 2 && has(p, 'D')),
    p => one(p) || has(p, 'D'),
    p => one(p) || !has(p, 'U'),
    (p, c) => one(p) || !has(p, 'U') || (p.length === 2 && c === 'U'),
    p => one(p) || !has(p, 'U') || p.length === 2,
    () => true, () => true
  ];
  const piece = l => [...l].sort().join('');
  const CASE = [
    p => one(p) || p === piece('DF'), p => DONE[1](p) || p === piece('DFR'), p => DONE[2](p) || p === piece('FR'),
    (p, c, i) => DONE[3](p) || (c === 'U' && C.STICKERS[i].p.filter(Boolean).length === 2), p => DONE[5](p), () => true, (p, c, i) => C.STICKERS[i].p[1] === 1
  ];
  function casePic(k, alg) {
    const s = C.apply(C.SOLVED, C.inverse(alg));
    const show = k === 2 && alg === A.insertL ? p => DONE[2](p) || p === piece('FL') : CASE[k];
    return `<svg viewBox="-3 -3.3 6 6.6" aria-hidden="true">${iso(s, show)}</svg>`;
  }

  /* ---------- Hải đồ ---------- */
  const SPOT = [[62, 78], [200, 92], [336, 78], [334, 214], [200, 228], [66, 214], [92, 352], [262, 362]];
  const curve = (() => { // Catmull-Rom qua các đảo
    const p = SPOT; let d = `M${p[0]}`;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c, k = 5.2;
      d += `C${b[0] + (c[0] - a[0]) / k},${b[1] + (c[1] - a[1]) / k} ${c[0] - (e[0] - b[0]) / k},${c[1] - (e[1] - b[1]) / k} ${c}`;
    }
    return d;
  })();
  function blob(rx, ry, seed) {
    const n = 11, p = [...Array(n)].map((_, i) => { const a = i / n * 6.2832, k = .86 + .24 * Math.abs(Math.sin(seed * 3.1 + i * 2.3)); return [Math.cos(a) * rx * k, Math.sin(a) * ry * k]; });
    const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2].map(v => v.toFixed(1));
    return `M${m(p[n - 1], p[0])}` + p.map((q, i) => `Q${q.map(v => v.toFixed(1))} ${m(q, p[(i + 1) % n])}`).join('') + 'Z';
  }
  const palmArt = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0Q2-9 6-17" stroke="#8a5a34" stroke-width="2.4" fill="none" stroke-linecap="round"/>${[-160, -120, -70, -30, 10].map(a => `<path d="M0 0Q6-6 14 0Q6-2 0 0" fill="${a % 20 ? '#1f7d49' : '#2f9c58'}" transform="translate(6 -17) rotate(${a})"/>`).join('')}</g>`;
  const rock = (x, y, w, h) => `<path d="M${x - w} ${y}Q${x - w * .95} ${y - h * .75} ${x - w * .35} ${y - h}Q${x + w * .2} ${y - h * 1.12} ${x + w * .55} ${y - h * .72}Q${x + w} ${y - h * .5} ${x + w} ${y}Z" fill="#8f9b8b"/><path d="M${x - w * .75} ${y - h * .62}Q${x - w * .6} ${y - h * .95} ${x - w * .35} ${y - h}Q${x + w * .2} ${y - h * 1.12} ${x + w * .55} ${y - h * .72}Q${x + w * .1} ${y - h * .55} ${x - w * .2} ${y - h * .7}Q${x - w * .5} ${y - h * .5} ${x - w * .75} ${y - h * .62}Z" fill="#2f8f50"/><path d="M${x + w * .3} ${y}Q${x + w * .15} ${y - h * .5} ${x + w * .5} ${y - h * .7}Q${x + w} ${y - h * .5} ${x + w} ${y}Z" fill="#6f7d72"/>`;
  const hut = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-7 0V7M7 0V7" stroke="#6b4327" stroke-width="2"/><path d="M-9-9H9V1H-9Z" fill="#c98f52"/><path d="M-13-8L0-19L13-8Z" fill="#a54a2c"/><path d="M-3-6H3V1H-3Z" fill="#59331d"/></g>`;
  const tower = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-5 0L-3.4-22H3.4L5 0Z" fill="#fff"/><path d="M-4.6-5L-4.1-11H4.1L4.6-5ZM-3.8-16L-3.4-22H3.4L3.8-16Z" fill="#e03c2d"/><path d="M-3-27H3V-22H-3Z" fill="#ffe28a"/><path d="M-4.4-27L0-32L4.4-27Z" fill="#17303c"/></g>`;
  const chest = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-13-6H13V7H-13Z" fill="#9a5a2a"/><path d="M-13-6Q-13-17 0-17Q13-17 13-6Z" fill="#b8722f"/><path d="M-13-7H13V-4H-13Z" fill="#ffd34d"/><path d="M-2.6-8H2.6V0H-2.6Z" fill="#ffd34d"/></g>`;
  const ART = [
    '', palmArt(-34, 6, 1.05) + palmArt(-26, 12, .75), rock(30, 8, 13, 30) + palmArt(-33, 10, .8), hut(-32, 6) + palmArt(31, 10, .9),
    rock(-31, 8, 12, 24) + rock(32, 10, 10, 18), tower(-31, 8) + palmArt(32, 10, .8), rock(31, 8, 14, 36) + rock(-32, 10, 9, 17),
    chest(-46, 10) + palmArt(46, 8, 1.25) + palmArt(54, 13, .85) + rock(-66, 6, 9, 20)
  ];
  const twisted = C.apply(C.SOLVED, "R' D' R D R' D' R D U R' D' R D R' D' R D R' D' R D R' D' R D U'");
  const small = k => iso(k === 6 ? twisted : C.SOLVED, DONE[k], k === 7 ? 10.5 : 7.6);
  function islandArt(k) {
    const [x, y] = SPOT[k], big = k === 7, rx = big ? 78 : 46, ry = big ? 34 : 23;
    const w = STAGES[k - 1].tag.length * 7.7 + 34;
    return `<g class="isle" id="isle${k}" data-k="${k}" role="button" tabindex="0" aria-label="Chặng ${k}: ${STAGES[k - 1].name}" transform="translate(${x} ${y})">
      <path d="${blob(rx * 1.3, ry * 1.5, k)}" fill="#35cfc6" opacity=".55"/><path class="glow" d="${blob(rx * 1.16, ry * 1.28, k)}" fill="#9af0e4" opacity=".75"/>
      <path d="${blob(rx, ry, k)}" fill="#c9a869" transform="translate(0 4)"/><path d="${blob(rx, ry, k)}" fill="#f8e6b6"/><path d="${blob(rx * .74, ry * .62, k + 2)}" fill="#7cc46a" transform="translate(0 -2)"/>
      ${ART[k]}<ellipse cx="0" cy="${big ? 8 : 5}" rx="${big ? 30 : 21}" ry="${big ? 9 : 6}" fill="#0b3b3a" opacity=".35"/>
      <g transform="translate(0 ${big ? -21 : -16})">${small(k)}</g>
      <g class="tag" transform="translate(0 ${big ? 44 : 36})"><rect x="${-w / 2}" y="-12.5" width="${w}" height="25" rx="12.5"/><circle cx="${-w / 2 + 12.5}" cy="0" r="8.5"/><text class="no" x="${-w / 2 + 12.5}" y="4.6">${k}</text><path class="ok" d="M${-w / 2 + 8.5} .2l3 3.2 5.4-6.4"/><text x="${11}" y="4.9">${STAGES[k - 1].tag}</text></g>
    </g>`;
  }
  const ripple = (x, y) => `<path d="M${x} ${y}q5-5 10 0t10 0t10 0" />`;
  function chart() {
    const ticks = [...Array(20)].map((_, i) => i % 2 ? '' : `<path d="M${8 + i * 19.2} 4.5h19.2M${8 + i * 19.2} 425.5h19.2"/>`).join('') + [...Array(20)].map((_, i) => i % 2 ? '' : `<path d="M4.5 ${8 + i * 20.7}v20.7M395.5 ${8 + i * 20.7}v20.7"/>`).join('');
    return `<svg id="chart" viewBox="0 0 400 430" role="group" aria-label="Hải đồ bảy chặng lắp Rubik">
      <defs><linearGradient id="gs" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#18b7bf"/><stop offset="1" stop-color="#0a7fa6"/></linearGradient></defs>
      <rect width="400" height="430" fill="url(#gs)"/>
      <g fill="none" stroke="#fff" stroke-opacity=".16"><path d="M0 143H400M0 287H400M133 0V430M267 0V430"/></g>
      <path d="M-10 300Q70 260 150 300T330 290T420 250V440H-10Z" fill="#086c95" opacity=".45"/><path d="M-10 395Q90 360 180 400T420 350V440H-10Z" fill="#065a80" opacity=".5"/>
      <g fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="1.6" stroke-linecap="round">${[[120, 30], [262, 34], [118, 150], [250, 160], [22, 288], [170, 300], [350, 300], [160, 410], [18, 142], [366, 152]].map(p => ripple(...p)).join('')}</g>
      <g transform="translate(363 388)"><circle r="21" fill="#064c69" stroke="#fff" stroke-opacity=".7"/><path d="M0-17L4.4 0L0 17L-4.4 0Z" fill="#fff"/><path d="M0-17L4.4 0H-4.4Z" fill="#ff5a48"/><path d="M-17 0L0-3.4L17 0L0 3.4Z" fill="#9fdfe6"/><text x="0" y="-25" class="north">B</text></g>
      <g fill="none" stroke="#7a2f63" stroke-width="7" stroke-linecap="round"><path d="M180 322q-9-18 3-26t13 5"/><path d="M160 326q-2-14-12-14t-8 9" stroke-width="5.4"/></g><path d="M140 327q6-5 12 0t12 0t12 0t12 0" fill="none" stroke="#9af0e4" stroke-width="3" stroke-linecap="round"/>
      <path d="${curve}" fill="none" stroke="#fff" stroke-width="3.4" stroke-dasharray="1 9" stroke-linecap="round" opacity=".95"/><path id="wake" d="${curve}" fill="none" stroke="#fff" stroke-width="4.4" stroke-linecap="round"/>
      <g transform="translate(62 78)"><path d="M-44 4H26V11H-44Z" fill="#8a5a34"/><path d="M-38 11V22M-22 11V22M-6 11V22M10 11V22" stroke="#5f3b20" stroke-width="3.4"/>${hut(-26, 1)}<g class="tag port" transform="translate(-2 36)"><rect x="-41" y="-12.5" width="82" height="25" rx="12.5"/><text x="0" y="4.9">Bến xáo</text></g></g>
      ${[1, 2, 3, 4, 5, 6, 7].map(islandArt).join('')}
      <g id="ship"><g transform="translate(0 -4)"><path d="M-17 3H17L11 13H-11Z" fill="#7a3f20"/><path d="M-17 3H17L16 6H-16Z" fill="#e6b365"/><path d="M0 3V-25" stroke="#5a3822" stroke-width="2.2"/><path d="M2-24Q18-14 14 0H2Z" fill="#e03c2d"/><path d="M-2-20Q-13-11-12 0H-2Z" fill="#ff7a5e"/></g><path d="M-20 11q5-4 10 0t10 0t10 0t10 0" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/></g>
      <g stroke="#04303f" stroke-width="5" fill="none">${ticks}</g><rect x="1.5" y="1.5" width="397" height="427" fill="none" stroke="#04303f" stroke-width="3"/><rect x="7.5" y="7.5" width="385" height="415" fill="none" stroke="#fff" stroke-opacity=".6"/>
    </svg>`;
  }

  // Vị trí từng đảo trên đường đi, đo một lần rồi cho tàu chạy mượt giữa hai điểm.
  let stops = null, pos = 0, raf = 0;
  function measure(path) {
    const L = path.getTotalLength(), n = 500; stops = SPOT.map(() => [1e9, 0]);
    for (let i = 0; i <= n; i++) { const p = path.getPointAtLength(L * i / n); SPOT.forEach((s, k) => { const d = Math.hypot(p.x - s[0], p.y - s[1]); if (d < stops[k][0]) stops[k] = [d, L * i / n]; }); }
    stops = stops.map(s => s[1]); path.style.strokeDasharray = `0 ${L + 9}`; path.dataset.l = L;
  }
  function sail(k, quick) {
    const path = document.getElementById('wake'), ship = document.getElementById('ship');
    if (!path) return; if (!stops) measure(path);
    cancelAnimationFrame(raf);
    // Tàu dừng ngay trước đảo kế tiếp, đậu lệch để không che khối
    const to = k >= 7 ? stops[7] - 92 : stops[k] + (stops[k + 1] - stops[k]) * .5, from = pos, t0 = performance.now();
    const step = now => {
      const t = quick ? 1 : Math.min(1, (now - t0) / 1300), e = t < .5 ? 2 * t * t : 1 - Math.pow(2 - 2 * t, 2) / 2;
      pos = from + (to - from) * e; const p = path.getPointAtLength(pos), q = path.getPointAtLength(pos + 2);
      ship.setAttribute('transform', `translate(${p.x} ${p.y}) scale(${q.x < p.x - .2 ? -1 : 1} 1)`);
      path.style.strokeDasharray = `${pos} ${path.dataset.l}`;
      if (t < 1) raf = requestAnimationFrame(step);
    };
    step(t0);
  }

  window.Chart = { STAGES, HUE, chart, sail, casePic, iso, DONE };
})();
