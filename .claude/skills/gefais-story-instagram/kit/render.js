/* Rendu des stories GE-FAIS.
   node render.js <url-de-la-page> <ID,ID,...> <dossier-servi-par-le-serveur>
   La page est chargée avec ?id=<ID> ; elle définit window.PRET, window.rendre(t) et, pour une vidéo (ID en V…), window.DUREE (4–15 s).
   Sorties à côté de la page, dans out/ : I001.png (1080×1920), V001.mp4 (H.264 30 i/s) et des aperçus légers dans out/apercus/. */
const {chromium}=require('playwright');const {execSync}=require('child_process');const fs=require('fs'),path=require('path');
const [,,url,ids,racine]=process.argv;
if(!url||!ids||!racine){console.log('Usage : node render.js <url> <IDs> <dossier servi>');process.exit(2);}
const dossier=path.join(racine,new URL(url).pathname.replace(/^\//,'').replace(/[^/]*$/,''));
const OUT=path.join(dossier,'out'),AP=path.join(OUT,'apercus');fs.mkdirSync(AP,{recursive:true});
(async()=>{
  const b=await chromium.launch();
  for(const id of ids.split(',').map(s=>s.trim()).filter(Boolean)){
    const p=await b.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});
    const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text());});
    await p.goto(url+(url.includes('?')?'&':'?')+'id='+id);
    await p.waitForFunction(()=>window.PRET===true,null,{timeout:60000});
    if(id[0]==='I'){
      await p.evaluate(()=>window.rendre&&window.rendre(window.DUREE||99));
      await p.screenshot({path:`${OUT}/${id}.png`});
      execSync(`ffmpeg -loglevel error -y -i ${OUT}/${id}.png -vf scale=540:-1 -q:v 3 ${AP}/${id}.jpg`);console.log('ok',id);
    }else{
      const fps=30,d=await p.evaluate(()=>window.DUREE);if(!(d>=4&&d<=15))throw new Error(id+' : DUREE manquante ou hors 4–15 s');
      const N=Math.round(d*fps),dir=`${OUT}/_f_${id}`;fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir);
      for(let i=0;i<N;i++){await p.evaluate(t=>window.rendre(t),i/fps);await p.screenshot({path:`${dir}/f${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:92});}
      execSync(`ffmpeg -loglevel error -y -framerate ${fps} -i ${dir}/f%04d.jpg -c:v libx264 -profile:v high -pix_fmt yuv420p -crf 18 -preset medium -movflags +faststart ${OUT}/${id}.mp4`);
      execSync(`ffmpeg -loglevel error -y -i ${OUT}/${id}.mp4 -vf scale=360:640 -c:v libx264 -pix_fmt yuv420p -crf 30 -movflags +faststart -an ${AP}/${id}.mp4`);
      execSync(`ffmpeg -loglevel error -y -i ${dir}/f${String(N-1).padStart(4,'0')}.jpg -vf scale=540:-1 -q:v 3 ${AP}/${id}.jpg`);
      fs.rmSync(dir,{recursive:true,force:true});console.log('ok',id,d+'s');
    }
    if(errs.length)console.log('ERREURS JS',id,errs.slice(0,3));
    await p.close();
  }
  await b.close();
})().catch(e=>{console.log('ÉCHEC',e.message);process.exit(1);});
