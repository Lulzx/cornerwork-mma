/* Draws the still picture of every move into img/, using the site's own renderer.
   Run it after changing moves, the rig or the bodies:   node tools/pictures.js
   Only check whether the pictures are up to date:       node tools/pictures.js --check
   Needs playwright-core and Chrome, and the site served on http://localhost:8123 */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), note = path.join(root, 'img/made-from.txt');
const source = ['rig', 'moves', 'body', 'body-data'].map(f => fs.readFileSync(path.join(root, 'js', f + '.js'))).join('');
const stamp = require('crypto').createHash('sha256').update(source).digest('hex').slice(0, 16);

const EMPTY = 2500; // bytes: a picture with no fighters in it is under 1,000, the smallest real one is several thousand
if (process.argv[2] === '--check') {
  const blank = fs.readdirSync(path.join(root, 'img')).filter(f => f.endsWith('.webp') && fs.statSync(path.join(root, 'img', f)).size < EMPTY);
  if (blank.length) { console.log('FAIL blank pictures: ' + blank.join(', ')); process.exit(1); }
  const ok = fs.existsSync(note) && fs.readFileSync(note, 'utf8') === stamp;
  console.log(ok ? 'ok   pictures are up to date' : 'FAIL pictures are out of date: run node tools/pictures.js');
  process.exit(ok ? 0 : 1);
}

(async () => {
  const b = await require('playwright-core').chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] }), p = await b.newPage();
  await p.goto('http://localhost:8123/#glossary');
  const made = await p.evaluate(async () => {
    const out = [], canvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height });
    const shoot = async (m, w, h, zoom = 1) => { // drawn at twice the size, then scaled down for smooth edges
      const big = canvas(w * 2, h * 2), cv = canvas(w, h), g = cv.getContext('2d');
      Rig.prepare(m); Rig.draw(big, { clip: m, t: Rig.still(m), az: m.cam[0], el: m.cam[1], zoom });
      g.imageSmoothingQuality = 'high'; g.drawImage(big, 0, 0, w, h);
      const blob = await new Promise(r => cv.toBlob(r, 'image/webp', .82));
      return [...new Uint8Array(await blob.arrayBuffer())];
    };
    out.push(['hero', await shoot(MOVES.highkick, 1664, 640, 1.04)]); // the wide first screen, with the first move the home page plays
    for (const m of Object.values(MOVES)) {
      out.push([m.id, await shoot(m, 520, 390)]);
      if (m.p === 'position') out.push([m.id + '-map', await shoot(m, 300, 200)]);
    }
    return out;
  });
  await b.close();
  const blank = made.filter(([, d]) => d.length < EMPTY).map(([n]) => n); // the browser can lose its graphics connection and draw nothing
  if (blank.length) { console.log('FAIL nothing written, these came out blank: ' + blank.join(', ') + '. Run it again.'); process.exit(1); }
  let kb = 0;
  for (const [n, d] of made) { fs.writeFileSync(path.join(root, 'img', n + '.webp'), Buffer.from(d)); kb += d.length / 1024; }
  fs.writeFileSync(note, stamp);
  console.log(made.length, 'pictures,', Math.round(kb), 'KB in all');
})();
