const cloudReady=(async()=>{
 const base='https://www.gstatic.com/firebasejs/12.7.0/firebase-'
 const [app,A,F]=await Promise.all(['app','auth','firestore'].map(name=>import(base+name+'.js')))
 const projectId='live-a-little-3855c'
 const firebaseApp=app.initializeApp({projectId,authDomain:projectId+'.firebaseapp.com',apiKey:'AIzaSyClBnwlj0q4Wo17MG2wOwekJEDAnzO_Mdo',appId:'1:510703102864:web:9721cb8d3d1d830c892115',messagingSenderId:'510703102864'})
 const auth=A.getAuth(firebaseApp),store=F.getFirestore(firebaseApp)
 await A.setPersistence(auth,A.browserSessionPersistence)
 await auth.authStateReady()
 return {auth,store,A,F}
})()
let existingPieces=new Map()
async function api(action,body={}){
 const {auth,store,A,F}=await cloudReady
 if(action==='logout')return A.signOut(auth)
 if(action==='reset')return A.sendPasswordResetEmail(auth,body.email)
 try{
 if(action==='signup')await A.createUserWithEmailAndPassword(auth,body.email,body.password)
 if(action==='login')await A.signInWithEmailAndPassword(auth,body.email,body.password)
 }catch(e){throw Error(({'auth/email-already-in-use':'409','auth/invalid-credential':'401','auth/too-many-requests':'429','auth/invalid-email':'400'})[e.code]||e.code)}
 const user=auth.currentUser
 if(!user)throw Error('401')
 const id=user.uid,ref=F.doc(store,'journals',id),photo=k=>F.doc(ref,'photos',k)
 if(action==='save'){
  if(body.id!==id)throw Error('401')
  const pieces=new Map()
  for(const entry of body.state.entries){
   if(!entry.shots)continue
   entry.shots=await Promise.all(entry.shots.map(async img=>{
    const ids=[]
    for(let i=0;i<img.length;i+=750000){
     const piece=img.slice(i,i+750000)
     const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(piece))
     const key=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
     pieces.set(key,piece);ids.push(key)
    }
    return ids
   }))
  }
  const payload=JSON.stringify(body.state)
  await F.runTransaction(store,async tx=>{
   const current=await tx.get(ref)
   if((current.data()?.rev??0)!==body.rev)throw Error('409')
   tx.set(ref,{payload,rev:body.rev+1})
   for(const [key,jpeg] of pieces)if(!existingPieces.has(key))tx.set(photo(key),{jpeg})
   for(const key of existingPieces.keys())if(!pieces.has(key))tx.delete(photo(key))
  })
  existingPieces=pieces
  return
 }
 const snap=await F.getDocFromServer(ref)
 const data=snap.exists()?JSON.parse(snap.data().payload):null
 const pending=new Map()
 for(const entry of data?.entries||[]){
  if(!entry.shots)continue
  entry.shots=await Promise.all(entry.shots.map(async ids=>{
   const parts=await Promise.all(ids.map(k=>{
    if(!pending.has(k))pending.set(k,F.getDocFromServer(photo(k)).then(d=>d.data().jpeg))
    return pending.get(k)
   }))
   return parts.join('')
  }))
 }
 existingPieces=pending
 return {id,email:user.email,rev:snap.data()?.rev??0,data}
}
async function recover(btn){
 const input=btn.closest('section').querySelector('[name=email]')
 if(!input.reportValidity())return
 btn.disabled=true
 try{await api('reset',{email:input.value});btn.textContent='If registered, check your inbox.'}
 catch{btn.disabled=false;btn.textContent='Unable to send. Try again.'}
}
