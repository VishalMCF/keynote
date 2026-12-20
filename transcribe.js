// Standard MIDI format 0 with a fixed user-supplied tempo and 480 ticks per beat.
function transcriptionMidi(notes,tempo){
 const ticks=t=>Math.max(0,Math.round(t*tempo*8))
 const us=Math.round(60000000/tempo)
 const track=[0,255,81,3,us>>16,(us>>8)&255,us&255]
 const events=[]
 for(const n of notes){
   const start=ticks(n.startTimeSeconds)
   events.push([start,144,n.pitchMidi,Math.max(1,Math.min(127,Math.round(n.amplitude*127)))])
   events.push([Math.max(start+1,ticks(n.startTimeSeconds+n.durationSeconds)),128,n.pitchMidi,0])
 }
 events.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 let last=0
 for(const [time,type,key,value] of events){
   let delay=time-last
   const bytes=[delay&127]
   while(delay>>=7)bytes.unshift((delay&127)|128)
   track.push(...bytes,type,key,value)
   last=time
 }
 track.push(0,255,47,0)
 const len=track.length
 return new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,len>>>24,(len>>>16)&255,(len>>>8)&255,len&255,...track])
}

// Mono 16-bit PCM at the same sample rate as the selected transcription clip.
function clipWav(pcm){
  const bytes=new Uint8Array(44+pcm.length*2),view=new DataView(bytes.buffer)
  const tag=(i,s)=>bytes.set(new TextEncoder().encode(s),i)
  tag(0,'RIFF');tag(8,'WAVEfmt ');tag(36,'data')
  for(const [i,v] of [[4,bytes.length-8],[16,16],[24,22050],[28,44100],[40,bytes.length-44]])view.setUint32(i,v,true)
  for(const [i,v] of [[20,1],[22,1],[32,2],[34,16]])view.setUint16(i,v,true)
  const peak=pcm.reduce((v,x)=>Math.max(v,Math.abs(x)),1)
  pcm.forEach((v,i)=>view.setInt16(44+i*2,Math.min(32767,Math.round(32768*v/peak)),true))
  return bytes
}

