const bpm=$('#bpm'),track=$('#track'),run=$('#run'),tap=$('#tap'),feedback=$('#feedback'),report=$('#report')
const pulses=Array.from($('#pulses').children)
const tempo=()=>Math.min(200,Math.max(35,Math.round(+bpm.value||60)))
let songRequest=0
let session=null,lesson,echoPattern,courseIndex,patternStyle='Block chords',wins=0,winKey='',offset=0
const rootsByMode={6:0,7:0,8:0}
const coursesDone={}
function readSetting(key,fallback){
 try{return JSON.parse(localStorage.getItem('keynote.'+key))??fallback}catch{return fallback}
}
function saveSetting(key,value){
 try{localStorage.setItem('keynote.'+key,JSON.stringify(value))}catch{}
}
offset=readSetting('offset',0)
bpm.value=readSetting('tempo',60)
const options=document.createElement('div')
options.id='courseOptions'
$('#browse').after(options)
options.innerHTML='<select id="tonic" aria-label="Musical key"></select><select id="style" aria-label="Accompaniment style"><option>Block chords</option><option>Broken chords</option><option>Arpeggios</option></select>'
keyNames.forEach((key,i)=>$('#tonic').add(new Option('Key of '+key,i)))
$('#tonic').onchange=()=>{rootsByMode[mode]=+$('#tonic').value;reset()}
$('#style').onchange=()=>{patternStyle=$('#style').value;reset()}
function loadCourse(){
 coursesDone[mode]=new Set(readSetting('done'+mode,[]))
 courseIndex=readSetting('index'+mode,0)
 if(!courseLists[mode][courseIndex])courseIndex=0
}
function chooseLesson(i){
 if(drawer.open)drawer.close()
 courseIndex=i
 saveSetting('index'+mode,i)
 if(mode===5)bpm.value=i===6?50:60
 reset()
}
function markDone(){
 if(mode===10&&courseIndex===3)return
 coursesDone[mode].add(courseIndex)
 saveSetting('done'+mode,[...coursesDone[mode]])
 saveSetting('index'+mode,Math.min(courseIndex+1,courseLists[mode].length-1))
 courseRail()
}
function courseRail(){
 const list=$('#scaleList'),items=courseLists[mode],done=coursesDone[mode]
 $('#railTitle').textContent=sectionNames[mode]
 $('#count').textContent=done.size+' / '+items.length
 sidecar.setAttribute('aria-label',sectionNames[mode]+' lessons')
 $('progress').hidden=false
 $('progress').max=items.length
 $('progress').value=done.size
 $('progress').setAttribute('aria-label','Lessons completed')
 $('#roots').hidden=true
 list.replaceChildren()
 items.forEach(([title],i)=>{
   const heading=practiceGroups[mode][i]
   if(heading){const h=document.createElement('h4');h.textContent=heading;list.append(h)}
   const b=document.createElement('button')
   b.innerHTML='<span>'+(done.has(i)?'✓':String(i+1).padStart(2,'0'))+'</span>'+title
   if(done.has(i))b.className='passed'
   if(i===courseIndex)b.setAttribute('aria-current','step')
   b.onclick=()=>chooseLesson(i)
   list.append(b)
 })
 requestAnimationFrame(revealSelection)
}
function configureStudio(){
 drawDaily()
 configureRoll()
 const advanced=mode>=5
 if(!advanced)lesson=null
 $('time').textContent='0:00'
 options.hidden=!(mode in rootsByMode)
 $('#style').hidden=mode!==6
 $('#tonic').value=rootsByMode[mode]||0
 $('main').classList.toggle('course',advanced)
 $('#timeline').hidden=!advanced
 seq.hidden=advanced
 $('#art').style.visibility=advanced?'hidden':''
 report.hidden=true
 feedback.textContent=''
 if(advanced){
   $('main').classList.add('scales')
   sidecar.hidden=$('#browse').hidden=false
   $('.selectors').hidden=$('#scaleControls').hidden=customMenu.hidden=true
 }
}
function setupSession(){
 const enabled=mode===0||mode>=3
 $('time').textContent='0:00'
 track.hidden=!enabled||!!lesson?.listenOnly||!!lesson?.free
 run.hidden=!enabled||!!lesson?.listenOnly
 tap.hidden=!lesson?.tap
 $('.loop').hidden=!enabled
 if(mode===5||mode===11)track.value='Practice'
 else track.value='Learn'
 showMode()
}
function showMode(){
 const learn=track.value==='Learn'
 if(!learn&&lesson?.free)track.value='Practice'
 run.hidden=mode===1||mode===2||lesson?.listenOnly||learn
 run.textContent=track.value==='Perform'?'Start performance':'Start practice'
 $('#loop').disabled=learn||lesson?.listenOnly
 feedback.textContent=mode===1||mode===2?'':lesson?.listenOnly?'Press Listen to begin':learn?'Play at your own pace':'Four clicks, then play'
 if(mode>=5)paintLesson()
}
track.onchange=()=>{
 if(session)stopSession()
 if(mode>=5){pos=0;matched.clear();complete=false;courseView()}
 showMode()
}
function resetCourse(){
 lesson=mode===10&&courseIndex===3?uploaded:buildLesson(mode,courseIndex,rootsByMode[mode],patternStyle)
 pos=0;matched.clear();complete=false
 buttons.forEach((b,n)=>{b.querySelector('b').textContent=name(n);b.setAttribute('aria-label',name(n)+(4+Math.floor(n/12)))})
 courseRail()
 courseView()
 setupSession()
}
function courseView(msg){
 $('.eyebrow').textContent='Lesson '+(courseIndex+1)+' / '+courseLists[mode].length+' · '+Math.ceil(lesson.length/4)+' bars'
 $('h2').textContent=lesson.title
 $('p').textContent=msg||lesson.hint
 listen.disabled=false
 listen.textContent=complete?(courseIndex===courseLists[mode].length-1?'Review lessons':'Next lesson'):'▶  Listen'
 $('#restart').lastChild.textContent='Restart'
 paintLesson()
}
function lightKeys(pitches){
 buttons.forEach((b,n)=>b.classList.toggle('target',pitches.includes(n)))
}
function paintLesson(index=pos,beat=null){
 const {events,length}=lesson
 const e=events[index]
 if(mode===10&&beat===null)paintRoll(complete?length:e?.at??0)
 const blind=session?.kind==='play'&&track.value==='Perform'
 const bar=Math.floor((beat===null?e?.at??(length-.01):Math.max(0,beat))/4)
 const start=bar*4
 const chunks=events.filter(item=>item.at>=start&&item.at<start+4)
 const ruler=$('#ruler')
 ruler.innerHTML=repeat(8,i=>'<b>'+(i%2?'&':i/2+1)+'</b>')
 const tiles=$('#tiles')
 tiles.replaceChildren()
 chunks.forEach(item=>{
   const tile=document.createElement('b')
   tile.style.flex=String(item.dur)
   tile.textContent=blind?'•':item.label
   if(!blind&&item===e&&!complete)tile.className='active'
   if(!item.keys.length&&!lesson.listenOnly)tile.classList.add('rest')
   tiles.append(tile)
 })
 $('#timeline i').hidden=beat===null||beat<0||blind
 lightKeys(blind||complete||!e?[]:e.keys.filter(n=>!matched.has(n)))
 if(!blind&&!complete&&e&&mode!==5&&!lesson.free){
   const j=events.indexOf(e)
   $('.eyebrow').textContent='Bar '+(bar+1)+' / '+Math.ceil(length/4)+' · '+e.label+(events[j+1]?'  →  '+events[j+1].label:'')
 }
}
function learnKey(n,input){
 if(input?.mic||input?.midi)return scoreLearnKey(n)
 if(n>=0)tone(n)
 else clap()
 scoreLearnKey(n)
}
function scoreLearnKey(n){
 if(lesson.tap)n=-1
 if(complete||lesson.listenOnly)return
 if(track.value!=='Learn'){feedback.textContent='Press Start when ready';return}
 const event=lesson.events[pos]
 if(!event.keys.includes(n)){feedback.textContent='Try the highlighted notes';return}
 matched.add(n)
 if(matched.size<event.keys.length){paintLesson();return}
 matched.clear()
 do{pos++}while(lesson.events[pos]?.keys.length===0)
 if(pos===lesson.events.length){complete=true;markDone();courseView('Well played! Try Practice mode to play this lesson in time.')}
 else paintLesson()
 feedback.textContent=complete?'Complete':'Good · '+pos+' / '+lesson.events.length
}
async function courseListen(){
 if(complete)return chooseLesson((courseIndex+1)%courseLists[mode].length)
 if(mode===10){
   stopSession()
   const request=++songRequest
   listen.disabled=true
   listen.textContent='Loading piano…'
   const performance=lesson.performance||lesson.events.flatMap(e=>e.keys.map(n=>({at:e.at,dur:e.dur*.93,pitch:n+60,velocity:.72})))
   try{
     const bank=await grand.prepare(performance.map(n=>n.pitch))
     if(request!==songRequest)return
     begin('demo',undefined,{bank,performance})
   }catch{
     if(request===songRequest)courseView('Could not load piano samples. Reopen online to refresh the offline files.')
   }
   return
 }
 begin('demo')
}
function currentLesson(){
 if(mode>=5)return lesson
 if(mode===1&&id===5)return {tap:true,events:echoPattern.map(at=>({keys:[-1],at,dur:.5})),length:4}
 const chord=mode===4
 return {length:chord?4:notes.length,events:chord?[{at:0,dur:4,keys:notes}]:notes.map((n,i)=>({at:i,dur:1,keys:[n]}))}
}
function beatDisplay(beat,seconds,hidden=false){
 const index=((Math.floor(beat)%4)+4)%4
 pulses.forEach((p,i)=>p.classList.toggle('lit',i===index&&!hidden))
 const t=Math.max(0,Math.floor(beat*seconds))
 $('time').textContent=hidden?'–:––':Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
}
function lockControls(locked){
 for(const el of [bpm,$('#slower'),$('#faster'),track,$('#calibrate')])el.disabled=locked
 $('#metro').textContent=locked?'■':'▶'
 $('#metro').setAttribute('aria-label',locked?'Stop':'Start metronome')
}
function stopSession(restore=true){
 songRequest++
 halt()
 heldNotes.forEach((_,n)=>stopHeld(n))
 const old=session
 hidePerformance()
 session=null
 lockControls(false)
 pulses.forEach(p=>p.classList.remove('lit'))
 $('#timeline i').hidden=true
 $('#panel').classList.remove('blind')
 if(old&&restore){
   listen.disabled=false
   tap.hidden=!lesson?.tap
   if(mode>=5&&lesson)courseView()
   else if(mode<5)render()
   showMode()
 }
}
function changeTempo(value){
 const playing=clock&&!session
 if(playing)stopSession()
 bpm.value=value;bpm.value=tempo()
 saveSetting('tempo',tempo())
 if(playing)metronome()
}
$('#slower').onclick=()=>changeTempo(tempo()-5)
$('#faster').onclick=()=>changeTempo(tempo()+5)
bpm.onchange=()=>changeTempo(+bpm.value)
function metronome(){
 $('#metro').textContent='■'
 $('#metro').setAttribute('aria-label','Stop')
 startClock({tempo:tempo(),paint:beatDisplay})
}
$('#metro').onclick=()=>{
 if(clock){stopSession();return}
 if(!busy)metronome()
}
function tapBeat(){
 if(session&&tap.hidden)clap()
 else if(session)sessionInput(-1)
 else if(lesson?.tap)learnKey(-1)
 else clap()
}
tap.onpointerdown=e=>{e.preventDefault();tapBeat()}
tap.onclick=e=>{if(!e.detail)tapBeat()}
function sessionInput(n,input){
 const s=session
 if(!clock)return
 const t=input?.mic?input.time-clock.start:clock.elapsed()
 if(n===-1)clap()
 if(s.kind==='demo'||s.kind==='ear'||s.kind==='calibrate'){
   if(n>=0&&!input?.mic&&!input?.midi)tone(n)
   if(s.kind!=='calibrate')return
 }
 if(s.kind==='calibrate'){
   const beat=Math.round(t/clock.seconds)
   if(beat>=0&&beat<8)s.taps.set(beat,t-beat*clock.seconds)
   feedback.textContent=s.taps.size+' / 8 taps'
   return
 }
 if(s.pattern.silent&&t>=16*clock.seconds&&t<32*clock.seconds){
   s.drift=t-Math.round(t/clock.seconds)*clock.seconds-offset
 }
 if(n>=0&&!input?.mic&&!input?.midi){
   const event=s.scoring.events.find(e=>e.hold&&e.keys.includes(n)&&Math.abs(e.at*clock.seconds-t+offset)<=s.scoring.tolerance)
   if(event)holdKey(n,event.dur*clock.seconds)
   else tone(n)
 }
 if(t< -s.scoring.tolerance+offset)return
 if(s.pattern.free){
   if(t>=0&&t<s.pattern.length*clock.seconds&&s.pattern.events[0].keys.includes(n)){s.phrases.add(Math.floor(t/clock.seconds/4));feedback.textContent='In the scale'}
   else feedback.textContent='Try a purple key'
   return
 }
 const message=s.scoring.press(s.pattern.tap?-1:n,t)
 if(!s.blind&&!(s.pattern.silent&&t>=16*clock.seconds&&t<32*clock.seconds))feedback.textContent=message
}
const heldNotes=new Map()
function holdKey(n,length){
 stopHeld(n)
 const osc=ctx.createOscillator(),gain=ctx.createGain()
 osc.type='triangle'
 osc.frequency.value=261.625565*2**(n/12)
 gain.gain.setValueAtTime(0,ctx.currentTime)
 gain.gain.linearRampToValueAtTime(.22,ctx.currentTime+.015)
 osc.connect(gain).connect(channels.piano);osc.start()
 osc.stop(ctx.currentTime+length+.6)
 heldNotes.set(n,{osc,gain})
 buttons[n].classList.add('held')
}
function stopHeld(n){
 const note=heldNotes.get(n)
 if(!note)return
 note.gain.gain.setTargetAtTime(0,ctx.currentTime,.018)
 note.osc.stop(ctx.currentTime+.08)
 heldNotes.delete(n)
 buttons[n].classList.remove('held')
}
function releaseKey(n,input){
 if(!input?.mic&&!input?.midi)stopHeld(n)
 if(session?.kind!=='play'||!clock)return
 const message=session.scoring.release(n,input?.mic?input.time-clock.start:clock.elapsed())
 if(message&&!session.blind)feedback.textContent=message
}
function backing(n,time,duration,output){
 const osc=ctx.createOscillator(),g=ctx.createGain()
 osc.type='triangle'
 osc.frequency.value=261.625565*2**(n/12)
 g.gain.setValueAtTime(.0001,time)
 g.gain.linearRampToValueAtTime(.14,time+.015)
 g.gain.exponentialRampToValueAtTime(.0001,time+duration)
 osc.connect(g).connect(output);osc.start(time);osc.stop(time+duration)
}
function begin(kind,anchor,song){
 if(busy)return
 stopSession()
 if(!anchor)report.hidden=true
 const calibration=kind==='calibrate',demo=kind==='demo',ear=kind==='ear'
 const pattern=calibration?{length:8,events:[]}:currentLesson()
 const rate=calibration?60:tempo(),seconds=60/rate
 const count=demo||ear||anchor?0:4
 const blind=kind==='play'&&track.value==='Perform'&&mode!==1
 const s=session={kind,pattern,blind,phrases:new Set(),taps:new Map(),scoring:makeScore(pattern.events,seconds,offset)}
 if(!calibration&&mode!==1){
   pos=0;matched.clear();complete=false
   if(mode>=5)courseView()
   else render()
 }
 lockControls(true)
 listen.disabled=true
 tap.hidden=!(calibration||pattern.tap&&!ear)
 run.hidden=true
 feedback.textContent=calibration?'Tap Space with 8 clicks':count?'Count in…':'Listen'
 $('#panel').classList.toggle('blind',blind)
 if(blind)lightKeys([])
 if(song&&pattern.performance)showPerformance(song.performance)
 let previous=-99,lastIndex=-1
 const muted=b=>pattern.silent&&b>=16&&b<32&&!demo
 const loop=kind==='play'&&mode!==1&&$('#loop').checked
 const last=pattern.events.at(-1)
 const gap=loop&&(last.hold||offset>.08)?Math.ceil(.55/seconds):0
 // Reserve a release beat for sustained notes and a turnaround for fast subdivisions.
 let pianoBus
 const fullLength=song?song.performance.reduce((end,n)=>Math.max(end,n.at+n.dur),pattern.length):pattern.length
 const tail=loop?(gap?.34:-Math.min(.135,seconds*last.dur*.38)):demo||ear?0:.32
 s.loop=loop
 startClock({tempo:rate,anchor,count,beats:fullLength+(song?.65:tail)/seconds,
   audible:b=>!song&&(b<0||!muted(b)&&!ear&&(b<pattern.length||b===pattern.length&&(gap||last?.hold))),
   schedule:(beat,when,sec,out,tapOut)=>{
     if(song){
       pianoBus??=grand.bus(out)
       for(const note of song.performance){
         if(Math.floor(note.at)===beat)grand.strike(song.bank,pianoBus,note.pitch,when+(note.at-beat)*sec,note.dur*sec,note.velocity)
       }
       return
     }
     if(beat<0||beat>=pattern.length)return
     if(pattern.free&&beat%4===0){
       const degree=(courseIndex===2?[1,4,5,1]:[1,5,6,4])[beat/4]
       harmony(0,degree,courseIndex===2).pitches.forEach(n=>backing(n-12,when,sec*3.8,out))
     }
     if(!demo&&!ear)return
     for(const e of pattern.events.filter(e=>Math.floor(e.at)===beat)){
       const time=when+(e.at-beat)*sec
       const tones=pattern.free?[e.keys[beat/4%e.keys.length]]:e.keys
       tones.forEach(n=>n===-1?clap(time,tapOut):backing(n,time,sec*(pattern.free?1:e.dur)*.94,out))
     }
   },
   paint:(beat,sec)=>{
     if(mode===10&&!calibration)paintRoll(beat,blind)
     const whole=Math.floor(beat)
     if(whole!==previous){
       previous=whole
       beatDisplay(beat,sec,muted(beat)||ear)
       if(whole<0&&whole>=-count)feedback.textContent=(calibration?'Get ready · ':'Count in · ')+(count+whole+1)
       if(whole===0)feedback.textContent=calibration?'Tap on each click':demo||ear?'Listen':pattern.tap?'Tap now':'Play'
       if(whole===16&&muted(beat))feedback.textContent='Keep tapping'
       if(whole===32&&pattern.silent)feedback.textContent='Click returns'
     }
     if(playbackView||calibration||ear||beat<0||beat>=pattern.length)return
     const index=pattern.events.findIndex(e=>beat>=e.at&&beat<e.at+e.dur)
     if(index<0)return
     if(index!==lastIndex){
       lastIndex=index
       if(mode>=5&&!muted(beat))paintLesson(index,beat)
       else if(!blind&&mode!==1)lightKeys(pattern.events[index].keys)
       if(mode===0||mode===3)Array.from(seq.children).forEach((el,i)=>el.className=i===index?'next':'')
     }
     if(mode>=5){
       $('#timeline i').hidden=blind||muted(beat)
       $('#timeline i').style.left=(beat%4*25)+'%'
     }
   },
   end:()=>endSession(s)
 })
 s.nextStart=clock.start+(pattern.length+gap)*seconds
}
function endSession(s){
 stopSession()
 if(s.kind==='calibrate'){
   const values=[...s.taps.values()].sort((a,b)=>a-b)
   if(values.length>=4){
     offset=Math.max(-.25,Math.min(.25,values[Math.floor(values.length/2)]))
     saveSetting('offset',offset)
     feedback.textContent='Tap offset saved · '+Math.round(offset*1000)+' ms'
   }else feedback.textContent='Calibration needs at least four taps'
   return
 }
 if(s.kind==='ear'){heard=true;begin('play');return}
 if(s.kind==='demo'){
   if(s.pattern.listenOnly){complete=true;markDone();courseView('The first click of each bar is higher. Now try tapping along.')}
   return
 }
 const r=s.scoring.result()
 if(mode===1){
   finish(r.accuracy>=75)
   feedback.textContent=r.accuracy+'% on beat'
   return
 }
 const free=s.pattern.free
 const passed=free?s.phrases.size>=3:r.accuracy>=90
 const key=[mode,mode>=5?courseIndex:id,tempo(),rootMenu.value,patternStyle,track.value,rootsByMode[mode],s.pattern.events.map(e=>e.keys).join('/')].join('|')
 wins=passed&&!free?(key===winKey?wins+1:1):0
 winKey=key
 let tip=r.holds?'Release on the next note or at the end of the bar.':r.miss?'Try a slower tempo and count aloud.':r.wrong||r.extra?'Rehearse the notes in Learn mode.':r.late>r.early?'Aim a little earlier.':r.early>r.late?'Wait for the click.':'Keep a steady pulse.'
 if(passed)tip='Steady playing! '+wins+' of 3 clean runs.'
 if(wins>=3){
   wins=0
   if(tempo()<200){changeTempo(tempo()+5);tip='Three clean runs! Tempo raised to '+tempo()+' BPM.'}
   else tip='Three clean runs at the top tempo!'
 }
 if(free)tip=passed?'Try a new ending on your next phrase.':'Play a phrase in at least three bars.'
 if(passed&&mode>=5){complete=true;markDone();courseView(tip)}
 if(passed&&mode<5){pos=notes.length;finish(true)}
 report.hidden=false
 report.innerHTML=free?'<strong>'+s.phrases.size+' of 4 bars played</strong>':
   '<strong>'+r.accuracy+'% on beat</strong><span>'+r.pitch+'% notes</span><span>'+r.good+' perfect</span><span>'+r.early+' early</span><span>'+r.late+' late</span><span>'+r.miss+' missed</span><span>'+r.best+' best streak</span><span>'+(r.mean===null?'—':r.mean+' ms')+' avg. error</span>'
 if(s.pattern.silent){
   report.innerHTML+='<span>Last silent tap '+(s.drift===undefined?'missed':Math.abs(Math.round(s.drift*1000))+' ms '+(s.drift<0?'early':'late'))+'</span>'
 }
 if(!passed||mode<5)report.innerHTML+='<small>'+tip+'</small>'
 feedback.textContent=passed?'Complete':'Try again'
 if(!passed&&!free&&tempo()>35){
   const slow=document.createElement('button')
   slow.textContent='Try '+Math.max(35,tempo()-10)+' BPM'
   slow.onclick=()=>{changeTempo(tempo()-10);begin('play')}
   report.append(slow)
 }
 if(s.loop&&$('#loop').checked)begin('play',s.nextStart)
}
function earDemo(){
 if(id===5)return begin('ear')
 stopSession()
 busy=true;heard=true;render()
 notes.forEach((degree,i)=>timers.push(setTimeout(()=>{
   harmony(0,degree).pitches.forEach(n=>tone(n,false))
 },i*60000/tempo())))
 timers.push(setTimeout(()=>{busy=false;render()},notes.length*60000/tempo()))
}
run.onclick=()=>begin('play')
$('#calibrate').onclick=()=>begin('calibrate')
document.addEventListener('visibilitychange',()=>{if(document.hidden){const interrupted=busy;stopSession();stop();if(interrupted)render()}})
// Rotate a short warm-up, scale and melody locally each day.
const daily=document.createElement('div')
daily.id='daily'
$('#transport').before(daily)
function dailyPlan(){
 const now=new Date()
 const key=now.toDateString()
 const plan=[1,now.getDate()%2?0:2,now.getDate()%2?3:4]
 const saved=readSetting('daily',{})
 return {key,plan,done:new Set(saved.key===key?saved.done:[])}
}
function recordDaily(){
 const {key,plan,done}=dailyPlan()
 if(plan.includes(id))done.add(id)
 saveSetting('daily',{key,done:[...done]})
 drawDaily()
}
function drawDaily(){
 daily.hidden=mode!==0
 if(daily.hidden)return
 const {plan,done}=dailyPlan()
 daily.innerHTML='<strong>Today · '+done.size+' / 3</strong>'
 for(const i of plan){
   const b=document.createElement('button')
   b.textContent=(done.has(i)?'✓ ':'')+lessons[0][i][0]
   b.setAttribute('aria-pressed',i===menu.selectedIndex)
   b.onclick=()=>{menu.selectedIndex=selectedTypes[0]=i;reset()}
   daily.append(b)
 }
}
tabs[['#songs','#transcribe'].includes(location.hash)?10:5].click()
