const micButton=$('#micButton'),micPanel=$('#micPanel'),micStatus=$('#micStatus')
const micRange=$('#micRange'),micLevel=$('#micLevel'),micNote=$('#micNote')
let micStream,micSource,micTimer,micPrompt,micRequest=0,micKey=null
const micTracker=noteTracker((midi,time)=>{
 const key=midi-Number(micRange.value)
 const label=names[midi%12]+(Math.floor(midi/12)-1)
 micNote.textContent=label
 if(key<0||key>=buttons.length){
   micStatus.textContent=label+' is outside this range. Change the octave range.'
   return
 }
 micStatus.textContent='One note at a time · Use headphones for the app’s audio.'
 micKey=key
 buttons[key].classList.add('heardKey')
 play(key,{mic:true,time})
},(_,time)=>{
 if(micKey!==null){
   buttons[micKey].classList.remove('heardKey')
   releaseKey(micKey,{mic:true,time})
   micKey=null
 }
 micNote.textContent='—'
})
function stopMic(message=''){
 micRequest++
 clearInterval(micTimer)
 clearTimeout(micPrompt)
 micTracker.clear(ctx?.currentTime||0)
 micSource?.disconnect()
 micStream?.getTracks().forEach(track=>track.stop())
 micSource=micStream=null
 micButton.setAttribute('aria-pressed','false')
 micButton.textContent='Mic'
 micPanel.hidden=!message
 $('#micControls').hidden=true
 micStatus.textContent=message
}
async function startMic(){
 disconnectMidi()
 if(!navigator.mediaDevices?.getUserMedia)return stopMic('Microphone unavailable. Open this file in Chrome or use localhost.')
 const request=++micRequest
 micButton.textContent='Cancel'
 micPrompt=setTimeout(()=>{
   micStatus.textContent='Still waiting for the microphone. Check Chrome’s permission prompt and System Settings → Privacy & Security → Microphone. Cancel to retry.'
 },10000)
 micPanel.hidden=false
 micStatus.textContent='Allow microphone access to hear your keyboard. Audio stays on this device.'
 try{
   soundReady()
   const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,autoGainControl:false,noiseSuppression:false,echoCancellation:false}})
   if(request!==micRequest){stream.getTracks().forEach(t=>t.stop());return}
   clearTimeout(micPrompt)
   micStream=stream
   stream.getAudioTracks()[0].onended=()=>{if(micStream===stream)stopMic('Microphone disconnected. Click Mic to retry.')}
   micSource=ctx.createMediaStreamSource(stream)
   const analyser=ctx.createAnalyser()
   analyser.fftSize=ctx.sampleRate>60000?4096:2048
   const buffer=new Float32Array(analyser.fftSize)
   // Deliberately leave the analyser disconnected from the speakers.
   micSource.connect(analyser)
   micButton.textContent='Stop mic'
   micButton.setAttribute('aria-pressed','true')
   $('#micControls').hidden=false
   micStatus.textContent='Listening locally · Play middle C. Use headphones for the app’s audio.'
   let pauseUntil=0
   micTimer=setInterval(()=>{
     const now=ctx.currentTime
     analyser.getFloatTimeDomainData(buffer)
     const observation=estimatePitch(buffer,ctx.sampleRate,10**(-Number($('#micSensitivity').value)/20))
     micLevel.value=Math.min(1,observation.level*8)
     if(busy||session?.kind==='demo'||session?.kind==='ear'){
       pauseUntil=now+.15
       micTracker.clear(now)
       return
     }
     if(now>=pauseUntil)micTracker.feed(observation,now-buffer.length/(2*ctx.sampleRate))
   },12)
 }catch(error){
   if(request!==micRequest)return
   stopMic(error.name==='NotAllowedError'?'Microphone blocked. Allow access in Chrome and Mac microphone settings, then retry.':'Could not open the microphone. Check your input device and retry.')
 }
}
micButton.onclick=()=>micButton.getAttribute('aria-pressed')==='true'||micButton.textContent==='Cancel'?stopMic():startMic()
micRange.onchange=()=>{micTracker.clear(ctx.currentTime);micRange.blur()}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMic()})
window.addEventListener('pagehide',()=>stopMic())
