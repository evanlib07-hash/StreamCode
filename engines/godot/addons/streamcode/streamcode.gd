extends Node
## Stream Code bridge, registered as the StreamCode autoload by plugin.gd.
## In a web export it marks named objects for the preview, relays demo mode and
## forwards errors to the page. Everything is a no-op on desktop and in the editor.

## Studio asked for an attract loop (?demo=1 or window.streamcodeDemo()).
signal demo_requested
## Demo mode ended: Studio stopped it or the player pressed something.
signal demo_stopped
## `visible` or `pixel_ratio` changed. Pause expensive work while hidden.
signal viewport_changed

## Kept identical to glue.js and shell.html by tests/godot.test.mjs.
const GLUE := """
// Stream Code page glue for Godot web exports. shell.html inlines this file and
// streamcode.gd evaluates the same text when a project keeps Godot's default
// shell. tests/godot.test.mjs keeps all three copies identical. No backslashes.
;(()=>{
 if(window.streamcodeGodot)return
 // WebGL frames must survive compositing so preview screenshots are not black.
 const context=HTMLCanvasElement.prototype.getContext
 HTMLCanvasElement.prototype.getContext=function(type,options){
  if(/^(webgl2?|experimental-webgl)$/.test(type))options={...options,preserveDrawingBuffer:true}
  return context.call(this,type,options)
 }
 let pending
 function flush(){
  const error=pending
  pending=null
  if(error)sc.error(error.message,error.source,error.line)
 }
 const sc=window.streamcodeGodot={
  demo:new URL(location.href).searchParams.get('demo')==='1',
  start:null,stop:null,onviewport:null,
  get visible(){return window.streamcode?.visible!==false},
  get pixelRatio(){return window.streamcode?.pixelRatio||Math.min(devicePixelRatio,2)},
  mark:(name,x,y,w,h,shape)=>!!window.streamcode?.mark(name,{x,y,w,h},null,shape||undefined),
  unmark:name=>!!window.streamcode?.mark(name,null),
  // live.js reports window error events, so errors need no other channel.
  error(message,source,line){
   const at=source?' ('+source+(line>0?':'+line:'')+')':''
   dispatchEvent(new ErrorEvent('error',{message:String(message)+at,lineno:line>0?line:0}))
  },
  // Godot prints an error line, then an indented "at: function (res://file.gd:12)" line.
  printError(...args){
   const text=args.join(' ')
   const at=/^[ ]*at: .*[(](res:[^()]+):([0-9]+)[)][ ]*$/.exec(text)
   if(pending&&at){
    pending.source=at[1]
    pending.line=Number(at[2])
    return
   }
   const error=/^(?:USER |SCRIPT )?ERROR: (.+)$/.exec(text)
   if(!error)return
   flush()
   pending={message:error[1]}
   queueMicrotask(flush)
  }
 }
 // Studio calls this when it wants an attract loop and calls the result on input.
 window.streamcodeDemo=function(){
  sc.demo=true
  sc.start?.()
  return ()=>{
   if(!sc.demo)return
   sc.demo=false
   sc.stop?.()
  }
 }
 addEventListener('streamcode:viewport',()=>sc.onviewport?.())
})()
"""

## False while a clip covers the preview.
var visible := true
## Device pixel ratio times the preview's fit scale.
var pixel_ratio := 1.0
## True while demo mode is running.
var demo := false

var _sc = null
var _callbacks: Array[JavaScriptObject] = []
var _sent := {}
var _valid := RegEx.create_from_string("^[\\w-][\\w.-]{0,63}$")
var _invalid := RegEx.create_from_string("[^\\w.-]")


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	if not OS.has_feature("web"):
		return
	_sc = JavaScriptBridge.get_interface("streamcodeGodot")
	if _sc == null:
		JavaScriptBridge.eval(GLUE, true)
		_sc = JavaScriptBridge.get_interface("streamcodeGodot")
	if _sc == null:
		return
	_sc.start = _callback(_on_start)
	_sc.stop = _callback(_on_stop)
	_sc.onviewport = _callback(_on_viewport)
	_on_viewport([])
	if _sc.demo:
		_begin.call_deferred()


## Outline `node` as `name` in the preview. Call every frame while it moves, or
## add a StreamCodeTarget child instead. shape: "ellipse", "outline" or "box".
func mark(id: String, node: Node, shape := "ellipse") -> bool:
	if _sc == null or not _valid.search(id):
		return false
	if node == null or not is_instance_valid(node) or not node.is_inside_tree():
		return unmark(id)
	if (node is CanvasItem or node is Node3D) and not node.call("is_visible_in_tree"):
		return unmark(id)
	var r := screen_rect(node)
	if r.size.x < 1 or r.size.y < 1:
		return unmark(id)
	var key := [r.position.round(), r.size.round(), shape]
	if _sent.get(id) == key:
		return true
	if not _sc.mark(id, r.position.x, r.position.y, r.size.x, r.size.y, shape):
		return false
	_sent[id] = key
	return true


## Remove a mark, e.g. when an object is collected or freed.
func unmark(id: String) -> bool:
	if _sc == null or not _sent.has(id):
		return false
	_sent.erase(id)
	return _sc.unmark(id)


