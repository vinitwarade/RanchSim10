extends CharacterBody3D
class_name RanchHorse

## Stage 3 Horse Riding, Gaits, Care & Following System

signal horse_stats_changed(health: float, stamina: float, hunger: float, thirst: float)
signal follow_state_changed(is_following: bool)

@export var walk_speed: float = 7.0
@export var gallop_speed: float = 14.4
@export var jump_velocity: float = 8.9
@export var max_stamina: float = 100.0

var health: float = 100.0
var stamina: float = 100.0
var hunger: float = 88.0
var thirst: float = 86.0

var is_mounted: bool = false
var is_following: bool = false
var rider: Node3D = null
var _gait_cycle: float = 0.0

var gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity")

@onready var visual: Node3D = $Visual
@onready var body_group: Node3D = $Visual/BodyGroup
@onready var saddle_seat: Marker3D = $Visual/BodyGroup/SaddleSeat
@onready var head_pivot: Node3D = $Visual/BodyGroup/HeadPivot
@onready var tail_pivot: Node3D = $Visual/BodyGroup/TailPivot
@onready var fl_leg: Node3D = $Visual/BodyGroup/FLLegPivot
@onready var fr_leg: Node3D = $Visual/BodyGroup/FRLegPivot
@onready var bl_leg: Node3D = $Visual/BodyGroup/BLLegPivot
@onready var br_leg: Node3D = $Visual/BodyGroup/BRLegPivot


func _ready() -> void:
	set_meta("ranch_title", "Chestnut (Starter Horse)")
	set_meta("ranch_message", "Press E to mount Chestnut, Shift to gallop, Space to jump, or F to whistle!")
	_build_procedural_horse_mesh()


func mount_rider(player_node: Node3D) -> void:
	if is_mounted:
		return
	is_mounted = true
	is_following = false
	rider = player_node
	emit_signal("follow_state_changed", false)


func dismount_rider() -> Vector3:
	is_mounted = false
	rider = null
	var exit_offset := -visual.global_transform.basis.x * 1.35
	return global_position + exit_offset


func toggle_follow() -> void:
	if is_mounted:
		return
	is_following = not is_following
	emit_signal("follow_state_changed", is_following)


func feed() -> void:
	hunger = minf(100.0, hunger + 35.0)
	health = minf(100.0, health + 12.0)
	stamina = minf(max_stamina, stamina + 20.0)
	emit_signal("horse_stats_changed", health, stamina, hunger, thirst)


func water() -> void:
	thirst = minf(100.0, thirst + 40.0)
	stamina = minf(max_stamina, stamina + 30.0)
	health = minf(100.0, health + 8.0)
	emit_signal("horse_stats_changed", health, stamina, hunger, thirst)


func apply_rider_input(move_dir: Vector3, wants_gallop: bool, wants_jump: bool, delta: float) -> void:
	if not is_on_floor():
		velocity.y -= gravity * delta

	if wants_jump and is_on_floor() and stamina >= 10.0:
		velocity.y = jump_velocity
		stamina = maxf(0.0, stamina - 10.0)

	var is_moving := move_dir.length() > 0.1
	var is_galloping := wants_gallop and is_moving and stamina > 2.0

	if is_galloping:
		stamina = maxf(0.0, stamina - 13.0 * delta)
		hunger = maxf(0.0, hunger - 0.55 * delta)
		thirst = maxf(0.0, thirst - 0.75 * delta)
	else:
		var care_mult := 1.0 if (hunger > 20.0 and thirst > 20.0) else 0.45
		stamina = minf(max_stamina, stamina + 16.0 * care_mult * delta)

	var target_speed := gallop_speed if is_galloping else walk_speed
	velocity.x = lerpf(velocity.x, move_dir.x * target_speed, 8.5 * delta)
	velocity.z = lerpf(velocity.z, move_dir.z * target_speed, 8.5 * delta)
	move_and_slide()

	if is_moving:
		var target_angle := atan2(move_dir.x, move_dir.z)
		visual.rotation.y = lerp_angle(visual.rotation.y, target_angle, 7.5 * delta)

	_animate_gait(delta, Vector2(velocity.x, velocity.z).length(), is_galloping)
	emit_signal("horse_stats_changed", health, stamina, hunger, thirst)


