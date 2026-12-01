extends Node3D
class_name RanchWorld

## Stage 1 Open-World Stylized Low-Poly Ranch Environment
## Vibrant countryside atmosphere: bright blue skies, fluffy clouds, lush green meadows,
## dense pine forests, bushes, red barns, farmhouse, white wooden animal fences & dirt roads.

@export var world_size: float = 240.0
@export var terrain_subdivisions: int = 88

var _clouds: Array[Node3D] = []


func _ready() -> void:
	_build_terrain()
	_build_fluffy_clouds()
	_build_pond(Vector3(26.0, 0.0, 16.0))
	_build_farmhouse(Vector3(-15.0, 0.0, -13.0))
	_build_barn(Vector3(17.0, 0.0, -15.0))
	_build_stable(Vector3(-19.0, 0.0, 15.0))
	_build_pickup_truck(Vector3(4.5, 0.0, -4.5))
	_build_starter_horse(Vector3(-15.5, 0.0, 19.5))
	_build_stage4_livestock_and_farming()
	_build_white_animal_fences()
	_build_dense_pine_forest_and_bushes()


func _process(delta: float) -> void:
	for c in _clouds:
		c.position.x += float(c.get_meta("speed", 1.0)) * delta
		if c.position.x > 130.0:
			c.position.x = -130.0


static func ground_height_at(x: float, z: float) -> float:
	var dist := Vector2(x, z).length()
	var flat_factor := clampf((dist - 30.0) / 34.0, 0.0, 1.0)
	var hills := sin(x * 0.044) * cos(z * 0.044) * 4.5 + sin(x * 0.105 + z * 0.08) * 1.15
	var rim_factor := clampf((dist - 78.0) / 42.0, 0.0, 1.0)
	var ridge := rim_factor * (15.0 + sin(x * 0.085) * 4.0 + cos(z * 0.085) * 4.0)
	var pond_dist := Vector2(x - 26.0, z - 16.0).length()
	var pond_dip := -1.75 * exp(-(pond_dist * pond_dist) / 68.0)
	return flat_factor * hills + ridge + pond_dip


static func _dirt_road_mask(x: float, z: float) -> float:
	var wobble := sin(x * 0.14 + z * 0.11) * 0.45
	var px := x + wobble
	var pz := z - wobble * 0.5
	var d_main := absf(pz + 3.0 - px * 0.12)
	var m1 := (1.0 - clampf(d_main / 2.6, 0.0, 1.0)) if (px > -16.0 and px < 18.0) else 0.0
	var d_cross := absf(px - 1.5)
	var m2 := (1.0 - clampf(d_cross / 2.5, 0.0, 1.0)) if (pz > -48.0 and pz < 56.0) else 0.0
	var d_stable := absf(pz - 15.0)
	var m3 := (1.0 - clampf(d_stable / 2.2, 0.0, 1.0)) if (px > -18.0 and px < 2.0) else 0.0
	return maxf(m1, maxf(m2, m3))


func _build_terrain() -> void:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)

	var half := world_size * 0.5
	var step := world_size / float(terrain_subdivisions)

	for gz in range(terrain_subdivisions):
		for gx in range(terrain_subdivisions):
			var x0 := -half + gx * step
			var z0 := -half + gz * step
			var x1 := x0 + step
			var z1 := z0 + step

			var p00 := Vector3(x0, ground_height_at(x0, z0), z0)
			var p10 := Vector3(x1, ground_height_at(x1, z0), z0)
			var p01 := Vector3(x0, ground_height_at(x0, z1), z1)
			var p11 := Vector3(x1, ground_height_at(x1, z1), z1)

			_add_tri(st, p00, p10, p11)
			_add_tri(st, p00, p11, p01)

	st.generate_normals()
	var terrain_mesh := MeshInstance3D.new()
	terrain_mesh.mesh = st.commit()
	var mat := StandardMaterial3D.new()
	mat.vertex_color_use_as_albedo = true
	mat.roughness = 0.9
	terrain_mesh.material_override = mat
	terrain_mesh.create_trimesh_collision()
	add_child(terrain_mesh)


