// Six instrumental arrangements. The worker renders samples locally and returns a stereo WAV.
const songs=[
 ['Afterglow','Nova Drift','Melodic House',116,56,45,[0,-4,3,-2]],
 ['Solar Flare','Kairo','Synthwave',103,48,42,[0,3,-4,-2]],
 ['Velvet Sky','Luma','Dream Pop',86,40,47,[-4,3,-2,0]],
 ['Undertow','Forma','Deep House',124,64,41,[0,-2,-4,-4]],
 ['Solstice','Aeris','Ambient',74,36,45,[-4,-2,0,3]],
 ['Nightfall','Echo Lane','Downtempo',94,48,43,[0,-4,-2,-5]]
]
function renderSong(data){
 const {index:id,spec}=data
 const [,,,bpm,bars,key,roots]=spec, sr=24000, beat=60/bpm, B=sr*beat, N=Math.floor(B*(bars*4+2))
 const L=new Float32Array(N),R=new Float32Array(N),D=new Float32Array(N)
 const tau=2*Math.PI,{sin,exp,tanh}=Math
 let seed=4409+id
 function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1}
 const cache=new Map()
 function sample(kind,n,len){
  const name=[kind,n,len].join(',')
  if(cache.has(name))return cache.get(name)
  let size=Math.round(len*B), buf=new Float32Array(size),w=440*2**((n-69)/12)*tau
  let last=0,h=0
  for(let j=0;j<size;j++){
   const t=j/sr,p=t*w, r=noise(),a=j/size
   let s=0
   switch(kind){
    case 'pad':
     s=(sin(p)+.62*sin(p*1.004)+.48*sin(p*.994)+.22*sin(p*2.002+sin(t*2))+.12*sin(3.01*p))*.47
     s*=Math.min(1,t*2.7)*(1-a**3)*(.77+.23*sin(t*3.1+n));break
    case 'key':
     s=sin(p+.76*exp(-3*t)*sin(2*p))+.36*sin(p*2.003)*exp(-1.8*t)+.16*sin(p*3.009)*exp(-2.6*t)
     s*=Math.min(t*210,1)*exp(-(id==4?1.4:2.85)*t)*(1-a*a);break
    case 'lead':
     s=sin(p+(.55+.55*sin(n))*sin(2*p)*exp(-6*t))+.44*sin(p*1.004)+.26*sin(p*.997)+.13*sin(3*p)
     if(id==2||id==4)s+=.38*sin(3.991*p)*exp(-3*t)
     s*=Math.min(t*(id==1?26:170),1)*exp(-(id==3?6:2.3)*t)*(1-a);break
    case 'bass':
     s=tanh(1.24*sin(p)+(.25+.31*exp(-12*t))*sin(p*2)+.11*sin(3*p)+.08*sin(4*p))
     s*=Math.min(1,t*92,(1-a)*11)*exp(-.55*t);break
    case 'kick':
     s=sin(tau*(48*t+2.64*(1-exp(-t*39))+.36*(1-exp(-t*225))))*exp(-8.6*t)+r*.11*exp(-244*t);break
    case 'snare':
     s=.44*sin(tau*(175*t+1.55*(1-exp(-t*84))))*exp(-25*t)
     h+=.59*(r-h)
     s+=(r-h*.82)*exp(-14*t)*1.48*(t<.032?.57+.41*sin(t*490):1);break
    case 'hat':
     s=(r-last)*exp(-5*a)*.71;last=r;break
    case 'rise':
     h+=.08*(r-h)
     s=h*sin(Math.PI*a)**2*(.5+.5*a);break
   }
   buf[j]=s*Math.min(1,(size-j)/120)
  }
  cache.set(name,buf);return buf
 }
 function put(k,at,n,len,vol,pan=0,send=0){
  const s=sample(k,n,len),start=Math.round(B*at),end=Math.min(N-start,s.length)
  const l=vol*(1-pan),r=vol*(1+pan)
  for(let j=0;j<end;j++){
   const v=s[j],i=start+j
   L[i]+=v*l;R[i]+=v*r
   if(send)D[i]+=v*send*vol
  }
 }
 const arp=[[0,2,3,4,1,3,2,1],[0,2,4,2,1,3,4,3],[4,3,1,2,4,2,3,1],[1,3,2,4,2,3,0,2],[0,1,3,4,3,2,1,2],[3,2,1,0,2,4,1,2]][id]
 const hooks=[[7,10,14,12,7,5,3,5],[3,7,10,12,15,12,10,7],[14,15,14,10,7,10,12,7],[0,7,10,7,15,14,12,10],[15,19,17,14,10,12,7,5],[12,7,5,3,0,3,7,10]][id]
 const straight=id==0||id==3||id==1
 for(let b=0;b<bars;b++){
  const time=b*4,g=b%4,root=roots[g],tonic=key+root
  const chord=[0,root==0||root==-5?3:4,7,root==-4||root==3?11:10,14]
  const verse=b>=4&&b<bars-4,breakdown=b>=bars/2&&b<bars/2+4
  const drop=verse&&!breakdown,chorus=drop&&b>=8&&b%16>=4
  if(b%8==7&&b<bars-4)put('rise',time+2,0,4,.105,0,.22)
  chord.forEach((v,j)=>{
   put('pad',time+.028*j,tonic+12+v,5.6,(j==0?.079:.058)*(id==4?1.33:1),(j%2?1:-1)*.45,.28)
   if(id!=3||g%2==0)put('key',time+.017*j,tonic+12+v,3,.096-j*.009,(j-2)*.21,.33)
  })
  for(let i=0;i<8;i++){
   if((id==4||breakdown||b>=bars-4)&&i%2)continue
   if(id==5&&i%3==1||id==2&&i%4==3)continue
   const shift=arp[(i+((b%8>=4)?2:0))%8]
   const at=time+i*.5+(i%2&&!straight?.057:0)
   put('key',at,tonic+chord[shift]+(id==3?12:24),id==4?3:1.3,(i%2?.056:.084)+noise()*.014,noise()*.57,.48)
   if(drop&&id!=4){
    let open=i%2==1
    put('hat',at,0,open&&straight?.4:.152,(open?.091:.044)+.013*noise(),noise()*.36)
    if(chorus&&i%4==3)put('hat',at+.25,0,.135,.056,.45)
   }
  }
  if(chorus||id==4||b==1||breakdown){
   const start=(g*2+(b%16<8?0:2))%8
   ;[0,1.5,2.5,3].forEach((offset,j)=>{
    if((id==4||breakdown)&&j%2)return
    if(g%2==0&&j==2)return
    put('lead',time+offset,key+24+hooks[(start+j)%8],id==4?4:2.3,j%2?.109:.138,Math.sin(b+j)*.23,.54)
   })
  }
  if(drop&&id!=4){
   const kicks=straight?[0,1,2,3]:id==5?[0,1.75,2.5]:[0,1.5,2.75]
   kicks.forEach(t=>put('kick',time+t,0,.92,.78))
   ;[1,3].forEach(t=>put('snare',time+t+.013,0,.72,.283,0,.09))
   if(id==1)for(let j=0;j<8;j++)put('bass',time+j*.5,tonic-12+(j%4==3?12:0),.446,.341)
   else if(straight)for(let j=0;j<4;j++)put('bass',time+j+.34,tonic-12+(j==3&&g%2?12:0),.659,.39)
   else [0,1.75,2.5].forEach((t,j)=>put('bass',time+t,tonic-12, [1.67,.67,1.31][j],.35))
  }else{
   put('bass',time,tonic-12,3.93,.213)
   if(id!=4&&b>=2&&b<bars-2)put('kick',time,0,.92,.51)
  }
 }
 // Cross-feedback echoes, a small diffusing reverb and soft saturation.
 const dl=Math.floor(B*.75),dr=Math.floor(B*.5)
 const d1=new Float32Array(dl),d2=new Float32Array(dr)
 const taps=[1103,1433,1709,2111].map(n=>new Float32Array(n))
 const out=new ArrayBuffer(44+N*4),view=new DataView(out)
 function str(o,s){for(let i=0;i<s.length;i++)view.setUint8(o+i,s.charCodeAt(i))}
 const u32=(o,v)=>view.setUint32(o,v,true),u16=(o,v)=>view.setUint16(o,v,true)
 str(0,'RIFF');u32(4,N*4+36);str(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,2)
 u32(24,sr);u32(28,sr*4);u16(32,4);u16(34,16);str(36,'data');u32(40,N*4)
 const pcm=new Int16Array(out,44),peaks=new Float32Array(4096)
 let l=0,r=0
 for(let i=0;i<N;i++){
  let x=i%dl,y=i%dr
  l+=.34*(d1[x]-l);r+=.34*(d2[y]-r)
  d1[x]=D[i]+r*.39;d2[y]=D[i]*.55+l*.47
  let wet=0,side=0
  for(let j=0;j<4;j++){
    let a=taps[j],m=i%a.length,v=a[m]
    a[m]=D[i]+.715*v;wet+=v;side+=j%2?v:-v
  }
  const env=Math.min(1,i/1300,(N-i)/B/3.6)*.87
  let left=tanh((L[i]+l*.68+wet*.095+side*.065)*1.45)*env
  let right=tanh((R[i]+r*.68+wet*.095-side*.065)*1.45)*env
  pcm[2*i]=left*32767;pcm[2*i+1]=right*32767
  peaks[Math.floor(i/N*peaks.length)]+=left*left
 }
 postMessage({out,peaks},[out,peaks.buffer])
}
