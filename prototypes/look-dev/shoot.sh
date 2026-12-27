#!/usr/bin/env bash
# Shoots concept scenes, two at a time: bash prototypes/look-dev/shoot.sh TAG scene...
cd "$(dirname "$0")/../.." || exit 1; tag=$1; shift
printf '%s\n' "$@" | xargs -P 2 -I{} sh -c 'node tools/play.mjs "prototypes/look-dev?scene={}&$1${STYLE:+&style=$STYLE}" --size "${SIZE:-1600x900}" --out .scratch/look --timeout 90 --ready "window.look?.frames > 12" shot:{}${STYLE:+-$STYLE}${NAME}-'"$tag"' 2>&1 | cut -c1-600 | head -8' _ "${QUERY:-ratio=1}"
