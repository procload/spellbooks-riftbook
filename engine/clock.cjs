'use strict';
// Compact, non-playable fingerprints. 48 local spectral contrasts every 25 ms.
// Matching runs in a worker. Never send a recording to a server.
const SoundMatch=(()=>{
 const rate=8000,N=1024,H=200,B=48,fps=rate/H;
 const indices=new Int32Array(N),win=new Float32Array(N);
 const sin=new Float32Array(N/2),cos=new Float32Array(N/2),grid=[];
 for(let i=0;i<N;i++){
  win[i]=.5-.5*Math.cos(2*Math.PI*i/N);
  for(let b=0;b<10;b++)indices[i]=(indices[i]<<1)|((i>>b)&1);
  if(i<N/2){sin[i]=Math.sin(-2*Math.PI*i/N);cos[i]=Math.cos(2*Math.PI*i/N)}
 }
 for(let k=11;k<N/2;k++){
  const u=Math.log(k*rate/N/96)/Math.log(3550/96)*(B-1),i=Math.floor(u);
  if(i>=0&&i<B-1)grid.push([k,i,u-i]);
 }
 function fft(x,y){
  for(let step=1;step<N;step*=2){
   const stride=N/(2*step);
   for(let base=0;base<N;base+=2*step){
    for(let i=base,b=0;i<base+step;i++,b+=stride){
     const j=i+step,a=x[j]*cos[b]-y[j]*sin[b],c=x[j]*sin[b]+y[j]*cos[b];
     x[j]=x[i]-a;y[j]=y[i]-c;x[i]+=a;y[i]+=c;
    }
   }
  }
 }
 function sample(pcm,hz){
  if(hz===rate)return pcm;
  const ratio=hz/rate,out=new Float32Array(Math.floor(pcm.length/ratio));
  for(let i=0;i<out.length;i++){
   const k=Math.floor(i*ratio),to=Math.floor((i+1)*ratio);let s=0;
   for(let j=k;j<to;j++)s+=pcm[j];
   out[i]=to===k?pcm[k]:s/(to-k);
  }
  return out;
 }
 function fingerprint(input,hz=rate){
  const pcm=sample(input,hz),count=Math.floor(pcm.length/H);
  const log=new Float32Array(count*B),x=new Float32Array(N),y=new Float32Array(N);
  const temp=new Float32Array(B),out=new Int8Array(log.length);
  for(let f=0;f<count;f++){
   const a=f*H-N/2;
   for(let j=0;j<N;j++)x[indices[j]]=(pcm[a+j]||0)*win[j];
   y.fill(0);fft(x,y);temp.fill(0);
   for(const [k,i,u] of grid){
    const p=x[k]*x[k]+y[k]*y[k];
    temp[i]+=(1-u)*p;temp[i+1]+=u*p;
   }
   for(let b=0;b<B;b++)log[B*f+b]=Math.log(1e-10+temp[b]);
  }
  for(let f=0;f<count;f++){
   const a=Math.max(0,f-13),z=Math.min(count-1,f+13);
   let mean=0;
   for(let b=0;b<B;b++){
    let q=0;
    for(let i=a;i<=z;i++)q+=log[B*i+b];
    const d=log[B*f+b]-q/(z-a+1);
    temp[b]=Math.max(-3,Math.min(3,d));mean+=temp[b];
   }
   let norm=0;
   for(let b=0;b<B;b++){temp[b]-=.75*mean/B;norm+=temp[b]**2}
   const k=305/Math.max(3,Math.sqrt(norm));
   for(let b=0;b<B;b++)out[f*B+b]=Math.round(Math.max(-127,Math.min(127,k*temp[b])));
  }
  return out;
 }
 function search(ref,q){
  const n=ref.length/B,m=q.length/B,mid=Math.floor(m/2);
  if(m<fps*3||n<m)return null;
  const margin=14,sc=new Float32Array(n);
  const stride=Math.max(3,Math.floor(m/55));
  // Scan the whole reference so repeated verses compete for a match.
  for(let j=mid;j<n-(m-mid);j+=2){
   let dot=0;
   for(let k=margin;k<m-margin;k+=stride){
    const a=B*k,b=B*(j+k-mid);
    for(let u=0;u<B;u++)dot+=ref[b+u]*q[a+u];
   }
   sc[j]=dot;
  }
  function sim(center,slope){
   let dot=0,p=0,r=0;
   for(let k=margin;k<m-margin;k+=2){
    const b=B*Math.round(center+(k-mid)*slope);
    if(b<0||b>=ref.length)continue;
    for(let a=B*k,u=0;u<B;u++){
     const x=q[a+u],y=ref[b+u];dot+=x*y;p+=x*x;r+=y*y;
    }
   }
   return dot/Math.sqrt(Math.max(1,p*r));
  }
  const picks=[];
  for(let i=0;i<6;i++){
   let j=0;
   for(let a=1;a<n;a++)if(sc[a]>sc[j])j=a;
   if(sc[j]<=0)break;
   sc.fill(0,Math.max(0,j-fps),Math.min(n,j+fps+1));
   let score=-1,at=0,speed=1;
   for(let d=-4;d<=4;d++)for(let s=-4;s<=4;s++){
    const rate=1+s*.01,v=sim(j+d,rate);
    if(v>score){score=v;at=j+d;speed=rate}
   }
   const left=sim(at-1,speed),right=sim(at+1,speed);
   const delta=(right-left)/Math.max(1e-8,2*(2*score-left-right));
   picks.push({score,at:(at+Math.max(-.5,Math.min(.5,delta)))/fps,speed});
  }
  picks.sort((a,b)=>b.score-a.score);
  const best=picks[0];
  if(!best)return null;
  const gap=best.score-(picks[1]?.score||0);
  return {...best,center:mid/fps,gap,ok:best.score>=.16&&gap>=.055};
 }
 return {rate,fps,fingerprint,search};
})();
if(typeof module!=='undefined')module.exports=SoundMatch;

