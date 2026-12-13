// Collect mono PCM for a single, explicitly requested match. No output audio.
class ClipSample extends AudioWorkletProcessor{
 constructor(){super();this.frame=0;this.data=new Float32Array(2048)}
 process(inputs){
  const pcm=inputs[0][0];if(!pcm)return true;
  if(!this.frame)this.start=currentTime;
  this.data.set(pcm,this.frame);this.frame+=pcm.length;
  if(this.frame===this.data.length){
   const block=this.data;
   this.port.postMessage({block,start:this.start},[block.buffer]);
   this.data=new Float32Array(2048);this.frame=0;
  }
  return true;
 }
}
registerProcessor('rift-sample',ClipSample);
