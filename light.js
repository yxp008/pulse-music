// The two sides of a translucent ribbon follow different projected paths.
// A normalized cross-section keeps every filament attached as the fabric folds.
const lightThemes=[
 [[.015,.098,1],[.034,.79,1],[.63,.063,1]],
 [[1,.084,.012],[1,.55,.06],[.95,.01,.23]],
 [[.35,.033,1],[.11,.51,1],[1,.037,.52]],
 [[.005,.40,.57],[.08,1,.67],[.13,.19,1]],
 [[1,.32,.01],[1,.88,.29],[1,.028,.095]],
 [[.94,.014,.24],[1,.29,.48],[.43,.041,1]]
]
function lightField(canvas){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'})
 if(!gl)return null
 const vs=`#version 300 es
 void main(){
   vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
   gl_Position=vec4(q*2.-1.,0.,1.);
 }`
 const fs=`#version 300 es
 precision highp float;
 uniform vec2 size,mouse;
 uniform float time,phase;
 uniform vec4 music;
 uniform vec3 base,ice,orchid;
 out vec4 pixel;
 float sq(float x){return x*x;}
 float fall(float x){return 1./(1.+x*x);}
 float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
 float line(float d,float w){return fall(d/w);}
 // Integrated optical density, broad bloom and fine hairs near each caustic.
 vec3 veil(float x,float y,float a,float b,float seed,vec3 hue,vec3 rim){
    float w=abs(b-a)+.004;
    float d=(y-a)*sign(b-a);
    float f=d/w;
    float aa=1.3/min(size.x,size.y);
    float density=min(1.55,.75*inversesqrt(w*6.+.18));
    float speed=time*(1.32+seed*.15)+.21*phase;
    float slide=sin(x*8.-speed+seed)+.36*sin(x*21.+seed-speed*.63);
    float traveling=fall(3.4*sin(x*4.1-speed*.79+seed));
    float pulse=.46+.22*slide+(.34+music.w*.48)*traveling;
    float trace=fall(7.8*sin(x*3.22-speed*1.06+seed));
    float glow=.32*line(d,.095)+.31*line(d,.031)+.42*line(d,.008);
    vec3 light=hue*glow*(.75+.35*pulse);
    light+=rim*(.55*line(d,.004)+1.1*line(d,.00095+aa*.43))*pulse;
    light+=mix(rim,vec3(1),.28)*trace*(.52+music.z)*line(d,.006);
    light+=mix(rim,vec3(1),.58)*line(d,.00056+aa*.31)*(.18+traveling*.72);
    light+=hue*(.29*line(d-w,.021)+.47*line(d-w,.00125+aa*.35));
    light+=rim*.32*line(d+w*.12,.00061+aa*.49)*traveling;
    if(f>0.&&f<1.){
      float grad=pow(max(0.,1.-f),2.4);
      float uv=sqrt(f+.024)*1.46+f*.46;
      float tilt=x*1.9+seed;
      float curve=uv*11.+.22*sin(uv*17.+tilt)+.037*sin(uv*57.+2.*tilt);
      float ripple=sin(curve*3.2+tilt)*.5+.5;
      float grain=sin(curve*11.-tilt)*.5+.5;
      float silk=pow(grain,7.)*smoothstep(.052,.27,w)+.35*grain;
      float beam=fall(11.*sin(curve*.96+.23*sin(x*5.+uv*4.-time*.92)));
      float dash=fall(5.*sin(uv*6.+x*8.-speed*1.26));
      float fade=smoothstep(0.,aa,d)*smoothstep(0.,aa,w-d);
      vec3 strand=mix(hue,rim,.19+.39*dash);
      float fabric=.16+.22*ripple+.77*silk+.14*sin(uv*21.+x*3.-speed);
      light+=fade*(.16+.84*grad)*strand*(fabric+beam*(.19+1.32*dash+music.z));
      light+=fade*hue*(grad+.17)*(.34+.63*dash)*(.26+.62*traveling);
    }
    return light*density;
 }
 void main(){
   vec2 uv=gl_FragCoord.xy/size;
   vec2 q=uv-.5;
   float portrait=1.-smoothstep(.7,1.35,size.x/size.y);
   vec2 p=q;
   if(portrait>0.){
     // On a phone let the stream rise diagonally from bottom to top.
     float angle=portrait*1.22;
     p=mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*q;
   }
   float x=p.x+.014*mouse.x;
   float y=p.y+.024*mouse.y;
   float t=time*.56;
   float lift=.044*music.x+.024*music.w;
   float fold=sin(6.4*x-.86*t+.38);
   float stream=.39*x+.024+.144*fold+.083*sin(10.4*x+.55*t+1.55);
   stream+=.044*sin(4.*x+1.33*t)+lift*cos(8.*x-t);
   float a=stream+.032*sin(17.*x-.86*t);
   float b=stream+.205*sin(7.4*x-1.04*t+2.24)+.053*cos(10.*x+.93*t);
   float c=.21*x-.038-.146*sin(6.26*x+t*.84+1.6)+.037*sin(13.3*x-.71*t+.48);
   float d=c-.118*cos(9.*x+1.13*t)+lift;
   float s=.27*x-.13+.164*cos(5.35*x-.95*t-.66)+.063*sin(9.*x+t*.93);
   float u=s+.211*sin(5.7*x-t*.66+.83)+.033*cos(15.*x-.8*t);
   float blend=smoothstep(-.51,.38,x+.11*sin(t+x*7.));
   vec3 left=mix(base,ice,.82);
   vec3 right=mix(base,orchid,.93);
   vec3 neon=mix(left,right,blend);
   vec3 deep=mix(base,orchid,blend*.81);
   vec3 bg=vec3(.006,.009,.034)+base*.023;
   bg+=neon*exp(-sq((y-stream)/.37))*.089;
   bg+=deep*line(y-a,.24)*.14;
   vec3 sum=veil(x,y,a,b,1.3,deep,neon);
   sum+=veil(x,y,c,d,3.75,mix(base,orchid,.21),mix(ice,orchid,.36+.34*blend))*.54;
   sum+=veil(x,y,s,u,6.1,mix(orchid,base,.19+.77*blend),mix(orchid,ice,blend))*.42;
   float thin=.42*x+.21*sin(x*6.+t*.51)+.098*cos(8.*x-t*.93);
   sum+=neon*(.22*line(y-thin,.00076)+.045*line(y-thin,.026));
   sum+=deep*(.29*line(y-thin-.143,.0012)+.033*line(y-thin-.143,.056));
   float vignette=1.-smoothstep(.21,.57,abs(q.y))*(.79-.52*portrait);
   float center=smoothstep(.04,.385,length(q*vec2(1.16,.67)));
   bg+=sum*(.31+.71*center+.28*portrait)*(.86+.21*music.y+.28*music.z);
   bg*=vignette;
   vec3 color=1.-exp(-bg*1.24);
   color+=vec3(.28,.33,.4)*smoothstep(1.4,4.9,max(bg.r,max(bg.g,bg.b)));
   pixel=vec4(color+(noise(gl_FragCoord.xy)-.5)*.021,1.);
 }`
 const pr=gl.createProgram()
 for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const sh=gl.createShader(type)
  gl.shaderSource(sh,src);gl.compileShader(sh)
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(pr,sh);gl.deleteShader(sh)
 }
 gl.linkProgram(pr)
 if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr))
 gl.useProgram(pr)
 const locations={}
 for(const key of ['size','time','phase','music','mouse','base','ice','orchid'])locations[key]=gl.getUniformLocation(pr,key)
 const u=locations
 return function draw(t,x,y,m,colors){
   gl.viewport(0,0,canvas.width,canvas.height)
   gl.uniform2f(u.size,canvas.width,canvas.height)
   gl.uniform2f(u.mouse,x,y)
   gl.uniform4f(u.music,m.bass,m.mid,m.high,m.ripple)
   gl.uniform1f(u.time,t);gl.uniform1f(u.phase,m.phase)
   gl.uniform3fv(u.base,colors[0]);gl.uniform3fv(u.ice,colors[1]);gl.uniform3fv(u.orchid,colors[2])
   gl.drawArrays(gl.TRIANGLES,0,3)
 }
}