func _add_tri(st: SurfaceTool, a: Vector3, b: Vector3, c: Vector3) -> void:
	for v in [a, b, c]:
		var road := _dirt_road_mask(v.x, v.z)
		var meadow_mix := 0.5 + 0.5 * sin(v.x * 0.065 + v.z * 0.055)
		var col := Color("#68bc47").lerp(Color("#83cf52"), meadow_mix)
		col = col.lerp(Color("#cfa06b"), road * 0.85)
		if v.y < -0.25:
			col = Color("#cfb37e")
		elif v.y > 2.2:
			col = col.lerp(Color("#47943b"), clampf((v.y - 2.2) / 5.5, 0.0, 0.7))
		st.set_color(col)
		st.add_vertex(v)


func _build_fluffy_clouds() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 707
	var puff_mesh := SphereMesh.new()
	puff_mesh.radial_segments = 8
	puff_mesh.rings = 5
	var cloud_mat := StandardMaterial3D.new()
	cloud_mat.albedo_color = Color("#ffffff")
	cloud_mat.emission_enabled = true
	cloud_mat.emission = Color("#e6f3ff")
	cloud_mat.emission_energy_multiplier = 0.35
	cloud_mat.roughness = 0.95

	for _i in range(16):
		var cluster := Node3D.new()
		cluster.position = Vector3(rng.randf_range(-115.0, 115.0), rng.randf_range(38.0, 56.0), rng.randf_range(-115.0, 115.0))
		cluster.set_meta("speed", rng.randf_range(0.85, 1.9))
		for p in range(4):
			var puff := MeshInstance3D.new()
			puff.mesh = puff_mesh
			puff.material_override = cloud_mat
			var s := rng.randf_range(2.6, 4.8)
			puff.scale = Vector3(s * 1.35, s * 0.72, s)
			puff.position = Vector3((p - 1.5) * 3.0, rng.randf_range(-0.4, 0.8), rng.randf_range(-1.2, 1.2))
			cluster.add_child(puff)
		add_child(cluster)
		_clouds.append(cluster)


func _build_pond(pos: Vector3) -> void:
	var water := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 8.0
	cyl.bottom_radius = 8.0
	cyl.height = 0.2
	water.mesh = cyl
	water.position = Vector3(pos.x, -0.32, pos.z)
	var wmat := StandardMaterial3D.new()
	wmat.albedo_color = Color(0.17, 0.7, 0.87, 0.86)
	wmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	wmat.roughness = 0.12
	water.material_override = wmat
	add_child(water)


func _build_farmhouse(pos: Vector3) -> void:
	var body := _create_static_interactable(
		pos,
		Vector3(8.8, 4.8, 7.6),
		"Grandpa's Farmhouse",
		"Your grandfather's sunlit homestead with flower boxes and porch."
	)
	_add_box(body, Vector3(8.2, 3.3, 6.4), Vector3(0, 2.15, 0), Color("#fcf4e1"), 0.84)
	_add_box(body, Vector3(9.2, 0.35, 8.2), Vector3(0, 0.18, 0.6), Color("#855835"), 0.88)
	_add_box(body, Vector3(8.8, 1.5, 7.4), Vector3(0, 4.3, 0), Color("#b84434"), 0.75)
	_add_box(body, Vector3(1.25, 2.25, 0.2), Vector3(0, 1.45, 3.22), Color("#633f24"), 0.75)
	for px in [-4.2, -1.6, 1.6, 4.2]:
		_add_box(body, Vector3(0.24, 2.8, 0.24), Vector3(px, 1.65, 5.35), Color("#fbf9f3"), 0.72)
	for wx in [-2.5, 2.5]:
		_add_box(body, Vector3(1.3, 0.24, 0.34), Vector3(wx, 1.42, 3.35), Color("#855835"), 0.85)
		_add_box(body, Vector3(1.2, 0.2, 0.24), Vector3(wx, 1.6, 3.35), Color("#459c3e"), 0.85)
	add_child(body)


