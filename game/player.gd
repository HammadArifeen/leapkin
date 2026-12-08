extends Node2D

signal picked_up
signal died
signal landed
signal bumped(at, normal)

export (float) var speed: = 85
export (float) var acceleration: = 1600
export (float) var friction: = 25
export (float) var gravity: = 800
export (float) var jump_force: = 200
export (float) var max_walk_angle: = 15
export (float) var walk_angle_acceleration: = 60
export (float) var walk_angle_decay: = 15

var velocity: = Vector2.ZERO
var jump_velocity: = 0.0
var jumping: = false
var move_input_now := Vector2.ZERO   # this frame's stick/keys (goal.gd reads it)
var last_pickup = null               # the gem just grabbed (goal.gd reads it)
var dead: = false

onready var visuals: = $Visuals
onready var sprite: = $Visuals / Sprite
onready var squasher: = $Squasher
onready var shadow_container: = $Visuals / ShadowContainer
onready var shadow: = $Visuals / ShadowContainer / Shadow
onready var pickup_shape: = $PickupArea / CollisionShape2D
onready var hurtbox_shape: = $Hurtbox / CollisionShape2D
onready var jump_sound: = $JumpSound
onready var land_sound: = $LandSound
onready var pickup_sound: = $PickupSound
onready var death_sound: = $DeathSound
onready var death_sound_2: = $DeathSound2
onready var pre_death_sonnd: = $PreDeathSound
onready var tween: = $Tween
onready var death_thingy: = $ThingyContainer / DeathThingy
onready var thingy_tween: = $ThingyTween
onready var thingy_container: = $ThingyContainer
onready var pre_death_sonnd_2: = $PreDeathSound2


var idle: = false
var glue_t: = 0.0
var wind_vec: = Vector2.ZERO      # Windy Day breeze, px/s
var _wind_base: = 0.0
var _wind_t: = 0.0
var _bounce: = false
var _bump_cool: = 0.0
var _stun: = 0.0
var _anim_t: = 0.0
var _blink_t: = 2.0
var _land_t: = 0.0
var _run_dust_t: = 0.0
var _run_dust_flip: = false

const STAR = preload("res://leapkin/art/fx/star.png")
const SHADOW = preload("res://leapkin/art/fx/shadow.png")
const Dust = preload("res://leapkin/dust.gd")
const Juice = preload("res://leapkin/juice.gd")


func _ready():
	Game.player = self
	speed *= Leapkin.twist("speedMul")
	gravity *= Leapkin.twist("gravityMul")
	jump_force *= Leapkin.twist("jumpMul")
	# Ice Desk: less grip both ways, so you speed up slowly and slide to a stop.
	acceleration *= Leapkin.twist("grip")
	friction *= Leapkin.twist("grip")
	# Tiny Day: smaller sprite and smaller hitbox together.
	scale = Vector2.ONE * Leapkin.twist("size")
	_bounce = Leapkin.twist("bounce") > 0.5
	_wind_base = Leapkin.stream("Wind").randf() * TAU
	sprite.self_modulate = Color.white
	sprite.offset = Vector2(0, -10)
	sprite.hframes = 12
	sprite.vframes = 3
	_apply_character()
	$Visuals / Sprite / Pistol.hide()
	shadow.texture = SHADOW
	shadow.offset = Vector2(0, 0)
	shadow.modulate = Color(1, 1, 1, 0.28)
	shadow_container.position = Vector2(0, 0)
	death_thingy.texture = STAR
	Leapkin.connect("character_changed", self, "_on_character_changed")


func _apply_character():
	sprite.texture = load("res://leapkin/art/chars/%s.png" % Leapkin.character)
	sprite.frame = 24


func _on_character_changed():
	_apply_character()
	if not jumping:
		jump()


func set_idle(v: bool) -> void:
	idle = v


func hop_height() -> float:
	return - sprite.position.y


