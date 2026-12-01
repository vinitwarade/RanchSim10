extends CanvasLayer
class_name PlatformHUD

## Stage 1 Responsive HUD & Platform-Aware Controls
## Automatically switches between PC prompts and Android touch controls.

@export var player_path: NodePath

var _player: RanchPlayer
var _is_mobile: bool = false
var _joy_touch_id: int = -1
var _look_touch_id: int = -1
var _joy_center: Vector2 = Vector2.ZERO
var _joy_radius: float = 58.0

var _stamina_bar: ProgressBar
var _prompt_label: Label
var _message_label: Label
var _cam_btn: Button
var _mobile_group: Control
var _pc_hint: Label
var _joy_knob: ColorRect


func _ready() -> void:
	_is_mobile = OS.has_feature("mobile") or DisplayServer.is_touchscreen_available()
	if player_path:
		_player = get_node_or_null(player_path) as RanchPlayer
	_build_ui()
	if _player:
		_player.stamina_changed.connect(_on_stamina_changed)
		_player.camera_mode_changed.connect(_on_camera_mode_changed)
		_player.interaction_prompt_changed.connect(_on_prompt_changed)
		_player.interacted_with.connect(_on_interacted)


func _build_ui() -> void:
	# Top-left status panel
	var top_panel := PanelContainer.new()
	top_panel.position = Vector2(20, 20)
	add_child(top_panel)

	var vbox := VBoxContainer.new()
	top_panel.add_child(vbox)

	var title := Label.new()
	title.text = "Ranch Life Simulator · Stage 1"
	vbox.add_child(title)

	_stamina_bar = ProgressBar.new()
	_stamina_bar.custom_minimum_size = Vector2(210, 18)
	_stamina_bar.max_value = 100.0
	_stamina_bar.value = 100.0
	vbox.add_child(_stamina_bar)

	# Camera switch button (top-right)
	_cam_btn = Button.new()
	_cam_btn.text = "Camera: 3rd Person (V)"
	_cam_btn.anchor_left = 1.0
	_cam_btn.anchor_right = 1.0
	_cam_btn.offset_left = -210
	_cam_btn.offset_right = -20
	_cam_btn.offset_top = 20
	_cam_btn.offset_bottom = 58
	_cam_btn.pressed.connect(func(): if _player: _player.toggle_camera_mode())
	add_child(_cam_btn)

	# Interaction prompt (bottom center)
	_prompt_label = Label.new()
	_prompt_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_prompt_label.anchor_left = 0.5
	_prompt_label.anchor_right = 0.5
	_prompt_label.anchor_top = 1.0
	_prompt_label.anchor_bottom = 1.0
	_prompt_label.offset_left = -200
	_prompt_label.offset_right = 200
	_prompt_label.offset_top = -120
	_prompt_label.offset_bottom = -88
	_prompt_label.visible = false
	add_child(_prompt_label)

	# Interaction story toast
	_message_label = Label.new()
	_message_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_message_label.anchor_left = 0.5
	_message_label.anchor_right = 0.5
	_message_label.offset_left = -260
	_message_label.offset_right = 260
	_message_label.offset_top = 80
	_message_label.offset_bottom = 130
	_message_label.visible = false
	add_child(_message_label)

	# PC controls hint
	_pc_hint = Label.new()
	_pc_hint.text = "WASD Move · Shift Sprint · Space Jump · Mouse Look · V Camera · E Interact · Esc Cursor"
	_pc_hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_pc_hint.anchor_left = 0.5
	_pc_hint.anchor_right = 0.5
	_pc_hint.anchor_top = 1.0
	_pc_hint.anchor_bottom = 1.0
	_pc_hint.offset_left = -360
	_pc_hint.offset_right = 360
	_pc_hint.offset_top = -40
	_pc_hint.offset_bottom = -14
	_pc_hint.visible = not _is_mobile
	add_child(_pc_hint)

	# Mobile virtual controls
	_mobile_group = Control.new()
	_mobile_group.set_anchors_preset(Control.PRESET_FULL_RECT)
	_mobile_group.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_mobile_group.visible = _is_mobile
	add_child(_mobile_group)

	var joy_base := ColorRect.new()
	joy_base.color = Color(0.1, 0.12, 0.1, 0.45)
	joy_base.size = Vector2(130, 130)
	joy_base.anchor_top = 1.0
	joy_base.anchor_bottom = 1.0
	joy_base.offset_left = 36
	joy_base.offset_top = -170
	joy_base.offset_right = 166
	joy_base.offset_bottom = -40
	_mobile_group.add_child(joy_base)

	_joy_knob = ColorRect.new()
	_joy_knob.color = Color(0.95, 0.85, 0.55, 0.85)
	_joy_knob.size = Vector2(44, 44)
	_joy_knob.position = Vector2(43, 43)
	joy_base.add_child(_joy_knob)

	var jump_btn := _make_touch_btn("JUMP", Vector2(-120, -110), func(): if _player: _player.trigger_jump())
	var sprint_btn := _make_touch_btn("RUN", Vector2(-210, -110), func():
		if _player:
			_player.mobile_sprint_active = not _player.mobile_sprint_active
	)
	var interact_btn := _make_touch_btn("USE", Vector2(-120, -195), func(): if _player: _player.trigger_interact())
	_mobile_group.add_child(jump_btn)
	_mobile_group.add_child(sprint_btn)
	_mobile_group.add_child(interact_btn)