func _build_barn(pos: Vector3) -> void:
	var body := _create_static_interactable(
		pos,
		Vector3(10.0, 6.2, 12.0),
		"Red Timber Barn",
		"Vibrant red wooden barn with white trim, silo, and livestock stalls."
	)
	_add_box(body, Vector3(9.2, 4.2, 11.2), Vector3(0, 2.7, 0), Color("#cf3a2c"), 0.82)
	_add_box(body, Vector3(10.0, 1.9, 11.8), Vector3(0, 5.4, 0), Color("#4b5259"), 0.72)
	_add_box(body, Vector3(3.4, 3.2, 0.25), Vector3(0, 1.9, 5.65), Color("#fbf9f3"), 0.72)
	_add_box(body, Vector3(3.0, 2.85, 0.28), Vector3(0, 1.9, 5.67), Color("#cf3a2c"), 0.82)
	_add_box(body, Vector3(0.18, 3.1, 0.32), Vector3(0, 1.9, 5.69), Color("#fbf9f3"), 0.72)
	add_child(body)


func _build_stable(pos: Vector3) -> void:
	var body := _create_static_interactable(
		pos,
		Vector3(8.2, 3.6, 6.0),
		"Horse Stable",
		"Red-and-white trimmed stable for Chestnut and future ranch horses."
	)
	_add_box(body, Vector3(8.2, 3.0, 0.35), Vector3(0, 1.5, -2.5), Color("#cf3a2c"), 0.82)
	_add_box(body, Vector3(0.35, 3.0, 5.2), Vector3(-3.9, 1.5, 0), Color("#cf3a2c"), 0.82)
	_add_box(body, Vector3(0.35, 3.0, 5.2), Vector3(3.9, 1.5, 0), Color("#cf3a2c"), 0.82)
	_add_box(body, Vector3(8.8, 0.3, 6.2), Vector3(0, 3.25, 0), Color("#b84434"), 0.75)
	add_child(body)


func _build_pickup_truck(pos: Vector3) -> void:
	var pickup := RanchVehicle.new()
	pickup.vehicle_kind = "pickup"
	pickup.vehicle_name = "Grandpa's Pickup"
	pickup.max_speed = 16.5
	pickup.can_tow = true
	pickup.can_harvest = false
	pickup.position = Vector3(pos.x, ground_height_at(pos.x, pos.z), pos.z)
	pickup.rotation.y = -0.35
	add_child(pickup)


func _build_starter_horse(pos: Vector3) -> void:
	var horse_scene := preload("res://scenes/horse.tscn")
	var horse := horse_scene.instantiate() as RanchHorse
	horse.position = Vector3(pos.x, ground_height_at(pos.x, pos.z), pos.z)
	horse.add_to_group("ranch_horse")
	add_child(horse)


func _build_stage4_livestock_and_farming() -> void:
	var manager := RanchLivestockAndFarming.new()
	manager.name = "LivestockAndFarming"
	add_child(manager)


func _build_white_animal_fences() -> void:
	for i in range(-4, 5):
		_add_white_fence_post(Vector3(-23.0 + i * 3.0, 0.0, 24.0))
		_add_white_fence_post(Vector3(-23.0 + i * 3.0, 0.0, 9.0))
	for i in range(0, 6):
		_add_white_fence_post(Vector3(11.0 + i * 3.0, 0.0, -8.0))
		_add_white_fence_post(Vector3(11.0 + i * 3.0, 0.0, 4.0))