## Turn any node name into a valid mark name ("Enemy 2" -> "Enemy-2").
func clean_name(value: String) -> String:
	return _invalid.sub(value, "-", true).lstrip(".").left(64)


## Report an error to Stream Code. shell.html already forwards push_error and
## script errors. Use this for game-level failures or with Godot's default shell.
func report_error(message: String) -> void:
	if _sc != null:
		_sc.error(message, "", 0)


## End demo mode from game code, e.g. when the attract loop reaches a menu.
func stop_demo() -> void:
	_end()


## Bounds of a Control, Node2D or Node3D in window pixels. In a web export these
## are the canvas backing pixels, after stretch mode and content scale.
func screen_rect(node: Node) -> Rect2:
	var screen := node.get_viewport().get_screen_transform()
	if node is Control:
		var control := node as Control
		return _bounds(screen * control.get_global_transform_with_canvas(), Rect2(Vector2.ZERO, control.size))
	if node is Node2D:
		var body := node as Node2D
		var local := _rect_2d(body)
		if not local.has_area():
			local = Rect2(-16, -16, 32, 32)
		return _bounds(screen * body.get_global_transform_with_canvas(), local)
	if node is Node3D:
		return _rect_3d(node as Node3D, screen)
	return Rect2()


func _input(event: InputEvent) -> void:
	if not demo:
		return
	var pressed := event is InputEventKey or event is InputEventMouseButton \
		or event is InputEventScreenTouch or event is InputEventJoypadButton
	if pressed and event.is_pressed():
		_end()


func _callback(method: Callable) -> JavaScriptObject:
	var cb := JavaScriptBridge.create_callback(method)
	_callbacks.append(cb)
	return cb


func _on_start(_args: Array) -> void:
	_begin.call_deferred()


func _on_stop(_args: Array) -> void:
	_end.call_deferred()


func _on_viewport(_args: Array) -> void:
	var next_visible := bool(_sc.visible)
	var next_ratio := float(_sc.pixelRatio)
	if next_visible == visible and is_equal_approx(next_ratio, pixel_ratio):
		return
	visible = next_visible
	pixel_ratio = next_ratio
	viewport_changed.emit()


func _begin() -> void:
	if demo:
		return
	demo = true
	demo_requested.emit()


func _end() -> void:
	if not demo:
		return
	demo = false
	if _sc != null:
		_sc.demo = false
	demo_stopped.emit()


func _bounds(xf: Transform2D, r: Rect2) -> Rect2:
	var out := Rect2(xf * r.position, Vector2.ZERO)
	for p in [Vector2(r.end.x, r.position.y), r.end, Vector2(r.position.x, r.end.y)]:
		out = out.expand(xf * p)
	return out


# Union of the visible drawables under a Node2D, in its local space.
func _rect_2d(node: Node2D) -> Rect2:
	var r := Rect2()
	if node is Sprite2D:
		r = (node as Sprite2D).get_rect()
	elif node is AnimatedSprite2D:
		var sprite := node as AnimatedSprite2D
		var texture: Texture2D = null
		if sprite.sprite_frames:
			texture = sprite.sprite_frames.get_frame_texture(sprite.animation, sprite.frame)
		if texture:
			var size := texture.get_size()
			r = Rect2(sprite.offset - (size / 2 if sprite.centered else Vector2.ZERO), size)
	elif node is Polygon2D:
		var polygon := node as Polygon2D
		for i in polygon.polygon.size():
			var p := polygon.polygon[i] + polygon.offset
			r = r.expand(p) if i else Rect2(p, Vector2.ZERO)
	elif node is CollisionShape2D:
		var collision := node as CollisionShape2D
		if collision.shape:
			r = collision.shape.get_rect()
	for child in node.get_children():
		var child_2d := child as Node2D
		if child_2d and child_2d.visible and not child_2d.top_level:
			var c := _rect_2d(child_2d)
			if c.has_area():
				c = _bounds(child_2d.transform, c)
				r = c if not r.has_area() else r.merge(c)
	return r


func _rect_3d(node: Node3D, screen: Transform2D) -> Rect2:
	var camera := node.get_viewport().get_camera_3d()
	if camera == null:
		return Rect2()
	var shapes: Array = node.find_children("*", "VisualInstance3D", true, false)
	if node is VisualInstance3D:
		shapes.push_front(node)
	var boxes := []
	for shape in shapes.slice(0, 64):
		if shape.is_visible_in_tree():
			boxes.append([shape.global_transform, shape.get_aabb()])
	if boxes.is_empty():
		boxes.append([node.global_transform, AABB(Vector3(-0.5, -0.5, -0.5), Vector3.ONE)])
	var out := Rect2()
	var found := false
	for box in boxes:
		for i in 8:
			var p: Vector3 = box[0] * box[1].get_endpoint(i)
			if camera.is_position_behind(p):
				continue
			var s := screen * camera.unproject_position(p)
			out = out.expand(s) if found else Rect2(s, Vector2.ZERO)
			found = true
	return out
