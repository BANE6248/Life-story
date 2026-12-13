import json, os, subprocess, sys, concurrent.futures as cf
ROOT='/home/claude/assets_dl'
MODELS="""ArmChair_01 Sofa_01 sofa_02 sofa_03 GreenChair_01 Ottoman_01 Rockingchair_01 painted_wooden_chair_02 gallinera_chair mid_century_lounge_chair modern_arm_chair_01 chinese_armchair bar_chair_round_01 painted_wooden_bench wooden_stool_01 vintage_day_bed painted_wooden_sofa
WoodenTable_01 dining_table gallinera_table round_wooden_table_01 side_table_01 side_table_tall_01 CoffeeTable_01 modern_coffee_table_01 coffee_table_round_01 ClassicNightstand_01 ClassicConsole_01 painted_wooden_nightstand small_wooden_table_01 SchoolDesk_01 metal_office_desk
GothicBed_01 electric_stove vintage_microwave CoffeeCart_01 metal_trash_can CashRegister_01 vintage_electric_kettle Television_01 television_02 gaming_console boombox street_lamp_02 industrial_wall_sconce desk_lamp_arm_01
potted_plant_04 planter_box_01 planter_pot_clay fancy_picture_frame_01 hanging_picture_frame_01 hanging_picture_frame_02 standing_picture_frame_01 ornate_mirror_01 wall_clock vintage_grandfather_clock_01 antique_ceramic_vase_01 ceramic_vase_01 marble_bust_01 horse_statue_01 concrete_cat_statue wooden_bookshelf_worn wooden_display_shelves_01 dartboard scandinavian_masonry_heater throw_pillows_01 standing_chalkboard_01 carved_wooden_elephant
drawer_cabinet GothicCabinet_01 modern_wooden_cabinet painted_wooden_cabinet chinese_commode vintage_wooden_drawer_01 wooden_picnic_table outdoor_table_chair_set_01 garden_gnome shrub_03 shrub_sorrel_01 stone_fire_pit Ukulele_01 rubber_duck_toy wicker_basket_01 strawberry_chocolate_cake croissant""".split()
TEX="""wood_floor herringbone_parquet laminate_floor_02 dark_wooden_planks rectangular_parquet diagonal_parquet marble_01 floor_tiles_06 square_tiles terrazzo_tiles terracotta_floor_tiles checkered_pavement_tiles patterned_slate_tiles long_white_tiles dirty_carpet rubber_tiles concrete_floor_01 grey_stone_path wood_floor_deck patio_tiles brick_pavement_02 leafy_grass sparse_grass asphalt_02 concrete_pavement
plastered_wall beige_wall_001 brick_wall_001 white_planks_clean patterned_plaster_wall stone_tile_wall rectangular_facade_tiles square_tiled_wall wooden_panels castle_brick_02_white exterior_wall_cladding red_plaster_weathered
denim_fabric denim_fabric_03 knitted_fleece velour_velvet quatrefoil_jacquard_fabric fabric_pattern_05 fabric_pattern_07 leather_red_02 leather_white brown_leather fabric_leather_01""".split()
def curl(url,out):
    if os.path.exists(out) and os.path.getsize(out)>0: return True
    os.makedirs(os.path.dirname(out),exist_ok=True)
    r=subprocess.run(['curl','-sSfL','-m','120','-o',out,url]); return r.returncode==0
def info(a):
    p=f'{ROOT}/info/{a}.json'
    if not curl(f'https://api.polyhaven.com/files/{a}',p): return None
    return json.load(open(p))
def model(a):
    d=info(a)
    if not d: return a,'noinfo'
    g=d['gltf'].get('1k',{}).get('gltf')
    if not g: return a,'no1k'
    base=f'{ROOT}/models/{a}/'
    ok=curl(g['url'],base+a+'.gltf')
    for rel,f in g['include'].items():
        if '_nor_dx' in rel: continue
        ok&=curl(f['url'],base+rel)
    return a,ok
def tex(a):
    d=info(a)
    if not d: return a,'noinfo'
    ok=True
    for key,suf in (('Diffuse','diff'),('nor_gl','nor'),('arm','arm')):
        m=d.get(key) or {}
        e=m.get('1k',{}).get('jpg')
        if e: ok&=curl(e['url'],f'{ROOT}/tex/{a}_{suf}.jpg')
    return a,ok
with cf.ThreadPoolExecutor(8) as ex:
    for r in ex.map(model,MODELS): 
        if r[1] is not True: print('M',r)
    for r in ex.map(tex,TEX):
        if r[1] is not True: print('T',r)
print('done')
