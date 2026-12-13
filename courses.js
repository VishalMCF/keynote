const sectionNames=['Guided practice','Ear training','Free play','Scales','Chords','Rhythm','Progressions','Arpeggios','Inversions','Left hand','Songs','Improvisation']
const rhythmSteps=[
 ['Find the pulse','Each click is a beat. At 60 BPM you hear one per second. Count “1, 2, 3, 4” twice. The higher click starts each group of four, called a bar.'],
 ['Tap the beat','Choose Start practice. Count four clicks, then play any piano key on each beat for two bars. Space or the gold pad makes a clap.'],
 ['One key','Play middle C on every beat. Use the A shortcut or the leftmost white key.'],
 ['Whole notes','Press C on beat one. Hold for four beats and release on the next one.'],
 ['Half notes','Hold C for two clicks. Release and play again on beats one and three.'],
 ['Quarter notes','Play C, D, E, F. Give each note one beat.'],
 ['Eighth notes','Count “1 and 2 and 3 and 4 and”. Tap C twice per click, evenly.'],
 ['Make space','Play C on beats one and three. Stay silent on two and four.'],
 ['Mix durations','Hold C for two beats. Play D on three, then E on “four” and “and”.'],
 ['Scale in time','Play C major up to the next C. Change notes on each click.'],
 ['Change chords','Play C major together on beat one. Wait four beats, then play F major.'],
 ['Silent challenge','Tap each beat for four bars of clicks, then four silent bars. Keep tapping when the click returns.']
]
const changes=[
 ['I – V',[1,5],'Hear how V pulls back toward home, the I chord.'],
 ['I – IV – V',[1,4,5],'Move from home to IV, then build tension on V.'],
 ['I – IV – V – I',[1,4,5,1],'Resolve the tension of V by returning to I.'],
 ['I – V – vi – IV',[1,5,6,4],'Lowercase vi is minor. Listen for its softer color after V.'],
 ['vi – IV – I – V',[6,4,1,5],'Start with the minor chord and end on V.'],
 ['ii – V – I',[2,5,1],'Start on the minor second-degree chord. Move through V to home.'],
 ['12-bar blues',[1,1,1,1,4,4,1,1,5,4,1,5],'Each bar uses a dominant seventh. End on V to turn back to I.']
]
const arpSteps=[
 ['Major triad',[0,1,2,1]],['Minor triad',[0,1,2,1]],['Up and back',[0,1,2,3,2,1,0,1]],
 ['Broken thirds',[0,2,1,3]],['Alberti bass',[0,2,1,2]],['Major seventh',[0,1,2,3]],['Minor seventh',[0,1,2,3]]]
const songs=[
 ['Ode to Joy','E E F G G F E D C C D E E:1.5 D:0.5 D:2 E E F G G F E D C C D E D:1.5 C:0.5 C:2 D D E C D E:0.5 F:0.5 E C D E:0.5 F:0.5 E D C D G:2 E E F G G F E D C C D E D:1.5 C:0.5 C:2'],
 ['Twinkle, Twinkle','C C G G A A G:2 F F E E D D C:2 G G F F E E D:2 G G F F E E D:2 C C G G A A G:2 F F E E D D C:2'],
 ['Mary Had a Little Lamb','E D C D E E E:2 D D D:2 E G G:2 E D C D E E E E D D E D C:4']
]
const courseLists={5:rhythmSteps,6:changes,7:arpSteps,
 8:[['Root position'],['First inversion'],['Second inversion'],['All three shapes']],
 9:[['Bass roots'],['Root and fifth'],['Bass and chord'],['Rolling accompaniment']],
 10:songs,11:[['Two-note answers'],['Pentatonic phrases'],['Blues over a loop']]}
