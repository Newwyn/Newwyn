// Chạy: node rubik-bien/test/cube.test.js
require('../js/cube.js');
const assert = require('assert'), C = globalThis.Cube;
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Tính chất cơ bản của phép xoay
for (const t in C.MOVE) {
  assert.equal(C.apply(C.SOLVED, [t, C.inv(t)]), C.SOLVED);
  assert.equal(C.apply(C.SOLVED, Array(4).fill(t)), C.SOLVED);
}
assert.equal(C.ROT.length, 24);
let s = C.SOLVED;
for (let i = 1; i <= 6; i++) { s = C.apply(s, "R U R' U'"); assert.equal(s === C.SOLVED, i === 6); }
s = C.SOLVED;
for (let i = 1; i <= 105; i++) { s = C.apply(s, 'R U'); assert.equal(s === C.SOLVED, i === 105); }
// M = L' R (cộng xoay cả khối x'): kiểm tra quy ước lớp giữa
assert.equal(C.apply(C.SOLVED, "M"), C.apply(C.SOLVED, "L' R x'"));
assert.equal(C.apply(C.SOLVED, "E"), C.apply(C.SOLVED, "D' U y'"));
assert.equal(C.apply(C.SOLVED, "S"), C.apply(C.SOLVED, "F' B z"));

// Chiều xoay: R đưa ô F lên U, U đưa ô F sang L
assert.equal(C.apply(C.SOLVED, 'R')[2], 'F');
assert.equal(C.apply(C.SOLVED, 'U')[36], 'F');

// Bộ giải trên nhiều thế xáo, có cả lớp giữa
let total = 0, max = 0, slow = 0; const N = 300;
for (let i = 0; i < N; i++) {
  let st = C.apply(C.SOLVED, C.scramble(25, rnd));
  if (i % 3 === 0) st = C.apply(st, ['M', "E'", 'S2', 'M']);
  assert.ok(i % 3 === 0 || C.check(st) === null, C.check(st));
  const t = performance.now(), plan = C.solve(st); slow = Math.max(slow, performance.now() - t);
  let cur = st, stage = C.stageOf(st);
  for (const g of plan) { cur = C.apply(cur, g.moves); if (g.stage < 6) assert.ok(C.stageOf(cur) >= g.stage - 1, `nhóm chặng ${g.stage} làm hỏng chặng trước`); } // từ chặng 6 tầng trên được lệch tạm thời
  assert.ok(C.isSolved(cur));
  for (let k = 1; k < 7; k++) {
    let c = st; for (const g of C.solve(st, k)) c = C.apply(c, g.moves);
    if (i < 30) assert.ok(C.stageOf(c) >= k, `stage ${k}`);
    if (i >= 30) break;
  }
  total += C.size(plan); max = Math.max(max, C.size(plan));
}
console.log(`Giải ${N} thế: trung bình ${(total / N).toFixed(1)} lượt, nhiều nhất ${max}, chậm nhất ${slow.toFixed(0)} ms`);

// Gợi ý giữa công thức phải nối tiếp được, không quay lại từ đầu
let worst = 0, slowA = 0;
for (let i = 0; i < 15; i++) {
  const st = C.apply(C.SOLVED, C.scramble(25, rnd)), plan = C.solve(st), hist = [];
  let cur = st, reached = C.stageOf(st), left = C.size(plan);
  for (const g of plan) for (const m of g.moves) {
    cur = C.apply(cur, [m]); hist.push(m); left--; reached = Math.max(reached, C.stageOf(cur));
    if (reached < 1) continue;
    const t = performance.now(), adv = C.advise(cur, hist, reached); slowA = Math.max(slowA, performance.now() - t);
    let c = cur; for (const h of adv) c = C.apply(c, h.moves);
    assert.ok(C.isSolved(c)); worst = Math.max(worst, C.size(adv) - left);
  }
}
console.log(`Gợi ý giữa chừng: dài hơn lộ trình gốc nhiều nhất ${worst} lượt, chậm nhất ${slowA.toFixed(0)} ms`);

// Khối nhập tay sai phải bị từ chối
const swap = (s, a, b) => { const r = [...s]; [r[a], r[b]] = [r[b], r[a]]; return r.join(''); };
assert.match(C.check(swap(C.SOLVED, 7, 19)), /lật/);
assert.match(C.check('R' + C.SOLVED.slice(1)), /cần đúng 9/);
{ const r = [...C.SOLVED], [a, b, c] = C.AT['1,1,1']; [r[a], r[b], r[c]] = [r[b], r[c], r[a]]; assert.match(C.check(r.join('')), /vặn/); }
{ const r = [...C.SOLVED], [a, b] = C.AT['0,1,1'], [c, d] = C.AT['1,1,0']; [r[a], r[b], r[c], r[d]] = [r[c], r[d], r[a], r[b]]; assert.match(C.check(r.join('')), /đổi chỗ/); }
{ const r = [...C.SOLVED], [, b, c] = C.AT['1,1,1']; [r[b], r[c]] = [r[c], r[b]]; assert.match(C.check(r.join('')), /ngược thứ tự/); }
console.log('Tất cả đều qua');
