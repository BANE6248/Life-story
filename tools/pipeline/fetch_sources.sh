#!/bin/bash
# Download the free source assets the pipeline converts (CC0 / CC-BY / CMU free mocap).
# Paths are under $EXT (default /home/claude/ext) to match the pipeline scripts.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
EXT=${EXT:-/home/claude/ext}; mkdir -p $EXT && cd $EXT
[ -d mh ] || (git clone --depth 1 --filter=blob:none --sparse https://github.com/makehumancommunity/makehuman.git mh && cd mh && git sparse-checkout set makehuman/data/3dobjs makehuman/data/rigs makehuman/data/targets makehuman/data/modifiers)
[ -d mpfb2 ] || (git clone --depth 1 --filter=blob:none --no-checkout https://github.com/makehumancommunity/mpfb2.git mpfb2 && cd mpfb2 && git checkout HEAD -- src/mpfb/data/rigs/standard)
[ -d cmu ] || (git clone --depth 1 --filter=blob:none --no-checkout https://github.com/sfd158/cmu-mocap.git cmu && cd cmu && git checkout HEAD -- cmu-mocap-index-text.txt)
if [ ! -d mhsys ]; then mkdir mhsys && cd mhsys && curl -sL -o sys.zip https://files2.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip && unzip -q sys.zip && rm sys.zip && cd ..; fi
mkdir -p packs && cd packs
# community asset packs (see list.txt); converted by convert_packs.sh
for f in $(cut -d' ' -f1 $HERE/packs_list.txt 2>/dev/null); do n=$(basename $f); [ -s $n ] || curl -sL --retry 3 -o $n https://files2.makehumancommunity.org/asset_packs/$f; done
