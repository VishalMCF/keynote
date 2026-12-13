// Estimate a single fundamental using the cumulative normalized difference
// between a waveform and delayed copies. Reject weak or ambiguous periods.
function estimatePitch(samples,rate,threshold){
 const stride=Math.max(1,Math.floor(rate/22050))
 const sr=rate/stride
 const size=Math.floor(samples.length/stride)
 const limit=Math.ceil(sr/115),width=size-limit
 let power=0
 for(let i=size-128;i<size;i++)power+=samples[i*stride]**2
 const level=Math.sqrt(power/128)
 if(level<threshold||width<limit)return {level,midi:null}
 const diff=new Float32Array(limit+1)
 let total=0
 for(let lag=1;lag<=limit;lag++){
   let sum=0
   for(let i=0;i<width;i++){
     const d=samples[i*stride]-samples[(i+lag)*stride]
     sum+=d*d
   }
   total+=sum
   diff[lag]=total?sum*lag/total:1
   const k=lag-1
   if(k<3||diff[k]>.16||diff[k]>=diff[lag]||diff[k]>diff[k-1])continue
   const shift=.5*(diff[k-1]-diff[lag])/(diff[k-1]+diff[lag]-2*diff[k])
   const frequency=sr/(k+shift)
   const pitch=69+12*Math.log2(frequency/440)
   const midi=Math.round(pitch)
   if(midi<48||midi>96||Math.abs(pitch-midi)>.39)break
   return {level,midi}
 }
 return {level,midi:null}
}

function noteTracker(onPress,onRelease){
 let active=null,pending=null,since=0,low=Infinity,last=-Infinity
 function clear(time){
   if(active!==null)onRelease(active,time)
   active=pending=null
   low=Infinity
 }
 function feed({midi,level},time){
   if(pending!==midi){pending=midi;since=time}
   if(midi===null){
     if(time-since>=.04&&active!==null)clear(since)
     return
   }
   // A distinct new attack can repeat the same key before its tail disappears.
   if(midi===active){
     low=Math.min(low,level)
     if(time-last<.14||level<low*3.5)return
     since=time
   }else if(time-since<.024)return
   if(active!==null)onRelease(active,since)
   active=midi;last=since;low=level
   onPress(midi,since)
 }
 return {feed,clear}
}
