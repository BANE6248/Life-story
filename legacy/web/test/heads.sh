#!/bin/bash
# heads.sh out.png styles... -> close views of heads (front & 3/4 & back) for given hair styles
OUT=$1; shift; ITEMS="["; i=0; for st in "$@"; do G=f; case $st in crop|quiff|slick|side_part|buzz|man_bun|mohawk) G=m;; esac; [ $i -gt 0 ] && ITEMS+=","; ITEMS+="{\"look\":{\"gender\":\"$G\",\"hair\":{\"style\":\"$st\"}},\"outfit\":{\"top\":{\"id\":\"tee\",\"c1\":\"#6a8ab0\"}},\"ry\":${RY:-0}}"; i=$((i+1)); done; ITEMS+="]"
N=$i; W=$(python3 -c "print(max(1.0,$N*0.32))")
/home/claude/g3/test/av.sh $OUT "items=$(python3 -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1]))" "$ITEMS")&sp=0.36&cy=1.62&ty=1.6&cz=${CZ:-1.6}&fov=${FOV:-24}&cx=0&tx=0"
