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
	var party_before:Array=game.setup.team.duplicate()
	assert(not p.buttons.has("join"))
	var skins:=FQSkins.skins_of(p.c)
	var start:=p.skin_index
	var center:float=p.board.get_node("Portrait").get_rect().get_center().x
	var original:Texture2D=p.board.get_node("Portrait").texture
	await click(p.buttons.skin_next)
	await create_timer(0.3).timeout
	var left:=p.board.get_node("LeftPreview") as TextureRect
	assert(left.texture==original and left.get_rect().get_center().x<center)
	assert(is_equal_approx(p.board.get_node("Portrait").get_rect().get_center().x,center))
	assert(p.skin_index==(start+1)%skins.size())
	assert(FQSkins.wearing(p.c)==skins[p.skin_index].id)
	await capture("carousel")
	var alternate:Texture2D=p.board.get_node("Portrait").texture
	await click(p.buttons.skin_prev)
	await create_timer(0.3).timeout
	var right:=p.board.get_node("RightPreview") as TextureRect
	assert(right.texture==alternate and right.get_rect().get_center().x>center)
	assert(p.board.get_node("Portrait").texture==original)
	assert(p.skin_index==start and FQSkins.wearing(p.c)==skins[start].id)
	await click(p.buttons.prev)
	assert(p.c.name!="DRLa")
	await click(p.buttons.next)
	assert(p.c.name=="DRLa")
	print("PASS: second skill, status detail, skin auto-equip and Floof navigation")
	var checked_lock:=false
	var heroes := {}
	for i in p.roster.size():
		heroes[p.c.name]=true
		var available:=FQSkins.skins_of(p.c)
		if available.size()>2:
			assert(p.board.has_node("LeftPreview") and p.board.has_node("RightPreview"))
			await click(p.buttons.skin_prev)
			await create_timer(0.3).timeout
			assert(p.board.get_node("RightPreview").texture==FQUi.tex(available[(p.skin_index+1)%available.size()].image))
			await click(p.buttons.skin_next)
			await create_timer(0.3).timeout
			assert(p.board.get_node("LeftPreview").texture==FQUi.tex(available[posmod(p.skin_index-1,available.size())].image))
		if not checked_lock and available.any(FQSkins.locked):
			for step in available.size():
				var worn:=FQSkins.wearing(p.c)
				await click(p.buttons.skin_next)
				if FQSkins.locked(available[p.skin_index]):
					assert(FQSkins.wearing(p.c)==worn)
					await create_timer(0.3).timeout
					await capture("locked")
					checked_lock=true
					break
			assert(checked_lock)
			print("PASS: locked preview keeps the equipped skin")
		for j in 5:
			await click(p.buttons["tab"+str(j)])
			assert(p.move==j)
			var clip := p.board.find_children("*","ScrollContainer",false,false)[0] as ScrollContainer
			assert(clip.get_h_scroll_bar().max_value <= clip.size.x+1)
		await click(p.buttons.next)
	assert(game.setup.team==party_before)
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
