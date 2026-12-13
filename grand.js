// Recordings from Alexander Holm's Salamander Grand. See piano-credits.txt.
const grand=(()=>{
 const buffers=new Map()
 let loading
 function loadSamples(){
   if(window.grandSamples)return Promise.resolve()
   if(!loading)loading=new Promise((resolve,reject)=>{
     const script=document.createElement('script')
     script.src='./grand-samples.js'
     script.onload=resolve
     script.onerror=()=>{loading=null;reject(Error('Piano samples unavailable. Reopen online and try again.'))}
     document.head.append(script)
   })
   return loading
 }
 const nearest=pitch=>Math.min(108,Math.max(21,Math.round(pitch/3)*3))
 async function decode(key){
   const bytes=Uint8Array.from(atob(window.grandSamples[key]),c=>c.charCodeAt(0))
   const buffer=await ctx.decodeAudioData(bytes.buffer)
   const data=buffer.getChannelData(0)
   let peak=0,first=-1
   for(let i=0;i<Math.min(data.length,buffer.sampleRate*.4);i++){
     const value=Math.abs(data[i])
     peak=Math.max(peak,value)
     if(first<0&&value>.002)first=i
   }
   // Preserve relative register levels while smoothing individual recording levels.
   return {buffer,offset:Math.max(0,first/buffer.sampleRate-.003),trim:Math.sqrt(.24/Math.max(.07,peak))}
 }
 async function prepare(pitches){
   soundReady()
   await loadSamples()
   for(const key of new Set(pitches.map(nearest))){
     if(!buffers.has(key))buffers.set(key,decode(key).catch(e=>{buffers.delete(key);throw e}))
     await buffers.get(key)
   }
   const bank=new Map()
   for(const key of new Set(pitches.map(nearest)))bank.set(key,await buffers.get(key))
   return bank
 }
 function strike(bank,output,pitch,time,duration,velocity=.7){
   const context=output.context
   const key=nearest(pitch),sample=bank.get(key)
   const node=context.createBufferSource(),gain=context.createGain(),filter=context.createBiquadFilter()
   node.buffer=sample.buffer
   node.playbackRate.value=2**((pitch-key)/12)
   const v=Math.min(1,Math.max(.04,velocity))
   filter.type='lowpass'
   filter.frequency.value=Math.min(context.sampleRate*.499,19000,1600+v*v*15500+Math.max(0,pitch-65)*80)
   filter.Q.value=-3
   const level=sample.trim*(.08+1.06*v**1.35)
   const release=time+Math.max(.065,duration)
   const tail=pitch>=88?.85:pitch<48?.48:.36
   gain.gain.setValueAtTime(level,time)
   gain.gain.setTargetAtTime(.00001,release,tail/5)
   node.connect(filter).connect(gain).connect(output)
   node.start(time,sample.offset)
   node.stop(release+tail)
   return node
 }
 function bus(output){
   const compressor=output.context.createDynamicsCompressor()
   compressor.threshold.value=-13
   compressor.knee.value=12
   compressor.ratio.value=4
   compressor.attack.value=.005
   compressor.release.value=.22
   compressor.connect(output)
   return compressor
 }
 return {prepare,strike,bus}
})()
