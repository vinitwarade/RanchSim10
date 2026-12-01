extends Node3D
class_name RanchConstructionSystem

## Stage 6 Ranch Construction, Building Upgrades & Economy (Godot 4.x)
## Supports upgrading Farmhouse, Red Timber Barn, and Horse Stable (Lv 1 -> Lv 3),
## constructing 6 new ranch structures (Animal Shelter, Deluxe Coop, Storage Granary,
## Elevated Water Tank with auto-irrigation, South Pasture Fence, 8-Plot Field Expansion),
## Blueprint Bench interaction, Farmhouse rest/day progression, and Daily Market Boom.

signal construction_changed(upgrades: Dictionary, built_structures: Dictionary, market_bonus: Dictionary)
signal ranch_notification(title: String, message: String)

const UPGRADE_CATALOG := {
	"farmhouse": {
		"label": "Grandpa's Farmhouse",
		"max_level": 3,
		"costs": [0, 320, 620],
		"perks": [
			"Cozy starter porch & hearth",
			"Lv2: +20 Max Stamina & +45% Stamina Regen",
			"Lv3: +45 Max Stamina & 2x Rest Stamina Regen"
		],
	},
	"barn": {
		"label": "Red Timber Barn",
		"max_level": 3,
		"costs": [0, 380, 740],
		"perks": [
			"Classic gambrel hayloft",
			"Lv2: +25% Produce Speed & +10% Animal Sale Value",
			"Lv3: +55% Produce Speed & +20% Animal Sale Value"
		],
	},
	"stable": {
		"label": "Timber Horse Stable",
		"max_level": 3,
		"costs": [0, 340, 660],
		"perks": [
			"Twin paddock stalls",
			"Lv2: +25 Horse Stamina & +40% Horse Regen",
			"Lv3: +50 Horse Stamina & +15% Gallop Speed"
		],
	},
}

const STRUCTURE_CATALOG := {
	"animal_shelter": {"label": "Timber Animal Shelter", "cost": 260, "pos": Vector3(23.0, 0.0, -10.5), "size": Vector3(6.8, 3.0, 4.4), "col": Color("#b43b30")},
	"deluxe_coop": {"label": "Deluxe Chicken Coop", "cost": 220, "pos": Vector3(9.5, 0.0, -17.5), "size": Vector3(4.0, 2.2, 3.0), "col": Color("#e4be7e")},
	"storage_shed": {"label": "Storage Granary & Silo", "cost": 350, "pos": Vector3(-5.2, 0.0, -24.2), "size": Vector3(5.6, 4.0, 4.4), "col": Color("#c93d31")},
	"water_tank": {"label": "Elevated Water Tank", "cost": 390, "pos": Vector3(8.2, 0.0, 18.5), "size": Vector3(2.8, 6.2, 2.8), "col": Color("#5493b8")},
	"pasture_fence": {"label": "South Pasture Fence", "cost": 180, "pos": Vector3(18.0, 0.0, 30.5), "size": Vector3(14.0, 1.3, 9.0), "col": Color("#f8f7f2")},
	"expanded_fields": {"label": "8-Plot Field Expansion", "cost": 420, "pos": Vector3(-15.8, 0.0, 29.4), "size": Vector3(13.0, 0.3, 6.8), "col": Color("#7a5233")},
}

const MARKET_DEMAND_POOL := [
	{"item": "milk", "label": "Fresh Milk Boom"},
	{"item": "eggs", "label": "Farm Eggs Boom"},
	{"item": "wool", "label": "Wool Fleece Boom"},
	{"item": "wheat", "label": "Golden Wheat Boom"},
	{"item": "corn", "label": "Sweet Corn Boom"},
	{"item": "vegetables", "label": "Garden Veggie Boom"},
]

var upgrades := {
	"farmhouse": 1,
	"barn": 1,
	"stable": 1,
}

var built_structures := {
	"animal_shelter": false,
	"deluxe_coop": false,
	"storage_shed": false,
	"water_tank": false,
	"pasture_fence": false,
	"expanded_fields": false,
}

var day_number: int = 1
var market_bonus := {
	"item": "milk",
	"label": "Fresh Milk Boom",
	"multiplier": 1.35,
}

var _auto_water_accum: float = 0.0
var _structure_nodes := {}
var _upgrade_nodes := {}


func _ready() -> void:
	add_to_group("ranch_stage6")
	_spawn_blueprint_bench()
	emit_signal("construction_changed", upgrades, built_structures, market_bonus)


