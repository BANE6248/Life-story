extends Node
## Tiny synthesized UI sound effects (no asset files needed).

const RATE := 22050
var _streams := {}
var _players: Array[AudioStreamPlayer] = []
var _i := 0

func _ready() -> void:
	for i in 6:
		var p := AudioStreamPlayer.new(); add_child(p); _players.append(p)
	_streams.click = _tone([[880, .035]], .25, "sine")
	_streams.pop = _tone([[520, .05], [780, .05]], .25, "sine")
	_streams.notify = _tone([[988, .07], [1319, .11]], .2, "sine")
	_streams.level = _tone([[523, .1], [659, .1], [784, .1], [1047, .22]], .25, "tri")
	_streams.whim = _tone([[784, .08], [1175, .16]], .22, "sine")
	_streams.buy = _tone([[1319, .05], [1760, .12]], .2, "tri")
	_streams.err = _tone([[220, .09], [180, .14]], .22, "saw")
	_streams.good = _tone([[660, .07], [990, .14]], .25, "tri")
	_streams.miss = _tone([[300, .08]], .2, "tri")
	_streams.tick = _tone([[1400, .015]], .15, "sine")

func _tone(seq: Array, vol: float, wave: String) -> AudioStreamWAV:
	var data := PackedByteArray()
	for n in seq:
		var f: float = n[0]; var dur: float = n[1]; var N := int(RATE * dur)
		for i in N:
			var t := float(i) / RATE; var ph := fmod(t * f, 1.0)
			var v := sin(TAU * ph)
			if wave == "tri": v = 4.0 * absf(ph - .5) - 1.0
			elif wave == "saw": v = 2.0 * ph - 1.0
			var env := minf(1.0, i / (RATE * .004)) * pow(1.0 - float(i) / N, 1.6)
			var s := int(clampf(v * env * vol, -1, 1) * 32000)
			data.append(s & 0xff); data.append((s >> 8) & 0xff)
	var w := AudioStreamWAV.new(); w.format = AudioStreamWAV.FORMAT_16_BITS; w.mix_rate = RATE; w.stereo = false; w.data = data
	return w

func play(kind: String, pitch := 1.0) -> void:
	if G.S is Dictionary and G.S.has("settings") and not G.S.settings.get("sound", true): return
	if not _streams.has(kind): return
	var p := _players[_i % _players.size()]; _i += 1
	p.stream = _streams[kind]; p.pitch_scale = pitch; p.play()