func _animate(delta, move_input):
	_anim_t += delta
	_blink_t -= delta
	_land_t -= delta
	var f = 0
	if jumping:
		f = 2 if jump_velocity < 60 else 0
	elif _land_t > 0:
		f = 3
	elif move_input.length() > 0.1:
		f = 6 if int(_anim_t * 9.0) % 2 == 0 else 7
	elif _blink_t < 0.12:
		f = 1
		if _blink_t < 0:
			_blink_t = 2.0 + randf() * 2.5
	sprite.frame = 24 + f
	if move_input.x != 0:
		sprite.flip_h = move_input.x < 0


func _process(delta):
	shadow.rotation = sprite.rotation
	shadow.scale = sprite.scale
	death_thingy.rotation += delta * 250

	sprite.position.y += jump_velocity * delta

	if jump_velocity >= 0:
		jump_velocity += gravity * delta * 1.35
	else:
		jump_velocity += gravity * delta

	shadow_container.scale.x = 1 / max(abs(sprite.position.y) / 10, 1)
	shadow_container.scale.y = 1 / max(abs(sprite.position.y) / 10, 1)

	if sprite.position.y > 0:
		if jumping:
			_land_t = 0.12
			land_sound.play()
			Dust.burst(get_parent(), position + Vector2(0, 3), 4)
			if Game.camera:
				Game.camera.shake(0.5)
			jumping = false
			emit_signal("landed")
			squasher.squash()
			pickup_shape.set_deferred("disabled", false)
			hurtbox_shape.set_deferred("disabled", false)
			sprite.z_index = 0
			shadow.z_index = - 5
		sprite.position.y = 0
		jump_velocity = 0

	var move_input = Input.get_vector("move_left", "move_right", "move_up", "move_down")
	# Touch: the joystick hands us its vector directly (Godot 3.5's get_vector
	# ignores simulated action presses).
	if Leapkin.touch_move != Vector2.ZERO:
		move_input = Leapkin.touch_move
	if idle or dead:
		move_input = Vector2.ZERO
	move_input_now = move_input
	_animate(delta, move_input)
	
	
	
	


	
	if move_input.x != 0:
		sprite.rotation_degrees += walk_angle_acceleration * move_input.x * delta
		sprite.rotation_degrees = clamp(sprite.rotation_degrees, - max_walk_angle, max_walk_angle)
	else:
		sprite.rotation_degrees = lerp(0, sprite.rotation_degrees, pow(2, - walk_angle_decay * delta))

	if _stun > 0:
		# just bounced off a Boing wall: fly free for a moment
		_stun -= delta
	else:
		if move_input.x != 0:
			velocity.x += move_input.x * acceleration * delta
		else:
			velocity.x = lerp(0, velocity.x, pow(2, - friction * delta))

		if move_input.y != 0:
			velocity.y += move_input.y * acceleration * delta
		else:
			velocity.y = lerp(0, velocity.y, pow(2, - friction * delta))

	
	
	
	
	

	glue_t -= delta
	velocity = velocity.clamped(speed * (0.6 if glue_t > 0 and not jumping else 1.0))
	position += velocity * delta

	# running kicks up a little dust behind the feet
	if not jumping and not idle and not dead and velocity.length() > speed * 0.6:
		_run_dust_t -= delta
		if _run_dust_t <= 0.0:
			_run_dust_t = 0.11
			_run_dust_flip = not _run_dust_flip
			Dust.trail(get_parent(), position + Vector2(0, 4), velocity, _run_dust_flip)
	else:
		_run_dust_t = 0.0

	# Windy Day: a steady breeze whose direction swings slowly (seeded per day).
	var wind: float = Leapkin.twist("wind")
	if wind > 0 and not idle and not dead:
		_wind_t += delta
		var ang: float = _wind_base + sin(_wind_t * 0.23) * 1.4 + sin(_wind_t * 0.071) * 0.9
		wind_vec = Vector2.RIGHT.rotated(ang) * wind * (1.35 if jumping else 1.0)
		position += wind_vec * delta

	_bump_cool -= delta
	if abs(position.x) > Leapkin.ARENA.x:
		position.x = clamp(position.x, - Leapkin.ARENA.x, Leapkin.ARENA.x)
		if _bounce:
			_bump(Vector2(-sign(position.x), 0))
		else:
			velocity.x = 0

	if abs(position.y) > Leapkin.ARENA.y:
		position.y = clamp(position.y, - Leapkin.ARENA.y, Leapkin.ARENA.y)
		if _bounce:
			_bump(Vector2(0, -sign(position.y)))
		else:
			velocity.y = 0

	thingy_container.global_position = sprite.global_position + Vector2(0, - 4)
	death_thingy.position = Vector2(Game.camera._noise.get_noise_2d(0, Game.camera._noise_sample * 50), Game.camera._noise.get_noise_2d(50, Game.camera._noise_sample * 50)) * Game.camera._shake_amount * 2

	