func _process(delta: float) -> void:
	if not built_structures.get("water_tank", false):
		return
	_auto_water_accum += delta
	if _auto_water_accum < 2.5:
		return
	_auto_water_accum = 0.0
	var farming := get_tree().get_first_node_in_group("ranch_stage4") as RanchLivestockAndFarming
	if farming == null:
		return
	for p in farming.plots:
		if p.crop != "" and p.stage != "empty" and p.stage != "ready" and not p.watered:
			p.watered = true
			p.progress = minf(100.0, float(p.progress) + 12.0)
			farming._sync_plot_visual(p)


func get_sell_price_multiplier(item: String) -> float:
	var mult := 1.0
	if built_structures.get("storage_shed", false):
		mult *= 1.2
	if str(market_bonus.get("item", "")) == item:
		mult *= float(market_bonus.get("multiplier", 1.0))
	return mult


func get_animal_sell_multiplier() -> float:
	var barn_lv := int(upgrades.get("barn", 1))
	return 1.0 + max(0, barn_lv - 1) * 0.1


func get_livestock_produce_speed(species: String) -> float:
	var barn_lv := int(upgrades.get("barn", 1))
	var mult := 1.0
	if barn_lv == 2:
		mult *= 1.25
	elif barn_lv >= 3:
		mult *= 1.55
	if built_structures.get("animal_shelter", false):
		mult *= 1.3
	if built_structures.get("deluxe_coop", false) and (species == "chicken" or species == "duck"):
		mult *= 1.5
	return mult


func upgrade_building(building_id: String) -> bool:
	if not UPGRADE_CATALOG.has(building_id):
		return false
	var farming := get_tree().get_first_node_in_group("ranch_stage4") as RanchLivestockAndFarming
	if farming == null:
		return false
	var current_lv := int(upgrades.get(building_id, 1))
	var info: Dictionary = UPGRADE_CATALOG[building_id]
	if current_lv >= int(info.max_level):
		emit_signal("ranch_notification", info.label, "Already upgraded to Max Level.")
		return false
	var cost := int(info.costs[current_lv])
	if farming.money < cost:
		emit_signal("ranch_notification", "Need Coins", "%s Lv.%d costs $%d." % [info.label, current_lv + 1, cost])
		return false

	farming.money -= cost
	var next_lv := current_lv + 1
	upgrades[building_id] = next_lv
	_apply_upgrade_visual(building_id, next_lv)
	farming.emit_signal("economy_changed", farming.money, farming.inventory)
	emit_signal("construction_changed", upgrades, built_structures, market_bonus)
	emit_signal("ranch_notification", "%s Upgraded!" % info.label, info.perks[next_lv - 1])
	return true


func build_structure(structure_id: String) -> bool:
	if not STRUCTURE_CATALOG.has(structure_id):
		return false
	if built_structures.get(structure_id, false):
		return false
	var farming := get_tree().get_first_node_in_group("ranch_stage4") as RanchLivestockAndFarming
	if farming == null:
		return false
	var info: Dictionary = STRUCTURE_CATALOG[structure_id]
	var cost := int(info.cost)
	if farming.money < cost:
		emit_signal("ranch_notification", "Need Coins", "%s costs $%d." % [info.label, cost])
		return false

	farming.money -= cost
	built_structures[structure_id] = true
	_spawn_structure_mesh(structure_id, info)
	if structure_id == "deluxe_coop":
		farming._spawn_animal("chicken", "Goldie", false, true)
	elif structure_id == "expanded_fields":
		_build_expanded_plots(farming)

	farming.emit_signal("economy_changed", farming.money, farming.inventory)
	emit_signal("construction_changed", upgrades, built_structures, market_bonus)
	emit_signal("ranch_notification", "Constructed %s!" % info.label, "New ranch upgrade active.")
	return true


func rest_for_next_day() -> void:
	day_number += 1
	var pick: Dictionary = MARKET_DEMAND_POOL[(day_number - 1) % MARKET_DEMAND_POOL.size()]
	market_bonus = {
		"item": pick.item,
		"label": pick.label,
		"multiplier": 1.35,
	}
	emit_signal("construction_changed", upgrades, built_structures, market_bonus)
	emit_signal("ranch_notification", "Day %d Morning" % day_number, "Rested! Today's Market Boom: %s (+35%%)." % pick.label)


