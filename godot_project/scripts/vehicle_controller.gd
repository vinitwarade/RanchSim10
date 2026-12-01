extends CharacterBody3D
class_name RanchVehicle

## Stage 5 Vehicle Controller (Godot 4.x)
## Supports Pickup Truck, Farm Tractor, Combine Harvester, and Utility Trailer.
## Features: Enter/Exit (E), driving physics, fuel, trailer hitching (T), and harvester crop collection.

@export_enum("pickup", "tractor", "harvester", "trailer") var vehicle_kind: String = "pickup"
@export var vehicle_name: String = "Grandpa's Pickup"
@export var max_speed: float = 16.5
@export var turn_rate: float = 2.3
@export var can_tow: bool = true
@export var can_harvest: bool = false

var fuel: float = 100.0
var driver: Node3D = null
var current_speed: float = 0.0
var attached_trailer: RanchVehicle = null
var attached_to: RanchVehicle = null
var _wheels: Array[Node3D] = []
var _reel: Node3D = null


func _ready() -> void:
	add_to_group("ranch_vehicles")
	set_meta("ranch_title", "Drive " + vehicle_name if vehicle_kind != "trailer" else vehicle_name)
	_build_stylized_vehicle_mesh()


func enter_driver(player_node: Node3D) -> void:
	if vehicle_kind == "trailer":
		return
	driver = player_node
	driver.visible = false


func exit_driver() -> Vector3:
	if driver:
		driver.visible = true
		driver = null
	current_speed = 0.0
	var right_exit := global_position + global_transform.basis.x * 2.25
	right_exit.y = RanchWorld.ground_height_at(right_exit.x, right_exit.z)
	return right_exit


func apply_drive_input(throttle: float, steer: float, boost: bool, delta: float) -> void:
	if not driver:
		return
	var has_fuel := fuel > 0.2
	var mult := 1.28 if (boost and has_fuel) else 1.0
	var top := max_speed * mult if has_fuel else 2.5
	var target_speed := throttle * top if throttle >= 0.0 else throttle * (top * 0.45)
	current_speed = lerpf(current_speed, target_speed, 5.2 * delta)

	if absf(current_speed) > 0.25 and has_fuel:
		fuel = maxf(0.0, fuel - (0.55 if boost else 0.25) * delta)

	if absf(current_speed) > 0.35 and absf(steer) > 0.05:
		var sign_dir := 1.0 if current_speed >= 0.0 else -1.0
		rotation.y -= steer * turn_rate * sign_dir * delta

	var forward := global_transform.basis.z
	velocity.x = forward.x * current_speed
	velocity.z = forward.z * current_speed
	velocity.y = -9.8 if not is_on_floor() else 0.0
	move_and_slide()

	for w in _wheels:
		w.rotate_x((current_speed / 0.45) * delta)
	if _reel:
		_reel.rotate_x(delta * (8.5 if absf(current_speed) > 0.4 else 2.2))

	if attached_trailer:
		var hitch_pos := global_position - global_transform.basis.z * 2.4
		var dir := hitch_pos - attached_trailer.global_position
		dir.y = 0.0
		if dir.length() > 0.05:
			var tr_yaw := atan2(dir.x, dir.z)
			attached_trailer.rotation.y = tr_yaw
			attached_trailer.global_position = hitch_pos - Vector3(sin(tr_yaw), 0.0, cos(tr_yaw)) * 2.9
			attached_trailer.global_position.y = RanchWorld.ground_height_at(attached_trailer.global_position.x, attached_trailer.global_position.z)

	if can_harvest:
		_check_harvester_crops()


func toggle_trailer_hitch() -> String:
	if not can_tow:
		return "This vehicle cannot tow trailers."
	if attached_trailer:
		attached_trailer.attached_to = null
		attached_trailer = null
		return "Detached utility trailer."

	var hitch_pos := global_position - global_transform.basis.z * 2.4
	for node in get_tree().get_nodes_in_group("ranch_vehicles"):
		if node is RanchVehicle and node.vehicle_kind == "trailer" and not node.attached_to:
			if node.global_position.distance_to(hitch_pos) <= 6.5:
				attached_trailer = node
				node.attached_to = self
				return "Hitched " + node.vehicle_name + "!"
	return "Back closer to a Utility Trailer to hitch."


func _check_harvester_crops() -> void:
	var managers := get_tree().get_nodes_in_group("ranch_stage4")
	if managers.is_empty() or not (managers[0] is RanchLivestockAndFarming):
		return
	var mgr := managers[0] as RanchLivestockAndFarming
	var header_pos := global_position + global_transform.basis.z * 2.2
	for p in mgr.plots:
		if p.stage == "ready" and p.body.global_position.distance_to(header_pos) <= 3.1:
			mgr._interact_plot(int(p.index))


func _build_stylized_vehicle_mesh() -> void:
	var col_shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(2.2, 1.8, 4.4)
	col_shape.shape = box
	col_shape.position = Vector3(0, 0.9, 0)
	add_child(col_shape)

	var primary := Color("#2b958f")
	if vehicle_kind == "tractor":
		primary = Color("#3b9b34")
	elif vehicle_kind == "harvester":
		primary = Color("#d43d2c")
	elif vehicle_kind == "trailer":
		primary = Color("#9c6738")

	_add_box(Vector3(2.05, 0.72, 4.2 if vehicle_kind != "trailer" else 3.2), Vector3(0, 0.78, 0), primary, 0.4)
	if vehicle_kind == "pickup":
		_add_box(Vector3(1.94, 0.88, 1.75), Vector3(0, 1.56, 0.55), Color("#fbf5e8"), 0.36)
	elif vehicle_kind == "harvester":
		var reel_mi := _add_box(Vector3(4.0, 0.45, 0.45), Vector3(0, 0.85, 2.3), Color("#f2c438"), 0.42)
		_reel = reel_mi

	for wx in [-0.98, 0.98]:
		for wz in [-1.35, 1.35]:
			if vehicle_kind == "trailer" and wz > 0.0:
				continue
			var wheel := _add_box(Vector3(0.3, 0.72, 0.72), Vector3(wx, 0.38, wz), Color("#23262b"), 0.9)
			_wheels.append(wheel)


func _add_box(size: Vector3, offset: Vector3, color: Color, roughness: float) -> MeshInstance3D:
	var mi := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = size
	mi.mesh = box
	mi.position = offset
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = roughness
	mi.material_override = mat
	add_child(mi)
	return mi
