@tool
extends EditorPlugin
## Registers the StreamCode autoload and a Project > Tools menu item that
## exports the "Web" preset to build/web for the Stream Code preview.

const AUTOLOAD := "StreamCode"
const MENU := "Stream Code: Export web"
const SAMPLE := "res://addons/streamcode/export_presets.cfg"


func _enable_plugin() -> void:
	add_autoload_singleton(AUTOLOAD, "res://addons/streamcode/streamcode.gd")


func _disable_plugin() -> void:
	remove_autoload_singleton(AUTOLOAD)


func _enter_tree() -> void:
	add_tool_menu_item(MENU, _export_web)


func _exit_tree() -> void:
	remove_tool_menu_item(MENU)


func _export_web() -> void:
	var root := ProjectSettings.globalize_path("res://")
	if not FileAccess.file_exists("res://export_presets.cfg"):
		DirAccess.copy_absolute(ProjectSettings.globalize_path(SAMPLE), root.path_join("export_presets.cfg"))
		print("Stream Code: added a Web export preset. Install Godot's web export templates if the export fails.")
	DirAccess.make_dir_recursive_absolute(root.path_join("build/web"))
	# Keep the editor from importing the exported .pck, .wasm and icons.
	if not FileAccess.file_exists("res://build/.gdignore"):
		FileAccess.open("res://build/.gdignore", FileAccess.WRITE)
	EditorInterface.save_all_scenes()
	var output := []
	var args := PackedStringArray(["--headless", "--path", root, "--export-release", "Web", "build/web/index.html"])
	var code := OS.execute(OS.get_executable_path(), args, output, true)
	for line in output:
		print(line)
	if code == 0:
		print("Stream Code: exported build/web/index.html")
	else:
		push_error("Stream Code: web export failed with exit code %d" % code)
