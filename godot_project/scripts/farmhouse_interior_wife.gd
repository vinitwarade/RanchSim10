extends Node3D
class_name FarmhouseInteriorAndWife
## Stage 8: Farmhouse Interior, Hinged Door, Wife Companion ("Claire"),
## Realistic Character/Horse Rig Hooks, and Persistent ConfigFile Save/Load.

signal dialogue_opened(payload: Dictionary)
signal dialogue_closed
signal house_state_changed(is_indoors: bool)

enum WifeActivity { COOKING, CLEANING, RELAXING, SUPPER, RESTING }

const INTERIOR_BOUNDS := Rect2(Vector2(-5.9, -4.4), Vector2(11.8, 8.8))
const SAVE_PATH := "user://ranch_save.cfg"

@export var door_pivot_path: NodePath
@export var interior_root_path: NodePath
@export var wife_body_path: NodePath
@export var player_path: NodePath

var is_indoors := false
var door_swing_timer := 0.0

# Claire relationship & conversation memory
var wife_name := "Claire"
var affection := 58
var conversations_count := 0
var greeted_today := false
var fed_meal_today := false
var topics_discussed: PackedStringArray = []
var gifts_given := 0
var current_activity := WifeActivity.COOKING

@onready var door_pivot: Node3D = get_node_or_null(door_pivot_path)
@onready var interior_root: Node3D = get_node_or_null(interior_root_path)
@onready var wife_body: CharacterBody3D = get_node_or_null(wife_body_path)
@onready var player: CharacterBody3D = get_node_or_null(player_path)


func _ready() -> void:
	if interior_root:
		interior_root.visible = false
	load_ranch_save()


func _process(delta: float) -> void:
	if door_swing_timer > 0.0:
		door_swing_timer = maxf(0.0, door_swing_timer - delta)
		var open_rad := sin((door_swing_timer / 1.25) * PI) * 1.45
		if door_pivot:
			door_pivot.rotation.y = -open_rad
	elif door_pivot:
		door_pivot.rotation.y = 0.0


func update_wife_routine(time_hours: float, delta: float) -> void:
	if not wife_body:
		return

	var target_pos := Vector3.ZERO
	var target_yaw := 0.0

	if time_hours >= 6.0 and time_hours < 10.5:
		current_activity = WifeActivity.COOKING
		target_pos = Vector3(4.35, 0.0, -3.15)
		target_yaw = PI
	elif time_hours >= 10.5 and time_hours < 14.5:
		current_activity = WifeActivity.CLEANING
		target_pos = Vector3(-2.65, 0.0, 2.75)
		target_yaw = -0.9
	elif time_hours >= 14.5 and time_hours < 17.5:
		current_activity = WifeActivity.RELAXING
		target_pos = Vector3(-3.25, 0.0, 3.0)
		target_yaw = -PI * 0.45
	elif time_hours >= 17.5 and time_hours < 20.5:
		current_activity = WifeActivity.SUPPER
		target_pos = Vector3(4.8, 0.0, -2.1)
		target_yaw = PI * 0.5
	else:
		current_activity = WifeActivity.RESTING
		target_pos = Vector3(-3.2, 0.0, -2.75)
		target_yaw = -PI * 0.5

	var dist_to_player := INF
	if is_indoors and player:
		dist_to_player = wife_body.global_position.distance_to(player.global_position)

	if dist_to_player < 3.1 and player:
		# Turn warmly toward the player for conversation
		var dir := (player.global_position - wife_body.global_position)
		wife_body.rotation.y = lerp_angle(wife_body.rotation.y, atan2(dir.x, dir.z), 7.0 * delta)
	else:
		var local_target := interior_root.to_global(target_pos) if interior_root else target_pos
		var to_target := local_target - wife_body.global_position
		to_target.y = 0.0
		if to_target.length() > 0.14:
			wife_body.velocity = to_target.normalized() * 1.35
			wife_body.move_and_slide()
			wife_body.rotation.y = lerp_angle(
				wife_body.rotation.y,
				atan2(to_target.x, to_target.z),
				7.0 * delta
			)
		else:
			wife_body.rotation.y = lerp_angle(wife_body.rotation.y, target_yaw, 5.0 * delta)


