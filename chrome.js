// Closed, moving centerline shared by both renderers. Each point stores xyz + local radius.
const rings=512,turn=Math.PI*2
function liquidPath(data,shape,time,x,y,{kick=0,bass=0,mid=0,high=0,drive=0,ripple=0,phase=0}={}){
 const {sin,cos,max}=Math
 const ax=.22+.37*sin(.54*time)+y*.37+mid*.24
 const ay=-.2+.42*sin(.38*time)+x*.5+drive*.22
 const az=.38+shape*.57+.195*time+.11*sin(.7*time)
 const ca=cos(ax),sa=sin(ax),cb=cos(ay),sb=sin(ay),cc=cos(az),sc=sin(az)
 const radius=[.228,.277,.203,.164,.188,.177][shape]
 const flow=.62+mid*.46+drive*.46
 const spread=1-.065*bass+.076*kick
 const throb=.98+.17*bass+.18*kick
 const count=data.length/4
 let right=0,left=0,top=0,bottom=0
 for(let i=0;i<count;i++){
   const u=i*turn/count
   const swell=sin(3*u-2.42*time+.55*sin(4*u+time))
   const a=2*u+.115*flow*sin(4*u+time*1.8),b=3*u
   const l=.59+.255*cos(b)+.073*flow*swell
   let px=l*cos(a),py=l*sin(a),pz=.32*sin(b)
   switch(shape){
    case 1:px=.655*cos(u);py=.48*sin(2*u);pz=.38*sin(u);break
    case 2:px=.65*cos(u);py=.65*sin(u);pz=.36*sin(5*u);break
    case 3:px=.71*cos(3*u);py=.71*sin(2*u);pz=.39*sin(4*u+.5);break
    case 4:px=.57*cos(u)+.17*cos(6*u);py=.57*sin(u)+.17*sin(6*u);pz=.28*sin(5*u);break
    case 5:px=(.55+.225*cos(5*u))*cos(a);py=(.55+.225*cos(5*u))*sin(a);pz=.33*sin(5*u);break
   }
   // Traveling waves displace the center of each loop as well as its surface.
   px=px*spread+flow*.067*sin(3*u-time*1.67)
   py=py*spread+flow*.072*cos(4*u+time*1.94)
   pz+=flow*.107*sin(2*u+time*2.1)+.075*kick*sin(4*u-time)
   const v=py*ca-pz*sa,w=py*sa+pz*ca,h=px*cb+w*sb
   const j=i*4
   data[j]=h*cc-v*sc;data[j+1]=h*sc+v*cc;data[j+2]=w*cb-px*sb
   const pulse=(.5+.5*cos(3*u-phase))**5
   const neck=sin(7*u-time*3.2+sin(3*u+time)*1.28)
   data[j+3]=radius*max(.51,throb+(.16+.055*mid)*neck+.165*swell+.27*ripple*pulse+.039*high*sin(14*u+time*5))
   const pad=data[j+3]*1.13,z=1+.05*data[j+2]
   right=max(right,(data[j]+pad)*z);left=max(left,(-data[j]+pad)*z)
   top=max(top,(data[j+1]+pad)*z);bottom=max(bottom,(-data[j+1]+pad)*z)
 }
 // Recenter projected bounds without pinning the silhouette to the viewport.
 const cx=.42*(right-left),cy=.42*(top-bottom)
 for(let j=0;j<data.length;j+=4){
  data[j]-=cx;data[j+1]-=cy
 }
 const extent=max(right-cx,left+cx,top-cy,bottom+cy)
 const scale=shape===3?.82:.886
 const extra=extent*scale-.947
 return scale/(1+.54*(extra+Math.sqrt(extra*extra+.006)))
}