func _physics_process(delta: float) -> void:
	if is_mounted:
		return

	if not is_on_floor():
		velocity.y -= gravity * delta

	stamina = minf(max_stamina, stamina + 14.0 * delta)

	var is_trotting := false
	if is_following:
		var players := get_tree().get_nodes_in_group("ranch_player")
		if players.size() > 0:
			var p := players[0] as Node3D
			var diff := p.global_position - global_position
			diff.y = 0.0
			var dist := diff.length()
			if dist > 3.1:
				var dir := diff.normalized()
				var spd := 9.5 if dist > 10.0 else 5.6
				is_trotting = dist > 10.0
				velocity.x = lerpf(velocity.x, dir.x * spd, 7.0 * delta)
				velocity.z = lerpf(velocity.z, dir.z * spd, 7.0 * delta)
				visual.rotation.y = lerp_angle(visual.rotation.y, atan2(dir.x, dir.z), 6.5 * delta)
			else:
				velocity.x = lerpf(velocity.x, 0.0, 9.0 * delta)
				velocity.z = lerpf(velocity.z, 0.0, 9.0 * delta)
	else:
		velocity.x = lerpf(velocity.x, 0.0, 9.0 * delta)
		velocity.z = lerpf(velocity.z, 0.0, 9.0 * delta)

	move_and_slide()
	_animate_gait(delta, Vector2(velocity.x, velocity.z).length(), is_trotting)
	emit_signal("horse_stats_changed", health, stamina, hunger, thirst)


func _animate_gait(delta: float, horiz_speed: float, is_gallop: bool) -> void:
	if not is_on_floor():
		fl_leg.rotation.x = lerpf(fl_leg.rotation.x, -0.78, 12.0 * delta)
		fr_leg.rotation.x = lerpf(fr_leg.rotation.x, -0.72, 12.0 * delta)
		bl_leg.rotation.x = lerpf(bl_leg.rotation.x, 0.72, 12.0 * delta)
		br_leg.rotation.x = lerpf(br_leg.rotation.x, 0.78, 12.0 * delta)
		return

	if horiz_speed > 0.4:
		var freq := 15.0 if is_gallop else 8.5
		var amp := 0.72 if is_gallop else 0.45
		_gait_cycle += delta * freq
		if is_gallop:
			fl_leg.rotation.x = sin(_gait_cycle) * amp
			fr_leg.rotation.x = sin(_gait_cycle + 0.35) * amp
			bl_leg.rotation.x = sin(_gait_cycle + 2.1) * amp
			br_leg.rotation.x = sin(_gait_cycle + 2.45) * amp
			body_group.position.y = absf(sin(_gait_cycle)) * 0.11
		else:
			var s := sin(_gait_cycle) * amp
			fl_leg.rotation.x = s
			br_leg.rotation.x = s
			fr_leg.rotation.x = -s
			bl_leg.rotation.x = -s
			body_group.position.y = absf(cos(_gait_cycle)) * 0.045
	else:
		for leg in [fl_leg, fr_leg, bl_leg, br_leg]:
			leg.rotation.x = lerpf(leg.rotation.x, 0.0, 10.0 * delta)
		body_group.position.y = lerpf(body_group.position.y, 0.0, 8.0 * delta)
		_gait_cycle += delta * 2.0
		head_pivot.rotation.x = sin(_gait_cycle * 0.55) * 0.12
		tail_pivot.rotation.z = sin(_gait_cycle * 1.55) * 0.22


func _build_procedural_horse_mesh() -> void:
	var coat := _mat(Color("#9e5026"), 0.76)
	var mane := _mat(Color("#2b1b12"), 0.9)
	var saddle := _mat(Color("#63371a"), 0.52)

	_add_box(body_group, Vector3(0.68, 0.72, 1.58), Vector3(0, 1.14, 0), coat)
	_add_box(body_group, Vector3(0.74, 0.14, 0.68), Vector3(0, 1.52, -0.05), saddle)
	_add_box(head_pivot, Vector3(0.32, 0.75, 0.36), Vector3(0, 0.32, 0.16), coat)
	_add_box(head_pivot, Vector3(0.3, 0.32, 0.58), Vector3(0, 0.6, 0.42), coat)
	_add_box(tail_pivot, Vector3(0.14, 0.72, 0.14), Vector3(0, -0.32, -0.06), mane)
	for leg in [fl_leg, fr_leg, bl_leg, br_leg]:
		_add_box(leg, Vector3(0.16, 0.82, 0.16), Vector3(0, -0.41, 0), coat)


func _add_box(parent: Node3D, size: Vector3, offset: Vector3, mat: Material) -> void:
	var mi := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = size
	mi.mesh = box
	mi.position = offset
	mi.material_override = mat
	parent.add_child(mi)


func _mat(col: Color, rough: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = col
	m.roughness = rough
	return m
