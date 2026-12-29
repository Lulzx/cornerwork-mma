# Cornerwork

An interactive textbook of mixed martial arts. 49 techniques animated in 3D, each with a full chapter and its mistakes played side by side; ten principles with working models; a map of the sport you can play through; problems looked up by how they feel; puzzles; 22 guides; and a training journal that stays in the browser.

Live: https://mma.lulzx.com

## Run it

No build step. Serve the folder and open it:

    python3 -m http.server 8123

Add `?figures=simple` before the `#` in the URL to see the simple mannequin figures.

## Files

- `js/moves.js`: every position and move, with its text and keyframes
- `js/learn.js`: written guides, glossary and practice notes for each move
- `js/chapters.js`: what each technique's chapter adds: why it exists, what to know first, what it costs, how others do it, how to tell you are improving
- `js/faults.js`: each technique done wrong, as edits to the correct keyframes, and the numbers that tell them apart
- `js/physics.js`: centre of mass, base of support, speeds, turning, reach and the layers drawn over the fighters. Each is marked as measured on the animation or worked out from a model
- `js/principles.js`, `js/figures.js`: the articles on principles and the models inside them
- `js/trouble.js`: common problems and their fixes
- `js/scenes.js`: the "what would you do next" decisions
- `js/journal.js`: levels, coach's corrections, sessions and the links that carry them. Nothing is sent to a server
- `js/book.js`: the pages for all of the above, and the map
- `js/rig.js`: poses, limb solving, body contact and drawing
- `js/body.js`, `js/body-data.js`: the fighters' bodies, hair and tattoos (colours and options are `look` in `js/rig.js`)
- `img/`: still pictures of each move, made by `tools/pictures.js`. Run it again after changing the moves, rig or bodies
- `js/sound.js`: sound effects, synthesised in the browser
- `js/app.js`: pages, controls, quiz, combo builder and round timer
- `sw.js`, `site.webmanifest`: let the site work without a connection and be added to a home screen
- `worker.js`: redirects the earlier address, lulzx.com/mma, to mma.lulzx.com

## Check the book

    node tools/book.js               # every chapter complete, every link and measurement sound
    node tools/use.js                # uses the site in Chrome, at desktop and phone size

`tools/use.js` needs playwright-core, Chrome and the site on port 8123.

## Check the moves

    node tools/check.js              # every move, faults only, a few seconds
    node tools/check.js lowkick -v   # one move, every measurement

This measures the finished motion. `tools/technique.js` says what makes each technique right: which part strikes, which side of the target it lands on, which way it travels, and for a hold, that the neck, arm or leg really passes through it. `tools/body-check.js` holds the limits of a human body. The command ends with an error if any claim fails. Add claims for a new move to `tools/technique.js`.

    node tools/combos.js             # the same body limits on 147 strike combinations

Check these after changing a strike or a takedown.

    node tools/tune.js lowkick --write

This searches for small changes to the poses that make every check pass and writes them to `FIT` in `js/moves.js`. Look at the move afterwards and run `tools/pictures.js`.

## Deploy

    node tools/stamp.js
    npx wrangler deploy

The first command puts a fingerprint of each file into its address in `index.html`, so visitors never get a mix of old and new files.

## Credits

Bodies are adapted from Meta's Momentum Human Rig (Apache 2.0, see `licenses/MHR.txt`). 3D drawing uses [three.js](https://threejs.org) (MIT).
