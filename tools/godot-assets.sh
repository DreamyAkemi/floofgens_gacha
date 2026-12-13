#!/bin/sh
# Copies the art the Godot project uses from assets/ into godot/assets/ (same paths, so data paths like
# "assets/portraits/drla.webp" become "res://assets/portraits/drla.webp"). Run from the repository root.
set -e
for d in portraits portraits/skins enemies stages ui icons fonts unique; do mkdir -p "godot/assets/$d"; done
cp assets/portraits/*.webp godot/assets/portraits/
cp assets/portraits/skins/*.webp godot/assets/portraits/skins/
cp assets/enemies/* godot/assets/enemies/
cp assets/stages/*.webp godot/assets/stages/
cp assets/ui/* godot/assets/ui/
cp assets/icons/* godot/assets/icons/
cp assets/fonts/*.woff2 godot/assets/fonts/
cp assets/unique/* godot/assets/unique/
