## A battle layout scene: where the board's parts go, for one screen shape. The screen (battle_screen.gd)
## picks battle_landscape.tscn or battle_portrait.tscn by the window's shape and fills the named slots;
## the layout itself holds no logic, only placement (containers, anchors) and a few sizes.
extends Control
class_name FQBattleLayout

@export var portrait := false
@export var coin_px := 34.0
@export var timeline_count := 8
@export var token_px := 40.0
@export var token_first_px := 50.0
@export var ability_columns := 4
@export var round_px := 52.0
## the height the card rows may use at most, as a share of the screen (the rest is HUD)
@export var rows_share := 0.7
