// Intervals relative to the major scale. Each digit is a scale degree.
const scaleTypes = [
 ['Major (Ionian)','1234567'], ['Natural minor (Aeolian)','12b345b6b7'],
 ['Harmonic minor','12b345b67'], ['Melodic minor','12b34567'],
 ['Dorian','12b3456b7'], ['Phrygian','1b2b345b6b7'], ['Lydian','123#4567'],
 ['Mixolydian','123456b7'], ['Locrian','1b2b34b5b6b7'],
 ['Major pentatonic','12356'], ['Minor pentatonic','1b345b7'],
 ['Major blues','12b3356'], ['Minor blues','1b34b55b7'],
 ['Chromatic','1#12#234#45#56#67'], ['Whole tone','123#4#5b7'],
 ['Diminished (half–whole)','1b2b33#456b7'], ['Diminished (whole–half)','12b34b5b667'],
 ['Harmonic major','12345b67'], ['Double harmonic major','1b2345b67'],
 ['Hungarian minor','12b3#45b67'], ['Phrygian dominant','1b2345b6b7'],
 ['Dorian ♭2','1b2b3456b7'], ['Lydian augmented','123#4#567'],
 ['Lydian dominant','123#456b7'], ['Mixolydian ♭6','12345b6b7'],
 ['Locrian ♮2','12b34b5b6b7'], ['Altered','1b2#23b5b6b7'],
 ['Bebop dominant','123456b77'], ['Bebop major','12345#567'],
 ['Hirajoshi','12b35b6'], ['In sen','1b245b7'], ['Custom','1234567']
]
const chordTypes = [
 ['Major','135'], ['Minor','1b35'], ['Diminished','1b3b5'], ['Augmented','13#5'],
 ['Suspended 2nd','125'], ['Suspended 4th','145'], ['Power chord','15'],
 ['Major 6th','1356'], ['Minor 6th','1b356'], ['Dominant 7th','135b7'],
 ['Major 7th','1357'], ['Minor 7th','1b35b7'], ['Minor major 7th','1b357'],
 ['Half-diminished 7th','1b3b5b7'], ['Diminished 7th','1b3b5bb7'],
 ['Augmented 7th','13#5b7'], ['7th sus4','145b7'], ['Add 2','1235'], ['Minor add 2','12b35']
]
const letters='CDEFGAB', steps=[0,2,4,5,7,9,11]
const rootNames='C C♯ D♭ D D♯ E♭ E F F♯ G♭ G G♯ A♭ A A♯ B♭ B'.split(' ')
const rootPitch=r=>steps[letters.indexOf(r[0])]+(r[1]==='♯'?1:r[1]==='♭'?-1:0)
const custom=new Set(steps)
function libraryNotes(root, type, chord){
 const base=rootPitch(root), start=letters.indexOf(root[0])
 const degrees=type[0]==='Custom'?
 '1 #1 2 b3 3 4 #4 5 b6 6 b7 7'.split(' ').filter((_,i)=>custom.has(i)):
 type[1].match(/[b#]*[1-7]/g)
 const result=degrees.map(token=>{
   const degree=Number(token.slice(-1))-1
   const offset=steps[degree]+(token.startsWith('#')?1:1-token.length)
   const pitch=base+offset
   const letter=(start+degree)%7
   const delta=pitch-steps[letter]-(start+degree>=7?12:0)
   return {pitch,label:letters[letter]+(delta<0?'♭':'♯').repeat(Math.abs(delta)),offset}
 })
 if(!chord)result.push({pitch:base+12,label:root,offset:12})
 return result
}
