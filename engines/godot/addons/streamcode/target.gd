class_name StreamCodeTarget
extends Node
## Drop under a Node2D, Node3D or Control to mark that parent in the Stream
## Code preview every frame. Name it in the inspector, e.g. "player".

## Mark name. Empty uses the parent's node name.
@export var mark_name := ""
@export_enum("ellipse", "outline", "box") var shape := "ellipse"

var _bridge = null
var _id := ""


func _ready() -> void:
	_bridge = get_node_or_null("/root/StreamCode")
	set_process(_bridge != null and OS.has_feature("web"))
	# Run after the parent and its siblings have moved this frame.
	process_priority = 1000


func _process(_delta: float) -> void:
	var id: String = _bridge.clean_name(mark_name if mark_name else String(get_parent().name))
	if id != _id:
		_bridge.unmark(_id)
		_id = id
	_bridge.mark(_id, get_parent(), shape)


func _exit_tree() -> void:
	if _bridge and _id:
		_bridge.unmark(_id)
		_id = ""
