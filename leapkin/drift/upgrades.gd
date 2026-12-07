extends Reference
# The kart's numbers and the upgrade cards that change them, named for the
# desk. Distances and speeds are scaled to Leapkin's floor.

var speed := 105.0
var boost_speed := 55.0
var turn_time := 0.7            # seconds for a half circle
var charge_time := 0.7          # hold a turn this long to charge a boost
var sharpness := 4.0            # how fast the slide catches up with the nose
var fire_rate := 5.0            # shots a second
var boost_fire_rate_mult := 1.0
var shot_speed := 220.0
var shot_spread := PI / 16
var twin_shot_chance := 0.0
var quad_shot_chance := 0.0
var crit_chance := 0.0
var orb_chance := 0.0
var orb_chance_on_boost := 0.0
var orb_scale := 1.0
var melee_on_kill := 0.0
var melee_on_shock := 0.0
var melee_on_orb := 0.0
var melee_scale := 1.0
var melee_hp_chance := 0.0
var lightning_rate := 0.0
var lightning_boost_rate := 0.0
var barrage_chance := 0.0
var luck := 0.0
var boost_invincible := 0.0

var rng: RandomNumberGenerator
var taken := []

# key: the stat it changes; mult: multiply instead of add; needs: only offered
# once you have one of that family; once: offered until taken.
const CARDS := [
	{"id": "rapid", "key": "fire_rate", "val": 2.0, "icon": "shot", "name": "RAPID FIRE", "info": "+2 SHOTS A SECOND"},
	{"id": "trigger", "key": "fire_rate", "val": 1.15, "mult": true, "icon": "shot", "name": "HAIR TRIGGER", "info": "SHOOT 15% FASTER"},
	{"id": "twin", "key": "twin_shot_chance", "val": 0.3, "icon": "twin", "name": "TWIN SHOT", "info": "30% MORE TWO AT ONCE"},
	{"id": "quad", "key": "quad_shot_chance", "val": 0.5, "icon": "quad", "name": "QUAD BOOST", "info": "50% FOUR SHOTS WHILE BOOSTING"},
	{"id": "crit", "key": "crit_chance", "val": 0.2, "icon": "crit", "name": "POP SHOTS", "info": "20% MORE SHOTS BURST ON HIT"},
	{"id": "orb", "key": "orb_chance", "val": 0.15, "icon": "orb", "name": "GUMBALLS", "info": "15% MORE GUMBALLS: THEY PIERCE"},
	{"id": "orbboost", "key": "orb_chance_on_boost", "val": 0.3, "icon": "orb", "name": "BOOST BALLS", "info": "30% GUMBALLS WHILE BOOSTING"},
	{"id": "orbbig", "key": "orb_scale", "val": 0.5, "needs": "orb", "icon": "orb_big", "name": "JAWBREAKERS", "info": "GUMBALLS 50% BIGGER"},
	{"id": "zap", "key": "lightning_rate", "val": 1.0, "icon": "zap", "name": "ZAPPER", "info": "+1 ZAP A SECOND"},
	{"id": "zapboost", "key": "lightning_boost_rate", "val": 2.0, "icon": "zap", "name": "BOOST ZAP", "info": "+2 ZAPS A SEC WHILE BOOSTING"},
	{"id": "storm", "key": "barrage_chance", "val": 0.5, "icon": "storm", "name": "STORM", "info": "50% ZAP STORM WHEN HIT"},
	{"id": "popper", "key": "melee_on_kill", "val": 0.1, "icon": "boom", "name": "POPPER", "info": "10% BOOM ON A SQUASH"},
	{"id": "gumboom", "key": "melee_on_orb", "val": 0.1, "needs": "orb", "icon": "boom", "name": "BUBBLE BOOM", "info": "10% BOOM ON A GUMBALL HIT"},
	{"id": "sparkboom", "key": "melee_on_shock", "val": 0.2, "needs": "zap", "icon": "boom", "name": "SPARK BOOM", "info": "20% BOOM ON A ZAP"},
	{"id": "bigboom", "key": "melee_scale", "val": 0.3, "needs": "boom", "icon": "boom_big", "name": "BIG BOOMS", "info": "BOOMS 30% BIGGER"},
	{"id": "heartboom", "key": "melee_hp_chance", "val": 1.0, "once": true, "icon": "heart", "name": "HEART BOOM", "info": "HEARTS GO BOOM"},
	{"id": "bumper", "key": "boost_invincible", "val": 1.0, "once": true, "icon": "shield", "name": "BUMPERS", "info": "NO HURT WHILE BOOSTING"},
	{"id": "turbo", "key": "boost_fire_rate_mult", "val": 0.3, "icon": "boost", "name": "TURBO FIRE", "info": "30% FASTER FIRE WHILE BOOSTING"},
	{"id": "charge", "key": "charge_time", "val": 0.7, "mult": true, "icon": "boost", "name": "QUICK CHARGE", "info": "BOOST CHARGES 30% FASTER"},
	{"id": "grip", "key": "turn_time", "val": 0.7, "mult": true, "icon": "wheel", "name": "TIGHT TURNS", "info": "STEER 30% SHARPER"},
	{"id": "lucky", "key": "luck", "val": 0.05, "icon": "clover", "name": "LUCKY", "info": "EVERY CHANCE A BIT LUCKIER"},
]


# The dice: luck shrinks the range, so every "chance < x" comes up more.
func roll() -> float:
	return rng.randf_range(0.0, 1.0 - luck)


func fire_rate_now(boosting: bool) -> float:
	return fire_rate * (boost_fire_rate_mult if boosting else 1.0)


func has_family(f: String) -> bool:
	match f:
		"orb":
			return orb_chance + orb_chance_on_boost > 0.0
		"zap":
			return lightning_rate + lightning_boost_rate + barrage_chance > 0.0
		"boom":
			return melee_on_kill + melee_on_shock + melee_on_orb + melee_hp_chance > 0.0
	return true


# Two different cards you can take now, drawn from the day's card stream.
func offer(deck: RandomNumberGenerator) -> Array:
	var ok := []
	for c in CARDS:
		if c.get("once", false) and taken.has(c["id"]):
			continue
		if not has_family(str(c.get("needs", ""))):
			continue
		ok.append(c)
	var out := []
	while out.size() < 2 and ok.size() > 0:
		var i := deck.randi_range(0, ok.size() - 1)
		out.append(ok[i])
		ok.remove(i)
	return out


func apply(card: Dictionary) -> void:
	var k: String = card["key"]
	var v: float = float(card["val"])
	if card.get("mult", false):
		set(k, float(get(k)) * v)
	else:
		set(k, float(get(k)) + v)
	taken.append(card["id"])
