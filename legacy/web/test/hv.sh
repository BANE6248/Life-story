#!/bin/bash
# hv.sh out.png style [gender] -> front, 3/4, side, back of one hairstyle
OUT=$1; ST=$2; G=${3:-f}; ITEMS="["; i=0; for ry in 0 0.7854 1.5708 3.1416; do [ $i -gt 0 ] && ITEMS+=","; ITEMS+="{\"look\":{\"gender\":\"$G\",\"hair\":{\"style\":\"$ST\"$EXTRA}},\"outfit\":{\"top\":{\"id\":\"tee\",\"c1\":\"#6a8ab0\"}},\"ry\":$ry}"; i=$((i+1)); done; ITEMS+="]"
/home/claude/g3/test/av.sh $OUT "items=$(python3 -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1]))" "$ITEMS")&sp=0.5&cy=1.45&ty=1.45&cz=2.6&fov=${FOV:-26}&cx=0&tx=0"
