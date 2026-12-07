extends Node

export (PackedScene) var screen_transition
export (Array, PackedScene) var levels
export (PackedScene) var splash_screen
export (PackedScene) var main_menu
export (PackedScene) var game

var transitioning: = false

var _current_level: = 0



func transition_to_splash_screen(transition = true) -> void :
	transition_to_scene(splash_screen.resource_path, transition)


func transition_to_game(transition = true) -> void :
	transition_to_scene(game.resource_path, transition)


func transition_to_main_menu(transition = true) -> void :
	transition_to_scene(main_menu.resource_path, transition)


func change_to_level(level: int, transition = true) -> void :
	_current_level = level % levels.size()
	transition_to_scene(levels[_current_level].resource_path, transition)


func next_level(transition = true) -> void :
	change_to_level(_current_level + 1, transition)


func restart_level(transition = true) -> void :
	change_to_level(_current_level, transition)


func transition_to_scene(path: String, transition = true) -> void :
	if transition:
		var wipe = screen_transition.instance()
		add_child(wipe)
		yield(wipe, "screen_covered")
	get_tree().change_scene(path)
