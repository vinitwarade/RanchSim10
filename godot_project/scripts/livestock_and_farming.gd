extends Node3D
class_name RanchLivestockAndFarming

## Stage 4 Livestock Management & Crop Farming Controller (Godot 4.x)
## Supports cows, buffaloes, goats, sheep, chickens, ducks, pigs, dogs (+ RanchHorse),
## animal buy/feed/breed/sell, milk/eggs/wool collection, and wheat/corn/grass/vegetables plots.

signal economy_changed(money: int, inventory: Dictionary)
signal ranch_notification(title: String, message: String)

const ANIMAL_CATALOG := {
	"cow": {"label": "Dairy Cow", "buy": 180, "sell": 130, "produce": "milk", "center": Vector2(19.0, -2.0), "radius": 5.5, "col": Color("#faf6ed")},
	"buffalo": {"label": "Water Buffalo", "buy": 220, "sell": 165, "produce": "milk", "center": Vector2(24.0, -3.5), "radius": 4.5, "col": Color("#3b3c42")},
	"goat": {"label": "Alpine Goat", "buy": 110, "sell": 80, "produce": "milk", "center": Vector2(15.0, 0.5), "radius": 4.2, "col": Color("#d8c3a5")},
	"sheep": {"label": "Wool Sheep", "buy": 130, "sell": 95, "produce": "wool", "center": Vector2(21.0, 1.5), "radius": 4.5, "col": Color("#fbf8f1")},
	"pig": {"label": "Farm Pig", "buy": 140, "sell": 110, "produce": "", "center": Vector2(12.5, -13.5), "radius": 2.8, "col": Color("#f5a3a9")},
	"chicken": {"label": "Hen", "buy": 35, "sell": 24, "produce": "eggs", "center": Vector2(10.5, -9.5), "radius": 3.2, "col": Color("#fff9ed")},
	"duck": {"label": "Pond Duck", "buy": 45, "sell": 32, "produce": "eggs", "center": Vector2(19.5, 12.5), "radius": 3.4, "col": Color("#f4efe2")},
	"dog": {"label": "Ranch Dog", "buy": 120, "sell": 90, "produce": "", "center": Vector2(-11.2, -6.8), "radius": 2.2, "col": Color("#d48d42")},
}

const CROP_CATALOG := {
	"wheat": {"label": "Wheat", "seed_cost": 10, "sell": 28, "rate": 6.5, "col": Color("#eab338")},
	"corn": {"label": "Corn", "seed_cost": 15, "sell": 42, "rate": 5.2, "col": Color("#f5cb3b")},
	"grass": {"label": "Pasture Grass", "seed_cost": 6, "sell": 18, "rate": 8.5, "col": Color("#3fa340")},
	"vegetables": {"label": "Vegetables", "seed_cost": 18, "sell": 52, "rate": 4.8, "col": Color("#f06735")},
}

var money: int = 500
var selected_seed: String = "wheat"
var inventory := {
	"milk": 1,
	"eggs": 2,
	"wool": 0,
	"wheat": 1,
	"corn": 0,
	"grass": 3,
	"vegetables": 0,
}

var animals: Array[Dictionary] = []
var plots: Array[Dictionary] = []


func _ready() -> void:
	add_to_group("ranch_stage4")
	_spawn_starter_animals()
	_build_crop_plots()
	emit_signal("economy_changed", money, inventory)


