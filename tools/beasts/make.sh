#!/usr/bin/env bash
# Makes assets/models/beasts/<animal>.glb from forms.py (shapes and paint) with sculpt.py. Test pictures go to .scratch/beasts.
#   bash tools/beasts/make.sh [animal ...]    all of them when none is named
# Cats go to .scratch/beasts/base instead: borrow.py then gives them their heads and writes the files of the game.
# Needs Blender 4.5 LTS; BLENDER names another copy.
set -euo pipefail
B="${BLENDER:-$HOME/tools/blender-4.5.10-windows-x64/blender.exe}"; cd "$(dirname "$0")/../.."; mkdir -p .scratch/beasts; R="$(cygpath -m "$PWD" 2>/dev/null || pwd)"
all=(dog wolf deer bear boar goat rabbit seal croc crab white_wolf old_bear old_croc fox nanny hen pony pony_chestnut pony_black pony_pied tiger cat_cheese cat_mackerel cat_calico cat_tuxedo otter crane snake imugi); [ $# -gt 0 ] && all=("$@")
one(){ local out="$R/assets/models/beasts"; [[ $1 == cat_* ]] && out="$R/.scratch/beasts/base" && mkdir -p "$out"; "$B" -b --python-exit-code 1 --python "$R/tools/beasts/sculpt.py" -- "$1" "$R/.scratch/beasts" "$out" > "$R/.scratch/beasts/$1.log" 2>&1 && grep "TRIS\|SIZE" "$R/.scratch/beasts/$1.log" || { grep -A8 "Traceback\|Error" "$R/.scratch/beasts/$1.log" | tail -12; return 1; }; }
export -f one; export B R; printf '%s\n' "${all[@]}" | xargs -P 5 -I{} bash -c 'one {}'
