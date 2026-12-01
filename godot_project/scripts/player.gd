extends CharacterBody3D
class_name RanchPlayer

## Stage 1 Male Rancher Character Controller
## Supports PC (WASD + Mouse + Shift + Space + V + E) and Mobile (Virtual Joystick + Touch Look).

signal stamina_changed(current: float, maximum: float)
signal camera_mode_changed(is_first_person: bool)
signal interaction_prompt_changed(prompt_text: String)
signal interacted_with(target_name: String, message: String)

@export_group("Movement")
@export var walk_speed: float = 5.2
@export var sprint_speed: float = 8.8
@export var jump_velocity: float = 6.2
@export var acceleration: float = 12.0
@export var rotation_speed: float = 10.0

@export_group("Stamina")
@export var max_stamina: float = 100.0
@export var sprint_drain_per_sec: float = 18.0
@export var stamina_regen_per_sec: float = 14.0

@export_group("Camera")
@export var mouse_sensitivity: float = 0.0025
@export var touch_sensitivity: float = 0.0045
@export var min_pitch_deg: float = -65.0
@export var max_pitch_deg: float = 55.0

var stamina: float = 100.0
var is_first_person: bool = false
var is_mobile_mode: bool = false
var mobile_move_vector: Vector2 = Vector2.ZERO
var mobile_sprint_active: bool = false
var _walk_cycle: float = 0.0
var _nearby_interactable: Node3D = null
var mounted_horse: RanchHorse = null
var active_vehicle: RanchVehicle = null

@onready var visual_root: Node3D = $VisualRoot
@onready var head_pivot: Node3D = $VisualRoot/Torso/HeadPivot
@onready var left_arm: Node3D = $VisualRoot/Torso/LeftArmPivot
@onready var right_arm: Node3D = $VisualRoot/Torso/RightArmPivot
@onready var left_leg: Node3D = $VisualRoot/LeftLegPivot
@onready var right_leg: Node3D = $VisualRoot/RightLegPivot

@onready var camera_yaw_pivot: Node3D = $CameraYawPivot
@onready var spring_arm: SpringArm3D = $CameraYawPivot/SpringArm3D
@onready var third_person_cam: Camera3D = $CameraYawPivot/SpringArm3D/ThirdPersonCam
@onready var first_person_cam: Camera3D = $CameraYawPivot/FirstPersonCam
@onready var interact_ray_area: Area3D = $InteractArea

var gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity")


func _ready() -> void:
	add_to_group("ranch_player")
	is_mobile_mode = OS.has_feature("mobile") or DisplayServer.is_touchscreen_available()
	_build_procedural_rancher_mesh()
	_apply_camera_mode()
	if not is_mobile_mode:
		Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED)


func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and Input.get_mouse_mode() == Input.MOUSE_MODE_CAPTURED:
		rotate_camera(-event.relative.x * mouse_sensitivity, -event.relative.y * mouse_sensitivity)
	elif event is InputEventMouseButton and not is_mobile_mode:
		if event.pressed and event.button_index == MOUSE_BUTTON_LEFT:
			if Input.get_mouse_mode() != Input.MOUSE_MODE_CAPTURED:
				Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED)
	elif event.is_action_pressed("ui_cancel"):
		if Input.get_mouse_mode() == Input.MOUSE_MODE_CAPTURED:
			Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
		else:
			Input.set_mouse_mode(Input.MOUSE_MODE_CAPTURED)
	elif event.is_action_pressed("toggle_camera"):
		toggle_camera_mode()
	elif event.is_action_pressed("interact"):
		trigger_interact()
	elif event is InputEventKey and event.pressed and not event.echo:
		if event.keycode == KEY_F:
			var horses := get_tree().get_nodes_in_group("ranch_horse")
			if horses.size() > 0 and horses[0] is RanchHorse:
				(horses[0] as RanchHorse).toggle_follow()
		elif event.keycode == KEY_G:
			var horses := get_tree().get_nodes_in_group("ranch_horse")
			if horses.size() > 0 and horses[0] is RanchHorse:
				(horses[0] as RanchHorse).feed()
		elif event.keycode == KEY_R:
			var horses := get_tree().get_nodes_in_group("ranch_horse")
			if horses.size() > 0 and horses[0] is RanchHorse:
				(horses[0] as RanchHorse).water()
		elif event.keycode == KEY_T and active_vehicle:
			var msg := active_vehicle.toggle_trailer_hitch()
			emit_signal("interacted_with", active_vehicle.vehicle_name, msg)


