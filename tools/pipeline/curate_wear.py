# Curate converted wearables into the in-game wardrobe (slots, outfit categories, gender).
import json, re
C = json.load(open('game/assets/wear/catalog.json'))
BLOCK = ['culturalibre_hair_13', 'culturalibre_hair_14', 'culturalibre_hair_11', 'culturalibre_hair_12', 'learning_anime', 'elvs_short_side_do', 'o4saken_curly01', 'culturalibre_hair_17', 'culturalibre_hair_18',
         'donitz_monk', 'green_tomato', 'joachip', 'matcreator', 'rehmanpolanski', 'slayer227', 'thegreatengine', 'grinsegold_mar', 'maciekg_wizard', 'tiomegamanx', 'culturalibre_e', 'mindfront_f_ni', 'punkduck_diver',
         'elvs_racing', 'wdg_mycenaean', 'elvs_zombie', 'v0rt3x_armslee', 'marco_105_arms', 'skalldyrssuppe', 'punkduck_death', 'elvs_disco_pan', 'elvs_male_swim', 'kwnet_at_panty']
def blocked(k, v):
    if v['slot'] != 'hair' and k.startswith('culturalibre_h'): return True
    if any(k.startswith(b) for b in BLOCK): return True
    if v['slot'] == 'hair' and v['verts'] > 25000: return True
    if v['slot'] in ('full',) and v['verts'] > 40000: return True
    return False
def has(k, *w): return any(x in k for x in w)
W = {}
for k, v in C.items():
    if blocked(k, v): continue
    slot = v['slot']; tags = ' '.join(v['tags']).lower(); name = (k + ' ' + v['name'] + ' ' + tags).lower()
    if slot in ('under_full', 'under_top', 'under_bottom'):
        if has(name, 'stockin', 'stoc', 'socks', 'sock', 'leg_warm', 'lace_fri', 'crude_h', 'crude_l', 'jaldmic', 'tights'): slot = 'socks'
        elif has(name, 'bikini', 'bande', 'brazi', 'swim', 'one_p', 'wetsu', 'all_tied', 'f_on', 'halte', 'vintage_s'): slot = 'swim'
        elif has(name, 'mindfront_male'): slot = 'swim'
        else: slot = 'under'
    if slot == 'ring': continue
    g = v['gender']
    if has(k, 'male_', '_male', 'menswear', '_m_su', 'mindfront_m'): g = 'm' if not has(k, 'female', 'fema') else 'f'
    if has(k, 'female', 'fema', 'ladies', 'girl', 'lady', 'toigo_', 'goddess', 'dress', 'skirt', 'bikini', 'bra', 'stilett', 'ballet', 'mini'): g = 'f' if not has(k, 'toigo_male', 'toigo_suit') else g
    cats = set()
    if has(name, 'sport', 'tennis', 'triathlon', 'athl', 'sporty', 'punkduck_short', 'runni', 'cycli', 'tenni', 'jogger', 'tank', 'cargo'): cats.add('athletic')
    if has(name, 'elegant', 'goddess', 'ball', 'evening', 'gown', 'formal', 'stiletto', 'dress shoe', 'pencil', 'wool_pan', 'male_trou', 'figur', 'keyhole', 'medi', 'turtlene') or (has(name, 'suit') and not has(name, 'casualsuit', 'sportsuit', 'worksuit', 'wetsu', 'bodysuit')): cats.add('formal')
    if has(name, 'disco', 'dress', 'frill', 'fashion', 'tube', 'retro', 'halter', 'mini', 'festive', 'sequin', 'tiered', 'camisole', 'off_s', 'lace', 'strap', 'black', 'tight'): cats.add('party')
    if has(name, 'kimo', 'babyd', 'robe', 'harem', 'teddy', 'hooded') or slot == 'under': cats.add('sleep')
    if slot == 'swim': cats = {'swim'}
    if not cats or has(name, 'casual', 'jeans', 'shirt', 'knit', 'basic', 'crude', 'crochet', 'sarong', 'simple', 'logo', 'skirt', 'shift', 'cardigan', 'sweater', 'boho', 'flats', 'shoes0', 'ankle', 'flatshoe', 'flip', 'comfo', 'boots', 'boot'): cats.add('everyday')
    if slot in ('hat', 'glasses', 'ears', 'neck', 'socks', 'outer'): cats = {'everyday', 'formal', 'party', 'athletic'} if slot != 'hat' else {'everyday', 'athletic'}
    hair_len = None
    if slot == 'hair':
        hair_len = 'short' if has(name, 'short', 'crop', 'buzz', 'maxwell', 'micky', 'afro01', 'grump', 'messy') else ('long' if has(name, 'long', 'braid', 'island', 'lara', 'adrienne', 'hippy', 'hazel', 'ponytail', 'jung', 'o4saken_long', 'punkduck_alpha7_long') else 'medium')
        if g == 'u': g = 'm' if hair_len == 'short' and not has(name, 'female', 'bob') else ('f' if hair_len != 'short' else 'u')
    W[k] = {'id': k, 'name': v['name'], 'slot': slot, 'cats': sorted(cats), 'g': g, 'len': hair_len, 'verts': v['verts'], 'thumb': v.get('thumb'), 'license': v['license'], 'author': v['author']}
json.dump(W, open('game/data/wardrobe.json', 'w'), indent=0)
import collections
print(len(W), collections.Counter(v['slot'] for v in W.values()))
print(collections.Counter((v['slot'], c) for v in W.values() for c in v['cats'] if v['slot'] in ('full', 'top', 'bottom', 'shoes')))
print('hair', collections.Counter((v['g'], v['len']) for v in W.values() if v['slot'] == 'hair'))
