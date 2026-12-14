## Run with --resolution 450x800 and 1600x900. Exercises real button hit targets.
extends SceneTree

var game: FQGame
var output := ""

func capture(label: String):
	if output.is_empty(): return
	for i in 12: await process_frame
	await RenderingServer.frame_post_draw
	var filename := "%s/%s-%dx%d.png" % [output,label,root.size.x,root.size.y]
	var err := root.get_texture().get_image().save_png(filename)
	assert(err == OK)


func _initialize():
	run.call_deferred()

func click(b: Button):
	var pos := b.get_global_rect().get_center()
	assert(root.get_visible_rect().has_point(pos))
	for down in [true,false]:
		var e := InputEventMouseButton.new()
		e.position = pos
		e.button_index = MOUSE_BUTTON_LEFT
		e.pressed = down
		root.push_input(e,true)
		await process_frame
	await process_frame

func run():
	for arg in OS.get_cmdline_user_args():
		if arg.begins_with("--review="): output = arg.trim_prefix("--review=")
	FQSkins.nosave = true
	FQEndless.nosave = true
	FQAscension.nosave = true
	game = load("res://scenes/game.tscn").instantiate()
	root.add_child(game)
	await process_frame
	game.show_screen("characters")
	await process_frame
	game._open_profile(FQData.character("DRLa"))
	await process_frame
	var p := game._profile
	assert(not game.host.visible)
	await click(p.buttons.tab2)
	assert(p.move == 2)
	await click(p.buttons.tab3)
	await click(p.buttons.def0)
	assert(p.expanded == 0)
	await capture("details")
	await click(p.buttons.skin)
	assert(is_instance_valid(p.wardrobe))
	await capture("wardrobe")
	var skins := p.wardrobe.find_children("*","Button",true,false)
	assert(skins.size() >= 3)
	await click(skins[1])
	assert(FQSkins.wearing(p.c)=="christmas")
	assert(not is_instance_valid(p.wardrobe))
	print("PASS: second skill, status detail and wardrobe")
	for i in 3:
		await click(p.buttons.join)
		assert(game.setup.team.size()==i+1)
		await click(p.buttons.next)
	assert(p.buttons.join.disabled)
	for i in p.roster.size():
		if game.setup.team.has(p.c.name):
			await click(p.buttons.join)
			break
		await click(p.buttons.next)
	assert(game.setup.team.size()==2)
	print("PASS: party limit and removal")
	var heroes := {}
	for i in p.roster.size():
		heroes[p.c.name]=true
		for j in 5:
			await click(p.buttons["tab"+str(j)])
			assert(p.move==j)
			var clip := p.board.find_children("*","ScrollContainer",false,false)[0] as ScrollContainer
			assert(clip.get_h_scroll_bar().max_value <= clip.size.x+1)
		await click(p.buttons.next)
	assert(heroes.size()==FQData.characters.filter(FQData.is_playable).size())
	await click(p.buttons.back)
	await create_timer(0.25).timeout
	assert(game.host.visible)
	print("PASS: all %d playable kits and return to roster" % heroes.size())
	if not output.is_empty():
		game.show_screen("gauntlet")
		var ask := FQAsk.open_ask(game,"Start a new run?","The run in progress will be lost.","New run",game.phone)
		await capture("confirm")
		ask.queue_free()
		var run_data := FQGame.BATTLE_SCRIPT.test_run(["DRLa","Jello","Erlyn"],10,7)
		var end := FQRunEnd.open_end(game,run_data,{},game.phone)
		await capture("runend")
		end.queue_free()
		var jello = FQData.character("Jello")
		var chaos := FQSkins.skins_of(jello).filter(func(sk): return sk.get("chaos"))
		var unlock := FQSkinPop.open(game,jello,chaos[0],game.phone)
		await create_timer(0.7).timeout
		await capture("unlock")
		unlock.queue_free()
	quit()