func rotate_camera(delta_yaw: float, delta_pitch: float) -> void:
	camera_yaw_pivot.rotate_y(delta_yaw)
	var current_pitch := spring_arm.rotation.x
	var new_pitch := clampf(
		current_pitch + delta_pitch,
		deg_to_rad(min_pitch_deg),
		deg_to_rad(max_pitch_deg)
	)
	spring_arm.rotation.x = new_pitch
	first_person_cam.rotation.x = new_pitch


func toggle_camera_mode() -> void:
	is_first_person = not is_first_person
	_apply_camera_mode()
	emit_signal("camera_mode_changed", is_first_person)


func _apply_camera_mode() -> void:
	third_person_cam.current = not is_first_person
	first_person_cam.current = is_first_person
	if visual_root:
		visual_root.visible = not is_first_person


func trigger_jump() -> void:
	if mounted_horse:
		return
	if is_on_floor():
		velocity.y = jump_velocity


func trigger_interact() -> void:
	if active_vehicle:
		var exit_pos := active_vehicle.exit_driver()
		active_vehicle = null
		$CollisionShape3D.disabled = false
		global_position = exit_pos
		spring_arm.spring_length = 5.5
		emit_signal("interaction_prompt_changed", "")
		return

	if mounted_horse:
		var dismount_pos := mounted_horse.dismount_rider()
		mounted_horse = null
		$CollisionShape3D.disabled = false
		global_position = dismount_pos
		spring_arm.spring_length = 5.5
		left_leg.rotation = Vector3.ZERO
		right_leg.rotation = Vector3.ZERO
		emit_signal("interaction_prompt_changed", "")
		return

	if _nearby_interactable is RanchVehicle:
		var veh := _nearby_interactable as RanchVehicle
		if veh.vehicle_kind != "trailer":
			active_vehicle = veh
			active_vehicle.enter_driver(self)
			$CollisionShape3D.disabled = true
			spring_arm.spring_length = 7.8
			emit_signal("interacted_with", veh.vehicle_name, "WASD to drive, Shift to boost, T to hitch trailer, E to exit.")
			return

	if _nearby_interactable is RanchHorse:
		mounted_horse = _nearby_interactable as RanchHorse
		mounted_horse.mount_rider(self)
		$CollisionShape3D.disabled = true
		spring_arm.spring_length = 7.2
		left_leg.rotation = Vector3(-0.55, 0, 0.34)
		right_leg.rotation = Vector3(-0.55, 0, -0.34)
		emit_signal("interacted_with", "Chestnut", "Mounted! Shift to gallop, Space to jump, E to dismount.")
		return

	if _nearby_interactable and (_nearby_interactable.has_meta("stage4_animal_id") or _nearby_interactable.has_meta("stage4_plot_idx")):
		var managers := get_tree().get_nodes_in_group("ranch_stage4")
		if managers.size() > 0 and managers[0] is RanchLivestockAndFarming:
			var mgr := managers[0] as RanchLivestockAndFarming
			if mgr.interact_with_body(_nearby_interactable):
				emit_signal("interacted_with", str(_nearby_interactable.get_meta("ranch_title", "Ranch")), "Action completed!")
			return

	if _nearby_interactable and _nearby_interactable.has_meta("ranch_message"):
		var title := str(_nearby_interactable.get_meta("ranch_title", "Ranch Object"))
		var msg := str(_nearby_interactable.get_meta("ranch_message", ""))
		emit_signal("interacted_with", title, msg)


