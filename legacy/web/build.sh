#!/bin/bash
set -e
cd /home/claude/g3
cat src/data.js src/avatar.js src/avatar_skin.js src/catalog3d.js src/core.js src/lot.js src/world.js src/sim.js src/acts.js src/life.js src/ui.js src/main.js > public/game.js
cp src/index.html public/index.html
node --check public/game.js && echo SYNTAX_OK
