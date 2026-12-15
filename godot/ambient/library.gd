## Two drawing planes share the same 24-second clock and Nature 01 sheet.
extends "res://ambient/nature.gd"

var foreground := false

func _draw():
	var phone := extent.x < extent.y
	var angle := TAU*phase
	var count := (5 if phone else 10) if foreground else (33 if phone else 82)
	var margin := maxf(10.0,(extent.x-(414 if phone else 1260))*0.5)
	for i in count:
		var seed := float(i+103 if foreground else i)
		var age := fposmod(phase*(2 if i%3==0 else 1)+seed*.618034,1.0)
		var wind := sin(angle*2+seed)*.72+sin(angle*3+seed*3.7)*.28
		var depth := fposmod(seed*.419,1.0)
		var x := fposmod(seed*.754878+.19,1.0)*extent.x+wind*38*unit
		if foreground:
			x = margin*(.14+.80*depth+.18*wind)
			if i%2: x=extent.x-x
		var pos := Vector2(x,extent.y*(1.0-age)+unit*11*sin(3*angle+seed))
		var fade := smoothstep(.0,.13,age)*(1.0-smoothstep(.86,1.0,age))
		var glint := .65+.35*sin(angle*4+seed*2.7)
		var alpha := fade*glint*(.48 if foreground else .94)
		var px := (10+depth*12)*unit*(1.12 if foreground else 1.0)
		_sprite(14+i%4,pos,seed+wind,px,alpha)
	if foreground: return
	# Two passing leaves, each visible for only part of the loop.
	for i in 2:
		var age := fposmod(phase+.12+i*.5,1.0)*3.1
		if age>=1.0: continue
		var a := TAU*age
		var x := margin*(.45+.32*sin(1.5*a)) + unit*14*sin(3*a)
		if i: x=extent.x-x
		var pos := Vector2(x,extent.y*(.035+.91*age)+unit*12*sin(2*a))
		var fade := smoothstep(.0,.16,age)*(1.0-smoothstep(.78,1.0,age))
		_sprite(1+i*3,pos,.6+1.4*sin(1.5*a)+.24*sin(4*a),unit*(36+6*cos(3*a)),.88*fade)
