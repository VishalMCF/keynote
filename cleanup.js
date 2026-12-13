// Compare energy around the nominal attack with the preceding audio.
// Short Hann windows suppress leakage from adjacent keys.
function pianoCleanup(notes,pcm){
 const rate=22050,size=2304
 const window=new Float32Array(size)
 for(let i=0;i<size;i++)window[i]=.5-.5*Math.cos(2*Math.PI*i/size)
 function energy(pitch,time){
   const start=Math.round(time*rate)
   const a=2*Math.cos(2*Math.PI*440*2**((pitch-69)/12)/rate)
   let x=0,y=0
   for(let i=0;i<size;i++){
     const z=window[i]*(pcm[start+i]||0)+a*x-y
     y=x;x=z
   }
   return Math.sqrt(Math.max(0,x*x+y*y-a*x*y))
 }
 const kept=[],previous=new Map()
 for(let i=0;i<notes.length;i++){
   const note=notes[i],t=note.startTimeSeconds,p=note.pitchMidi
   let first=i,last=i
   while(first>0&&t-notes[first-1].startTimeSeconds<.055)first--
   while(last+1<notes.length&&notes[last+1].startTimeSeconds-t<.055)last++
   const nearby=notes.slice(first,last+1)
   const now=energy(p,t+.012),before=energy(p,t-.115)
   const prior=previous.get(p)
   const end=t+note.durationSeconds
   if(prior&&t-prior.startTimeSeconds-prior.durationSeconds<.045&&now<before*1.28){
     prior.durationSeconds=Math.max(prior.durationSeconds,end-prior.startTimeSeconds)
     continue
   }
   // An octave or twelfth over a bass attack is often part of its timbre.
   const harmonic=nearby.some(other=>{
     const interval=p-other.pitchMidi
     if(![12,19,24,28,31,36].includes(interval))return false
     if(note.amplitude<other.amplitude*.5)return true
     if(other.pitchMidi>40||interval>19||note.amplitude>other.amplitude||note.durationSeconds>other.durationSeconds*.45)return false
     return energy(other.pitchMidi,t+.012)<now*.22
   })
   const fading=before>now*1.2&&note.amplitude<.57
   // A ringing low string can produce a new detection at its second or
   // third harmonic even though there was no fresh attack there.
   const ringing=[12,19,36].some(interval=>{
     const bass=previous.get(p-interval)
     return bass&&bass.pitchMidi<=40&&t> bass.startTimeSeconds+.1&&
       t<bass.startTimeSeconds+bass.durationSeconds&&now<before*1.1&&note.amplitude<.55
   })
   const weak=nearby.some(other=>other.amplitude>note.amplitude*2&&note.durationSeconds<.16)
   if(harmonic||fading||weak||ringing)continue
   const copy={...note}
   kept.push(copy)
   previous.set(p,copy)
 }
 return kept
}
