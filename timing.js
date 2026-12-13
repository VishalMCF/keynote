// Beat positions are relative to the first downbeat after the count-in.
function makeScore(pattern,seconds,offset=0){
 const events=pattern.filter(e=>e.keys.length).map(e=>({...e,hits:new Set()}))
 const tolerance=Math.min(.24,seconds*(pattern.some(e=>e.dur<1)?.24:.36))
 const perfect=Math.min(.095,tolerance*.65)
 const errors=[]
 let wrong=0,extra=0
 function press(key,time){
   const t=time-offset
   const event=events.filter(e=>Math.abs(t-e.at*seconds)<=tolerance)
     .sort((a,b)=>Math.abs(t-a.at*seconds)-Math.abs(t-b.at*seconds))[0]
   if(!event){extra++;return 'Off beat'}
   if(!event.keys.includes(key)||event.hits.has(key)){wrong++;return 'Check the notes'}
   event.hits.add(key)
   const delta=t-event.at*seconds
   errors.push(delta)
   if(event.hold)event.held=key
   if(event.hits.size===event.keys.length)event.delta=Math.max(...errors.slice(-event.keys.length).map(Math.abs))
   return Math.abs(delta)<=perfect?'On beat':Math.round(Math.abs(delta)*1000)+' ms '+(delta<0?'early':'late')
 }
 function release(key,time){
   const e=events.find(e=>e.held===key)
   if(!e)return
   delete e.held
   const diff=time-offset-(e.at+e.dur)*seconds
   e.durationOK=Math.abs(diff)<=Math.max(.16,seconds*.25)
   return e.durationOK?'Good hold':diff<0?'Hold longer':'Release sooner'
 }
 function result(){
   let best=0,run=0,good=0,miss=0,holds=0
   for(const e of events){
     if(e.delta===undefined)miss++
     if(e.hold&&!e.durationOK)holds++
     if(e.delta<=perfect&&(!e.hold||e.durationOK)){
       good++;best=Math.max(best,++run)
     }else run=0
   }
   const total=events.reduce((v,e)=>v+e.keys.length,0)
   return {accuracy:Math.round(100*good/Math.max(1,events.length+extra+wrong)),
     pitch:Math.round(100*errors.length/Math.max(1,total+wrong+extra)),best,good,miss,holds,wrong,extra,
     early:errors.filter(t=>t< -perfect).length,late:errors.filter(t=>t>perfect).length,
     mean:errors.length?Math.round(1000*errors.reduce((a,b)=>a+Math.abs(b),0)/errors.length):null}
 }
 return {press,release,result,events,tolerance}
}
function soundReady(){
 if(!ctx){ctx=new AudioContext();master=ctx.createGain();master.connect(ctx.destination);initMixer()}
 if(ctx.state!=='running')ctx.resume()
}
let clock=null
function tickSound(time,accent,output){
 const oscillator=ctx.createOscillator(),gain=ctx.createGain()
 oscillator.frequency.value=accent?1350:860
 gain.gain.setValueAtTime(accent?.36:.23,time)
 gain.gain.exponentialRampToValueAtTime(.0001,time+.055)
 oscillator.connect(gain).connect(output)
 oscillator.start(time);oscillator.stop(time+.06)
}
function halt(){
 if(!clock)return
 clearInterval(clock.interval)
 cancelAnimationFrame(clock.frame)
 for(const output of Object.values(clock.outputs))output.disconnect()
 clock=null
}
function startClock({tempo,anchor,count=0,beats=Infinity,audible=()=>true,paint,end,schedule}){
 halt();soundReady()
 const seconds=60/tempo,outputs={}
 for(const [key,channel] of Object.entries(channels)){
   outputs[key]=ctx.createGain()
   outputs[key].connect(channel)
 }
 const start=anchor??(ctx.currentTime+.12+count*seconds)
 const state=clock={seconds,start,outputs,elapsed:()=>ctx.currentTime-start}
 let next=-count
 function queue(){
   while(next<beats&&start+next*seconds<ctx.currentTime+.1){
     const when=start+next*seconds
     if(when>=ctx.currentTime){
       if(audible(next))tickSound(when,next%4===0,outputs.click)
       if(schedule)schedule(next,when,seconds,outputs.piano,outputs.tap)
     }
     next++
   }
 }
 function frame(){
   if(clock!==state)return
   const beat=state.elapsed()/seconds
   if(beat>=beats){halt();end?.();return}
   paint(beat,seconds)
   if(clock===state)state.frame=requestAnimationFrame(frame)
 }
 state.interval=setInterval(queue,22)
 queue();state.frame=requestAnimationFrame(frame)
}
