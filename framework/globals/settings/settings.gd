extends Node

signal fullscreen_changed

var is_fullscreen: = false
var can_screen_shake: = true
var moving_background: = true



func _ready() -> void :
	load_settings()



func toggle_fullscreen() -> void :
	is_fullscreen = not is_fullscreen
	if is_fullscreen:
		OS.window_borderless = true
		OS.window_fullscreen = true
	else:
		OS.window_fullscreen = false
		OS.window_borderless = false

	save_settings()
	emit_signal("fullscreen_changed")



func save_settings() -> void :
	SaveManager.data.fullscreen = is_fullscreen
	SaveManager.data.screen_shake = can_screen_shake
	SaveManager.save_data()


func load_settings() -> void :
	if is_fullscreen != SaveManager.data.fullscreen:
		toggle_fullscreen()
	can_screen_shake = SaveManager.data.screen_shake
	moving_background = SaveManager.data.moving_background
