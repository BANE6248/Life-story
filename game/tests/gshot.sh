#!/bin/bash
# gshot.sh out.png key=val ...   (runs the real game scene; see Game._auto_shot)
OUT=$1; shift
cd "$(dirname "$0")/.." && timeout ${TMO:-400} xvfb-run -a -s "-screen 0 ${RES:-1280x640}x24" godot --path . --resolution ${RES:-1280x640} $GARGS -- out=$PWD/tests/$OUT "$@" 2>&1 | grep -E "ERROR|SCRIPT|SAVED|error|at:|^SIM|^DBG|^PRESS|^BB|^TRIS" | grep -v "^$" | head -${LINES_:-30}