func _physics_process(delta: float) -> void:
	var input_vec := Vector2.ZERO
	if mobile_move_vector.length() > 0.05:
		input_vec = mobile_move_vector
	else:
		input_vec = Input.get_vector("move_left", "move_right", "move_forward", "move_backward")

	var cam_basis := camera_yaw_pivot.global_transform.basis
	var forward := -cam_basis.z
	forward.y = 0.0
	forward = forward.normalized()
	var right := cam_basis.x
	right.y = 0.0
	right = right.normalized()

	var move_dir := (right * input_vec.x + forward * (-input_vec.y if mobile_move_vector.length() > 0.05 else -input_vec.y)).normalized()
	if mobile_move_vector.length() <= 0.05:
		move_dir = (right * input_vec.x - forward * input_vec.y).normalized()

	var wants_sprint := Input.is_action_pressed("sprint") or mobile_sprint_active

	if active_vehicle:
		var throttle := -input_vec.y
		var steer := input_vec.x
		active_vehicle.apply_drive_input(throttle, steer, wants_sprint, delta)
		global_position = active_vehicle.global_position
		emit_signal("interaction_prompt_changed", "Exit " + active_vehicle.vehicle_name)
		return

	if mounted_horse:
		var wants_jump := Input.is_action_just_pressed("jump")
		mounted_horse.apply_rider_input(move_dir, wants_sprint, wants_jump, delta)
		global_position = mounted_horse.saddle_seat.global_position - Vector3(0, 0.58, 0)
		visual_root.rotation.y = mounted_horse.visual.rotation.y
		emit_signal("interaction_prompt_changed", "Dismount Chestnut")
		return

	if not is_on_floor():
		velocity.y -= gravity * delta

	if Input.is_action_just_pressed("jump"):
		trigger_jump()

	var is_moving := move_dir.length() > 0.1
	var is_sprinting := wants_sprint and is_moving and stamina > 2.0

	if is_sprinting:
		stamina = maxf(0.0, stamina - sprint_drain_per_sec * delta)
	else:
		stamina = minf(max_stamina, stamina + stamina_regen_per_sec * delta)
	emit_signal("stamina_changed", stamina, max_stamina)

	var target_speed := sprint_speed if is_sprinting else walk_speed
	var target_vel := move_dir * target_speed

	velocity.x = lerpf(velocity.x, target_vel.x, acceleration * delta)
	velocity.z = lerpf(velocity.z, target_vel.z, acceleration * delta)

	move_and_slide()

	if is_moving and not is_first_person:
		var target_angle := atan2(move_dir.x, move_dir.z)
		visual_root.rotation.y = lerp_angle(visual_root.rotation.y, target_angle, rotation_speed * delta)
	elif is_first_person:
		visual_root.rotation.y = camera_yaw_pivot.rotation.y

	_animate_character(delta, Vector2(velocity.x, velocity.z).length(), is_sprinting)
	_scan_nearby_interactables()


func _animate_character(delta: float, horizontal_speed: float, is_sprinting: bool) -> void:
	if not is_on_floor():
		left_leg.rotation.x = lerpf(left_leg.rotation.x, 0.45, 10.0 * delta)
		right_leg.rotation.x = lerpf(right_leg.rotation.x, -0.35, 10.0 * delta)
		left_arm.rotation.x = lerpf(left_arm.rotation.x, -0.75, 10.0 * delta)
		right_arm.rotation.x = lerpf(right_arm.rotation.x, -0.75, 10.0 * delta)
		return

	if horizontal_speed > 0.35:
		var freq := 12.0 if is_sprinting else 8.0
		var amp := 0.65 if is_sprinting else 0.42
		_walk_cycle += delta * freq
		var swing := sin(_walk_cycle) * amp
		left_leg.rotation.x = swing
		right_leg.rotation.x = -swing
		left_arm.rotation.x = -swing * 0.85
		right_arm.rotation.x = swing * 0.85
		visual_root.position.y = absf(cos(_walk_cycle)) * 0.05
	else:
		_walk_cycle += delta * 2.0
		left_leg.rotation.x = lerpf(left_leg.rotation.x, 0.0, 10.0 * delta)
		right_leg.rotation.x = lerpf(right_leg.rotation.x, 0.0, 10.0 * delta)
		left_arm.rotation.x = lerpf(left_arm.rotation.x, sin(_walk_cycle) * 0.04, 8.0 * delta)
		right_arm.rotation.x = lerpf(right_arm.rotation.x, -sin(_walk_cycle) * 0.04, 8.0 * delta)
		visual_root.position.y = lerpf(visual_root.position.y, 0.0, 8.0 * delta)


