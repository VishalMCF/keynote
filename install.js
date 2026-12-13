if(matchMedia('(pointer: coarse)').matches){
 const shortcutsSwitch=document.querySelectorAll('#instrument .switch')[1]
 if(shortcutsSwitch.getAttribute('aria-pressed')==='true')shortcutsSwitch.click()
 if(!navigator.requestMIDIAccess)$('#midiButton').classList.add('unavailable')
}
if(location.protocol!=='file:'){
 const status=$('#offlineState')
 $('#installInfo').hidden=false
 async function installOffline(){
   try{
     if(!('serviceWorker' in navigator))throw Error('Service workers unavailable')
     const registration=await navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'})
     const worker=registration.installing
     if(worker)worker.addEventListener('statechange',()=>{
       if(worker.state==='redundant'&&!registration.active)status.textContent='Offline download failed. Reopen while online.'
     })
     await navigator.serviceWorker.ready
     status.className='ready'
     const display=()=>status.textContent=navigator.onLine?'Ready offline':'Offline · Lessons available'
     display()
     window.addEventListener('online',display)
     window.addEventListener('offline',display)
   }catch{
     status.textContent='Online only · Offline storage unavailable'
   }
 }
 installOffline()
}
