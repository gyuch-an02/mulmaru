#!/usr/bin/env bash
# Makes assets/models/hero.glb: hero.py (body and face), shapes.py (how bodies and faces differ; fit.py and cast.py give the head the face in faces/), dress.py (skin, clothes),
# finish.py (worn cloth, rolled sleeves), export.py (pack, hats, game pose, 15 bones).
# Her figure is laid on afterwards, once on each fresh export: `python tools/hero/figure_rig.py .scratch/body rigged.npz` and
# `python tools/hero/figure.py rigged.npz fresh.glb assets/models/hero.glb`.
# Hair is not in it: after a new body, `python tools/hero/wig.py <style>` carves a style from its sheet in cuts/ and
# `python tools/hero/comb.py <style>` lays it on the body into assets/models/hair/ (design/hair-method.md).
#   bash tools/hero/make.sh [1|2|3]    start at 1 the body, 2 the finish, 3 the export
# Needs Blender 4.5 LTS with the MPFB 2 extension and five CC0 MakeHuman asset packs
# (system assets, shirts01, pants01, shoes01, bodyparts05). BLENDER names another copy.
# Working files and test pictures go to .scratch/body. A new GRIP line goes into actors.ts.
set -euo pipefail
B="${BLENDER:-$HOME/tools/blender-4.5.10-windows-x64/blender.exe}"; from="${1:-1}"; T="$(cd "$(dirname "$0")" && pwd)"; W="$T/../../.scratch/body"; mkdir -p "$W"; W="$(cd "$W" && pwd)"; cp "$T"/look.py "$W"/
W="$(cygpath -m "$W" 2>/dev/null || echo "$W")"; T="$(cygpath -m "$T" 2>/dev/null || echo "$T")"
run(){ "$B" -b "$@" 2>&1 | grep -E "Error|error|GRIP|JOINTS|TRIS" || true; test "${PIPESTATUS[0]}" -eq 0; }
if [ "$from" -le 1 ]; then run --python-exit-code 1 --python "$T/shapes.py" -- "$W" & shapes=$!; run --python-exit-code 1 --python "$T/hero.py" -- "$W"; run "$W/hero.blend" --python-exit-code 1 --python "$T/dress.py" -- "$W"; wait "$shapes"; fi
if [ "$from" -le 2 ]; then run "$W/dressed.blend" --python-exit-code 1 --python "$T/finish.py" -- "$W"; fi
run "$W/finished.blend" --python-exit-code 1 --python "$T/export.py" -- "$W" "$T/../../assets/models/hero.glb"