# Boing Walls: kick back off the floor edge at least this hard.
func _bump(normal: Vector2) -> void:
	var into: float = -velocity.dot(normal)
	if into > 0:
		velocity += normal * into * 1.85
	velocity += normal * max(0.0, 110.0 - velocity.dot(normal))
	_stun = 0.22
	if _bump_cool <= 0 and not idle:
		_bump_cool = 0.15
		squasher.squash()
		land_sound.play()
		emit_signal("bumped", position - normal * 6, normal)


func _input(event):
	if not dead and not idle:
		if event.is_action_pressed("jump") and not jumping:
			jump()


func jump():
	jump_sound.play_detached()
	Dust.burst(get_parent(), position + Vector2(0, 3), 2)
	if not idle:
		Juice.buzz(8)
	jumping = true
	jump_velocity = - jump_force
	squasher.stretch()
	pickup_shape.set_deferred("disabled", true)
	hurtbox_shape.set_deferred("disabled", true)
	sprite.z_index = 5
	shadow.z_index = 5


func die():
	# Practice-only test hook so late hazards can be watched without dying.
	if bool(Leapkin.config.get("debugGod", false)) and not bool(Leapkin.config.get("ranked", false)):
		return
	if not dead:
		dead = true

		Game.camera.noise_rate *= 1.5
		Game.camera.shake(3)

		Game.freeze(2.0 / 60.0)

		sprite.frame = 24 + 5
		death_thingy.show()

		land_sound.play_detached()
		pre_death_sonnd.play_detached()
		pre_death_sonnd_2.play_detached()
		tween.interpolate_property(Engine, "time_scale", 1.0, 0.025, 0.01, Tween.TRANS_QUAD, Tween.EASE_OUT)
		
		tween.start()
		thingy_tween.interpolate_property(thingy_container, "scale", Vector2.ZERO, Vector2.ONE * 1.5, 0.02, Tween.TRANS_ELASTIC, Tween.EASE_OUT)
		thingy_tween.start()
		yield(tween, "tween_all_completed")
		yield(get_tree().create_timer(0.75 * Engine.time_scale, false), "timeout")
		tween.interpolate_property(Engine, "time_scale", 0.025, 1.0, 0.01, Tween.TRANS_QUAD, Tween.EASE_IN)
		tween.interpolate_property(death_thingy, "scale", Vector2.ONE * 1.5, Vector2.ZERO, 0.01, Tween.TRANS_QUAD, Tween.EASE_IN)
		tween.start()
		yield(tween, "tween_all_completed")
		sprite.hide()

		Game.camera.shake(8)
		land_sound.play_detached()
		death_sound.play_detached()
		death_sound_2.play_detached()
		AudioServer.set_bus_effect_enabled(AudioServer.get_bus_index("Game"), 0, true)
		queue_free()
		emit_signal("died")


func _on_PickupArea_area_entered(area: Area2D):
	pickup_sound.play_detached()
	last_pickup = area.owner
	area.owner.queue_free()
	emit_signal("picked_up")


func _on_Hurtbox_area_entered(area: Area2D):
	die()