func enter_farmhouse() -> void:
	if is_indoors:
		return
	door_swing_timer = 1.25
	is_indoors = true
	if interior_root:
		interior_root.visible = true
	if player and interior_root:
		player.global_position = interior_root.to_global(Vector3(0.0, 0.0, 3.45))
		player.rotation.y = PI
	house_state_changed.emit(true)


func exit_farmhouse(porch_spawn: Vector3) -> void:
	if not is_indoors:
		return
	door_swing_timer = 1.25
	is_indoors = false
	if interior_root:
		interior_root.visible = false
	if player:
		player.global_position = porch_spawn
		player.rotation.y = 0.0
	dialogue_closed.emit()
	house_state_changed.emit(false)


func open_wife_dialogue(weather_name: String, day_count: int) -> void:
	conversations_count += 1
	var greeting := ""
	if not greeted_today:
		greeting = "Welcome home on Day %d! With this %s outside, it's good to see you inside." % [day_count, weather_name]
		greeted_today = true
	else:
		greeting = "Taking a breather inside? I'm always happy to chat or share a warm meal."

	dialogue_opened.emit({
		"speaker": wife_name,
		"affection": affection,
		"tier": get_relationship_tier(),
		"text": greeting,
		"choices": [
			{"id": "ask_day", "label": "Ask how her day is going"},
			{"id": "share_ranch", "label": "Share ranch updates"},
			{"id": "dance", "label": "Dance together by the fireplace"},
			{"id": "kiss", "label": "Give Claire a tender kiss"},
			{"id": "share_meal", "label": "Share a warm meal", "disabled": fed_meal_today},
			{"id": "sleep_together", "label": "Rest together in bed until morning"},
			{"id": "goodbye", "label": "Head back outside"},
		],
	})


func select_dialogue_choice(choice_id: String) -> Dictionary:
	if choice_id == "goodbye":
		dialogue_closed.emit()
		return {"closed": true}

	var delta_affection := 3
	var reply := ""
	if choice_id == "ask_day":
		if not topics_discussed.has("daily_routine"):
			topics_discussed.append("daily_routine")
		reply = "I've been keeping the hearth warm and tidying up Grandpa's living room."
	elif choice_id == "share_ranch":
		delta_affection = 4
		if not topics_discussed.has("ranch_updates"):
			topics_discussed.append("ranch_updates")
		reply = "Every new crop and animal makes this homestead feel truly alive!"
	elif choice_id == "share_meal" and not fed_meal_today:
		fed_meal_today = true
		delta_affection = 6
		reply = "Pull up a chair at the dining table—fresh soup and sourdough are ready!"

	affection = mini(100, affection + delta_affection)
	save_ranch_save()
	return {
		"closed": false,
		"affection": affection,
		"tier": get_relationship_tier(),
		"reply": reply,
		"meal_restored": choice_id == "share_meal",
	}


func get_relationship_tier() -> String:
	if affection >= 85:
		return "Deeply Devoted"
	if affection >= 65:
		return "Close Partners"
	return "Warm Spouse"


func save_ranch_save() -> void:
	var cfg := ConfigFile.new()
	cfg.set_value("wife", "affection", affection)
	cfg.set_value("wife", "conversations_count", conversations_count)
	cfg.set_value("wife", "greeted_today", greeted_today)
	cfg.set_value("wife", "fed_meal_today", fed_meal_today)
	cfg.set_value("wife", "topics_discussed", topics_discussed)
	cfg.set_value("wife", "gifts_given", gifts_given)
	cfg.save(SAVE_PATH)


func load_ranch_save() -> void:
	var cfg := ConfigFile.new()
	if cfg.load(SAVE_PATH) != OK:
		return
	affection = int(cfg.get_value("wife", "affection", 58))
	conversations_count = int(cfg.get_value("wife", "conversations_count", 0))
	greeted_today = bool(cfg.get_value("wife", "greeted_today", false))
	fed_meal_today = bool(cfg.get_value("wife", "fed_meal_today", false))
	topics_discussed = PackedStringArray(cfg.get_value("wife", "topics_discussed", []))
	gifts_given = int(cfg.get_value("wife", "gifts_given", 0))
