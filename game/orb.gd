extends Node2D

export (float) var rotation_speed: = 250.0

var value: = 0.0
var drop: = 0.0      # Gem Rain: height above the floor while it falls in

var OrbCircle: = preload("res://game/OrbCircle.tscn")

onready var shadow: = $Shadow
onready var tween: = $Tween
onready var visuals: = $Visuals
onready var particles: = $Particles
onready var extra_particles: = $ExtraParticles


func _ready():
	if Game.level._score > 0:
		var circle = OrbCircle.instance()
		circle.position = position
		if Game.level._score < 58 and ((Game.level._score > 0 and (Game.level._score + 1) % 5 == 0) or Game.level._score == 0):
			circle.extra = true

		Game.add_to_level(circle)


	tween.interpolate_property($Visuals / Sprite, "scale", Vector2.ZERO, Vector2.ONE, 0.05, Tween.TRANS_QUAD, Tween.EASE_OUT)
	tween.start()


func _physics_process(delta):
	value += delta
	visuals.position.y = round(sin(value * 4.0) * 1.5) - round(drop)
	$Visuals / Sprite.frame = int(OS.get_ticks_msec() / 140) % 4
	$Visuals / Blink.frame = $Visuals / Sprite.frame

	if Game.level._score < 58 and ((Game.level._score > 0 and (Game.level._score + 1) % 5 == 0) or Game.level._score == 0):
		$Visuals / Blink.modulate.a = (sin(value * 24) + 1) / 2

		if extra_particles.emitting == false:
			particles.amount = 2
			extra_particles.emitting = true

	

	visuals.scale.x = 0.65 + sin(value) * 0.2 / 2
	visuals.scale.y = 0.65 + sin(value) * 0.2 / 2

	shadow.rotation = visuals.rotation
	shadow.scale = visuals.scale
	shadow.global_position = visuals.global_position + Vector2(2, 2)
	if drop > 0.0:
		# falling: the shadow stays on the floor and grows as the gem nears
		shadow.global_position = global_position + Vector2(2, 2)
		shadow.scale = visuals.scale * lerp(1.3, 0.5, clamp(drop / 120.0, 0.0, 1.0))
