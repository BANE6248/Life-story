#!/bin/bash
# shot.sh out.png key=val ...
OUT=$1; shift
cd /home/claude/ls && timeout ${TMO:-300} xvfb-run -a -s "-screen 0 1280x720x24" godot --path . --resolution ${RES:-1280x720} -- out=/home/claude/ls/tests/$OUT "$@" 2>&1 | grep -E "ERROR|SCRIPT|SAVED|error" | head -20
