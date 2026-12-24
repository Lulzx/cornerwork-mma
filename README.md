# Cornerwork

An interactive site for learning MMA: 10 positions and 39 moves, each animated in 3D with steps, drills, counters and follow-ups, plus 22 written guides and a glossary.

Live: https://mma.lulzx.com (also at https://cornerwork-mma.lulz.workers.dev)

## Run it

No build step. Serve the folder and open it:

    python3 -m http.server 8123

Add `?figures=simple` before the `#` in the URL to see the simple mannequin figures.

## Files

- `js/moves.js`: every position and move, with its text and keyframes
- `js/learn.js`: written guides, glossary and practice notes for each move
- `js/rig.js`: poses, limb solving, body contact and drawing
- `js/body.js`, `js/body-data.js`: the fighters' bodies, hair and tattoos (colours and options are `look` in `js/rig.js`)
- `img/`: still pictures of each move, made by `tools/pictures.js`. Run it again after changing the moves, rig or bodies
- `js/sound.js`: sound effects, synthesised in the browser
- `js/app.js`: pages, controls, quiz, combo builder and round timer
- `sw.js`, `site.webmanifest`: let the site work without a connection and be added to a home screen
- `worker.js`: redirects the earlier address, lulzx.com/mma, to mma.lulzx.com

## Deploy

    node tools/stamp.js
    npx wrangler deploy

The first command puts a fingerprint of each file into its address in `index.html`, so visitors never get a mix of old and new files.

## Credits

Bodies are adapted from Meta's Momentum Human Rig (Apache 2.0, see `licenses/MHR.txt`). 3D drawing uses [three.js](https://threejs.org) (MIT).
