import json,sys,os
for d in sorted(os.listdir(sys.argv[1])):
    g=os.path.join(sys.argv[1],d,d+'.gltf')
    if not os.path.exists(g): continue
    j=json.load(open(g)); t=0
    for m in j['meshes']:
        for p in m['primitives']:
            if 'indices' in p: t+=j['accessors'][p['indices']]['count']//3
    print(d,t)