// Points have the form [time in reference, time in the target recording].
// Piecewise interpolation is reciprocal, so every tab seek inverts playback.
const SongClock=(()=>{
 function median(values){
  const s=values.slice().sort((a,b)=>a-b);
  return (s[Math.floor(s.length/2)]+s[Math.floor((s.length-1)/2)])/2;
 }
 function robust(points){
  const sorted=points.filter(v=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite)&&v[0]>=0&&v[1]>=0).sort((a,b)=>a[0]-b[0]);
  const a=sorted.filter((p,i)=>!i||p[0]-sorted[i-1][0]>=3);
  const slopes=[];
  a.forEach(([x,y],i)=>{
   for(const [xx,yy] of a.slice(i+1)){
    const k=(yy-y)/(xx-x);
    if(k>=.94&&k<=1.06)slopes.push(k);
   }
  });
  if(!slopes.length)return a.length===1?a:[];
  const k=median(slopes),b=median(a.map(([x,y])=>y-k*x));
  const selected=[];
  for(const point of a){
   const [x,y]=point;
   if(Math.abs(y-k*x-b)>.28)continue;
   if(selected.length){
    const [xx,yy]=selected.at(-1);
    if(Math.abs((y-yy)/(x-xx)-k)>.025)continue;
   }
   selected.push(point);
  }
  return selected.length>=Math.ceil(a.length*.66)?selected:[];
 }
 function warp(points){
  const pairs=robust(points);
  function map(x,i){
   if(!pairs.length)return x;
   if(pairs.length===1)return x-pairs[0][i]+pairs[0][1-i];
   const n=Math.min(pairs.length-2,Math.max(0,pairs.findLastIndex(a=>a[i]<=x)));
   const p=pairs[n],q=pairs[n+1];
   return p[1-i]+(x-p[i])*(q[1-i]-p[1-i])/(q[i]-p[i]);
  }
  return {pairs,video:t=>map(t,0),score:t=>map(t,1)};
 }
 return {robust,warp};
})();
if(typeof module!=='undefined')Object.assign(module.exports,SongClock);
