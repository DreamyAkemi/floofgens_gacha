extends SceneTree

func _initialize():
	run.call_deferred()

func settle():
	for i in 6: await process_frame

func run():
	var demo=load("res://workshop/parchment.tscn").instantiate()
	root.add_child(demo)
	await settle()
	assert(demo.kit.shadow_mode==3)
	var papers: Array=demo.canvas.get_children().filter(func(node): return node is FQPainted)
	assert(not papers.is_empty())
	for i in [1,2,0]:
		demo.tabs[i].pressed.emit()
		await settle()
		assert(demo.active==i)
		assert(papers==demo.canvas.get_children().filter(func(node): return node is FQPainted))
		assert(demo.panel.get_child(-1).text!="")
		print("PASS tab ",demo.panel.get_child(-1).text)
	var back=demo.actions[0]
	var view=demo.actions[1]
	var inset=papers[1]
	var outline=inset.get_global_rect()
	for mode in [2,3,4,1]:
		var event:=InputEventKey.new()
		event.keycode=KEY_F1+mode-1
		event.pressed=true
		root.push_input(event,true)
		await settle()
		assert(demo.kit.shadow_mode==mode and demo.active==0)
		assert(inset.get_global_rect()==outline)
		assert((inset.mat.get_shader_parameter("shadow_alpha")>0)==(mode in [1,3]))
		for face in back.get_children():
			assert((face.get_child(0).mat.get_shader_parameter("shadow_alpha")>0)==(mode!=4))
	print("PASS shadow modes")
	var mouse:=InputEventMouseMotion.new()
	mouse.position=back.get_global_rect().get_center()
	root.push_input(mouse,true)
	await settle()
	assert(back.get_child(1).visible and not view.get_child(1).visible)
	for b in demo.actions:
		b.button_down.emit()
		await settle()
		for face in b.get_children():
			assert(face.get_global_rect().is_equal_approx(b.get_global_rect()))
		b.button_up.emit()
		assert(b.modulate==Color.WHITE)
	print("PASS stationary parchment")
	mouse.position=Vector2(1,1)
	root.push_input(mouse,true)
	await settle()
	back.grab_focus()
	await settle()
	assert(back.get_child(1).visible)
	view.grab_focus()
	await settle()
	assert(view.get_child(1).visible)
	print("PASS pointer and focus")
	view.pressed.emit()
	await settle()
	assert(is_instance_valid(demo.profile) and not demo.canvas.visible)
	demo.profile.close()
	await create_timer(0.3).timeout
	assert(demo.canvas.visible)
	print("PASS profile return")
	back.pressed.emit()
	await settle()
	assert(demo.collapsed)
	demo.canvas.get_child(0).pressed.emit()
	await settle()
	assert(not demo.collapsed and demo.actions.size()==2)
	print("PASS reopen ",root.size)
	demo.queue_free()
	# Let the final UI click finish before the audio server exits.
	await create_timer(0.55).timeout
	quit()
