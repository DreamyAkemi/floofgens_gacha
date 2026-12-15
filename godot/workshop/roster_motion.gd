## Characters study. Move artwork independently of the live buttons.
extends RefCounted

static func wrap(card:Button):
	var face:=Control.new()
	face.name="CardFace"
	face.mouse_filter=Control.MOUSE_FILTER_IGNORE
	face.size=card.size
	var children:=card.get_children()
	card.add_child(face)
	for child in children:
		# The parent Button owns clicks. Its painted backing is display-only.
		if child is FQPainted: child.set_meta("fq_silent",true)
		child.reparent(face,false)
	if card.disabled: return
	var shader:ShaderMaterial=card.get_meta("portrait_material")
	shader.set_shader_parameter("lift",0.0)
	var update:=func():
		var active:=card.is_hovered() or card.has_focus()
		if card.has_meta("lift"): card.get_meta("lift").kill()
		var t:=card.create_tween().set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
		card.set_meta("lift",t)
		var apply:=func(amount:float): shader.set_shader_parameter("lift",amount)
		t.tween_method(apply,shader.get_shader_parameter("lift"),1.0 if active else 0.0,0.12)
	for event in [card.mouse_entered,card.mouse_exited,card.focus_entered,card.focus_exited]:
		event.connect(update)

static func reveal(node:Control,offset:Vector2,duration:float,delay:=0.0,alpha:=0.0):
	var finish:=node.position
	var start:=finish+offset.round()
	node.position=start
	node.modulate.a=alpha
	var t:=node.create_tween().set_parallel().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	# Fractional offsets make Godot recompute the full-rect paper's height
	# with rounding error. Keep it pixel aligned throughout a filter change.
	var move:=func(p:Vector2): node.position=p.round()
	t.tween_method(move,start,finish,duration).set_delay(delay)
	t.tween_property(node,"modulate:a",1.0,duration).set_delay(delay)

static func remember(cards:Array[Button],results:Control) -> Dictionary:
	var previous:={}
	for card in cards:
		if not is_instance_valid(card) or card.get_parent()!=results: continue
		var face:Control=card.get_node("CardFace")
		previous[card.get_meta("hero")]=[card.position+face.position,face]
		# Retain only the painted surface, never the old button's input or focus.
		card.remove_child(face)
	return previous

static func arrange(cards:Array[Button],results:Control,previous:Dictionary,enter:bool,columns:int,delay:float):
	for i in cards.size():
		var card:=cards[i]
		var key:String=card.get_meta("hero")
		var face:Control=card.get_node("CardFace")
		if previous.has(key):
			var old:Array=previous[key]
			var delta:Vector2=old[0]-card.position
			# Cap long jumps when reversing a list or jumping between scroll pages.
			if delta.length()>0.5:
				reveal(face,delta.limit_length(minf(30.0,card.size.y*0.2)),0.17,0.0,0.48)
			old[1].queue_free()
			previous.erase(key)
		else:
			var stagger:=minf(0.11,floorf(float(i)/columns)*0.022+(i%columns)*0.009)
			reveal(face,Vector2(0,9),0.18 if enter else 0.13,delay+stagger if enter else 0.0)
	for old in previous.values():
		var face:Control=old[1]
		results.add_child(face)
		results.move_child(face,0)
		face.position=old[0]
		face.mouse_behavior_recursive=Control.MOUSE_BEHAVIOR_DISABLED
		var t:=face.create_tween()
		t.tween_property(face,"modulate:a",0.0,0.09)
		t.tween_callback(face.queue_free)

static func selection(detail:Control,old:Texture2D,direction:int,phone:bool):
	var portrait:TextureRect
	for node in detail.get_children():
		if node is TextureRect and not portrait:
			portrait=node
		elif node is Label or node is TextureRect:
			reveal(node,Vector2(0,3),0.16,0,0.35)
	if not portrait: return
	var ghost:=TextureRect.new()
	ghost.texture=old
	ghost.expand_mode=portrait.expand_mode
	ghost.stretch_mode=portrait.stretch_mode
	ghost.mouse_filter=Control.MOUSE_FILTER_IGNORE
	detail.add_child(ghost)
	ghost.position=portrait.position
	ghost.size=portrait.size
	var shift:=Vector2(direction*(8 if phone else 16),0)
	reveal(portrait,shift,0.18)
	var t:=ghost.create_tween().set_parallel()
	t.tween_property(ghost,"position",ghost.position-shift,0.15)
	t.tween_property(ghost,"modulate:a",0.0,0.12)
	t.chain().tween_callback(ghost.queue_free)
	var gleam:=TextureRect.new()
	var g:=GradientTexture1D.new()
	g.gradient=Gradient.new()
	g.gradient.colors=PackedColorArray([Color("ffe79900"),Color("ffde74"),Color("ffe79900")])
	g.gradient.offsets=PackedFloat32Array([0.0,0.5,1.0])
	gleam.texture=g
	gleam.expand_mode=TextureRect.EXPAND_IGNORE_SIZE
	gleam.mouse_filter=Control.MOUSE_FILTER_IGNORE
	gleam.position=Vector2(172,48) if phone else Vector2(82,428)
	gleam.size=Vector2(44 if phone else 78,2)
	detail.add_child(gleam)
	var sweep:=gleam.create_tween()
	sweep.tween_property(gleam,"position:x",348.0 if phone else 394.0,0.23)
	sweep.tween_callback(gleam.queue_free)
