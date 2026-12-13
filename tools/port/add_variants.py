# Adds the packed Poly Haven models (assets/props/<name>/<name>.glb) as model variants.
import json
p='game/data/legacy_data.json'; d=json.load(open(p)); mv=d['MODEL_VARIANTS']
ADD={'chair_dining':['WoodenChair_01','dining_chair_02','painted_wooden_chair_01'],'stool_bar':['metal_stool_01','painted_wooden_stool'],
'table_dining':['painted_wooden_table'],'round_table':['round_wooden_table_02'],'table_coffee':['modern_coffee_table_02','industrial_coffee_table','gothic_coffee_table','chinese_tea_table'],
'daybed':['vintage_day_bed'],'chandelier':['Chandelier_01','Chandelier_02','Chandelier_03','lantern_chandelier_01'],'bookshelf':['wooden_bookshelf_worn','painted_wooden_shelves'],
'bookcase':['wooden_display_shelves_01','steel_frame_shelves_01'],'cabinet':['painted_wooden_cabinet_02','vintage_cabinet_01'],'plant_pot':['potted_plant_02','calathea_orbifolia_01','anthurium_botany_01'],
'plant_big':['pachira_aquatica_01','potted_plant_01'],'succulent':['fern_02'],'microwave':['vintage_microwave'],'kettle':['vintage_electric_kettle'],'chess':['chess_set'],'dartboard':['dartboard'],
'grand_clock':['vintage_grandfather_clock_01'],'lamp_post':['street_lamp_01'],'desk_lamp':['desk_lamp_arm_01'],'fire_pit':['stone_fire_pit'],'pillows':['throw_pillows_01'],'duck':['rubber_duck_toy'],
'retro_tv':['television_02'],'cake':['carrot_cake','strawberry_chocolate_cake'],'vase_tall':['brass_vase_01','ceramic_vase_02'],'vase_small':['ceramic_vase_03','jug_01'],'stereo':['cassette_player'],'clock_wall':[]}
for k,v in ADD.items():
    cur=[x for x in mv.get(k,[]) if x!='proc']
    for x in v:
        if x not in cur: cur.append(x)
    if not cur: continue
    mv[k]=cur+(['proc'] if k in d['OBJ'] and d['OBJ'][k].get('parts') and k not in ('chandelier',) else [])
json.dump(d,open(p,'w'))
for k in ADD: print(k, {kk:d['OBJ'].get(k,{}).get(kk) for kk in ('w','d','wall','ceil','onSurface','cat','ms')})
mo=d['MODEL_OPTS']
for n in ['Chandelier_01','Chandelier_02','Chandelier_03','lantern_chandelier_01']: mo[n]={'wallZ':2.25,'s':.8}
mo['dartboard']={'wallZ':1.73,'s':1}
json.dump(d,open(p,'w'))
