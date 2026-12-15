// Read common local tags without uploading audio. Unsupported or malformed
// fields simply leave the file-name defaults in place.
async function readTags(file){
 const meta={}
 const limit=8*1024*1024
 const get=async(offset,n)=>new Uint8Array(await file.slice(offset,offset+Math.min(n,limit)).arrayBuffer())
 const text=(v,encoding='utf-8')=>{
   let s=new TextDecoder(encoding).decode(v)
   if(s.includes('\ufffd')&&encoding==='utf-8')s=new TextDecoder('gb18030').decode(v)
   return s.replace(/\0+$/g,'').replace(/\0+/g,' / ').trim().slice(0,512)
 }
 function set(key,value){if(key&&value&&!meta[key])meta[key]=value}
 function art(data){
  if(meta.art||data.length>limit||data.length<12)return
  const type=data[0]===255&&data[1]===216?'image/jpeg':data[0]===137&&data[1]===80?'image/png':null
  if(type)meta.art=URL.createObjectURL(new Blob([data],{type}))
 }
 function num(b,p,le=false){return new DataView(b.buffer,b.byteOffset,b.length).getUint32(p,le)}
 function id(b,p,n=4){return String.fromCharCode(...b.subarray(p,p+n))}
 const sync=(b,p)=>(b[p]<<21)+(b[p+1]<<14)+(b[p+2]<<7)+b[p+3]
 const chopped=(b,i,size=1)=>{while(i<b.length&&(b[i]||size===2&&b[i+1]))i+=size;return i+size}
 function id3(b){
  const version=b[3],modern=version>2
  let pos=10
  if(b[5]&64&&modern)pos+=version===4?sync(b,10):num(b,10)+4
  for(let i=0;i<512&&pos+10<b.length&&b[pos];i++){
   let key=id(b,pos,modern?4:3)
   let len=version===4?sync(b,pos+4):modern?num(b,pos+4):num(b,pos+2)&0xffffff
   pos+=modern?10:6
   if(len<=0||pos+len>b.length)break
   let v=b.subarray(pos,pos+len);pos+=len
   const enc=['windows-1252','utf-16le','utf-16be','utf-8'][v[0]]||'utf-8'
   if(key==='APIC'||key==='PIC'){
    const offset=key==='APIC'?chopped(v,1)+1:5
    art(v.subarray(chopped(v,offset,v[0]===1||v[0]===2?2:1)))
   }
   const name={TIT2:'title',TT2:'title',TPE1:'artist',TP1:'artist',TALB:'album',TAL:'album'}[key]
   if(name)set(name,text(v.subarray(1),v[1]===254&&v[2]===255?'utf-16be':enc))
  }
 }
 async function riff(){
  for(let p=12,k=0;p+8<=file.size&&k<256;k++){
   let h=await get(p,8),kind=id(h,0),size=num(h,4,true)
   if(kind==='LIST'){
    let b=await get(p+8,size)
    if(id(b,0)==='INFO')for(let i=4;i+8<=b.length;){
     let n=num(b,i+4,true)
     const key={INAM:'title',IART:'artist',IPRD:'album'}[id(b,i)]
     if(key)set(key,text(b.subarray(i+8,i+8+n)))
     i+=8+n+(n&1)
    }
   }else if(kind.toLowerCase()==='id3 ')id3(await get(p+8,size))
   p+=8+size+(size&1)
  }
 }
 function flac(b){
  for(let i=4,k=0;i+4<b.length&&k<128;k++){
   const type=b[i]&127,end=i+4+(num(b,i)&0xffffff)
   if(end>b.length)break
   let p=i+4
   if(type===4){
    p+=4+num(b,p,true)
    let count=num(b,p,true);p+=4
    for(let j=0;j<count&&p+4<=end&&j<512;j++){
     const n=num(b,p,true);p+=4
     if(n<8192){
      const val=text(b.subarray(p,p+n)),split=val.indexOf('=')
      set({TITLE:'title',ARTIST:'artist',ALBUM:'album'}[val.slice(0,split).toUpperCase()],val.slice(split+1))
     }
     p+=n
    }
   }else if(type===6){
    p+=4;p+=4+num(b,p);p+=4+num(b,p);p+=16
    art(b.subarray(p+4,p+4+num(b,p)))
   }
   if(b[i]&128)break
   i=end
  }
 }
 function atoms(b,p,end,depth){
  for(let k=0;p+8<=end&&k<2048;k++){
   const n=num(b,p),tag=id(b,p+4)
   if(n<8||p+n>end)break
   if(depth<6&&['udta','meta','ilst'].includes(tag))atoms(b,p+(tag==='meta'?12:8),p+n,depth+1)
   if(['©nam','©ART','aART','©alb','covr'].includes(tag)&&id(b,p+12)==='data'){
    const val=b.subarray(p+24,p+n)
    if(tag==='covr')art(val)
    else set({'©nam':'title','©ART':'artist',aART:'artist','©alb':'album'}[tag],text(val))
   }
   p+=n
  }
 }
 try{
  const h=await get(0,16)
  if(id(h,0,3)==='ID3')id3(await get(0,10+sync(h,6)))
  else if(id(h,0)==='RIFF')await riff()
  else if(id(h,0)==='fLaC')flac(await get(0,limit))
  else if(id(h,4)==='ftyp'){
   for(let i=0,k=0;i+8<file.size&&k<100;k++){
    const head=await get(i,8),size=num(head,0)
    if(size<8)break
    if(id(head,4)==='moov'){
     const b=await get(i+8,size-8)
     atoms(b,0,b.length,0);break
    }
    i+=size
   }
  }
  if(!meta.title&&/\.mp3$/i.test(file.name)){
   const b=await get(file.size-128,128)
   if(id(b,0,3)==='TAG'){set('title',text(b.subarray(3,33)));set('artist',text(b.subarray(33,63)))}
  }
 }catch{}
 return meta
}
