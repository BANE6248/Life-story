#!/bin/bash
# sheet.sh out.png anim1 anim2 ... (renders each at t=40% of a loop)
OUT=$1; shift; L="["; i=0
for a in "$@"; do [ $i -gt 0 ] && L+=","; L+="{\"hair\":{\"style\":\"bob02\",\"c1\":\"#4a2c18\"},\"_anim\":\"$a\",\"_t\":${T:-1.2}}"; i=$((i+1)); done; L+="]"
O='[{"full":{"id":"female_sportsuit01"},"shoes":{"id":"shoes03"}}]'
/home/claude/ls/tests/shot.sh $OUT scene=res://tests/avatar_test.gd "looks=$L" "outfits=$O" sp=0.95 cols=${COLS:-6} rowsp=2.2 cam=0,1.6,${CZ:-7.5} look=0,0.6,-1.5 fov=40
