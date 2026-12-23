/* Puts a fingerprint of each script and style sheet into its address in index.html (js/rig.js?v=1a2b3c4d), so a page always
   loads the files it was made with, even in the minute after a deploy when some caches still hold old ones.
   Run before every deploy: node tools/stamp.js. With --check it only says whether index.html is up to date. */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), file = path.join(root, 'index.html'), was = fs.readFileSync(file, 'utf8');
const now = was.replace(/(src|href)="((?:js|css)\/[^"?]+)(?:\?v=\w+)?"/g, (_, a, f) => `${a}="${f}?v=${require('crypto').createHash('sha256').update(fs.readFileSync(path.join(root, f))).digest('hex').slice(0, 8)}"`);
if (process.argv.includes('--check')) { console.log(now === was ? 'ok   addresses are up to date' : 'FAIL index.html needs node tools/stamp.js'); process.exitCode = now === was ? 0 : 1; }
else { fs.writeFileSync(file, now); console.log(now === was ? 'already up to date' : 'index.html updated'); }
