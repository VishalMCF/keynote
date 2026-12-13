// Relative majors and natural minors use the same piano keys.
const pairs = [
 ['C','A','Start on the white key just left of two black keys. Follow the purple keys to the next C.'],
 ['G','E','Replace F with F♯, the black key just to its right.'],
 ['F','D','Try your first flat. B♭ is the black key just left of B.'],
 ['D','B','Keep F♯ from G major and add C♯.'],
 ['B♭','G','Keep B♭ from F major and add E♭. Start on a black key.'],
 ['A','F♯','Keep F♯ and C♯ from D major and add G♯.'],
 ['E♭','C','Keep B♭ and E♭ from B♭ major and add A♭.'],
 ['E','C♯','Add D♯ to the three sharps in A major. Listen for the small step from D♯ to E.'],
 ['A♭','F','Add D♭ to the three flats in E♭ major.'],
 ['B','G♯','Add A♯ to E major’s four sharps. Use all five black keys.'],
 ['D♭','B♭','Add G♭ to A♭ major’s four flats. The only white keys are F and C.'],
 ['F♯','D♯','Add E♯ to B major’s five sharps. E♯ is the white key usually called F.']
]
const scaleCourse=pairs.flatMap(([major,minor,hint])=>[
 {root:major,type:0,title:major+' major',hint},
 {root:minor,type:1,title:minor+' natural minor',hint:'Use the same keys as '+major+' major. Start and finish on '+minor+' to hear how the mood changes.'}
])

const chordCourse=[
 ['C',0,'Start on C and skip a white key between each note. Play the three purple keys together or one at a time.'],
 ['F',0,'Move the same shape to F. Keep a white key between each pair of notes.'],
 ['G',0,'Move the F major shape one white key to the right.'],
 ['A',1,'Start on A and skip alternate white keys. Listen for the change from major to minor.'],
 ['D',1,'Play three alternate white keys from D. Notice the F in the middle.'],
 ['E',1,'Move the D minor shape up one white key. Listen for the G in the middle.'],
 ['D',0,'Raise the middle note of D minor from F to F♯. Keep D and A.'],
 ['E',0,'Change E minor to major by moving G up to G♯.'],
 ['A',0,'Keep A and E. Raise C to C♯ to change A minor into A major.'],
 ['C',1,'Lower the E in C major to E♭. Listen for the minor sound.'],
 ['C',4,'Replace E in C major with D. Listen to how close C and D sound.'],
 ['C',5,'Replace E in C major with F. Listen for the pull back toward E.'],
 ['C',10,'Add B above C major to make a four-note chord.'],
 ['A',11,'Add G above A minor. Notice the three notes it shares with C major.'],
 ['G',9,'Add F above G major. Listen for the tension before returning to C major.']
].map(([root,type,hint])=>({root,type,hint,title:root+' '+chordTypes[type][0].toLowerCase()}))
const chordStages={0:'White-key majors',3:'White-key minors',6:'One black key',10:'Suspended chords',12:'Seventh chords'}
const chordGroups={0:'Triads',4:'Suspended & power',7:'Sixths',9:'Sevenths',17:'Added notes'}
function createPath(course,key){
 const state={course,key,guided:true,completed:new Set(),step:0,down:false,root:'C'}
 try{
   const saved=JSON.parse(localStorage.getItem(key))
   if(saved&&course[saved.step]){
     state.completed=new Set(saved.completed)
     state.step=saved.step
     state.down=!!saved.down
   }
 }catch{}
 return state
}
const paths={3:createPath(scaleCourse,'keynote.scales.v1'),4:createPath(chordCourse,'keynote.chords.v1')}
let currentPath=paths[3]
function savePath(index=currentPath.step,descending=currentPath.down){
 try{localStorage.setItem(currentPath.key,JSON.stringify({completed:[...currentPath.completed],step:index,down:descending}))}catch{}
}
function onPath(){return !!paths[mode]&&currentPath.guided}
const sidecar=document.querySelector('#sidecar'), drawer=document.querySelector('dialog')
const smallScreen=matchMedia('(max-width: 999px)')
function positionRail(){
 if(drawer.open)drawer.close()
 document.querySelector(smallScreen.matches?'dialog':'#rail').append(sidecar)
}
positionRail()
smallScreen.onchange=positionRail
document.querySelector('#browse').onclick=()=>{
 drawer.showModal()
 revealSelection()
}
document.querySelector('#closeRail').onclick=()=>drawer.close()
drawer.onclick=e=>{if(e.target===drawer)drawer.close()}
function showPath(){
 const scales=!!paths[mode]
 document.querySelector('main').classList.toggle('scales',scales)
 sidecar.hidden=!scales
 document.querySelector('#browse').hidden=!scales
 document.querySelector('#scaleControls').hidden=!scales
 document.querySelector('.selectors').hidden=scales
 if(!scales)return
 currentPath=paths[mode]
 const {guided,course,step}=currentPath
 const subject=mode===4?'Chord':'Scale'
 sidecar.setAttribute('aria-label',subject+' navigation')
 $('#library').textContent=subject+' library'
 $('progress').max=course.length
 $('progress').setAttribute('aria-label','Completed '+subject.toLowerCase()+'s')
 document.querySelector('#guided').setAttribute('aria-pressed',guided)
 document.querySelector('#library').setAttribute('aria-pressed',!guided)
 if(!guided)rootMenu.value=currentPath.root
 if(guided){
   rootMenu.value=course[step].root
   menu.selectedIndex=course[step].type
 }
 drawRail()
}
function revealSelection(){
 const item=sidecar.querySelector('[aria-current="step"]')
 if(!item)return
 const list=item.parentElement
 const top=item.offsetTop
 if(top<list.scrollTop||top+item.offsetHeight>list.scrollTop+list.clientHeight){
   list.scrollTop=top-list.clientHeight/3
 }
}
const groups={0:'Essentials',4:'Modes',9:'Pentatonic & blues',13:'Symmetric scales',17:'More seven-note scales',27:'Bebop',29:'Japanese scales',31:'Build your own'}
function drawRail(){
 const {guided,course,completed,step}=currentPath
 const chords=mode===4
 const list=$('#scaleList'), roots=$('#roots')
 $('#railTitle').textContent=guided?'Learning path':$('#library').textContent
 $('#count').textContent=guided?completed.size+' / '+course.length:chords?chordTypes.length+' types':(scaleTypes.length-1)+' + custom'
 $('progress').hidden=!guided
 $('progress').value=completed.size
 roots.hidden=guided
 roots.replaceChildren()
 if(!guided){
   for(const root of rootNames){
     const key=document.createElement('button')
     key.textContent=root
     key.setAttribute('aria-label','Root '+root)
     key.setAttribute('aria-pressed',rootMenu.value===root)
     key.onclick=()=>{
       currentPath.root=root
       reset()
       roots.children[rootNames.indexOf(root)].focus({preventScroll:true})
     }
     roots.append(key)
   }
 }
 list.replaceChildren()
 const active=guided?step:menu.selectedIndex
 const labels=guided?course.map(item=>item.title):lessons[mode].map(item=>item[0])
 labels.forEach((label,i)=>{
   const stage=Math.floor(i/2)
   const heading=chords?(guided?chordStages:chordGroups)[i]:guided?(i%2?null:stage===0?'White keys':Math.ceil(stage/2)+' '+(stage%2?'sharp':'flat')+(stage>2?'s':'')):groups[i]
   if(heading){
     const title=document.createElement('h4')
     title.textContent=heading
     list.append(title)
   }
   const b=document.createElement('button')
   const done=guided&&completed.has(i)
   b.innerHTML='<span>'+(done?'✓':String(i+1).padStart(2,'0'))+'</span>'+label
   if(done){b.className='passed';b.setAttribute('aria-label',label+', completed')}
   if(active===i)b.setAttribute('aria-current','step')
   b.onclick=()=>{
     if(drawer.open)drawer.close()
     if(guided)startStep(i)
     else{menu.selectedIndex=selectedTypes[mode]=i;reset()}
     if(!smallScreen.matches)list.querySelector('[aria-current]').focus({preventScroll:true})
   }
   list.append(b)
 })
 requestAnimationFrame(revealSelection)
}
function startStep(index){
 currentPath.step=index
 currentPath.down=false
 savePath()
 reset()
}