// A small layered stroke renderer for browsers without WebGL2.
function fallbackLight(ctx,w,h,time,mx,my,m,colors){
 const port=w/h<1.1
 ctx.save()
 ctx.translate(w*(.5-.016*mx),h*(.5+.02*my))
 ctx.scale(w,h)
 if(port)ctx.rotate(-1.14)
 ctx.globalCompositeOperation='lighter'
 const t=time*.56
 function rgb(arr,a){return 'rgba('+arr.map(z=>Math.round(z*255)).join(',')+','+a+')'}
 for(let k=0;k<3;k++){
   const line=new Path2D(),x0=-.78,x1=.78
   const hue=colors[k],second=colors[(k+1)%3]
   const stops=ctx.createLinearGradient(-.55,0,.55,0)
   stops.addColorStop(0,rgb(second,1));stops.addColorStop(.5,rgb(hue,1));stops.addColorStop(1,rgb(colors[(k+2)%3],1))
   const A=[],B=[]
   for(let i=0;i<=100;i++){
    const x=x0+(x1-x0)*i/100
    const a=.35*x+.17*Math.sin(6*x-.92*t+k*2.73)+.086*Math.sin(10*x+t*.43+k)+(.026*m.ripple+.043*m.bass)*Math.cos(7*x-t)
    const b=.21*Math.cos(7.1*x-t*.96+2.18*k)
    line.lineTo(x,-a)
    A.push(a);B.push(b)
   }
   ctx.strokeStyle=stops
   for(const [width,alpha] of [[.25,.022],[.14,.036],[.085,.057],[.049,.074],[.023,.14],[.009,.28],[.003,.49],[.0013,.84]]){
    ctx.globalAlpha=alpha*(1-.23*k)
    ctx.lineWidth=width;ctx.stroke(line)
   }
   for(let j=1;j<62;j++){
    const f=(j/62)**1.6
    ctx.globalAlpha=(.05+.24*(1-f))*(.6+.4*Math.sin(11*j-time*1.9))*(.82+m.high*.76)
    ctx.lineWidth=.0009+.0011*(j%4===0)
    ctx.beginPath()
    for(let i=0;i<=100;i++)ctx.lineTo(x0+(x1-x0)*i/100,-A[i]-f*B[i])
    ctx.stroke()
   }
 }
 ctx.restore()
}
