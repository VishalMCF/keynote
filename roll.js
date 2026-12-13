// Standard MIDI files with metrical timing. Reduce each eighth-note slot
// to its highest new note and keep rests between phrases.
function readMelody(buffer){
 const data=new DataView(buffer)
 let p=0,end=data.byteLength
 function byte(){
   if(p>=end)throw Error('Incomplete MIDI track.')
   return data.getUint8(p++)
 }
 const word=()=>byte()*256+byte()
 const number=()=>word()*65536+word()
 const tag=()=>String.fromCharCode(byte(),byte(),byte(),byte())
 function variable(){
   let n=0
   for(let i=0;i<4;i++){
     const b=byte()
     n=n*128+(b&127)
     if(b<128)return n
   }
   throw Error('Invalid MIDI timing.')
 }
 if(tag()!=='MThd'||number()!==6||word()>1)throw Error('Choose a standard format 0 or 1 MIDI file.')
 const tracks=word(),ppq=word(),slots=new Map(),allNotes=[]
 if(!ppq||ppq>=32768)throw Error('Choose a MIDI file with musical beat timing.')
 for(let trackId=0;trackId<tracks;trackId++){
   end=data.byteLength
   if(tag()!=='MTrk')throw Error('Invalid MIDI track.')
   const size=number()
   end=p+size
   if(end>data.byteLength)throw Error('Incomplete MIDI file.')
   let ticks=0,status=0
   const held=new Map()
   while(p<end){
     ticks+=variable()
     const b=byte()
     if(b>=128)status=b
     else p--
     if(status===255||status===240||status===247){
       if(status===255)byte()
       const length=variable()
       p+=length
       if(p>end)throw Error('Invalid event length.')
       status=0
       continue
     }
     if(status<128||status>=240)throw Error('Invalid MIDI event.')
     const cmd=status>>4,channel=status&15,k=byte()
     const v=cmd===12||cmd===13?0:byte()
     if(k>127||v>127)throw Error('Invalid MIDI note.')
     if(channel===9||(cmd!==8&&cmd!==9))continue
     const slot=Math.round(ticks*2/ppq),id=channel*128+k
     if(cmd===9&&v){
       const event={pitch:k,slot,at:ticks/ppq,velocity:v/127}
       allNotes.push(event)
       if(allNotes.length>12000)throw Error('Choose a shorter MIDI performance.')
       if(!slots.has(slot)||slots.get(slot).pitch<k)slots.set(slot,event)
       held.set(id,event)
     }else if(held.has(id)){
       held.get(id).end=slot
       held.get(id).dur=Math.max(.04,ticks/ppq-held.get(id).at)
       held.delete(id)
     }
   }
 }
 const line=[...slots.values()].sort((a,b)=>a.slot-b.slot)
 if(!line.length)throw Error('No melodic notes found. Try a piano MIDI file.')
 const first=line[0].slot
 if(line.length>3000||line.at(-1).slot-first>8192)throw Error('Choose a shorter MIDI song.')
 const events=[]
 let length=0
 function append(keys,duration,label){
   while(duration>0){
     const dur=Math.min(4-length%4,duration)
     events.push({keys,at:length,dur,label})
     duration-=dur;length+=dur
     keys=[];label='Rest'
   }
 }
 const sorted=line.map(e=>e.pitch).sort((a,b)=>a-b)
 const shift=12*Math.round((66-sorted[Math.floor(sorted.length/2)])/12)
 line.forEach((note,i)=>{
   let key=note.pitch+shift-60
   while(key<0)key+=12
   while(key>24)key-=12
   const at=(note.slot-first)/2
   if(at>length)append([],at-length,'Rest')
   const endSlot=Math.min(line[i+1]?.slot??Infinity,note.end??note.slot+2)
   append([key],Math.max(.5,(endSlot-note.slot)/2),name(key))
 })
 if(length%4)append([],4-length%4,'Rest')
 const performance=allNotes.map(n=>({pitch:n.pitch,velocity:n.velocity,at:Math.max(0,n.at-first/2),dur:Math.min(n.dur??1,32)}))
 return {events,length,performance,title:'Imported melody',hint:'Listen plays the full piano part. Practice follows the highest new note per eighth beat.'}
}
const roll=$('#roll'),falling=$('#falling'),lanes=$('#lanes')
let rollLesson,rollBlocks=[],uploaded
const fileLabel=document.createElement('label')
fileLabel.id='importSong'
fileLabel.innerHTML='Import MIDI<input type="file" accept=".mid,.midi,audio/midi" aria-label="Import MIDI song">'
$('#browse').before(fileLabel)
fileLabel.querySelector('input').onchange=async e=>{
 const file=e.target.files[0]
 if(!file)return
 e.target.value=''
 try{
   if(file.size>2000000)throw Error('Choose a MIDI file under 2 MB.')
   const melody=readMelody(await file.arrayBuffer())
   if(mode!==10)return
   uploaded=melody
   if(songs.length===3)songs.push(['Imported melody'])
   chooseLesson(3)
 }catch(error){
   if(mode===10){stopSession();feedback.textContent=error.message}
 }
}
function configureRoll(){
 const enabled=mode===10
 $('main').classList.toggle('songs',enabled)
 fileLabel.hidden=roll.hidden=!enabled
 rollLesson=null
}
function alignRoll(){
 if(roll.hidden||!keys.clientWidth)return
 const bounds=keys.getBoundingClientRect()
 const inner=keys.clientWidth
 roll.style.marginInline=keys.clientLeft+'px'
 const positions=buttons.map(b=>{
   const r=b.getBoundingClientRect()
   return {x:(r.left-bounds.left-keys.clientLeft+r.width/2)/inner*100,w:r.width/inner*100}
 })
 lanes.replaceChildren()
 positions.forEach(({x,w},i)=>{
   const lane=document.createElement('div')
   lane.className=buttons[i].classList.contains('black')?'sharpLane':'whiteLane'
   lane.style.left=x+'%';lane.style.width=w+'%'
   lanes.append(lane)
 })
 for(const {node,key} of rollBlocks){
   const {x,w}=positions[key]
   node.style.left=x+'%';node.style.width=w*.8+'%'
 }
}
new ResizeObserver(alignRoll).observe(keys)
function paintRoll(beat,blind=false){
 roll.classList.toggle('hiddenNotes',blind)
 if(rollLesson!==lesson){
   rollLesson=lesson;falling.replaceChildren();rollBlocks=[]
   for(const event of lesson.events)for(const key of event.keys){
     const node=document.createElement('div')
     node.textContent=name(key)
     node.style.bottom=event.at*16+'%'
     node.style.height='calc('+event.dur*16+'% - 3px)'
     node.className=key>=7?'mint':'lilac'
     falling.append(node)
     rollBlocks.push({node,key})
   }
   alignRoll()
 }
 falling.style.transform='translateY('+beat*16+'%)'
 lanes.style.backgroundPositionY=beat*roll.clientHeight*.16+'px'
}