function chromeStage(canvas) {
 const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:false,antialias:true})
 if(!gl) return null
 const vert=`#version 300 es
 precision highp float;
 in vec2 st;
 uniform float time,scale,energy,mid,phase,ripple;
 uniform highp sampler2D curve;
 out vec3 N,P;
 out float occlusion;
 out vec2 stream;
 const float stepU=6.2831853/512.;
 vec4 point(int i){return texelFetch(curve,ivec2(i&511,0),0);}
 vec3 skin(vec4 p,vec3 tangent,float u,float v){
   vec3 t=normalize(tangent);
   vec3 q=normalize(cross(t,vec3(.0,.0,1.)));
   vec3 r=cross(t,q);
   float a=v+u*3.+time*.84+.4*sin(4.*u-2.1*time);
   float k=sin(7.*u-time*3.+sin(3.*u)*1.5);
   float w=p.w*(1.+(.083+.034*mid)*sin(3.*a+k)+.034*cos(5.*a-2.*u)
            +(.006+.008*energy)*sin(11.*a+sin(3.*v))+.0025*sin(21.*a+u*3.));
   return p.xyz+w*(cos(v)*q+sin(v)*r);
 }
 void main(){
   int i=int(st.x);
   float u=st.x*stepU,v=st.y;
   vec4 p=point(i),l=point(i-1),r=point(i+1);
   vec3 d=r.xyz-l.xyz;
   P=skin(p,d,u,v);
   vec3 du=skin(r,point(i+2).xyz-p.xyz,u+stepU,v)-skin(l,p.xyz-point(i-2).xyz,u-stepU,v);
   vec3 dv=skin(p,d,u,v+.003)-skin(p,d,u,v-.003);
   N=normalize(cross(dv,du));
   float ao=0.;
   for(int j=0;j<32;j++){
     vec3 delta=point(j*16).xyz-P;
     float len=max(.001,length(delta));
     ao+=max(0.,dot(delta,N)/len)*.055/(.045+len*len);
   }
   occlusion=exp(-ao*.94);
   stream=vec2(cos(3.*u-phase+.23*sin(3.*v+u+time)),sin(6.*u+2.*v-time*4.3));
   gl_Position=vec4(P.xy*scale*(1.+.05*P.z),-P.z*.61,1.);
 }`
 const frag=`#version 300 es
 precision highp float;
 in vec3 N,P;
 in float occlusion;
 out vec4 color;
 uniform vec3 tint;
 uniform float time,energy,ripple,kick,drive;
 in vec2 stream;
 float band(float x,float low,float high,float blur){
   return smoothstep(low-blur,low+blur,x)*(1.-smoothstep(high-blur,high+blur,x));
 }
 float glow(float t,float k){return exp(-abs(t)*k);}
 float rand(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 void main(){
   vec3 n=normalize(N);
   vec3 V=normalize(vec3(P.xy*-.24,1.));
   vec3 r=reflect(-V,n);
   float f=1.-max(0.,dot(n,V));
   float s=r.y+.24*r.x-.13*r.z+.085*sin(4.*r.x+time*.38)+.21*P.y;
   float h=r.x+.23*r.z+.11*sin(4.*P.y+time*.34);
   vec3 light=vec3(.81,.9,1.);
   float crest=pow(.5+.5*stream.x,10.);
   vec3 icy=mix(tint,vec3(.41,.95,1.),.58);
   vec3 accent=mix(tint,icy,crest*(.21+.74*ripple)+.045*drive);
   vec3 metal=vec3(.009,.013,.034)+accent*.06;
   metal+=light*.15*pow(max(s+.075,0.),2.);
   metal+=light*band(s,.32,.75,.055)*(.18+.63*s);
   metal+=light*(.91*glow(s-.72,13.)+.71*glow(s-.36,32.)+.62*glow(s-.16,85.));
   metal+=light*band(s,.08,.16,.014)*smoothstep(-.4,.3,-r.z);
   metal+=accent*(.2+1.14*glow(s+.35,5.))*band(s,-.83,-.18,.05);
   metal+=accent*(.89*glow(s+.21,26.)+.5*glow(s-.02,20.));
   metal+=vec3(.6,.8,1.)*glow(s+.34,75.);
   metal+=mix(light,accent,.56)*band(s,-1.4,-.85,.08)*.77;
   metal*=.24+.76*smoothstep(-.52,.34,r.z+sin(h*6.+.7)*.48);
   metal+=light*band(h,-.83,-.57,.05)*(.37+.51*r.y);
   metal+=light*(.84*glow(h+.8,34.)+.48*glow(h+.72,102.));
   metal+=accent*(.76*band(h,.44,.86,.14)+.6*glow(h-.67,12.))*(.7-.3*r.y);
   metal+=light*glow(h-.82,41.);
   metal+=light*pow(max(0.,dot(r,normalize(vec3(-.48,.58,.72)))),29.)*1.5;
   metal+=light*pow(max(0.,dot(r,normalize(vec3(.48,-.22,.65)))),62.)*.91;
   metal*=.23+.89*occlusion;
   metal+=f*f*mix(accent,light,.3+.45*n.y)*(.86+energy*.27);
   metal+=pow(f,7.)*.92*light;
   metal+=accent*.11*smoothstep(.0,.51,P.z);
   metal+=icy*crest*(.064+.64*ripple)*(.32+f*f);
   metal+=mix(icy,light,.51)*smoothstep(.925,1.,stream.y)*(.055+.64*energy)*(.17+f);
   metal+=accent*(.34*kick+.11*drive)*(.21+f);
   metal=pow(max(vec3(0.),metal),vec3(.83));
   color=vec4(metal+.034*(rand(gl_FragCoord.xy)-.5),1.);
 }`
 const pr=gl.createProgram()
 function compile(type,src){
   const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh)
   if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh))
   gl.attachShader(pr,sh)
 }
 compile(gl.VERTEX_SHADER,vert);compile(gl.FRAGMENT_SHADER,frag)
 gl.linkProgram(pr)
 if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr))
 gl.useProgram(pr)
 const u=Object.fromEntries(['time','tint','scale','energy','mid','phase','ripple','kick','drive'].map(k=>[k,gl.getUniformLocation(pr,k)]))
 let coords=[],indices=[],a=rings,b=86
 for(let i=0;i<=a;i++)for(let j=0;j<=b;j++){
   coords.push(i,Math.PI*2*j/b)
   let k=i*(b+1)+j
   if(i&&j)indices.push(k-b-2,k-1,k,k,k-b-1,k-b-2)
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(coords),gl.STATIC_DRAW)
 const loc=gl.getAttribLocation(pr,'st');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0)
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW)
 gl.enable(gl.DEPTH_TEST)
 const curve=new Float32Array(rings*4)
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
 gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,rings,1)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
 return function draw(shape,tint,t=0,x=0,y=0,motion={}){
   const scale=liquidPath(curve,shape,t,x,y,motion)
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,rings,1,gl.RGBA,gl.FLOAT,curve)
   gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
   gl.uniform1f(u.time,t);gl.uniform1f(u.scale,scale);gl.uniform3fv(u.tint,tint)
   gl.uniform1f(u.energy,motion.high||0)
   for(const k of ['ripple','phase','mid','kick','drive'])gl.uniform1f(u[k],motion[k]||0)
   gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)
 }
}
const palette=[[.025,.238,1],[1,.188,.028],[.605,.176,1],[.01,.89,.716],[1,.62,.03],[1,.055,.38]]

