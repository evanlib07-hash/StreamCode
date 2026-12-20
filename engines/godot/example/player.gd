extends Node2D
## Arrow keys move the player. In demo mode it drifts in a loop instead.

const SPEED := 220.0

var _time := 0.0


func _ready() -> void:
	StreamCode.demo_requested.connect(func(): _time = 0.0)


func _process(delta: float) -> void:
	var direction := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	if StreamCode.demo:
		_time += delta
		direction = Vector2(cos(_time), sin(_time * 1.3))
	var area := get_viewport_rect().size
	position = (position + direction * SPEED * delta).clamp(Vector2(16, 16), area - Vector2(16, 16))
