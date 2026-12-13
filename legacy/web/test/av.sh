#!/bin/bash
# usage: av.sh out.png 'hash'
node /home/claude/g3/test/shot.mjs "http://localhost:8765/avb.html#$2" /home/claude/g3/test/$1 1400 800 ${3:-7000} | grep -v "GPU stall\|404\|^TITLE OK"
