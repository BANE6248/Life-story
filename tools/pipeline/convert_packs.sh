#!/bin/bash
# extract finished packs and convert them
cd /home/claude/ext/packs; mkdir -p x
for z in *.zip; do
  p=${z%.zip}; [ -f x/$p.done ] && continue
  case $p in system_*|clothes_materials*|makehuman_system_poses*|poses*|skins*|eyebrows*|eyelashes*) continue;; esac
  mkdir -p x/$p && unzip -o -q $z -d x/$p && (cd /home/claude/pipe && python3 build_proxies.py /home/claude/ext/packs/x/$p >> /home/claude/pipe/convert.log 2>&1) && touch x/$p.done
  echo "converted $p" >> /home/claude/pipe/convert.log
done
