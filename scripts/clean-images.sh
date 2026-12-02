#!/usr/bin/env bash
# Usage: scripts/clean-images.sh [dir=img]
# Auto-orients, strips metadata and downsizes (long side <= 1600 px) only the photos that need it,
# so running it twice changes nothing the second time.
set -euo pipefail
shopt -s nullglob nocaseglob

dir="${1:-img}"
cleaned=0

needs_cleaning() {
  local file="$1" profiles exif width height
  profiles="$(identify -quiet -format '%[profiles]' "${file}[0]")"
  exif="$(identify -quiet -format '%[EXIF:*]' "${file}[0]")"
  read -r width height < <(identify -quiet -format '%w %h\n' "${file}[0]")
  [[ -n "$profiles" || -n "$exif" || "$width" -gt 1600 || "$height" -gt 1600 ]]
}

for file in "$dir"/*.jpg "$dir"/*.jpeg "$dir"/*.png "$dir"/*.webp; do
  if needs_cleaning "$file"; then
    mogrify -auto-orient -strip -resize '1600x1600>' -quality 82 -define png:exclude-chunks=date,time "$file"
    echo "cleaned: $file"
    cleaned=$((cleaned + 1))
  fi
done

if [[ "$cleaned" -eq 0 ]]; then
  echo "nothing to clean"
fi