// Software 3D fallback for browsers without WebGL2. Rasterize the swept volume
// into a depth map, then shade the normals with a chromed environment lookup.
function softwareStage(canvas){
 const ctx=canvas.getContext('2d')
 const curve=new Float32Array(224*4)
 const n=416,depth=new Float32Array(n*n),smooth=new Float32Array(n*n)
 const env=new Uint32Array(256*256),frame=ctx.createImageData(n,n),pixels=new Uint32Array(frame.data.buffer)
 let lastShape=-1
 function studio(tint){
  const {exp,abs,sqrt,max,min}=Math
  for(let j=0;j<256;j++)for(let i=0;i<256;i++){
   let x=(i-128)/128,y=(128-j)/128,z=sqrt(max(0,1-x*x-y*y))
   let s=2*y*z+.54*x*z+.24*z*z-.11,h=2*x*z-.42*z*z
   const g=(d,k)=>exp(-abs(d)*k)
   let light=.035+.53*g(s-.55,5)+.8*g(s-.32,38)+.78*g(s-.71,18)+.51*g(s+.88,9)+.94*g(h+.72,29)+.86*g(h-.68,17)+.72*(1-z)**3
   let ink=.10+1.2*g(s+.35,4.7)+.51*g(h-.38,7)+.5*g(s-.14,14)+.52*(1-z)**2
   const col=(k)=>min(255,Math.floor(255*(light*(.83+.084*k)+tint[k]*ink)))
   env[j*256+i]=(255<<24)|(col(2)<<16)|(col(1)<<8)|col(0)
  }
 }
 return function draw(shape,tint,time,x,y,m){
  if(canvas.width!==n||canvas.height!==n){canvas.width=n;canvas.height=n}
  if(lastShape!==shape){studio(tint);lastShape=shape}
  const r=liquidPath(curve,shape,time,x,y,m)*n*.5
  depth.fill(-1000);pixels.fill(0)
  for(let k=0;k<curve.length;k+=4){
   const scale=r*(1+.05*curve[k+2])
   const cx=n/2+curve[k]*scale,cy=n/2-curve[k+1]*scale,cz=r*curve[k+2],radius=curve[k+3]*scale
   const first=Math.max(1,Math.ceil(cy-radius)),end=Math.min(n-2,cy+radius)
   for(let j=first;j<=end;j++){
    const rr=radius*radius-(j-cy)*(j-cy),w=Math.sqrt(rr)
    let l=Math.max(1,Math.ceil(cx-w)),right=Math.min(n-2,cx+w)
    for(let i=l;i<=right;i++){
     const index=j*n+i,z=cz+Math.sqrt(rr-(i-cx)*(i-cx))
     if(z>depth[index])depth[index]=z
    }
   }
  }
  for(let k=n+1;k<n*n-n-1;k++){
   let z=depth[k]
   smooth[k]=z< -900?z:(4*z+Math.max(z-4,depth[k-1])+Math.max(z-4,depth[k+1])+Math.max(z-4,depth[k-n])+Math.max(z-4,depth[k+n]))*.125
  }
  const wobble=.22+.21*m.high+.11*m.ripple
  for(let k=n+1;k<n*n-n-1;k++){
   if(depth[k]< -900)continue
   const q=(k%n)*.079+time*2.4, v=(k/n)*.093-time*3
   let dx=smooth[k-1]-smooth[k+1]+wobble*Math.sin(q+Math.sin(v))
   let dy=smooth[k-n]-smooth[k+n]+wobble*Math.cos(v+Math.sin(q))
   let norm=127/Math.sqrt(dx*dx+dy*dy+4)
   pixels[k]=env[((128+dx*norm)|0)+256*((128+dy*norm)|0)]
  }
  ctx.putImageData(frame,0,0)
 }
}
