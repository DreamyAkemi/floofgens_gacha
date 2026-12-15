## Painted marks inside native controls. All coordinates in logical pixels.
extends Control

var kind:String
var progress:=0.0
var motion:Tween
const INK:=Color("512811")
const GOLD:=Color("f1ac35")

static func attach(host:Control,shape:String,r:Rect2):
	var mark:=new()
	mark.kind=shape
	mark.mouse_filter=MOUSE_FILTER_IGNORE
	host.add_child(mark)
	mark.position=r.position
	mark.size=r.size
	return mark

func slide(on:bool):
	if motion: motion.kill()
	motion=create_tween().set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	motion.tween_method(_set_progress,progress,1.0 if on else 0.0,0.14)

func _set_progress(value:float):
	progress=value
	queue_redraw()

func _draw():
	var center:=size/2
	var b:=get_parent()
	match kind:
		"search":
			draw_arc(center-Vector2(3,3),7,0,TAU,32,INK,2.7,true)
			draw_line(center+Vector2(2,2),center+Vector2(10,10),INK,3.3,true)
		"arrow":
			draw_polyline(PackedVector2Array([center+Vector2(-7,-3),center+Vector2(0,4),center+Vector2(7,-3)]),INK,3,true)
		"toggle":
			var track:=Color("b19a78").lerp(GOLD,progress)
			draw_style_box(FQMenu.box(track,INK if b.has_focus() else Color("af762e"),2,15),Rect2(Vector2.ZERO,size))
			draw_circle(Vector2(14+progress*(size.x-28),center.y+1),11.5,Color("713a1c88"),true,-1,true)
			draw_circle(Vector2(14+progress*(size.x-28),center.y),11,Color("fff2d6"),true,-1,true)
		"check":
			if b.button_pressed or b.has_focus() or b.is_hovered():
				draw_style_box(FQMenu.box(Color("f9c45688"),INK if b.has_focus() else Color.TRANSPARENT,1,7),Rect2(0,1,size.x,size.y-2))
			var origin:=Vector2(10,center.y-11)
			draw_style_box(FQMenu.box(GOLD if b.button_pressed else Color("fff1d2"),INK,2,4),Rect2(origin,Vector2(22,22)))
			if b.button_pressed:
				draw_polyline(PackedVector2Array([origin+Vector2(4,10),origin+Vector2(10,16),origin+Vector2(23,1)]),INK,3.6,true)
