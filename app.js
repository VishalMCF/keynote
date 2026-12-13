const $=s=>document.querySelector(s), keys=$('#keys'), menu=$('#lesson'), seq=$('#sequence'), listen=$('#listen'), volume=$('#volume')
const icon=d=>'<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>'
let ctx,master
$('#restart').insertAdjacentHTML('afterbegin',icon('M4 10A8 8 0 1 1 5 17M4 4V10H10'))
$('footer').innerHTML=icon('M2 5H22V19H2ZM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15H16')+'Click the keys or use your computer keyboard to play'
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
$('#art').innerHTML=`
<circle cx="238" cy="148" r="130" fill="#d5caff" stroke="none"/>
<g transform="translate(225 154) rotate(-13) skewX(13)" stroke="#282238" stroke-width="3">
<rect x="-147" y="-66" width="316" height="162" rx="18" fill="#b39bf1" stroke="none"/>
<rect x="-158" y="-72" width="316" height="158" rx="17" fill="#6344bb"/>
<rect x="-158" y="-86" width="316" height="158" rx="17" fill="#9878f8"/>
<path d="M-146 -33H146" stroke="#7150c5"/>
<rect x="-140" y="-70" width="67" height="24" rx="5" fill="#302642"/>
<path d="M-131 -58h8l5 -6 7 12 7 -11 6 5h14" stroke="#f7d275"/>
${repeat(3,i=>'<circle cx="'+(-48+i*32)+'" cy="-58" r="10" fill="'+(i?'#fffaf3':'#ffba74')+'"/><path d="M'+(-48+i*32)+' -58l3 -7"/>')}
${repeat(8,i=>'<path d="M'+(68+i*9)+' -66v16" stroke-width="4"/>')}
<rect x="-140" y="-23" width="280" height="80" rx="5" fill="#fffdf4"/>
${repeat(13,i=>'<path d="M'+(-120+i*20)+' -23v80" stroke-width="2"/>')}
${[1,2,4,5,6,8,9,11,12,13].map(i=>'<rect x="'+(-147+i*20)+'" y="-23" width="14" height="46" rx="2" fill="#302940"/>').join('')}
</g>
<g fill="#302543" stroke="#302543" stroke-width="4"><g transform="translate(91 57) rotate(-15)"><ellipse rx="8" ry="5"/><path d="M8 0v-26l23 1v25M9 -20h21"/><ellipse cx="23" rx="8" ry="5"/></g><g transform="translate(407 219) rotate(14)"><ellipse rx="9" ry="6"/><path d="M8 0v-32q4 11 15 10"/></g></g>
<g fill="#ffd578" stroke="#282238" stroke-width="2.5">${[[42,175,1],[344,37,.75],[322,247,.85],[151,26,.48]].map(([x,y,s])=>'<path transform="translate('+x+' '+y+') scale('+s+')" d="M0 -22Q3 -3 18 0Q3 3 0 22Q-3 3 -18 0Q-3 -3 0 -22Z"/>').join('')}</g>
<path stroke="#39285b" stroke-width="3" d="M47 94l-14 -7m27 -5l-6 -14m344 55l18 -9m-14 23l18 1M146 268l-7 11"/>
`
const names='C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' '),name=n=>names[n%12], natural=[0,2,4,5,7,9,11,12]
const shortcuts="awsedftgyhujkolp;".split('').concat(['z','x','c','v','b','n','m',','])
const fingers=new Map()
function moveFinger(pointer,key){
 const previous=fingers.get(pointer)
 if(previous===key)return
 fingers.delete(pointer)
 if(previous!==undefined&&![...fingers.values()].includes(previous)){
   buttons[previous].classList.remove('touched')
   releaseKey(previous)
 }
 if(key===undefined)return
 const alreadyHeld=[...fingers.values()].includes(key)
 fingers.set(pointer,key)
 buttons[key].classList.add('touched')
 if(!alreadyHeld)play(key)
}
window.addEventListener('blur',()=>{for(const pointer of fingers.keys())moveFinger(pointer)})
let white=0
const buttons=shortcuts.map((s,n)=>{
 let black=name(n).length>1,b=document.createElement('button')
 b.className='key'+(black?' black':'')
 if(black)b.style.left=white*100/15+'%'
 else white++
 b.innerHTML='<b>'+name(n)+'</b><kbd>'+s.toUpperCase()+'</kbd>'
 b.setAttribute('aria-label',name(n)+(4+Math.floor(n/12)))
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);moveFinger(e.pointerId,n)}
 b.onpointermove=e=>{
   if(!b.hasPointerCapture(e.pointerId))return
   const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('.key')
   const key=buttons.indexOf(target)
   moveFinger(e.pointerId,key<0?undefined:key)
 }
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>moveFinger(e.pointerId)
 b.onclick=e=>{if(!e.detail)play(n)}
 keys.append(b);return b
})
document.onkeydown=e=>{
 if(drawer.open||document.querySelector("#transcriber[open]")||e.target===bpm)return
 if(e.code==='Space'&&(!$('#tap').hidden||clock&&(!session||session.kind==='play'))){e.preventDefault();if(!e.repeat)tapBeat();return}
 if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||e.target.tagName==='SELECT')return
 const n=shortcuts.indexOf(e.key.toLowerCase())
 if(n>=0){e.preventDefault();play(n)}
}
document.onkeyup=e=>{const n=shortcuts.indexOf(e.key.toLowerCase());if(n>=0)releaseKey(n)}
document.querySelectorAll('.switch').forEach((b,i)=>b.onclick=()=>b.setAttribute('aria-pressed',!keys.classList.toggle(i?'noShort':'noNames')))
function tone(n,show=true){
 soundReady()
 let t=ctx.currentTime
 ;[1,.32,.15,.07,.035].forEach((level,i)=>{
 let o=ctx.createOscillator(),g=ctx.createGain()
 o.frequency.value=261.625565*2**(n/12)*(i+1)
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.22*level,t+.009)
 g.gain.exponentialRampToValueAtTime(.0001,t+1.85/(1+i*.48))
 o.connect(g).connect(channels.piano);o.start(t);o.stop(t+2)
 })
 if(show){const b=buttons[n];clearTimeout(b.timer);b.classList.add('playing');b.timer=setTimeout(()=>b.classList.remove('playing','wrong'),330)}
}
const lessons=[
 [['C major scale',natural],['Five-finger warm-up',[0,2,4,5,7,5,4,2,0]],['G major scale',[7,9,11,12,14,16,18,19]],['C major arpeggio',[0,4,7,12,7,4,0]],['Ode to Joy',[4,4,5,7,7,5,4,2,0,0,2,4,4,2,2]]],
 [['Find the note'],['Higher or lower?'],['Name the interval'],['Major or minor?'],['Echo a melody'],['Echo a rhythm'],['Name the progression']],
 [['Piano']],scaleTypes,chordTypes,...Object.values(courseLists)
]
let mode=0,id=0,notes,pos,complete,heard,timers=[],score,round,answer,choices,history=[],missed=false,busy=false
const rootMenu=$('#root'), customMenu=$('#custom'), matched=new Set()
let entries=[], selectedTypes=lessons.map(()=>0)
rootMenu.innerHTML=rootNames.map(r=>'<option>'+r+'</option>').join('')
rootMenu.onchange=()=>{rootMenu.blur();reset()}
function prepareLibrary(){
 matched.clear()
 customMenu.hidden=mode!==3||scaleTypes[id][0]!=='Custom'
 entries=mode>=3?libraryNotes(rootMenu.value,lessons[mode][id],mode===4):[]
 if(onPath()&&currentPath.down)entries.reverse()
 if(mode>=3)notes=entries.map(e=>e.pitch)
 buttons.forEach((b,n)=>{
   const label=entries.find(e=>e.pitch===n)?.label||name(n)
   b.querySelector('b').textContent=label
   b.setAttribute('aria-label',label+(4+Math.floor(n/12)))
 })
 if(customMenu.hidden)return
 customMenu.textContent='Semitones above root'
 for(let i=0;i<12;i++){
   const b=document.createElement('button')
   b.textContent=i;b.disabled=i===0
   b.setAttribute('aria-pressed',custom.has(i))
   b.onclick=()=>{if(custom.has(i))custom.delete(i);else custom.add(i);reset()}
   customMenu.append(b)
 }
}
const tabs=sectionNames.map((title,i)=>{
 const b=document.createElement('button')
 b.textContent=i===0?'Practice':title
 b.onclick=()=>{
   if(onPath()&&complete&&(mode===4||currentPath.down)){currentPath.step=nextStep();currentPath.down=false}
   mode=i;tabs.forEach(el=>el.classList.toggle('active',el===b))
   $('#more').classList.toggle('active',i>=8&&i!==10)
   $('#extra').hidden=true
   $('h1').textContent=title
   rootMenu.hidden=true
   menu.hidden=mode===2
   menu.innerHTML=lessons[i].map(([label])=>'<option>'+label+'</option>').join('')
   menu.selectedIndex=selectedTypes[i]
   if(i>=5)loadCourse()
   reset()
 }
 return b
})
for(const i of [0,5,3,4,6,7,10,1,2])$('nav').append(tabs[i])
$('nav').insertAdjacentHTML('beforeend','<div class="moreBox"><button id="more">More ▾</button><div id="extra" hidden></div></div>')
tabs.slice(8).filter(b=>b!==tabs[10]).forEach(b=>$('#extra').append(b))
$('#more').onclick=()=>$('#extra').hidden=!$('#extra').hidden
document.addEventListener('click',e=>{if(!e.target.closest('.moreBox'))$('#extra').hidden=true})
function stop(){timers.forEach(clearTimeout);timers=[];busy=false}
const pick=a=>a[Math.floor(Math.random()*a.length)]
function reset(next=false){
 stop();stopSession(false);configureStudio();if(mode>=5)return resetCourse();showPath();id=menu.selectedIndex;pos=0;complete=heard=missed=false;choices=null;history=[]
 if(!next){round=1;score=0}else round++
 notes=lessons[mode][id][1]||[]
 prepareLibrary()
 if(mode===1){
 const root=pick(natural.slice(0,5))
 if(!id)notes=[pick(natural.slice(0,7))]
 if(id===1){choices=['Higher','Lower'];answer=pick([0,1]);notes=[7,7+(answer?-1:1)*pick([2,4,5,7])]}
 if(id===2){choices=['Major 3rd','Perfect 5th','Octave'];answer=pick([0,1,2]);notes=[root,root+[4,7,12][answer]]}
 if(id===3){choices=['Major','Minor'];answer=pick([0,1]);notes=[root,root+4-answer,root+7]}
 if(id===4)notes=Array.from({length:3},()=>pick(natural.slice(0,5)))
 if(id===5){notes=[];echoPattern=pick([[0,1,2,3],[0,.5,2,3],[0,1,1.5,3],[0,1,2,2.5],[0,1.5,2,3]])}
 if(id===6){choices=['I – V','I – IV – V','ii – V – I'];answer=pick([0,1,2]);notes=changes[[0,1,5][answer]][1]}
 }
 render()
 setupSession()
}
function render(msg){
 buttons.forEach((b,n)=>b.classList.toggle('target',!complete&&((mode===0||mode===3)&&notes[pos]===n||mode===4&&notes.includes(n)&&!matched.has(n))))
 $('.eyebrow').textContent=[complete?'Exercise complete':'Lesson 0'+(id+1)+' / 05','Round '+round+' / 10   ·   '+score+' correct','Two octaves · C4 – C6',complete?'Scale complete':'Ascending · One octave',complete?'Chord complete':'Root position · '+notes.length+' notes'][mode]
 $('h2').textContent=mode>=3?rootMenu.value+' '+lessons[mode][id][0]:mode===2?'Play your own tune':lessons[mode][id][0]
 $('p').textContent=msg||[id===0?'Play the highlighted keys in order, from C to C.':'Follow the highlighted keys, one at a time.',['Listen, then play the matching note from C to B.','Is the second note higher or lower?','How far apart are the two notes?','Which type of chord do you hear?','Repeat three notes using the first five white keys.','Listen to the pattern, then echo it with Space after the count-in.','Listen for the chords, then pick their order in C major.'][id],'Try C, E and G together to play a C major chord.','Play the highlighted notes from low to high.','Play all highlighted notes together or in any order.'][mode]
 seq.replaceChildren()
 if(choices)choices.forEach((c,i)=>{
 let b=document.createElement('button');b.textContent=c
 if(complete&&answer===i)b.className='done'
 b.onclick=()=>{if(heard&&!busy&&!complete)finish(i===answer);else if(!heard)$('p').textContent='Press Listen first.'}
 seq.append(b)
 })
 else (mode===2?history:notes).forEach((n,i)=>{
 let el=document.createElement('span')
 el.textContent=mode>=3?entries[i].label:mode===1&&!complete&&i>=pos?'?':name(n)
 el.className=mode===2?'':mode===4?(matched.has(n)?'done':'next'):i<pos||complete?'done':i===pos?'next':''
 seq.append(el)
 })
 listen.innerHTML=icon('M6 4L19 12L6 20Z')+(complete?(mode>=3?'Practice again':mode===0?(id===4?'Practice again':'Next lesson'):round===10?'New set':'Next round'):busy?'Playing…':mode===2?'Replay':heard?'Listen again':'Listen')
 if(onPath())renderPath(msg)
 listen.disabled=busy
 $('#restart').lastChild.textContent=mode===2?'Clear':'Restart'
}
function finish(ok){
 complete=true
 if(onPath()){
   if(mode===4||currentPath.down){
     currentPath.completed.add(currentPath.step)
     drawRail()
     savePath(nextStep(),false)
   }
   return render()
 }
 if(mode===0)recordDaily()
 if(mode!==1)return render('Well played! You completed every note.')
 if(ok&&!missed)score++
 render((ok?(missed?'You got it on the retry!':'Correct!'):'Answer — '+(choices?choices[answer]:id===5?echoPattern.map(t=>Math.floor(t)+1+(t%1?' &':'')).join(' · '):notes.map(name).join(' · ')))+(round===10?'  Final score '+score+'/10.':''))
}
function play(n,input){
 if(session){sessionInput(n,input);return}
 if(mode>=5)return learnKey(n,input)
 if(mode!==1&&mode!==2&&track.value!=='Learn'){if(!input?.mic&&!input?.midi)tone(n);feedback.textContent='Press Start when ready';return}
 if(busy)return
 if(!input?.mic&&!input?.midi)tone(n)
 if(mode===2){history.push(n);history=history.slice(-8);return render('Last notes played · '+name(n)+(4+Math.floor(n/12)))}
 if(complete||choices)return
 if(mode===1&&id===5)return
 if(mode===1&&!heard)return render('Press Listen first, then match the sound.')
 if(mode===4){
   if(!notes.includes(n)){
     buttons[n].classList.add('wrong')
     return render('Try one of the highlighted chord tones.')
   }
   matched.add(n)
   return matched.size===notes.length?finish(true):render()
 }
 if(notes[pos]!==n&&(mode!==1||n%12!==notes[pos]%12)){
 buttons[n].classList.add('wrong')
 if(mode===1){if(missed)return finish(false);missed=true;return render('Try once more. Replay the sound if you need to.')}
 return render('You played '+name(n)+'. Try the highlighted '+(entries[pos]?.label||name(notes[pos]))+'.')
 }
 if(++pos===notes.length)finish(true);else render()
}
listen.onclick=()=>{
 if(session)return
 if(mode>=5)return courseListen()
 if(!complete&&mode===1&&id>=5)return earDemo()
 if(clock)stopSession()
 if(complete){
 if(onPath())return advancePath()
 if(!mode)menu.selectedIndex=(id+1)%5
 return reset(mode===1&&round<10)
 }
 let list=mode===2?history:notes
 if(!list.length)return render('Play a few notes first to hear them back.')
 heard=busy=true;render()
 const delay=mode===4||mode===1&&id===3?0:60000/tempo()
 list.forEach((n,i)=>{if(!i||!delay)tone(n,mode!==1);else timers.push(setTimeout(()=>tone(n,mode!==1),delay*i))})
 timers.push(setTimeout(()=>{busy=false;render()},delay*(list.length-1)+420))
}
menu.onchange=()=>{menu.blur();selectedTypes[mode]=menu.selectedIndex;reset()}
$('#restart').onclick=()=>reset()