const practiceGroups={5:{0:'Start here',3:'Note lengths',7:'Rests & patterns',9:'Play in time'},6:{0:'Find home',3:'Four chords',5:'Jazz & blues'},7:{0:'Triads',2:'Patterns',5:'Sevenths'},8:{0:'Major triads'},9:{0:'C – G – Am – F'},10:{0:'Melodies'},11:{0:'Make your own phrases'}}
const keyNames=['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B']
const numerals=['','I','ii','iii','IV','V','vi','vii°']
const harmony=(root,degree,blues=false)=>{
 const pitch=(root+steps[degree-1])%12,minor=[2,3,6].includes(degree)
 const pitches=(blues?[0,4,7,10]:[0,minor?3:4,7]).map(i=>i+pitch)
 const label=libraryNotes(keyNames[root],scaleTypes[0],false)[degree-1].label
 return {pitches,label:label+(blues?'7':minor?'m':''),number:numerals[degree]+(blues?'7':'')}
}
function buildLesson(section,index,root=0,style='Block chords'){
 const events=[]
 let length=0,title=courseLists[section][index][0],hint='',listenOnly=false,tap=false,silent=false,free=false
 function add(keys,dur=1,label,hold=false){
   if(!Array.isArray(keys))keys=[keys]
   events.push({at:length,keys,dur,label:label??(keys.length?keys.map(name).join(' '):'Rest'),hold})
   length+=dur
 }
 const times=(n,fn)=>{for(let i=0;i<n;i++)fn(i)}
 if(section===5){
   hint=rhythmSteps[index][1];listenOnly=index===0;tap=[1,11].includes(index);silent=index===11
   if(listenOnly||tap)times(silent?36:8,i=>add(listenOnly?[]:[-1],1,listenOnly?String(i%4+1):'Tap'))
   if(index===2)times(8,()=>add(0))
   if(index===3||index===4)times(index===3?2:4,()=>add(0,index===3?4:2,'Hold C',true))
   if(index===5)times(8,i=>add(natural[i%4]))
   if(index===6)times(16,()=>add(0,.5))
   if(index===7)times(8,i=>add(i%2?[]:0))
   if(index===8)times(2,()=>{add(0,2,'Hold C',true);add(2);add(4,.5);add(4,.5)})
   if(index===9)natural.forEach(n=>add(n))
   if(index===10){add([0,4,7],4,'C');add([5,9,12],4,'F')}
 }
 if(section===6){
   hint='Roman numerals show the starting scale step of each chord. '+changes[index][2]+' '+(style==='Block chords'?'Play all notes together on beat one.':'Follow the notes across each bar.')
   changes[index][1].forEach(degree=>{
     const {pitches,label,number}=harmony(root,degree,index===6)
     const caption=number+' · '+label
     if(style==='Block chords')add(pitches,4,caption)
     else if(style==='Broken chords'){add(pitches[0],2,caption);add(pitches.slice(1),2,label)}
     else times(8,i=>add(pitches[(i%4===3&&pitches.length===3)?1:i%4],.5,i===0?label:undefined))
   })
 }
 if(section===7){
   const minor=index===1||index===6
   const shape=[0,minor?3:4,7,index>=5?(minor?10:11):12].map(n=>root+n)
   hint='Play one note at a time. Fit two notes into each click, counting “1 and 2 and”.'
   times(16,i=>{const order=arpSteps[index][1];add(shape[order[i%order.length]],.5)})
 }
 if(section===8){
   hint='Move the lowest note up one octave to invert a chord. Listen for the same major sound.'
   let base=root
   const shapes=[[0,4,7],[4,7,12],[7,12,16]]
   for(const i of index===3?[0,1,2,1]:[index]){
     const shift=base+shapes[i][2]>24?-12:0
     add(shapes[i].map(n=>n+base+shift),4,['Root','1st','2nd'][i])
   }
 }
 if(section===9){
   hint='Use your left hand. Start each bar with your little finger on the root, then follow the highlighted keys.'
   for(const d of [1,5,6,4]){
     const {pitches:p,label}=harmony(0,d)
     if(index===0)add(p[0],4,label)
     if(index===1){add(p[0],2);add(p[2],2)}
     if(index===2){add(p[0]);add(p.slice(1));add(p[0]);add(p.slice(1))}
     if(index===3)for(const i of [0,2,1,2])add(p[i])
   }
 }
 if(section===10){
   hint='Play when each note reaches the gold line. Longer bars last longer. Learn waits for your next key.'
   songs[index][1].split(' ').forEach(token=>{
     const [letter,duration]=token.split(':')
     add(names.indexOf(letter),Number(duration||1))
   })
 }
 if(section===11){
   free=true
   const pool=[[0,2],[0,2,4,7,9,12],[0,3,5,6,7,10,12]][index]
   hint='Make up a phrase on the highlighted keys over four bars. Leave space, then answer your first phrase.'
   times(4,()=>add(pool,4,'Your phrase'))
 }
 return {events,length,title,hint,listenOnly,tap,silent,free}
}
