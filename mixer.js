const channels={}
const levels={master:volume,piano:$('#pianoLevel'),click:$('#clickLevel'),tap:$('#tapLevel')}
let previousLevel=65,clapBuffer
function updateLevel(key){
 const input=levels[key],value=+input.value
 input.nextElementSibling.textContent=value+'%'
 const gain=key==='master'?master:channels[key]
 if(gain)gain.gain.setTargetAtTime(value/100,ctx.currentTime,.006)
 if(key==='master'){
   $('#mute').innerHTML=icon('M11 4L5 9H2V15H5L11 20Z'+(value?'M15 8Q19 12 15 16M18 5Q25 12 18 19':'M16 9L22 15M22 9L16 15'))
   $('#mute').setAttribute('aria-label',value?'Mute sound':'Unmute sound')
 }
 try{localStorage.setItem('keynote.volume.'+key,input.value)}catch{}
}
for(const [key,input] of Object.entries(levels)){
 try{input.value=localStorage.getItem('keynote.volume.'+key)??input.value}catch{}
 input.oninput=()=>updateLevel(key)
 updateLevel(key)
}
$('#mute').onclick=()=>{
 if(+volume.value){previousLevel=+volume.value;volume.value=0}
 else volume.value=previousLevel
 updateLevel('master')
}
function mixerOpen(open){
 $('#mixer').hidden=!open
 $('#mixToggle').setAttribute('aria-expanded',open)
}
$('#mixToggle').onclick=()=>mixerOpen($('#mixer').hidden)
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#mixBox'))mixerOpen(false)})
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('#mixer').hidden){mixerOpen(false);$('#mixToggle').focus()}
})
function initMixer(){
 master.gain.value=+volume.value/100
 for(const key of ['piano','click','tap']){
   const channel=channels[key]=ctx.createGain()
   channel.gain.value=+levels[key].value/100
   channel.connect(master)
 }
 // Three short noise bursts followed by a diffuse tail make a hand clap.
 clapBuffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.16),ctx.sampleRate)
 const data=clapBuffer.getChannelData(0)
 for(let i=0;i<data.length;i++){
   const t=i/ctx.sampleRate
   const envelope=t<.03?Math.exp(-350*(t%.01)):Math.exp(-36*(t-.03))
   data[i]=(Math.random()*2-1)*envelope
 }
}
function clap(time,output){
 soundReady()
 const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
 source.buffer=clapBuffer
 filter.type='bandpass'
 filter.frequency.value=1700
 filter.Q.value=.65
 source.connect(filter).connect(output??channels.tap)
 source.start(time??ctx.currentTime)
}
