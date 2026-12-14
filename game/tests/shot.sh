#!/bin/bash
# shot.sh out.png key=val ...
OUT=$1; shift
cd "$(dirname "$0")/.." && timeout ${TMO:-300} xvfb-run -a -s "-screen 0 1280x720x24" godot --path . --resolution ${RES:-1280x720} res://tests/viewer.tscn -- out=$PWD/tests/$OUT "$@" 2>&1 | grep -E "ERROR|SCRIPT|SAVED|error|^OUTFIT" | head -20
