extends Node2D



export (float) var friction: = 3
export (float) var lifetime: = 1.5
export (bool) var follow: = false
export (int) var line_segment_count: = 4
export (float) var explosion_duration: = 0.25
export (float) var noise_rate: = 1000.0

var velocity: = Vector2.ZERO
var speed: = 0.0
var exploding: = false
var value: = 0.0
var dying: = false

var _noise: = OpenSimplexNoise.new()
var _noise_sample: = 0.0
var _shake_amount: = 0.0
var _shake_offset: = Vector2.ZERO

onready var timer: = $Timer
onready var tween: = $Tween
onready var collision_shape: = $ExplosionArea / CollisionShape2D
onready var explode_sound: = $ExplodeSound
onready var explode_sound_2: = $ExplodeSound2
onready var explosion_line: = $ExplosionLine
onready var explosion_polygon: = $ExplosionPolygon
onready var blast_shadow: = $BlastShadow


const Burst = preload("res://leapkin/burst.gd")


func _ready():
	Burst.attach(explosion_polygon)
	timer.wait_time = lifetime
	timer.start()
	rotation = atan2(velocity.y, velocity.x)
	speed = velocity.length()
	
	


func _physics_process(delta):
	if abs(position.x) > 130 or abs(position.y) > 160:
		queue_free()

	_shake_amount = lerp(0, _shake_amount, pow(2, - 10 * delta))
	_noise_sample += delta * noise_rate

	rotation = atan2(velocity.y, velocity.x)
	velocity = lerp(Vector2.ZERO, velocity, pow(2, - friction * delta))
	speed = velocity.length()

	if follow and Game.player and is_instance_valid(Game.player):
		velocity += position.direction_to(Game.player.position) * 50 * (1 - (timer.wait_time - timer.time_left))
		velocity = velocity.clamped(speed)

	if not exploding:
		position += velocity * delta

	if exploding:
		explosion_polygon.polygon = Burst.star(collision_shape.shape.radius, line_segment_count, _noise, _noise_sample, _shake_amount)

		blast_shadow.global_rotation = 0
		blast_shadow.polygon = explosion_polygon.polygon

	blast_shadow.scale = explosion_polygon.scale


func destroy():
	exploding = true
	Game.camera.shake(1)
	_shake_amount = 1
	explode_sound.play_detached()
	explode_sound_2.play_detached()
	collision_shape.set_deferred("disabled", false)

	yield(get_tree().create_timer(explosion_duration, false), "timeout")

	collision_shape.set_deferred("disabled", true)
	dying = true
	tween.interpolate_property(explosion_polygon, "scale", Vector2.ONE * 1.25, Vector2.ZERO, 0.05, Tween.TRANS_QUAD, Tween.EASE_IN)
	tween.start()
	yield(tween, "tween_all_completed")

	queue_free()


	tween.interpolate_property($Sprite, "scale", Vector2(0.5, 1.5), Vector2(1.5, 0), 0.1, Tween.TRANS_QUAD, Tween.EASE_IN)
	tween.start()
	yield(tween, "tween_all_completed")
	queue_free()


func _on_Timer_timeout():
	destroy()
