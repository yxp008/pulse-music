const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s))
const icons={
 search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
 plus:'M5 12h14M12 5v14',close:'M6 6l12 12M6 18 18 6',
 play:'<path stroke="none" fill="currentColor" d="M5.8 4.2Q5.8 1.7 8 3L21 10.7Q23 12 21 13.3L8 21Q5.8 22.3 5.8 19.8Z"/>',
 pause:'<path stroke="none" fill="currentColor" d="M5 3h5v18H5zM14 3h5v18h-5z"/>',
 next:'<path fill="currentColor" stroke-width="1.7" d="M4 5l11 7L4 19ZM18 5h1v14h-1Z"/>',
 prev:'<path fill="currentColor" stroke-width="1.7" d="M20 5 9 12l11 7ZM5 5h1v14H5Z"/>',
 heart:'M20.7 5.6C18.5 3 14 3.2 12 6.3 10 3.2 5.5 3 3.3 5.6.1 9.4 2.6 14.5 12 21c9.4-6.5 11.9-11.6 8.7-15.4Z',
 vol:'M3 9h4l5-4v14l-5-4H3z M16 8.5a5.3 5.3 0 0 1 0 7M19 5.5a9.2 9.2 0 0 1 0 13',
 muted:'M3 9h4l5-4v14l-5-4H3z M16 10l5 5m0-5-5 5',
 left:'m14.5 6-6 6 6 6',right:'m9.5 6 6 6-6 6',
 shuffle:'M2 6h2c7 0 7 12 14 12h4m-3-3 3 3-3 3 M2 18h2q3 0 5-3M14.5 8Q16 6 18 6h4m-3-3 3 3-3 3',
 repeat:'M4 13V9a3 3 0 0 1 3-3h13m-3-3 3 3-3 3 M20 11v4a3 3 0 0 1-3 3H4m3 3-3-3 3-3',
 expand:'M3 9V4h5m8 0h5v5m0 6v5h-5m-8 0H3v-5',
 shrink:'M8 4v5H3m18 0h-5V4M3 15h5v5m8 0v-5h5',
 list:'M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1'
}
icons.one=icons.repeat+'M11 11l1.4-1v4'
function svg(name){
 const el=icons[name]
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true">'+(el.startsWith('<')?el:'<path d="'+el+'"/>')+'</svg>'
}
function icon(el,name,title){
 if(typeof el=='string')el=$(el)
 el.innerHTML=svg(name)
 if(title)el.title=title
 if(el.title)el.setAttribute('aria-label',el.title)
}
all('[data-icon]').forEach(el=>icon(el,el.dataset.icon))
const audio=$('audio'),dialog=$('dialog'),play=$('#play'),volume=$('#volume'),position=$('#position'),body=document.body
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem('pulse:'+k))??f}catch{return f}}
function save(k,v){try{localStorage.setItem('pulse:'+k,JSON.stringify(v))}catch{}}
let library=songs.map(([title,artist,genre,bpm,bars],i)=>({title,artist,genre,duration:(bars*4+2)*60/bpm,shape:i,peaks:Uint8Array.from(atob(snapshots[i]),s=>s.charCodeAt(0)),key:'track'+i}))
const covers=all('#vault img'),likes=new Set(read('likes',[]))
const colors=[[48,105,255],[255,83,35],[151,82,255],[3,194,169],[244,165,16],[247,54,126]]
const time=s=>!Number.isFinite(s)?'–:––':Math.floor(s/60)+':'+String(Math.floor(s)%60).padStart(2,'0')
let current=0,shuffle=false,repeat=0,order=library.map((_,i)=>i),panel='',intent=false,seekPending=0
const builtins=[...order]
let local=[]
let ctx,node,analyser,raw,timer,activeWorker,lastVolume=read('volume',.76)||.76
const currentTrack=()=>library[current]
const ready=()=>audio.getAttribute('src')===currentTrack().url
function notice(text){
 let el=$('#toast');el.textContent=text;el.classList.add('visible')
 clearTimeout(timer);timer=setTimeout(()=>el.classList.remove('visible'),2300)
}
function level(){
 audio.volume=+volume.value
 if(audio.volume)lastVolume=audio.volume
 volume.style.setProperty('--vol',audio.volume*100+'%')
 icon('#mute',audio.volume?'vol':'muted',audio.volume?'静音':'取消静音')
 save('volume',audio.volume)
}
volume.value=read('volume',.76);level()
volume.oninput=level
$('#mute').onclick=()=>{volume.value=audio.volume?0:lastVolume;level()}
function sound(){
 if(!window.AudioContext)return
 if(!ctx){
  ctx=new AudioContext()
  node=ctx.createMediaElementSource(audio);analyser=ctx.createAnalyser()
  analyser.fftSize=2048;analyser.maxDecibels=-5;analyser.smoothingTimeConstant=.16;raw=new Uint8Array(analyser.frequencyBinCount)
  node.connect(analyser);analyser.connect(ctx.destination)
 }
 if(ctx.state==='suspended')ctx.resume()
}
function playState(){
 body.classList.toggle('playing',intent)
 icon(play,intent?'pause':'play',intent?'暂停':'播放')

 if(dialog.open)results()
}
function start(){
 if(!intent||!ready())return
 const p=audio.play()
 p.catch(e=>{if(e.name!=='AbortError'&&ready())failure()})
}
function toggle(){
 sound()
 intent=!intent
 if(intent){if(currentTrack().failed)select(current,true);else start()}
 else audio.pause()
 playState()
}
function failure(){
 intent=false;currentTrack().failed=true
 play.classList.remove('busy');playState()
 notice('这首歌无法播放，请切换曲目或检查文件格式')
}
audio.onerror=()=>{if(ready())failure()}
audio.onended=()=>{
 if(repeat===1){audio.currentTime=0;start()}
 else if(repeat===2&&order.at(-1)===current){intent=false;playState()}
 else step(1)
}
audio.onloadedmetadata=()=>{
 if(!ready())return
 if(isFinite(audio.duration))currentTrack().duration=audio.duration
 $('#total').textContent=time(currentTrack().duration)
 if(seekPending){audio.currentTime=seekPending;seekPending=0}
}
let prefetchTimer,preparing
function prepareNext(){
 clearTimeout(prefetchTimer)
 prefetchTimer=setTimeout(()=>{
  if(!intent||!ready()||preparing||activeWorker)return
  const i=order[(order.indexOf(current)+1)%order.length],t=library[i]
  if(t.url||i>=songs.length||i===current)return
  const w=new Worker(workerUrl)
  preparing={i,w}
  w.onmessage=({data})=>{
   w.terminate();preparing=null
   t.url=URL.createObjectURL(new Blob([data.out],{type:'audio/wav'}))
   t.peaks=data.peaks
  }
  w.onerror=()=>{w.terminate();preparing=null}
  w.postMessage({index:i,spec:songs[i]})
 },2000)
}
const workerUrl=URL.createObjectURL(new Blob(['onmessage = e => ('+renderSong.toString()+')(e.data)'],{type:'text/javascript'}))
function loadTrack(track){
 const load=()=>{
  if(currentTrack()!==track)return
  audio.src=track.url
  play.classList.remove('busy')
  start()
 }
 if(track.url)return load()
 play.classList.add('busy')
 const reused=preparing?.i===current
 const w=activeWorker=reused?preparing.w:new Worker(workerUrl)
 if(reused)preparing=null
 w.onmessage=({data})=>{
  w.terminate()
  if(w!==activeWorker)return
  activeWorker=null
  track.peaks=data.peaks
  track.url=URL.createObjectURL(new Blob([data.out],{type:'audio/wav'}))
  waveDirty=true;load()
 }
 w.onerror=()=>{w.terminate();failure()}
 if(!reused)w.postMessage({index:current,spec:songs[current]})
}
function select(i,autoplay=true){
 if(autoplay)sound()
 activeWorker?.terminate();activeWorker=null
 audio.pause();audio.removeAttribute('src');audio.load()
 resetMotion()
 if(!order.includes(i))reorder(i)
 current=i;intent=autoplay;seekPending=0
 let track=currentTrack(),s=track.shape
 track.failed=false
 body.style.setProperty('--rgb',colors[s].join(','))
 body.style.setProperty('--pop','rgb('+colors[s].map(x=>Math.round(73+x*.714))+')')
 updateDisplay()
 $('#total').textContent=time(track.duration);$('#elapsed').textContent='0:00'
 document.title=track.title+' · PULSE'
 $('#fallback').src=covers[s].src
 if(autoplay&&!reduceMotion) {
   $('.copy').animate([{opacity:.25,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:430})
   $('.sculpture').animate([{opacity:.08,scale:'.87'},{opacity:1,scale:'1'}],{duration:660,easing:'cubic-bezier(.1,.66,.18,1)'})
 }
 playState();heart();waveDirty=dirty=true;loadTrack(track)
}
function step(n){select(order[(order.indexOf(current)+n+order.length)%order.length])}
play.onclick=toggle
$('#prev').onclick=()=>step(-1);$('#next').onclick=()=>step(1)
function reorder(first=current){
 order=[...(library[first].file?local:builtins)]
 if(shuffle){
  order.splice(order.indexOf(first),1)
  for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  order.unshift(first)
 }
 if(dialog.open)results()
}
$('#shuffle').onclick=function(){shuffle=!shuffle;this.setAttribute('aria-pressed',shuffle);reorder();notice(shuffle?'已打乱播放顺序':'已恢复原顺序')}
$('#repeat').onclick=function(){
 repeat=(repeat+1)%3;this.setAttribute('aria-pressed',repeat===1)
 const title=['列表循环','单曲循环','播完停止'][repeat]
 this.style.opacity=repeat===2?.5:1;icon(this,repeat===1?'one':'repeat',title);notice(title)
}
function heart(){
 const liked=likes.has(currentTrack().key)
 $('#love').setAttribute('aria-pressed',liked)
 icon('#love','heart',liked?'取消收藏':'收藏歌曲')
}
function like(i){
 const k=library[i].key
 if(likes.has(k))likes.delete(k);else likes.add(k)
 save('likes',[...likes]);heart()
 if(dialog.open)results()
 else notice(likes.has(k)?'已加入我的收藏':'已取消收藏')
}
$('#love').onclick=()=>like(current)
function trackButton(i){
 const t=library[i],btn=document.createElement('button')
 btn.innerHTML='<span class="cover"><img alt=""><span>'+svg(i===current&&intent?'pause':'play')+'</span></span><span class="details"><strong></strong><small></small></span><span class="duration"></span>'
 btn.querySelector('.cover').style.setProperty('--c','rgb('+colors[t.shape]+')')
 showCover(btn.querySelector('img'),t)
 btn.querySelector('strong').textContent=t.title
 btn.querySelector('small').textContent=t.artist
 btn.querySelector('.duration').textContent=time(t.duration)
 btn.title=t.title+' · '+t.artist
 btn.onclick=()=>{if(dialog.open)dialog.close();if(i===current)toggle();else select(i)}
 return btn
}
function updateDisplay(){
 const track=currentTrack()
 $('h1').title=track.title
 $('#artist').textContent=track.artist;$('#artist').title=track.artist
 $('h1').replaceChildren(document.createElement('span'))
 $('h1 span').textContent=track.title
 marquee()
 $('#art').title=[track.title,track.artist,track.album].filter(Boolean).join(' · ')
 showCover($('#art img'),track)
 document.title=track.title+' · '+track.artist+' · PULSE'
 if('mediaSession' in navigator&&window.MediaMetadata)navigator.mediaSession.metadata=new MediaMetadata({title:track.title,artist:track.artist,album:track.album||track.genre,artwork:track.art?[{src:track.art}]:[]})
}
function showCover(img,t){
 img.classList.toggle('photo',!!t.art)
 img.onerror=()=>{img.onerror=null;img.classList.remove('photo');img.src=covers[t.shape].src}
 img.src=t.art||covers[t.shape].src
}
const filter=$('#finder input')
function results(){
 const query=filter.value.trim().toLowerCase(),container=$('#results')
 const list=panel==='queue'?order:panel==='local'?local:panel==='builtin'?builtins:local.concat(builtins).filter(i=>likes.has(library[i].key))
 container.replaceChildren()
 list.forEach(i=>{
  const track=library[i]
  if(![track.title,track.artist,track.genre,track.file?.name,track.album].some(v=>v?.toLowerCase().includes(query)))return
  const row=document.createElement('div'),star=document.createElement('button')
  row.className='row'+(i===current?' current':'')
  let on=likes.has(track.key)
  icon(star,'heart',on?'取消收藏':'收藏歌曲');star.classList.toggle('liked',on)
  star.onclick=()=>like(i)
  row.append(trackButton(i),star);container.append(row)
 })
 if(!container.childElementCount)container.innerHTML='<p>'+(query?'没有找到匹配的歌曲':panel==='local'?'点击上方 + 或拖入本地音乐':'点击爱心，把喜欢的歌收藏在这里')+'</p>'
}
function openPanel(type='queue'){
 $('#toast').classList.remove('visible')
 panel=type
 all('[data-page]').forEach(btn=>{btn.classList.toggle('active',btn.dataset.page===type);btn.setAttribute('aria-pressed',btn.dataset.page===type)})
 filter.value='';results()
 if(!dialog.open)dialog.showModal()
 $('#results').scrollTop=0
 $('.row.current')?.scrollIntoView({block:'nearest'})
}
filter.oninput=results
all('[data-page]').forEach(b=>b.onclick=()=>openPanel(b.dataset.page))
$('#queue').onclick=$('#art').onclick=$('#brand').onclick=()=>openPanel()
$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{const b=dialog.getBoundingClientRect()
 if(e.target===dialog&&(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom))dialog.close()}
$('#add').onclick=$('#import').onclick=()=>$('#files').click()
async function indexTrack(t){
 const meta=await readTags(t.file)
 Object.assign(t,meta)
 if(currentTrack()===t)updateDisplay()
 if(dialog.open)results()
}
function add(files){
 const added=new Set()
 for(const f of files){
  if(!f.type.startsWith('audio/')&&!/\.(mp3|ogg|oga|wav|m4a|aac|flac|opus|webm)$/i.test(f.name))continue
  const key=f.name+':'+f.size+':'+f.lastModified
  let i=library.findIndex(t=>t.key===key)
  if(i<0){
   const name=f.name.replace(/\.[^.]+$/,'').trim()
   const parts=name.split(/\s+[-–—]\s+/)
   const t={title:parts.pop()||name,artist:parts.join(' - ')||'本地音乐',genre:'本地音乐',key,url:URL.createObjectURL(f),shape:(library.length+2)%6,file:f}
   i=library.push(t)-1
   const temp=new Audio()
   temp.preload='metadata';temp.onloadedmetadata=()=>{t.duration=temp.duration;if(dialog.open)results()}
   temp.src=t.url
   indexTrack(t)
  }
  added.add(i)
 }
 if(!added.size)return notice('请选择音频文件')
 if(dialog.open)dialog.close()
 if(body.classList.contains('focus'))focusMode()
 local=[...added,...local.filter(i=>!added.has(i))]
 const first=local[0]
 reorder(first);select(first)
 notice('已切换到本地播放列表 · '+local.length+' 首')
}
$('#files').onchange=e=>{add(e.target.files);e.target.value=''}
window.ondragover=e=>{e.preventDefault();$('#drop').classList.add('visible')}
window.ondragleave=e=>{if(!e.relatedTarget)$('#drop').classList.remove('visible')}
window.ondrop=e=>{e.preventDefault();$('#drop').classList.remove('visible');add(e.dataTransfer.files)}
async function analyseFile(t){
 if(!ctx||!t.file||t.peaks||t.analysing||t.file.size>65e6)return
 t.analysing=true
 try{
  let buffer=await ctx.decodeAudioData(await t.file.arrayBuffer())
  const v=buffer.getChannelData(0),p=new Float32Array(4096)
  for(let i=0;i<v.length;i+=12)p[Math.floor(i*p.length/v.length)]+=v[i]*v[i]
  t.peaks=p;waveDirty=true
 }catch{}
}
audio.onplaying=()=>{analyseFile(currentTrack());prepareNext()}
function seek(seconds){
 if(!Number.isFinite(seconds))return
 if(audio.readyState>0&&ready())audio.currentTime=seconds;else seekPending=seconds
}
position.oninput=()=>seek(+position.value/1000*currentTrack().duration)
$('#wave').onpointermove=e=>{
 const box=position.getBoundingClientRect(),p=Math.max(0,Math.min(1,(e.clientX-box.x)/box.width))
 $('output').textContent=time(p*currentTrack().duration);$('output').style.left=p*100+'%'
}
function focusMode(){
 const on=body.classList.toggle('focus')
 icon('#focus',on?'shrink':'expand',on?'显示控件':'隐藏控件 (F)');layout()
}
$('#focus').onclick=focusMode
$('#scene').onclick=e=>{if(!e.target.closest('button'))focusMode()}
window.onkeydown=e=>{
 if(dialog.open||e.ctrlKey||e.metaKey||e.altKey)return
 if(e.target.matches('input')&&e.key.startsWith('Arrow'))return
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)toggle()}
 else if(e.key==='ArrowRight')step(1)
 else if(e.key==='ArrowLeft')step(-1)
 else if(e.key==='Escape'&&body.classList.contains('focus'))focusMode()
 else if(e.key.toLowerCase()==='f')focusMode()
 else if(e.key.toLowerCase()==='m')$('#mute').click()
 else if(e.key==='/'){e.preventDefault();openPanel(library[current].file?'local':'builtin');filter.focus()}
}
if('mediaSession' in navigator){
 for(const [event,fn] of Object.entries({play:()=>!intent&&toggle(),pause:()=>intent&&toggle(),nexttrack:()=>step(1),previoustrack:()=>step(-1)}))
  try{navigator.mediaSession.setActionHandler(event,fn)}catch{}
}
const metal=$('#metal'),stars=$('#stars'),sk=stars.getContext('2d'),wave=$('#wave canvas'),wc=wave.getContext('2d')
let reduceMotion=matchMedia('(prefers-reduced-motion:reduce)').matches
let render,software,softCanvas,ratio=1,waveDirty=true,shapeBars=[],prevPixel=-1,prevWave=-1,clock=0,last=0,low=0,high=0,mx=0,my=0,x=0,y=0,dirty=true
function initStage(){
 if(reduceMotion){
   const btn=document.createElement('button')
   btn.textContent='开启律动';btn.id='animate'
   btn.onclick=()=>{reduceMotion=false;btn.remove();dirty=true}
   $('#scene').append(btn)
 }
 activateStage()
}
function activateStage(lost=false){
 render=null
 if(!lost)try{render=chromeStage(metal)}catch(err){console.warn(err)}
 if(!render){
  if(!software){
   softCanvas=document.createElement('canvas')
   metal.after(softCanvas);software=softwareStage(softCanvas)
  }
  render=software
 }
 if(softCanvas)softCanvas.hidden=render!==software
 $('#fallback').hidden=!!render;dirty=true
}
metal.onwebglcontextlost=e=>{e.preventDefault();activateStage(true)}
metal.onwebglcontextrestored=()=>activateStage()
const mobile=matchMedia('(max-aspect-ratio:11/10),(max-width:700px)')
function marquee(){
 const label=$('h1 span')
 if(!label)return
 label.getAnimations().forEach(a=>a.cancel())
 const overflow=label.offsetWidth-$('h1').clientWidth
 if(overflow>2&&!reduceMotion){
  label.animate([{transform:'translateX(0)',offset:0},{transform:'translateX(0)',offset:.18},{transform:'translateX(-'+overflow+'px)',offset:.82},{transform:'translateX(-'+overflow+'px)',offset:1}],{duration:Math.max(4600,overflow*55),iterations:Infinity,direction:'alternate',easing:'ease-in-out'})
 }
}
function layout(){
 const stage=$('#scene'),dock=$('.deck')
 const available=body.classList.contains('focus')?stage.clientHeight:dock.offsetTop
 const y=Math.round(available/2)
 stage.style.setProperty('--cy',y+'px')
 $('.sculpture').style.width=Math.round(Math.min(available*1.028,stage.clientWidth*1.04))+'px'
 const transport=$('.transport'),more=$('#modes')
 if(innerWidth<=720){
  more.append($('#shuffle'),$('#repeat'))
  if(innerWidth<=535)more.append($('.volume'))
  else $('.deck').insertBefore($('.volume'),$('#queue'))
 }else{
  transport.prepend($('#shuffle'));transport.append($('#repeat'))
  $('.deck').insertBefore($('.volume'),$('#queue'))
 }
 marquee()
 ratio=Math.min(devicePixelRatio,2)
 for(let c of [stars,wave,metal,light]){
  const r=c===light?Math.min(ratio,Math.sqrt(2100000/(c.clientWidth*c.clientHeight))):c===metal?Math.min(1550/c.clientWidth,Math.max(ratio,1.32)):ratio
  c.width=Math.round(c.clientWidth*r);c.height=Math.round(c.clientHeight*r)
 }
 waveDirty=dirty=true
}
window.addEventListener('resize',layout)
function waveform(progress){
 const w=wave.width,h=wave.height
 const t=currentTrack(),count=Math.floor(w/(ratio*(mobile.matches?2.35:3.1)))
 if(waveDirty){
  let p=t.peaks,peak=p?Math.max(...p)||1:1
  shapeBars=Array.from({length:count},(_,i)=>{
    if(!p)return .09
    const j=Math.floor((i+.5+.29*Math.sin(i*19.37))*p.length/count)
    const v=(p[j]*.64+(p[j-1]||0)*.18+(p[j+1]||0)*.18)/peak
    return .055+.935*Math.min(1,Math.pow(v,.58)*1.18)
  })
 }
 const pixel=Math.round(w*progress)
 if(pixel===prevPixel&&!waveDirty)return
 waveDirty=false;prevPixel=pixel
 wc.clearRect(0,0,w,h)
 const shade=wc.createLinearGradient(0,0,0,h)
 shade.addColorStop(0,'#8893af');shade.addColorStop(.5,'#95a5c2');shade.addColorStop(1,'#8590a9')
 const step=w/count
 for(let i=0;i<count;i++){
  const a=(i+.5)*step,bar=shapeBars[i]*h
  wc.fillStyle=a<pixel?('rgb('+colors[t.shape]+')'):shade
  wc.beginPath();wc.roundRect(a-step*.27,(h-bar)/2,step*.54,bar,3);wc.fill()
 }
 wc.fillStyle='rgb('+colors[t.shape]+')'
 wc.fillRect(Math.min(w-2*ratio,pixel),0,2*ratio,h)
}
// Interpolate the ribbon palette when switching tracks.
const light=$('#light'),silk=lightThemes[0].map(row=>row.slice())
let drawLight
function initLight(){
 try{drawLight=lightField(light)}catch(e){console.warn(e);drawLight=null}
 dirty=true
}
light.addEventListener('webglcontextlost',e=>{e.preventDefault();drawLight=null;dirty=true})
light.addEventListener('webglcontextrestored',initLight)
const dust=Array.from({length:460},()=>[Math.random(),Math.random(),Math.random(),Math.random()*6.28])
function atmosphere(t,dt){
 const w=stars.width,h=stars.height,c=colors[currentTrack().shape]
 const target=lightThemes[currentTrack().shape]
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   const v=target[i][j]
   silk[i][j]=reduceMotion?v:follow(silk[i][j],v,dt,.42,.42)
 }
 sk.clearRect(0,0,w,h)
 if(drawLight)drawLight(t,x,y,motion,silk)
 else fallbackLight(sk,w,h,t,x,y,motion,silk)
 sk.save()
 sk.globalCompositeOperation='lighter'
 for(const [a,b,k,d] of dust){
   const twinkle=Math.sin(d+t*(.54+k))
   const xx=((a+t*(.009+.007*k)+1)%1+.012*x*k)*w
   const yy=(b+.026*Math.sin(t*.33+d)+.009*y*k)*h
   const v=.94-Math.min(.9,Math.abs(yy/h-.5)*1.83)
   const r=(.22+k*k*k*1.25+high*k*.76)*ratio
   sk.globalAlpha=Math.min(.89,v*(.5+.34*twinkle+high*.32))
   sk.fillStyle=k>.65?'#dcedff':'rgb('+c+')'
   sk.beginPath();sk.arc(xx,yy,r,0,Math.PI*2);sk.fill()
   if(k>.974){
    sk.globalAlpha*=.25;sk.beginPath();sk.arc(xx,yy,r*2.4,0,Math.PI*2);sk.fill()
   }
 }
 sk.restore()
}
window.addEventListener('pointermove',e=>{mx=(e.clientX/innerWidth-.5)*2;my=(e.clientY/innerHeight-.5)*2})
// Compress the three frequency ranges independently. Track transients against
// a moving floor so sustained bass does not repeatedly fire the same kick.
const motion={bass:0,mid:0,high:0,drive:0,kick:0,ripple:0,phase:0}
let floor=0,previousBass=0,previousHigh=0,lastHit=-1,hitAge=2,hitForce=0
function resetMotion(){
 floor=previousBass=previousHigh=hitForce=0;lastHit=-1;hitAge=2
 for(const k in motion)motion[k]=0
}
function follow(v,target,dt,attack,release){
 return target+(v-target)*Math.exp(-dt/(target>v?attack:release))
}
function bandLevel(from,to,boost){
 const hz=ctx.sampleRate/analyser.fftSize
 let power=0
 const end=Math.min(raw.length,Math.ceil(to/hz))
 for(let i=Math.max(1,Math.ceil(from/hz));i<end;i++){
  if(raw[i])power+=10**((analyser.minDecibels+raw[i]*(analyser.maxDecibels-analyser.minDecibels)/255)/10)
 }
 return 1-Math.exp(-Math.sqrt(power)*boost/Math.max(.08,audio.volume))
}
function respond(dt,at){
 const live=analyser&&!audio.paused&&!audio.seeking&&audio.readyState>=2
 let b=0,m=0,h=0
 if(live){
  analyser.getByteFrequencyData(raw)
  b=bandLevel(28,148,5.7)
  m=bandLevel(148,1820,7.8)
  h=bandLevel(1820,10500,28)
 }
 const flux=Math.max(0,b-previousBass)+.47*Math.max(0,h-previousHigh)
 if(live&&at-lastHit>.195&&flux>.073&&((b>.22&&b>floor*1.06)||h>.29)){
  lastHit=at;hitAge=0
  hitForce=Math.min(1,.16+flux*1.12+Math.max(0,b-floor)*.75)
 }
 previousBass=b;previousHigh=h
 floor=follow(floor,b,dt,.23,.42)
 motion.bass=follow(motion.bass,b,dt,.039,.16)
 motion.mid=follow(motion.mid,m,dt,.095,.38)
 motion.high=follow(motion.high,h,dt,.022,.18)
 const intensity=Math.min(1,Math.max(0,(b*.63+m*.51+h*.92-.28)*1.35))
 motion.drive=follow(motion.drive,intensity,dt,.21,.72)
 hitAge+=dt
 motion.kick=hitForce*Math.sin(Math.min(4.8,hitAge*17))*Math.exp(-hitAge*6.6)*1.65
 motion.ripple=hitForce*Math.exp(-hitAge*3.35)
 motion.phase+=dt*(2.7+motion.mid*2.8+motion.drive*3+motion.ripple*9)
 low=motion.bass;high=motion.high
}
audio.addEventListener('seeking',resetMotion)
function tick(now){
 requestAnimationFrame(tick)
 if(!dirty&&now-last<(reduceMotion?100:render===software?31:1000/61))return
 const dt=Math.min((now-last)*.001,.085);last=now
 const at=ready()&&audio.readyState?audio.currentTime:seekPending
 const frac=Math.min(1,at/currentTrack().duration||0)
 if(now-prevWave>48||waveDirty){
  $('#elapsed').textContent=time(at)
  position.value=frac*1000;position.setAttribute('aria-valuetext',time(at))
  waveform(frac);prevWave=now
 }
 if(reduceMotion&&!dirty)return
 respond(dt,at)
 x=follow(x,mx,dt,.32,.32);y=follow(y,my,dt,.32,.32)
 const shape=currentTrack().shape
 if(render)render(shape,palette[shape],clock,x,y,motion)
 atmosphere(clock,dt)
 clock+=dt*(.63+motion.mid*.76+motion.high*.43+motion.drive*.73+motion.ripple*.59)
 dirty=false
}
layout()
initLight()
select(0,false)
requestAnimationFrame(tick)
requestAnimationFrame(()=>requestAnimationFrame(initStage))