func _spawn_blueprint_bench() -> void:
	var bench := StaticBody3D.new()
	var pos := Vector3(-7.2, RanchWorld.ground_height_at(-7.2, -5.6), -5.6)
	bench.position = pos
	bench.set_meta("ranch_title", "Ranch Blueprint Bench (Open Build Menu)")

	var col := CollisionShape3D.new()
	var bshape := BoxShape3D.new()
	bshape.size = Vector3(1.8, 1.1, 1.0)
	col.shape = bshape
	col.position = Vector3(0, 0.55, 0)
	bench.add_child(col)

	var top := MeshInstance3D.new()
	var tmesh := BoxMesh.new()
	tmesh.size = Vector3(1.75, 0.12, 0.96)
	top.mesh = tmesh
	top.position = Vector3(0, 0.96, 0)
	var wood_mat := StandardMaterial3D.new()
	wood_mat.albedo_color = Color("#8b5a34")
	top.material_override = wood_mat
	bench.add_child(top)

	var sheet := MeshInstance3D.new()
	var smesh := BoxMesh.new()
	smesh.size = Vector3(1.1, 0.02, 0.65)
	sheet.mesh = smesh
	sheet.position = Vector3(-0.08, 1.03, 0.02)
	sheet.rotation.y = 0.08
	var bp_mat := StandardMaterial3D.new()
	bp_mat.albedo_color = Color("#1e5b96")
	sheet.material_override = bp_mat
	bench.add_child(sheet)

	add_child(bench)


func _apply_upgrade_visual(building_id: String, level: int) -> void:
	var key := "%s_lv%d" % [building_id, level]
	if _upgrade_nodes.has(key):
		return
	var marker := MeshInstance3D.new()
	var box := BoxMesh.new()
	var mat := StandardMaterial3D.new()
	if building_id == "farmhouse":
		box.size = Vector3(3.4, 2.6, 2.8)
		mat.albedo_color = Color("#d9d5c8")
		var bx := -14.0 if level == 2 else -18.5
		marker.position = Vector3(bx, RanchWorld.ground_height_at(bx, -10.5) + 1.3, -10.5)
	elif building_id == "barn":
		box.size = Vector3(3.2, 4.6 if level == 3 else 3.2, 3.2)
		mat.albedo_color = Color("#b8372c") if level == 2 else Color("#cfd5db")
		var bx := 6.5 if level == 2 else -8.2
		var bz := -19.5 if level == 2 else -23.0
		marker.position = Vector3(bx, RanchWorld.ground_height_at(bx, bz) + box.size.y * 0.5, bz)
	else:
		box.size = Vector3(3.6, 2.8, 3.0)
		mat.albedo_color = Color("#9b6236")
		var sx := -22.5 if level == 2 else -26.0
		marker.position = Vector3(sx, RanchWorld.ground_height_at(sx, 8.0) + 1.4, 8.0)
	marker.mesh = box
	marker.material_override = mat
	add_child(marker)
	_upgrade_nodes[key] = marker


func _spawn_structure_mesh(structure_id: String, info: Dictionary) -> void:
	if _structure_nodes.has(structure_id):
		return
	var body := StaticBody3D.new()
	var p: Vector3 = info.pos
	var sz: Vector3 = info.size
	body.position = Vector3(p.x, RanchWorld.ground_height_at(p.x, p.z), p.z)
	body.set_meta("ranch_title", info.label)

	if structure_id != "expanded_fields":
		var col := CollisionShape3D.new()
		var shape := BoxShape3D.new()
		shape.size = sz
		col.shape = shape
		col.position = Vector3(0, sz.y * 0.5, 0)
		body.add_child(col)

		var mi := MeshInstance3D.new()
		var mesh := BoxMesh.new()
		mesh.size = sz
		mi.mesh = mesh
		mi.position = Vector3(0, sz.y * 0.5, 0)
		var mat := StandardMaterial3D.new()
		mat.albedo_color = info.col
		mat.roughness = 0.85
		mi.material_override = mat
		body.add_child(mi)

	add_child(body)
	_structure_nodes[structure_id] = body


func _build_expanded_plots(farming: RanchLivestockAndFarming) -> void:
	if farming.plots.size() >= 16:
		return
	for row in range(2):
		for col in range(4):
			var idx := farming.plots.size()
			var px := -21.5 + col * 3.8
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
			farming.add_child(plot_body)

			var rec := {
				"index": idx,
				"crop": "",
				"stage": "empty",
				"watered": false,
				"progress": 0.0,
				"body": plot_body,
				"soil_mat": smat,
				"crop_visual": crop_visual,
			}
			farming._sync_plot_visual(rec)
			farming.plots.append(rec)