;(()=>{
 const modal=$('#transcriber'),status=$('#transStatus'),file=$('#clipFile'),record=$('#recordClip')
 const start=$('#clipStart'),length=$('#clipLength'),speed=$('#clipTempo'),tools=$('#clipTools')
 const result=$('#transResult'),save=$('#saveMidi'),meter=$('#transProgress'),cancel=$('#cancelTrans')
 const demo=$('#demoClip'),hear=$('#hearSource'),replay=$('#hearResult')
 const saveWav=$('#saveWav')
 let playbackId=0,grandBus,wavUrl
 function releaseWav(){
   if(wavUrl)URL.revokeObjectURL(wavUrl)
   wavUrl=null
   saveWav.removeAttribute('href')
 }
 let source,clip,worker,recording,generation=0,preview=[],playTimer,url,midi,original=[],edited=[],cleaned=[]
 const model=$('#transcriptionModel')
 // Retain edits separately so switching models on the same clip is instant.
 const comparisons=new Map()
 if(model)model.onchange=()=>{
   clearResult(true)
   const saved=comparisons.get(model.value)
   if(saved){
     original=saved.original
     cleaned=saved.cleaned
     showNotes()
   }else{
     status.textContent=(clip?'Press Transcribe':'Choose a clip and press Transcribe')+' to use '+model.selectedOptions[0].textContent+'.'
   }
 }
 function showNotes(){
   const local=model?.value==='transkun'
   $('#filterQuiet').closest('label').hidden=local
   if(model)save.download='keynote-'+model.value+'.mid'
   result.hidden=false
   restore()
 }
 const open=$('#transcribeOpen')
 const more=document.createElement('button')
 more.textContent='Transcribe'
 $('#extra').prepend(more)
 const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
 function show(){
   $('#extra').hidden=true
   if(busy){stop();render()}
   stopSession();stopMic()
   modal.showModal()
 }
 open.onclick=more.onclick=show
 $('#closeTranscribe').onclick=()=>modal.close()
 function stopPreview(){
   playbackId++
   grandBus?.disconnect();grandBus=null
   clearTimeout(playTimer)
   for(const node of preview){node.stop();node.disconnect()}
   preview=[]
   hear.textContent='Play original';replay.textContent='Play grand piano'
 }
 function clearResult(keepComparisons=false){
   if(!keepComparisons)comparisons.clear()
   stopPreview()
   result.hidden=true
   if(url)URL.revokeObjectURL(url)
   url=null;save.removeAttribute('href')
   edited=[];original=[];cleaned=[]
 }
 function busyUI(active){
   if(model)model.disabled=active
   tools.inert=active
   file.disabled=demo.disabled=$('#pianoClip').disabled=active
   record.disabled=active&&!recording
   cancel.hidden=!active
   if(!active)meter.hidden=true
 }
 function releaseRecording(){
   if(!recording)return
   clearInterval(recording.timer)
   recording.stream.getTracks().forEach(track=>track.stop())
   recording=null
   record.classList.remove('recording');record.textContent='Record mic'
 }
 function abort(){
   generation++
   worker?.terminate();worker=null
   if(recording){
     recording.rec.onstop=null
     if(recording.rec.state!=='inactive')recording.rec.stop()
     releaseRecording()
   }
   stopPreview();busyUI(false)
   status.textContent='Cancelled.'
 }
 cancel.onclick=abort
 modal.onclose=()=>{if(!cancel.hidden)abort();stopPreview()}
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&recording)abort()})
 function select(buffer,title){
   clearResult()
   source=buffer
   start.value=0;start.max=Math.max(0,buffer.duration-.1)
   length.value=Math.min(60,buffer.duration).toFixed(1)
   $('#sourceName').textContent=title+' · '+buffer.duration.toFixed(1)+' s'
   tools.hidden=false;busyUI(false);trim()
 }
 function trim(){
   clearResult()
   const from=clamp(+start.value,0,Math.max(0,source.duration-.1))
   const duration=clamp(+length.value||.1,.1,Math.min(source.duration-from,60))
   start.value=+from.toFixed(2);length.value=+duration.toFixed(2)
   const sr=source.sampleRate,offset=Math.floor(sr*from)
   clip=source.getChannelData(0).slice(offset,offset+Math.round(duration*sr))
   releaseWav()
   wavUrl=URL.createObjectURL(new Blob([clipWav(clip)],{type:'audio/wav'}))
   saveWav.href=wavUrl
   saveWav.download='keynote-'+new Date().toISOString().slice(0,19).replace(/:/g,'-')+'.wav'
   const c=$('#wave').getContext('2d')
   c.fillStyle='#302943';c.fillRect(0,0,1100,180)
   c.fillStyle='#b7a6ff'
   let peak=0
   for(const v of clip)peak=Math.max(peak,Math.abs(v))
   for(let x=0;x<550;x++){
     let max=0
     for(let i=Math.floor(x*clip.length/550);i<(x+1)*clip.length/550;i++)max=Math.max(max,Math.abs(clip[i]))
     const h=Math.max(1,78*max/Math.max(.02,peak))
     c.fillRect(x*2,90-h,1.6,h*2)
   }
   status.textContent='Save WAV to share the selected audio, or press Transcribe to create MIDI.'
 }
 start.onchange=length.onchange=trim
 speed.onchange=()=>{speed.value=clamp(Math.round(+speed.value||90),35,200);if(edited.length)exportNotes()}
 async function decode(blob,title){
   const job=++generation
   busyUI(true);clearResult();tools.hidden=true
   releaseWav()
   source=clip=null
   status.textContent='Reading audio on this device…'
   try{
     if(blob.size>64*1024*1024)throw Error('large')
     const audio=await new OfflineAudioContext(1,1,22050).decodeAudioData(await blob.arrayBuffer())
     if(job!==generation)return
     if(audio.duration<.1)throw Error('short')
     const mono=new OfflineAudioContext(1,audio.length,22050)
     const node=mono.createBufferSource()
     node.buffer=audio;node.connect(mono.destination);node.start()
     const buffer=await mono.startRendering()
     if(job===generation)select(buffer,title)
   }catch(err){
     if(job!==generation)return
     busyUI(false)
     status.textContent=err.message==='large'?'Choose a file under 64 MB.':'Could not decode the audio. Try a WAV, MP3 or a shorter clip.'
   }
 }
 file.onchange=()=>{
   const item=file.files[0]
   file.value=''
   if(item)decode(item,item.name)
 }
 record.onclick=async()=>{
   if(recording){if(recording.rec.state==='recording')recording.rec.stop();return}
   const job=++generation
   stopPreview();busyUI(true)
   status.textContent='Allow microphone access to record up to 60 seconds.'
   let stream
   try{
     if(!window.MediaRecorder)throw Error()
     stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false}})
     if(job!==generation||document.hidden){stream.getTracks().forEach(t=>t.stop());if(job===generation)abort();return}
     const rec=new MediaRecorder(stream),parts=[],begin=performance.now()
     rec.ondataavailable=e=>parts.push(e.data)
     rec.onstop=()=>{
       if(job!==generation)return
       releaseRecording()
       decode(new Blob(parts,{type:rec.mimeType}),'Mic recording')
     }
     rec.onerror=()=>{abort();status.textContent='Recording failed. Try choosing an audio file.'}
     recording={stream,rec}
     function update(){
       const t=(performance.now()-begin)/1000
       status.textContent='Recording · '+Math.floor(t)+' / 60 seconds'
       if(t>=60&&rec.state==='recording')rec.stop()
     }
     rec.start()
     record.disabled=false;record.textContent='Stop recording';record.classList.add('recording')
     recording.timer=setInterval(update,200);update()
   }catch{
     stream?.getTracks().forEach(t=>t.stop())
     if(job===generation){releaseRecording();busyUI(false);status.textContent='Microphone unavailable. Allow access or choose a file.'}
   }
 }
 $('#pianoClip').onclick=async()=>{
   const job=++generation
   stopPreview();busyUI(true)
   status.textContent='Preparing the two-hand piano example…'
   try{
     const notes=[]
     const add=(pitch,time,duration,v)=>notes.push({pitch,time,duration,v})
     const bars=[[36,48,55,64,72,76],[33,48,57,64,74,72],[41,48,57,65,69,72],[43,50,55,62,71,74]]
     bars.forEach(([bass,low,mid,high,first,second],i)=>{
       const t=i*2+.1
       add(bass,t,1.8,.55);add(low,t+.5,.8,.45);add(mid,t+.515,.84,.47)
       add(high,t+.53,.9,.51);add(first,t,.92,.76);add(second,t+1,.9,.82)
     })
     const bank=await grand.prepare(notes.map(n=>n.pitch))
     if(job!==generation)return
     const offline=new OfflineAudioContext(1,9*22050,22050)
     for(const n of notes)grand.strike(bank,offline.destination,n.pitch,n.time,n.duration,n.v)
     const audio=await offline.startRendering()
     if(job!==generation)return
     speed.value=120
     select(audio,'Two hands · Bass, chords and melody')
   }catch{
     if(job!==generation)return
     busyUI(false);status.textContent='Could not load piano samples. Reopen online to retry.'
   }
 }
 demo.onclick=()=>{
   const sr=22050,audio=new OfflineAudioContext(1,1,sr).createBuffer(1,6*sr,sr)
   const data=audio.getChannelData(0)
   const line=[[60],[62],[64],[65],[67],[65],[64],[62],[60,64,67]]
   line.forEach((keys,i)=>keys.forEach(key=>{
     const at=Math.round((.1+i*.5)*sr),dur=i===8?1.5:.46
     for(let j=0;j<dur*sr;j++){
       const t=j/sr,phi=2*Math.PI*440*2**((key-69)/12)*t
       const env=Math.min(1,t*300,(dur-t)*35)*Math.exp(-2.6*t)
       data[at+j]+=.22*env*(Math.sin(phi)+.38*Math.sin(2*phi)+.12*Math.sin(3*phi))
     }
   }))
   speed.value=120
   select(audio,'Sample · C to G and back with a C major chord')
 }
 async function playPreview(button){
   const playing=button.textContent==='Stop'||button.textContent==='Loading piano…'
   stopPreview()
   if(playing)return
   soundReady()
   const request=playbackId
   let duration=clip.length/22050
   if(button===hear){
     const node=ctx.createBufferSource(),buf=ctx.createBuffer(1,clip.length,22050)
     buf.copyToChannel(clip,0);node.buffer=buf;node.connect(master);node.start()
     preview.push(node)
   }else{
     button.textContent='Loading piano…'
     try{
       const bank=await grand.prepare(edited.map(note=>note.pitchMidi))
       if(request!==playbackId)return
       grandBus=grand.bus(channels.piano)
       const t=ctx.currentTime+.09
       for(const note of edited){
         preview.push(grand.strike(bank,grandBus,note.pitchMidi,t+note.startTimeSeconds,note.durationSeconds,note.amplitude))
         duration=Math.max(duration,note.startTimeSeconds+note.durationSeconds+.9)
       }
     }catch(error){
       if(request===playbackId){stopPreview();status.textContent='Could not load the grand piano. Reopen online and retry.'}
       return
     }
   }
   button.textContent='Stop'
   playTimer=setTimeout(stopPreview,duration*1000+150)
 }
 hear.onclick=()=>playPreview(hear)
 replay.onclick=()=>playPreview(replay)
 function exportNotes(){
   stopPreview()
   if(url)URL.revokeObjectURL(url)
   save.hidden=replay.disabled=$('#practiceResult').disabled=!edited.length
   status.textContent=edited.length+(edited.length===1?' note · ':' notes · ')+(clip.length/22050).toFixed(1)+' seconds. Listen for missed or extra notes.'
   midi=transcriptionMidi(edited,+speed.value)
   url=URL.createObjectURL(new Blob([midi],{type:'audio/midi'}))
   save.href=url
 }
 function renderEditor(){
   const list=$('#noteTable')
   list.replaceChildren()
   for(const n of edited){
     const row=document.createElement('div')
     const time=document.createElement('span'),pitch=document.createElement('strong')
     time.textContent=n.startTimeSeconds.toFixed(2)+' s'
     const label=()=>pitch.textContent=names[n.pitchMidi%12]+(Math.floor(n.pitchMidi/12)-1)
     label();row.append(time,pitch)
     for(const [icon,action] of [['−',-1],['+',1],['×',0]]){
       const b=document.createElement('button')
       b.textContent=icon;b.title=action?'Adjust by one semitone':'Remove note'
       b.onclick=()=>{
         if(action){n.pitchMidi=clamp(n.pitchMidi+action,21,108);label()}
         else{n.removed=true;edited.splice(edited.indexOf(n),1);row.remove()}
         exportNotes()
       }
       row.append(b)
     }
     list.append(row)
   }
   exportNotes()
 }
 function restore(){
   const clean=$('#filterQuiet').checked
   edited=(clean?cleaned:original).filter(note=>!note.removed)
   renderEditor()
 }
 $('#filterQuiet').onchange=restore
 $('#undoNotes').onclick=()=>{for(const n of [...original,...cleaned]){n.pitchMidi=n.detectedPitch;n.removed=false}restore()}
 $('#practiceResult').onclick=()=>{
   try{
     const arrangement=readMelody(midi.buffer)
     const beatsPerSecond=+speed.value/60
     const offset=Math.round(edited[0].startTimeSeconds*beatsPerSecond*2)/2
     arrangement.performance=edited.map(n=>({
       pitch:n.pitchMidi,velocity:n.amplitude,at:Math.max(0,n.startTimeSeconds*beatsPerSecond-offset),
       dur:n.durationSeconds*beatsPerSecond
     }))
     arrangement.hint='Listen plays the full transcription. For practice, follow the simplified melody on the keys.'
     modal.close()
     if(mode!==10)tabs[10].click()
     uploaded=arrangement
     if(songs.length===3)songs.push(['Imported melody'])
     bpm.value=speed.value
     chooseLesson(3)
   }catch(e){status.textContent=e.message}
 }
 function loadEngine(){
   if(window.basicPitchWorker)return Promise.resolve()
   return new Promise((resolve,reject)=>{
     const s=document.createElement('script')
     s.src='./pitch-engine.js';s.onload=resolve;s.onerror=reject
     document.head.append(s)
   })
 }
 $('#convert').onclick=async()=>{
   const job=++generation
   clearResult(true);busyUI(true)
   if(model)comparisons.delete(model.value)
   meter.hidden=false
   const local=model?.value==='transkun'
   meter.value=0
   if(local)meter.removeAttribute('value')
   status.textContent=local?'Transcribing with Transkun V2 on this Mac…':'Loading Basic Pitch…'
   function finish(notes){
     if(job!==generation)return
     worker.terminate();worker=null;busyUI(false)
     original=notes.map(n=>({...n,detectedPitch:n.pitchMidi}))
     cleaned=local?original:pianoCleanup(original,clip)
     if(!cleaned.length&&!local)$('#filterQuiet').checked=false
     if(!original.length){status.textContent='No clear notes detected. Try a louder solo piano passage.';return}
     if(model)comparisons.set(model.value,{original,cleaned})
     showNotes()
   }
   function fail(){
     if(job!==generation)return
     abort();status.textContent=local?'Transkun V2 failed. Check the Mac server or try a shorter clip.':'Could not run Basic Pitch. Reopen online or try a shorter clip.'
   }
   try{
     if(local){
       const controller=new AbortController()
       worker={terminate:()=>controller.abort()}
       const response=await fetch('/api/transkun',{
         method:'POST',signal:controller.signal,
         headers:{'Content-Type':'application/octet-stream'},body:clip
       })
       if(!response.ok)throw Error(response.status)
       finish(await response.json())
       return
     }
     await loadEngine()
     if(job!==generation)return
     const path=URL.createObjectURL(new Blob([window.basicPitchWorker],{type:'text/javascript'}))
     try{worker=new Worker(path)}finally{URL.revokeObjectURL(path)}
     worker.onerror=fail
     worker.onmessage=({data})=>{
       if(job!==generation)return
       if(data.error){console.error(data.error);fail();return}
       if(data.fraction!==undefined){
         meter.value=data.fraction
         status.textContent='Transcribing locally · '+Math.round(data.fraction*100)+'%'
         return
       }
       finish(data.notes)
     }
     worker.postMessage(clip)
   }catch{fail()}
 }
 function openFromLink(){
   if(!modal.open&&location.hash==='#transcribe')show()
 }
 window.addEventListener('hashchange',openFromLink)
 if(location.pathname.endsWith('/transcribe.html'))show()
 else openFromLink()
})()