func _scan_nearby_interactables() -> void:
	if not interact_ray_area:
		return
	var bodies := interact_ray_area.get_overlapping_bodies()
	var closest: Node3D = null
	var min_dist := 999.0
	for b in bodies:
		if b is Node3D and b.has_meta("ranch_title"):
			var d := global_position.distance_to(b.global_position)
			if d < min_dist:
				min_dist = d
				closest = b
	if closest != _nearby_interactable:
		_nearby_interactable = closest
		if closest:
			emit_signal("interaction_prompt_changed", "Inspect " + str(closest.get_meta("ranch_title")))
		else:
			emit_signal("interaction_prompt_changed", "")


func _build_procedural_rancher_mesh() -> void:
	var shirt_mat := _mat(Color("#c84b31"), 0.75)
	var denim_mat := _mat(Color("#2d4a6e"), 0.82)
	var skin_mat := _mat(Color("#e8b896"), 0.7)
	var hat_mat := _mat(Color("#7a4f2b"), 0.85)
	var boot_mat := _mat(Color("#3a2618"), 0.65)

	# Torso (flannel shirt)
	var torso_mesh := MeshInstance3D.new()
	var torso_box := BoxMesh.new()
	torso_box.size = Vector3(0.46, 0.56, 0.26)
	torso_mesh.mesh = torso_box
	torso_mesh.material_override = shirt_mat
	torso_mesh.position = Vector3(0, 0.0, 0)
	$VisualRoot/Torso.add_child(torso_mesh)

	# Head + Rancher Hat
	var head_mesh := MeshInstance3D.new()
	var head_box := BoxMesh.new()
	head_box.size = Vector3(0.32, 0.32, 0.32)
	head_mesh.mesh = head_box
	head_mesh.material_override = skin_mat
	head_mesh.position = Vector3(0, 0.18, 0)
	head_pivot.add_child(head_mesh)

	var hat_brim := MeshInstance3D.new()
	var brim_cyl := CylinderMesh.new()
	brim_cyl.top_radius = 0.34
	brim_cyl.bottom_radius = 0.36
	brim_cyl.height = 0.04
	hat_brim.mesh = brim_cyl
	hat_brim.material_override = hat_mat
	hat_brim.position = Vector3(0, 0.35, 0)
	head_pivot.add_child(hat_brim)

	var hat_crown := MeshInstance3D.new()
	var crown_cyl := CylinderMesh.new()
	crown_cyl.top_radius = 0.16
	crown_cyl.bottom_radius = 0.19
	crown_cyl.height = 0.16
	hat_crown.mesh = crown_cyl
	hat_crown.material_override = hat_mat
	hat_crown.position = Vector3(0, 0.44, 0)
	head_pivot.add_child(hat_crown)

	# Arms
	for arm_pivot in [left_arm, right_arm]:
		var arm_mesh := MeshInstance3D.new()
		var arm_box := BoxMesh.new()
		arm_box.size = Vector3(0.14, 0.48, 0.14)
		arm_mesh.mesh = arm_box
		arm_mesh.material_override = shirt_mat
		arm_mesh.position = Vector3(0, -0.22, 0)
		arm_pivot.add_child(arm_mesh)

	# Legs + Boots
	for leg_pivot in [left_leg, right_leg]:
		var leg_mesh := MeshInstance3D.new()
		var leg_box := BoxMesh.new()
		leg_box.size = Vector3(0.17, 0.46, 0.18)
		leg_mesh.mesh = leg_box
		leg_mesh.material_override = denim_mat
		leg_mesh.position = Vector3(0, -0.23, 0)
		leg_pivot.add_child(leg_mesh)

		var boot_mesh := MeshInstance3D.new()
		var boot_box := BoxMesh.new()
		boot_box.size = Vector3(0.18, 0.14, 0.24)
		boot_mesh.mesh = boot_box
		boot_mesh.material_override = boot_mat
		boot_mesh.position = Vector3(0, -0.50, 0.03)
		leg_pivot.add_child(boot_mesh)


func _mat(col: Color, rough: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = col
	m.roughness = rough
	return m