func _make_touch_btn(label: String, offset: Vector2, on_press: Callable) -> Button:
	var b := Button.new()
	b.text = label
	b.anchor_left = 1.0
	b.anchor_right = 1.0
	b.anchor_top = 1.0
	b.anchor_bottom = 1.0
	b.offset_left = offset.x
	b.offset_top = offset.y
	b.offset_right = offset.x + 76
	b.offset_bottom = offset.y + 68
	b.pressed.connect(on_press)
	return b


func _input(event: InputEvent) -> void:
	if not _is_mobile or not _player:
		return
	var half_w := get_viewport().get_visible_rect().size.x * 0.5
	if event is InputEventScreenTouch:
		if event.pressed:
			if event.position.x < half_w and _joy_touch_id == -1:
				_joy_touch_id = event.index
				_joy_center = event.position
			elif event.position.x >= half_w and _look_touch_id == -1:
				_look_touch_id = event.index
		else:
			if event.index == _joy_touch_id:
				_joy_touch_id = -1
				_player.mobile_move_vector = Vector2.ZERO
				_joy_knob.position = Vector2(43, 43)
			elif event.index == _look_touch_id:
				_look_touch_id = -1
	elif event is InputEventScreenDrag:
		if event.index == _joy_touch_id:
			var diff := (event.position - _joy_center).limit_length(_joy_radius)
			_player.mobile_move_vector = Vector2(diff.x / _joy_radius, -diff.y / _joy_radius)
			_joy_knob.position = Vector2(43, 43) + diff * 0.65
		elif event.index == _look_touch_id:
			_player.rotate_camera(-event.relative.x * _player.touch_sensitivity, -event.relative.y * _player.touch_sensitivity)


func _on_stamina_changed(cur: float, maximum: float) -> void:
	_stamina_bar.max_value = maximum
	_stamina_bar.value = cur


func _on_camera_mode_changed(is_fp: bool) -> void:
	_cam_btn.text = "Camera: 1st Person (V)" if is_fp else "Camera: 3rd Person (V)"


func _on_prompt_changed(txt: String) -> void:
	_prompt_label.visible = not txt.is_empty()
	_prompt_label.text = ("[Tap USE] " if _is_mobile else "[Press E] ") + txt


func _on_interacted(title: String, msg: String) -> void:
	_message_label.text = "%s: %s" % [title, msg]
	_message_label.visible = true
	await get_tree().create_timer(4.0).timeout
	_message_label.visible = false
