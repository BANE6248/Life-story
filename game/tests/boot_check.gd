extends Node
func _ready():
	print("AUTOLOADS OK ", D.OBJ.size(), " objs, ", Looks.W.size(), " wear")
	get_tree().quit()