document.querySelector('#guided').onclick=()=>{currentPath.guided=true;reset()}
document.querySelector('#library').onclick=()=>{
 currentPath.guided=false
 menu.selectedIndex=selectedTypes[mode]
 reset()
}
function nextStep(){
 const {course,step,completed}=currentPath
 for(let i=1;i<=course.length;i++){
   const n=(step+i)%course.length
   if(!completed.has(n))return n
 }
 return 0
}
function renderPath(msg){
 const {course,step,completed,down}=currentPath
 const current=course[step]
 if(mode===4){
   const done=completed.size===course.length
   $('.eyebrow').textContent='Step '+(step+1)+' of '+course.length+' · '+notes.length+' notes'
   $('h2').textContent=current.title
   $('p').textContent=msg||current.hint
   if(complete){
     $('p').textContent=done?'All '+course.length+' chords complete! Explore the chord library or review from C.':
       completed.size+' of '+course.length+' chords complete. Up next is '+course[nextStep()].title+'.'
     listen.textContent=done?'Review from C':'Next chord'
   }
   return
 }
 $('.eyebrow').textContent='Step '+(step+1)+' of '+course.length+' · '+(down?'2/2  Descending':'1/2  Ascending')
 $('h2').textContent=current.title
 $('p').textContent=msg||(down?'Start on the high '+current.root+' again. Play back down to the low '+current.root+'.':current.hint)
 if(complete){
   const done=completed.size===course.length
   $('p').textContent=!down?'You reached the top! Now play the same notes in reverse.':
     done?'All 24 scales complete! Revisit any step or explore the scale library.':
     completed.size+' of 24 scales complete. Up next is '+course[nextStep()].title+'.'
   listen.textContent=!down?'Play descending':done?'Review from C':'Next scale'
 }
}
function advancePath(){
 if(mode===4||currentPath.down)return startStep(nextStep())
 currentPath.down=true
 savePath()
 reset()
}