func _process(delta: float) -> void:
	var t := Time.get_ticks_msec() * 0.001
	for a in animals:
		if a.fed and not a.is_baby and a.produce != "" and not a.produce_ready:
			a.produce_progress = minf(100.0, a.produce_progress + delta * 4.5)
			if a.produce_progress >= 100.0:
				a.produce_ready = true
				_update_animal_prompt(a)

		var node: StaticBody3D = a.node
		var cat: Dictionary = ANIMAL_CATALOG[a.species]
		var center: Vector2 = cat.center
		a.wander_timer -= delta
		if a.wander_timer <= 0.0:
			a.wander_timer = randf_range(2.5, 5.5)
			var offset := Vector2(node.position.x - center.x, node.position.z - center.y)
			if offset.length() > float(cat.radius) * 0.7:
				a.wander_angle = atan2(-offset.x, -offset.y)
			else:
				a.wander_angle += randf_range(-1.4, 1.4)

		if sin(t * 0.7 + a.phase) > -0.2:
			var nx := node.position.x + sin(a.wander_angle) * 0.45 * delta
			var nz := node.position.z + cos(a.wander_angle) * 0.45 * delta
			if Vector2(nx - center.x, nz - center.y).length() <= float(cat.radius):
				node.position.x = nx
				node.position.z = nz
				node.position.y = RanchWorld.ground_height_at(nx, nz)
			node.rotation.y = lerp_angle(node.rotation.y, a.wander_angle, 3.5 * delta)

	for p in plots:
		if p.crop != "" and p.stage != "empty" and p.stage != "ready":
			var rate := float(CROP_CATALOG[p.crop].rate) * (2.0 if p.watered else 0.75)
			p.progress = minf(100.0, p.progress + rate * delta)
			if p.progress >= 100.0:
				p.stage = "ready"
				_sync_plot_visual(p)
			elif p.progress >= 42.0 and p.stage == "planted":
				p.stage = "growing"
				_sync_plot_visual(p)


func interact_with_body(body: Node3D) -> bool:
	if body.has_meta("stage4_animal_id"):
		var aid := str(body.get_meta("stage4_animal_id"))
		for a in animals:
			if a.id == aid:
				if a.produce_ready:
					return collect_produce(aid)
				elif not a.fed:
					return feed_animal(aid)
				else:
					emit_signal("ranch_notification", a.name, "%s is happy and well-fed!" % ANIMAL_CATALOG[a.species].label)
					return true
	elif body.has_meta("stage4_plot_idx"):
		var idx := int(body.get_meta("stage4_plot_idx"))
		return _interact_plot(idx)
	return false


func buy_animal(species: String) -> bool:
	if not ANIMAL_CATALOG.has(species):
		return false
	var cat: Dictionary = ANIMAL_CATALOG[species]
	if money < int(cat.buy):
		return false
	money -= int(cat.buy)
	_spawn_animal(species, "%s #%d" % [cat.label, animals.size() + 1], false)
	emit_signal("economy_changed", money, inventory)
	emit_signal("ranch_notification", "Bought %s" % cat.label, "Spent $%d" % cat.buy)
	return true


func breed_species(species: String) -> bool:
	var adults := 0
	for a in animals:
		if a.species == species and not a.is_baby:
			adults += 1
	if adults < 2 or money < 25:
		return false
	money -= 25
	_spawn_animal(species, "Baby %s" % ANIMAL_CATALOG[species].label, true)
	emit_signal("economy_changed", money, inventory)
	emit_signal("ranch_notification", "Animal Born!", "A baby %s joined your ranch!" % species)
	return true


func feed_animal(animal_id: String) -> bool:
	for a in animals:
		if a.id == animal_id:
			if int(inventory.grass) > 0:
				inventory.grass = int(inventory.grass) - 1
			elif money >= 5:
				money -= 5
			else:
				return false
			a.fed = true
			a.produce_progress = minf(100.0, a.produce_progress + 25.0)
			if not a.is_baby and a.produce != "" and a.produce_progress >= 100.0:
				a.produce_ready = true
			_update_animal_prompt(a)
			emit_signal("economy_changed", money, inventory)
			emit_signal("ranch_notification", "Fed %s" % a.name, "Animal is fed and producing.")
			return true
	return false


