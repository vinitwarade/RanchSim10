extends Node3D
class_name RanchMissionsAndWorld

## Stage 7 Missions, Changing Weather & Open-World Valley Expansion (Godot 4.x)
## Adds Timber River Bridge, Willowbrook Village & Country Market, Old Windmill Hill
## with rotating sails, Pinecrest Lookout, dynamic weather, region discovery, and mission rewards.

signal mission_updated(missions: Array)
signal weather_changed(weather_name: String)
signal region_discovered(region_id: String, region_label: String)
signal ranch_notification(title: String, message: String)

const REGIONS := {
	"ranch": {"label": "Grandpa's Ranch", "pos": Vector2(0.0, 0.0), "radius": 34.0},
	"pond": {"label": "Springwater Pond", "pos": Vector2(26.0, 16.0), "radius": 18.0},
	"river_bridge": {"label": "River Crossing Bridge", "pos": Vector2(2.0, 62.0), "radius": 16.0},
	"willowbrook": {"label": "Willowbrook Village", "pos": Vector2(2.0, 96.0), "radius": 24.0},
	"windmill": {"label": "Old Windmill Hill", "pos": Vector2(-56.0, -86.0), "radius": 18.0},
	"pinecrest": {"label": "Pinecrest Lookout", "pos": Vector2(88.0, -34.0), "radius": 18.0},
}

var current_weather: String = "sunny" # sunny | breezy | rain
var weather_timer: float = 95.0
var discovered_regions: Array[String] = ["ranch"]
var current_region: String = "ranch"
var windmill_sails: Node3D
var rain_timer: float = 0.0

var missions: Array[Dictionary] = [
	{"id": "m_chores", "title": "Morning Ranch Chores", "progress": 0, "target": 4, "reward": 150, "completed": false, "claimed": false},
	{"id": "m_village", "title": "Ride to Willowbrook Market", "progress": 0, "target": 1, "reward": 190, "completed": false, "claimed": false},
	{"id": "m_sales", "title": "Countryside Harvest Delivery", "progress": 0, "target": 160, "reward": 240, "completed": false, "claimed": false},
	{"id": "m_build", "title": "Homestead Builder", "progress": 0, "target": 1, "reward": 280, "completed": false, "claimed": false},
	{"id": "m_explore", "title": "Valley Explorer", "progress": 0, "target": 2, "reward": 340, "completed": false, "claimed": false},
	{"id": "m_tycoon", "title": "Prosperous Ranch", "progress": 10, "target": 12, "reward": 480, "completed": false, "claimed": false},
]


func _ready() -> void:
	add_to_group("ranch_stage7")
	_build_timber_bridge()
	_build_willowbrook_village()
	_build_old_windmill()
	_build_pinecrest_lookout()
	emit_signal("mission_updated", missions)


func _process(delta: float) -> void:
	if windmill_sails:
		var spin := 1.85 if current_weather == "rain" else (1.55 if current_weather == "breezy" else 0.95)
		windmill_sails.rotation.z += delta * spin

	weather_timer -= delta
	if weather_timer <= 0.0:
		var order := ["sunny", "breezy", "rain"]
		var next_idx := (order.find(current_weather) + 1) % order.size()
		set_weather(order[next_idx])

	if current_weather == "rain":
		rain_timer += delta
		if rain_timer >= 3.0:
			rain_timer = 0.0
			_water_plots_by_rain()

	var player := get_tree().get_first_node_in_group("player") as Node3D
	if player:
		_check_region_discovery(player.global_position.x, player.global_position.z)


func set_weather(next_weather: String) -> void:
	current_weather = next_weather
	weather_timer = 95.0
	emit_signal("weather_changed", current_weather)
	emit_signal("ranch_notification", "Weather: %s" % current_weather.capitalize(), "Rain naturally waters outdoor crop fields.")


func _water_plots_by_rain() -> void:
	var farming := get_tree().get_first_node_in_group("ranch_stage4") as RanchLivestockAndFarming
	if farming == null:
		return
	for p in farming.plots:
		if p.crop != "" and p.stage != "empty" and p.stage != "ready" and not p.watered:
			p.watered = true
			farming._sync_plot_visual(p)


func _check_region_discovery(px: float, pz: float) -> void:
	for rid in REGIONS.keys():
		var info: Dictionary = REGIONS[rid]
		var center: Vector2 = info.pos
		if Vector2(px, pz).distance_to(center) <= float(info.radius):
			current_region = rid
			if not discovered_regions.has(rid):
				discovered_regions.append(rid)
				emit_signal("region_discovered", rid, info.label)
				emit_signal("ranch_notification", "Discovered %s!" % info.label, "%d/%d valley regions explored." % [discovered_regions.size(), REGIONS.size()])
				sync_exploration_missions()
			break


