/* Checks every move by numbers, on the motion people see: is the technique right (tools/technique.js) and could a body do it
   (tools/body-check.js)? Needs only node, no browser. One process thread a core, about two seconds for everything.
     node tools/check.js              every move, faults only
     node tools/check.js lowkick -v   one move, every measurement
   Ends with an error code if anything is wrong. */
const { Worker, isMainThread, parentPort } = require('worker_threads'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const load = (dir = path.join(root, 'js')) => (0, eval)(['rig', 'moves'].map(f => fs.readFileSync(path.join(dir, f + '.js'), 'utf8')).join('\n') + '\n;({ Rig, MOVES })');
if (!isMainThread && !module.parent) {
  const { Rig, MOVES } = load(), technique = require('./technique')(Rig), body = require('./body-check')(Rig);
  parentPort.on('message', id => parentPort.postMessage({ id, tech: technique(MOVES[id]), body: body(MOVES[id]).bad }));
} else if (require.main === module) {
  const args = process.argv.slice(2), all = args.includes('-v'), { MOVES } = load(), ids = args.filter(a => a[0] !== '-'), todo = ids.length ? ids : Object.keys(MOVES), wrong = todo.filter(i => !MOVES[i]); if (wrong.length) { console.error('no such move: ' + wrong.join(', ')); process.exit(2); }
  const order = todo.slice(), got = {}, n = Math.min(order.length, Math.max(1, require('os').cpus().length - 2)); let live = n;
  const done = () => { let claims = 0, bad = 0, limits = 0; const num = x => +x.toFixed(2), range = c => c.lo <= -900 ? `at most ${num(c.hi)}` : c.hi > 900 ? `at least ${num(c.lo)}` : `${num(c.lo)} to ${num(c.hi)}`;
    for (const id of todo) { const { tech, body } = got[id], F = tech.filter(c => all || c.miss > 0), L = Object.entries(body); claims += tech.length; bad += tech.filter(c => c.miss > 0).length; limits += L.length; if (!F.length && !L.length) continue; console.log(id);
      for (const c of F) console.log(`  ${c.miss > 0 ? 'FAIL' : 'ok  '} step ${c.key} ${c.name}: ${num(c.v)} (${range(c)}) at ${Math.round(c.t)} ms`); for (const [k, v] of L) console.log(`  FAIL body ${k}: ${v.max.toFixed(1)} in ${v.n} frames, worst ${v.at}`); }
    console.log(`${todo.length} moves, ${claims} technique claims, ${bad} wrong; ${limits} body limits broken`); process.exitCode = bad || limits ? 1 : 0; };
  for (let i = 0; i < n; i++) { const w = new Worker(__filename), next = () => { const id = order.shift(); if (id) w.postMessage(id); else { w.terminate(); if (!--live) done(); } }; w.on('message', r => { got[r.id] = r; next(); }); w.on('error', e => { console.error(e); process.exit(2); }); next(); }
}
module.exports = { load };