func collect_produce(animal_id: String) -> bool:
	for a in animals:
		if a.id == animal_id and a.produce_ready and a.produce != "":
			var ptype := str(a.produce)
			inventory[ptype] = int(inventory[ptype]) + 1
			a.produce_ready = false
			a.produce_progress = 0.0
			a.fed = false
			_update_animal_prompt(a)
			emit_signal("economy_changed", money, inventory)
			emit_signal("ranch_notification", "Collected %s" % ptype.capitalize(), "From %s (+1 %s)" % [a.name, ptype])
			return true
	return false


func _interact_plot(idx: int) -> bool:
	var p: Dictionary = plots[idx]
	if p.stage == "empty":
		var info: Dictionary = CROP_CATALOG[selected_seed]
		if money < int(info.seed_cost):
			emit_signal("ranch_notification", "Need Coins", "%s seeds cost $%d" % [info.label, info.seed_cost])
			return false
		money -= int(info.seed_cost)
		p.crop = selected_seed
		p.stage = "planted"
		p.watered = false
		p.progress = 8.0
		_sync_plot_visual(p)
		emit_signal("economy_changed", money, inventory)
		emit_signal("ranch_notification", "Planted %s" % info.label, "Water plot #%d for 2x growth." % (idx + 1))
		return true
	elif p.stage == "ready":
		var crop_key := str(p.crop)
		inventory[crop_key] = int(inventory[crop_key]) + 2
		p.crop = ""
		p.stage = "empty"
		p.watered = false
		p.progress = 0.0
		_sync_plot_visual(p)
		emit_signal("economy_changed", money, inventory)
		emit_signal("ranch_notification", "Harvested +2 %s" % CROP_CATALOG[crop_key].label, "Stored in barn inventory.")
		return true
	elif not p.watered:
		p.watered = true
		p.progress = minf(100.0, p.progress + 30.0)
		_sync_plot_visual(p)
		emit_signal("ranch_notification", "Watered Plot #%d" % (idx + 1), "Moisture accelerates crop growth.")
		return true
	return false


func _spawn_starter_animals() -> void:
	var starters := [
		["cow", "Daisy", false, true],
		["cow", "Clover", false, false],
		["buffalo", "Bram", false, true],
		["goat", "Pip", false, true],
		["sheep", "Cotton", false, true],
		["pig", "Rosie", false, false],
		["chicken", "Henrietta", false, true],
		["chicken", "Sunny", false, true],
		["duck", "Puddles", false, true],
		["dog", "Barnaby", false, false],
	]
	for s in starters:
		_spawn_animal(s[0], s[1], s[2], s[3])


func _spawn_animal(species: String, animal_name: String, is_baby: bool, ready_start: bool = false) -> void:
	var cat: Dictionary = ANIMAL_CATALOG[species]
	var angle := randf() * TAU
	var r := randf() * float(cat.radius) * 0.65
	var ax := float(cat.center.x) + cos(angle) * r
	var az := float(cat.center.y) + sin(angle) * r

	var body := StaticBody3D.new()
	body.position = Vector3(ax, RanchWorld.ground_height_at(ax, az), az)
	if is_baby:
		body.scale = Vector3.ONE * 0.62

	var col := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(1.1, 1.2, 1.4)
	col.shape = shape
	col.position = Vector3(0, 0.6, 0)
	body.add_child(col)

	var mi := MeshInstance3D.new()
	var box := BoxMesh.new()
	var big := species in ["cow", "buffalo", "sheep", "goat", "pig"]
	box.size = Vector3(0.8, 0.72, 1.35) if big else Vector3(0.32, 0.3, 0.42)
	mi.mesh = box
	mi.position = Vector3(0, 0.7 if big else 0.25, 0)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = cat.col
	mat.roughness = 0.85
	mi.material_override = mat
	body.add_child(mi)

	var id := "%s_%d" % [species, animals.size() + 1]
	body.set_meta("stage4_animal_id", id)
	add_child(body)

	var rec := {
		"id": id,
		"name": animal_name,
		"species": species,
		"is_baby": is_baby,
		"fed": true,
		"produce": "" if is_baby else cat.produce,
		"produce_ready": ready_start and not is_baby and cat.produce != "",
		"produce_progress": 100.0 if ready_start else 35.0,
		"node": body,
		"phase": randf() * 6.0,
		"wander_angle": randf() * TAU,
		"wander_timer": randf_range(1.5, 4.0),
	}
	_update_animal_prompt(rec)
	animals.append(rec)