func _add_white_fence_post(pos: Vector3) -> void:
	var post := StaticBody3D.new()
	post.position = Vector3(pos.x, ground_height_at(pos.x, pos.z), pos.z)
	_add_box(post, Vector3(0.2, 1.24, 0.2), Vector3(0, 0.62, 0), Color("#f7f5ee"), 0.72)
	_add_box(post, Vector3(3.0, 0.13, 0.09), Vector3(1.5, 0.96, 0), Color("#f7f5ee"), 0.72)
	_add_box(post, Vector3(3.0, 0.13, 0.09), Vector3(1.5, 0.5, 0), Color("#f7f5ee"), 0.72)
	var col := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(3.0, 1.24, 0.25)
	col.shape = shape
	col.position = Vector3(1.5, 0.62, 0)
	post.add_child(col)
	add_child(post)


func _build_dense_pine_forest_and_bushes() -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 2026
	var leaf_palette := [Color("#2d7533"), Color("#38873c"), Color("#26692f"), Color("#429642")]

	for i in range(130):
		var angle := rng.randf() * TAU
		var radius := rng.randf_range(36.0, 102.0)
		var tx := cos(angle) * radius
		var tz := sin(angle) * radius
		if _dirt_road_mask(tx, tz) > 0.2:
			continue
		var ty := ground_height_at(tx, tz)
		var tree := Node3D.new()
		tree.position = Vector3(tx, ty, tz)
		var s := rng.randf_range(0.85, 1.45)
		tree.scale = Vector3(s, s, s)
		_add_box(tree, Vector3(0.5, 2.4, 0.5), Vector3(0, 1.2, 0), Color("#754b2c"), 0.92)

		var base_col: Color = leaf_palette[i % leaf_palette.size()]
		for tier in range(3):
			var canopy := MeshInstance3D.new()
			var cone := CylinderMesh.new()
			cone.top_radius = 0.08
			cone.bottom_radius = 2.0 - tier * 0.48
			cone.height = 2.5 - tier * 0.25
			cone.radial_segments = 7
			canopy.mesh = cone
			canopy.position = Vector3(0, 2.8 + tier * 1.4, 0)
			var leaf_mat := StandardMaterial3D.new()
			leaf_mat.albedo_color = base_col.lightened(tier * 0.08)
			leaf_mat.roughness = 0.84
			canopy.material_override = leaf_mat
			tree.add_child(canopy)
		add_child(tree)

	# Stylized Bushes
	var bush_mesh := SphereMesh.new()
	bush_mesh.radial_segments = 7
	bush_mesh.rings = 4
	var bush_mat := StandardMaterial3D.new()
	bush_mat.albedo_color = Color("#52ad46")
	bush_mat.roughness = 0.86
	for _b in range(55):
		var angle := rng.randf() * TAU
		var radius := rng.randf_range(14.0, 72.0)
		var bx := cos(angle) * radius
		var bz := sin(angle) * radius
		if _dirt_road_mask(bx, bz) > 0.15:
			continue
		var bush := MeshInstance3D.new()
		bush.mesh = bush_mesh
		bush.material_override = bush_mat
		var bs := rng.randf_range(0.65, 1.2)
		bush.scale = Vector3(bs * 1.25, bs * 0.85, bs * 1.15)
		bush.position = Vector3(bx, ground_height_at(bx, bz) + 0.35 * bs, bz)
		add_child(bush)


func _create_static_interactable(pos: Vector3, collider_size: Vector3, title: String, msg: String) -> StaticBody3D:
	var body := StaticBody3D.new()
	body.position = Vector3(pos.x, ground_height_at(pos.x, pos.z), pos.z)
	body.set_meta("ranch_title", title)
	body.set_meta("ranch_message", msg)
	var col := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = collider_size
	col.shape = shape
	col.position = Vector3(0, collider_size.y * 0.5, 0)
	body.add_child(col)
	return body


func _add_box(parent: Node3D, size: Vector3, offset: Vector3, color: Color, roughness: float) -> void:
	var mi := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = size
	mi.mesh = box
	mi.position = offset
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = roughness
	mi.material_override = mat
	parent.add_child(mi)
