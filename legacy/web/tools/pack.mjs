import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, getBounds } from '@gltf-transform/functions';
import sharp from 'sharp';
import fs from 'fs'; import path from 'path';
const SRC='/home/claude/assets_dl', OUT='/home/claude/g3/public';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const manifest={};
for (const name of fs.readdirSync(SRC+'/models')) {
  const f=`${SRC}/models/${name}/${name}.gltf`; if(!fs.existsSync(f)) continue;
  try{
  const doc = await io.read(f);
  const root=doc.getRoot();
  for (const t of root.listTextures()) {
    const uri=(t.getURI()||'').toLowerCase(); const img=t.getImage(); if(!img) continue;
    const isN = uri.includes('nor'), isA = uri.includes('arm')||uri.includes('rough')||uri.includes('metal');
    const size = isN||isA ? 256 : 512;
    const buf = await sharp(Buffer.from(img)).resize(size,size,{fit:'inside'}).jpeg({quality: isN?85:80}).toBuffer();
    t.setImage(new Uint8Array(buf)).setMimeType('image/jpeg');
  }
  await doc.transform(dedup(), prune(), weld());
  const scene=root.getDefaultScene()||root.listScenes()[0];
  const b=getBounds(scene);
  const tris=root.listMeshes().reduce((a,m)=>a+m.listPrimitives().reduce((x,p)=>x+((p.getIndices()?p.getIndices().getCount():p.getAttribute('POSITION').getCount())/3),0),0);
  manifest[name]={min:b.min.map(v=>+v.toFixed(3)),max:b.max.map(v=>+v.toFixed(3)),tris:Math.round(tris)};
  await io.write(`${OUT}/models/${name}.glb`, doc);
  }catch(e){console.log('ERR',name,e.message)}
}
fs.writeFileSync(OUT+'/models/manifest.json', JSON.stringify(manifest));
// textures
for (const f of fs.readdirSync(SRC+'/tex')) {
  const isN=f.includes('_nor'), isA=f.includes('_arm');
  if(isA) continue;
  const size=isN?256:512;
  await sharp(`${SRC}/tex/${f}`).resize(size,size).jpeg({quality:isN?85:82}).toFile(`${OUT}/tex/${f}`);
}
console.log(Object.keys(manifest).length,'models');
