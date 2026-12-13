// MIDI input is opt-in. No messages are sent to the instrument.
const midiButton=$('#midiButton'), midiBox=$('#midiBox'), midiPorts=$('#midiPorts')
const midiStatus=$('#midiStatus'), midiRange=$('#midiRange'), monitorPiano=$('#monitorPiano')
let midiAccess=null, midiPort=null, requestedPort='', midiAttempt=0
const depressed=new Map()
function releaseMidi(id){
 const note=depressed.get(id)
 if(!note)return
 depressed.delete(id)
 if(note.voice){
   note.voice.gain.gain.setTargetAtTime(0,ctx.currentTime,.025)
   note.voice.osc.stop(ctx.currentTime+.12)
 }
 if(![...depressed.values()].some(e=>e.n===note.n)){
   buttons[note.n].classList.remove('midiHeld')
   releaseKey(note.n)
 }
}
function clearMidi(){
 for(const id of depressed.keys())releaseMidi(id)
}
function monitorNote(n,velocity){
 soundReady()
 const osc=ctx.createOscillator(),gain=ctx.createGain(),t=ctx.currentTime
 osc.frequency.value=261.625565*2**(n/12)
 osc.type='triangle'
 gain.gain.setValueAtTime(0,t)
 gain.gain.linearRampToValueAtTime(.24*velocity/127,t+.008)
 gain.gain.exponentialRampToValueAtTime(.0001,t+6)
 osc.connect(gain).connect(channels.piano)
 osc.start();osc.stop(t+6.2)
 return {gain,osc}
}
function midiMessage({data}){
 if(document.hidden||data.length<3)return
 const [status,pitch,velocity]=data,command=status&240,channel=status&15
 const id=channel*128+pitch
 if(command===176&&[120,123].includes(pitch))return clearMidi()
 if(command===128||command===144&&!velocity)return releaseMidi(id)
 if(command!==144)return
 releaseMidi(id)
 const n=pitch-Number(midiRange.value)
 const label=names[pitch%12]+(Math.floor(pitch/12)-1)
 if(n<0||n>=buttons.length){
   midiStatus.textContent=label+' is outside the selected range.'
   return
 }
 const voice=monitorPiano.checked?monitorNote(n,velocity):null
 depressed.set(id,{n,voice})
 buttons[n].classList.add('midiHeld')
 midiStatus.textContent=label+' · Velocity '+velocity+' / 127'
 play(n,{midi:true})
}
function detachMidi(){
 clearMidi()
 if(!midiPort)return
 midiPort.onmidimessage=null
 midiPort.close().catch(()=>{})
 midiPort=null
}
function syncMidi(){
 if(!midiAccess)return
 const devices=[...midiAccess.inputs.values()].filter(p=>p.state==='connected')
 midiPorts.replaceChildren()
 devices.forEach(port=>midiPorts.add(new Option(port.name||'MIDI keyboard',port.id)))
 if(!requestedPort&&devices.length)requestedPort=devices[0].id
 const next=devices.find(p=>p.id===requestedPort)||null
 if(!next)midiPorts.add(new Option('Waiting for keyboard…',''))
 midiPorts.value=next?.id||''
 if(next&&next===midiPort)return
 detachMidi()
 midiButton.textContent=next?'● MIDI':'MIDI'
 midiButton.setAttribute('aria-pressed',!!next)
 if(!next){
   midiStatus.textContent='Connect your keyboard via USB or select a connected device.'
   return
 }
 midiPort=next
 midiPort.onmidimessage=midiMessage
 midiStatus.textContent='Connected. Play middle C to check the range.'
 midiPort.open().catch(()=>{
   if(midiPort===next){detachMidi();midiButton.textContent='MIDI';midiButton.setAttribute('aria-pressed','false');midiStatus.textContent='Could not open this device. Reconnect it and try again.'}
 })
}
function disconnectMidi(){
 midiAttempt++
 if(midiAccess)midiAccess.onstatechange=null
 midiAccess=null
 detachMidi()
 requestedPort=''
 midiButton.textContent='MIDI'
 midiButton.setAttribute('aria-pressed','false')
 midiButton.setAttribute('aria-expanded','false')
 midiBox.hidden=true
}
async function connectMidi(){
 const request=++midiAttempt
 midiBox.hidden=false
 midiButton.setAttribute('aria-expanded','true')
 $('#midiOptions').hidden=true
 if(!navigator.requestMIDIAccess){
   midiStatus.textContent='Web MIDI is unavailable. Try Chrome on your Mac or use Mic.'
   return
 }
 soundReady()
 midiStatus.textContent='Allow MIDI access in Chrome to connect your keyboard.'
 try{
   const access=await navigator.requestMIDIAccess({sysex:false})
   if(request!==midiAttempt)return
   stopMic()
   midiAccess=access
   midiAccess.onstatechange=syncMidi
   $('#midiOptions').hidden=false
   syncMidi()
 }catch(error){
   if(request===midiAttempt)midiStatus.textContent='MIDI access unavailable. Check Chrome’s MIDI permission and retry.'
 }
}
midiButton.onclick=()=>midiBox.hidden?connectMidi():disconnectMidi()
$('#disconnectMidi').onclick=disconnectMidi
midiPorts.onchange=()=>{requestedPort=midiPorts.value;syncMidi();midiPorts.blur()}
midiRange.value=readSetting('midiRange','60')
midiRange.onchange=()=>{clearMidi();saveSetting('midiRange',midiRange.value);midiRange.blur()}
monitorPiano.checked=readSetting('monitorPiano',false)
monitorPiano.onchange=()=>{clearMidi();saveSetting('monitorPiano',monitorPiano.checked)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearMidi()})
window.addEventListener('pagehide',disconnectMidi)
