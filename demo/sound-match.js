'use strict';
importScripts('clock.js');
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
 let ref=null;
 self.onmessage=async({data})=>{
  try{
   if(!ref){
    const response=await fetch('capitol.bin');
    if(!response.ok)throw Error('reference');
    ref=new Int8Array(await response.arrayBuffer());
    if(ref.length!==602880)throw Error('reference');
   }
   const points=[];
   for(const {pcm,hz,t} of data.chunks){
    const match=SoundMatch.search(ref,SoundMatch.fingerprint(pcm,hz));
    if(match?.ok)points.push([match.at,t+match.center]);
    if(data.chunks.length>1)postMessage({progress:points.length});
   }
   const clean=SongClock.robust(points);
   postMessage({points:clean.length<2&&data.chunks.length>2?[]:clean});
  }catch{postMessage({error:'Couldn’t load the reference for this concert.'})}
 };
}
