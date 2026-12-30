/* Checks strike combinations against the limits of a human body: the classic ones and every pair of moves the site lets you join.
     node tools/combos.js              faults only, about half a minute
     node tools/combos.js path/to/js   the same for another copy of rig.js and moves.js, to compare */
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads'), path = require('path'), { load } = require('./check');
const LINKS = ['jab', 'cross', 'hook', 'uppercut', 'overhand', 'bodyhook', 'lowkick', 'highkick', 'teep', 'sidekick'], ENDS = ['backkick', 'backfist', 'double', 'single'];
const SETS = ['jab,cross,hook', 'jab,cross,lowkick', 'jab,cross,bodyhook', 'lowkick,cross,highkick', 'jab,overhand,double', 'cross,hook,lowkick', 'jab,cross,hook,lowkick', ...LINKS.flatMap(a => [...LINKS, ...ENDS].map(b => a + ',' + b))];
if (!isMainThread) {
  const { Rig, MOVES } = load(workerData), body = require('./body-check')(Rig), { shot } = require('./technique')(Rig);
  parentPort.on('message', s => { let bad; try { const ids = s.split(','), m = { ...Rig.join(ids.map(i => MOVES[i])), id: 'c-' + ids.join('-'), cam: [22, 9], p: 'strike' }, end = ids[ids.length - 1]; bad = body(m).bad;
      if (end === 'single' || end === 'double') { const i = m.keys.findIndex(k => k.of === ids.length - 1); for (const c of shot('A', i, i + (end === 'double' ? 1 : 0))) { const v = c.fn(0, 0, m); if (v < c.lo || v > c.hi) bad[c.name] = { max: v, n: 1, at: 'the shot' }; } } } catch (e) { bad = { error: { max: 0, n: 1, at: e.message } }; } parentPort.postMessage({ s, bad }); });
} else {
  const dir = process.argv[2] && path.resolve(process.argv[2]), todo = SETS.slice(), n = Math.min(8, Math.max(1, require('os').cpus().length - 2)); let live = n, wrong = 0;
  for (let i = 0; i < n; i++) { const w = new Worker(__filename, { workerData: dir }), next = () => { const s = todo.shift(); if (s) w.postMessage(s); else { w.terminate(); if (!--live) { console.log(`${SETS.length} combinations, ${wrong} with a broken body limit`); process.exitCode = wrong ? 1 : 0; } } };
    w.on('message', ({ s, bad }) => { const L = Object.entries(bad); if (L.length) { wrong++; console.log(s + ': ' + L.map(([k, v]) => `${k} ${v.max.toFixed(1)} in ${v.n} at ${v.at}`).join(', ')); } next(); }); w.on('error', e => { console.error(e); process.exit(2); }); next(); }
}