func sync_exploration_missions() -> void:
	for m in missions:
		if m.id == "m_village" and discovered_regions.has("willowbrook"):
			m.progress = 1
		elif m.id == "m_explore":
			var count := (1 if discovered_regions.has("windmill") else 0) + (1 if discovered_regions.has("pinecrest") else 0)
			m.progress = count
		if not m.completed and int(m.progress) >= int(m.target):
			m.completed = true
			emit_signal("ranch_notification", "Mission Ready: %s" % m.title, "Claim +$%d in Missions & Map." % int(m.reward))
	emit_signal("mission_updated", missions)


func claim_mission_reward(mission_id: String) -> bool:
	var farming := get_tree().get_first_node_in_group("ranch_stage4") as RanchLivestockAndFarming
	if farming == null:
		return false
	for m in missions:
		if m.id == mission_id and m.completed and not m.claimed:
			m.claimed = true
			farming.money += int(m.reward)
			farming.emit_signal("economy_changed", farming.money, farming.inventory)
			emit_signal("mission_updated", missions)
			emit_signal("ranch_notification", "Mission Complete!", "Earned +$%d from %s." % [int(m.reward), m.title])
			return true
	return false


func _build_timber_bridge() -> void:
	var bridge := StaticBody3D.new()
	bridge.position = Vector3(0.0, 1.15, 62.0)
	var col := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(6.8, 0.35, 22.0)
	col.shape = shape
	bridge.add_child(col)

	var deck := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = Vector3(6.8, 0.32, 22.0)
	deck.mesh = mesh
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color("#9e6237")
	deck.material_override = mat
	bridge.add_child(deck)
	add_child(bridge)


func _build_willowbrook_village() -> void:
	var store := StaticBody3D.new()
	store.position = Vector3(-11.0, RanchWorld.ground_height_at(-11.0, 90.0), 90.0)
	store.set_meta("ranch_title", "Willowbrook Country Market (Mayor Evelyn)")
	var col := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(7.0, 3.6, 5.2)
	col.shape = shape
	col.position = Vector3(0, 1.8, 0)
	store.add_child(col)

	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = Vector3(6.8, 3.2, 5.0)
	mi.mesh = mesh
	mi.position = Vector3(0, 1.6, 0)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color("#c83b2d")
	mi.material_override = mat
	store.add_child(mi)
	add_child(store)


func _build_old_windmill() -> void:
	var wx := -56.0
	var wz := -86.0
	var wm := Node3D.new()
	wm.position = Vector3(wx, RanchWorld.ground_height_at(wx, wz), wz)

	var tower := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 2.1
	cyl.bottom_radius = 3.2
	cyl.height = 9.5
	tower.mesh = cyl
	tower.position = Vector3(0, 4.75, 0)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color("#f6ecd7")
	tower.material_override = mat
	wm.add_child(tower)

	windmill_sails = Node3D.new()
	windmill_sails.position = Vector3(0, 8.8, 2.35)
	for i in range(4):
		var blade := MeshInstance3D.new()
		var bmesh := BoxMesh.new()
		bmesh.size = Vector3(0.9, 4.5, 0.12)
		blade.mesh = bmesh
		var pivot := Node3D.new()
		pivot.rotation.z = i * PI * 0.5
		blade.position = Vector3(0.45, 2.25, 0)
		pivot.add_child(blade)
		windmill_sails.add_child(pivot)
	wm.add_child(windmill_sails)
	add_child(wm)


func _build_pinecrest_lookout() -> void:
	var px := 88.0
	var pz := -34.0
	var cabin := StaticBody3D.new()
	cabin.position = Vector3(px, RanchWorld.ground_height_at(px, pz), pz)
	cabin.set_meta("ranch_title", "Pinecrest Lookout & Mill")

	var col := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(5.2, 3.0, 4.2)
	col.shape = shape
	col.position = Vector3(0, 1.5, 0)
	cabin.add_child(col)

	var mi := MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = Vector3(5.0, 2.8, 4.0)
	mi.mesh = mesh
	mi.position = Vector3(0, 1.4, 0)
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color("#9b6338")
	mi.material_override = mat
	cabin.add_child(mi)
	add_child(cabin)