func _update_animal_prompt(rec: Dictionary) -> void:
	var node: StaticBody3D = rec.node
	var title := str(rec.name)
	if rec.produce_ready:
		title = "Collect %s (%s)" % [str(rec.produce).capitalize(), rec.name]
	elif not rec.fed:
		title = "Feed %s" % rec.name
	node.set_meta("ranch_title", title)


func _build_crop_plots() -> void:
	for row in range(2):
		for col in range(4):
			var idx := row * 4 + col
			var px := -6.5 + col * 3.8
			var pz := 27.5 + row * 3.8
			var plot_body := StaticBody3D.new()
			plot_body.position = Vector3(px, RanchWorld.ground_height_at(px, pz), pz)
			plot_body.set_meta("stage4_plot_idx", idx)

			var cshape := CollisionShape3D.new()
			var bshape := BoxShape3D.new()
			bshape.size = Vector3(2.9, 0.4, 2.9)
			cshape.shape = bshape
			cshape.position = Vector3(0, 0.2, 0)
			plot_body.add_child(cshape)

			var soil := MeshInstance3D.new()
			var sbox := BoxMesh.new()
			sbox.size = Vector3(2.8, 0.16, 2.8)
			soil.mesh = sbox
			soil.position = Vector3(0, 0.08, 0)
			var smat := StandardMaterial3D.new()
			smat.albedo_color = Color("#7a5233")
			soil.material_override = smat
			plot_body.add_child(soil)

			var crop_visual := Node3D.new()
			crop_visual.position = Vector3(0, 0.18, 0)
			plot_body.add_child(crop_visual)
			add_child(plot_body)

			var rec := {
				"index": idx,
				"crop": "wheat" if idx == 0 else ("corn" if idx == 1 else ""),
				"stage": "ready" if idx == 0 else ("growing" if idx == 1 else "empty"),
				"watered": idx == 1,
				"progress": 100.0 if idx == 0 else (58.0 if idx == 1 else 0.0),
				"body": plot_body,
				"soil_mat": smat,
				"crop_visual": crop_visual,
			}
			_sync_plot_visual(rec)
			plots.append(rec)


func _sync_plot_visual(p: Dictionary) -> void:
	p.soil_mat.albedo_color = Color("#472d1b") if p.watered else Color("#7a5233")
	var vis: Node3D = p.crop_visual
	for child in vis.get_children():
		child.queue_free()

	var body: StaticBody3D = p.body
	if p.stage == "empty":
		body.set_meta("ranch_title", "Plant %s (Plot #%d)" % [CROP_CATALOG[selected_seed].label, int(p.index) + 1])
		return
	elif p.stage == "ready":
		body.set_meta("ranch_title", "Harvest %s" % CROP_CATALOG[p.crop].label)
	elif not p.watered:
		body.set_meta("ranch_title", "Water %s" % CROP_CATALOG[p.crop].label)
	else:
		body.set_meta("ranch_title", "%s Growing" % CROP_CATALOG[p.crop].label)

	var h := 0.24 if p.stage == "planted" else (0.55 if p.stage == "growing" else 0.95)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = CROP_CATALOG[p.crop].col if p.stage == "ready" else Color("#58b347")
	for ox in [-0.7, 0.0, 0.7]:
		for oz in [-0.7, 0.0, 0.7]:
			var stalk := MeshInstance3D.new()
			var cyl := CylinderMesh.new()
			cyl.top_radius = 0.07
			cyl.bottom_radius = 0.09
			cyl.height = h
			stalk.mesh = cyl
			stalk.material_override = mat
			stalk.position = Vector3(ox, h * 0.5, oz)
			vis.add_child(stalk)
