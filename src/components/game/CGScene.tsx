import {useEffect,useRef} from "react";
const vertex = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const fragment = `precision mediump float;
uniform vec2 res;uniform float t,g,v,progress,mode;
uniform vec3 tint;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){float a=0.;float w=.5;for(int i=0;i<5;i++){a+=w*noise(p);p=mat2(.8,.6,-.6,.8)*p*2.1;w*=.5;}return a;}
void main(){vec2 p=(2.*gl_FragCoord.xy-res)/res.y;float r=length(p),a=atan(p.y,p.x);float z=t*.65;float n=fb(p*3.+vec2(z,-z));float m=fb(p*5.+n*3.-z);float ray=pow(max(0.,sin(a*(7.+mod(v,5.))+n*4.+t)),12.);float ring=abs(sin(18.*r-4.*t+sin(a*5.+v)*.5));float pulse=pow(max(0.,sin(t*1.5)),4.);vec3 c=vec3(.035,.055,.10)+tint*(.12+.7*pow(n*m,1.5));c+=tint*ray*(.12+g*.07)*exp(-r*.8);c+=tint*pow(1.-ring,20.)*.18*exp(-r);
if(mod(v,3.)<1.){float arc=abs(r-(.48+.06*sin(a*6.+t)));c+=tint*.015/max(.015,arc)*(.4+g*.12);}
if(mod(v,3.)>1.5){float b=abs(sin(a*3.+r*5.-t));c+=tint*pow(1.-b,35.)*.3;}
for(int i=0;i<3;i++){float k=float(i);vec2 q=p*(18.+k*12.)+vec2(t*(1.+k),-t*(2.+k));vec2 cell=floor(q);vec2 f=fract(q)-.5;float h=hash(cell+k);float d=length(f);float star=exp(-d*d*95.)+ .018/(abs(f.x)+.018)*.018/(abs(f.y)+.018);c+=mix(tint,vec3(1.,.95,.82),.65)*star*step(.83-g*.025,h)*(.4+g*.15);}
if(g>5.5)c+=.2*(.5+.5*cos(vec3(0.,2.,4.)+a*2.+r*8.-t));

// Faceted rotating crystal, analytic ray intersection with an octahedron.
vec2 cp=p-vec2(0.,.12);vec3 ro=vec3(0.,0.,3.4),rd=normalize(vec3(cp,-2.4));
float ang=t*.65+v;mat3 rot=mat3(cos(ang),0.,sin(ang),0.,1.,0.,-sin(ang),0.,cos(ang));ro=rot*ro;rd=rot*rd;
float nearT=0.,farT=20.;vec3 normal=vec3(0.);
for(int j=0;j<8;j++){float f=float(j);vec3 nn=vec3(mod(f,2.)*2.-1.,mod(floor(f/2.),2.)*2.-1.,mod(floor(f/4.),2.)*2.-1.);float den=dot(nn,rd);float d=(.77-dot(nn,ro))/(abs(den)<.0001?.0001:den);if(den<-.0001){if(d>nearT){nearT=d;normal=normalize(nn);}}else if(den>.0001)farT=min(farT,d);}
float appear=smoothstep(.08,.22,progress)*(1.-smoothstep(.56,.72,progress));
if(nearT<farT&&nearT>0.&&g>=2.){vec3 pos=ro+rd*nearT;vec3 light=normalize(vec3(-.7,.8,1.));float diff=max(0.,dot(normal,light));float spec=pow(max(0.,dot(reflect(-light,normal),-rd)),36.);float fres=pow(1.-abs(dot(normal,rd)),3.);float edge=pow(clamp(abs(pos.x)+abs(pos.y)+abs(pos.z),0.,1.),8.);vec3 metal=tint*(.22+diff*.95)+vec3(1.,.94,.8)*spec*2.+fres*tint*1.4;metal+=.13*cos(pos*24.+t*3.);c=mix(c,metal,appear*.94);}
float flare=exp(-abs(cp.y)*95.)*exp(-abs(cp.x)*3.);c+=tint*flare*appear*(.15+g*.08);

// Chromatic shockwaves, volumetric aurora ribbons and anamorphic lens ghosts.
float phase=fract(t*.48);float wave=abs(r-phase*1.55);
float shock=exp(-wave*75.)*pow(1.-phase,1.5);
c+=mix(tint,vec3(1.,.9,.65),.45)*shock*(.25+g*.17);
float ribbon=abs(p.y-.24*sin(p.x*4.+t*1.8+v)-.12*sin(p.x*9.-t));
vec3 iridescent=.5+.5*cos(vec3(0.,2.1,4.2)+p.x*5.+t+v);
c+=mix(tint,iridescent,clamp((g-3.)*.24,0.,1.))*exp(-ribbon*17.)*(.16+g*.055);
if(g>=4.){for(int j=0;j<4;j++){float f=float(j);vec2 ghost=p-vec2((f-1.5)*.23,(f-1.5)*.13);float d=length(ghost);c+=iridescent*exp(-abs(d-.035-f*.012)*95.)*.12;}}
float glint=pow(max(0.,cos(a*8.+t*.8)),70.)*exp(-r*2.5);c+=vec3(1.,.9,.7)*glint*(.08+g*.045);
float portal=abs(r-(.35+.12*sin(t*.8)));float runes=pow(max(0.,cos(a*24.+t)),8.);if(mod(v,4.)>1.)c+=tint*exp(-portal*65.)*(.4+runes)*(.5+g*.12);if(g>=4.||mode>.5){float beat=fract(progress*3.);float shock2=exp(-abs(r-beat*1.8)*35.)*(1.-beat);float streak=pow(max(0.,cos(a*19.+t*3.)),28.);c+=tint*(shock2*1.3+streak*.55*exp(-r*.3));float beam=exp(-abs(p.y+p.x*.4-sin(t*3.)*.5)*35.);c+=mix(tint,vec3(1.),.5)*beam*.55;}if(g>=4.||mode>.5){vec2 flow=p*3.;flow+=vec2(fb(flow+vec2(t*.9,0.)),fb(flow-vec2(0.,t*.8)))*2.;float fire=fb(flow*2.-vec2(0.,t*2.));float tongues=pow(max(0.,fire-.28),2.)*5.;c+=mix(tint,vec3(1.,.72,.23),.45)*tongues*(.5+.5*sin(a*5.+t));float bolt=abs(p.x-.22*sin(p.y*13.+t*7.)-.09*sin(p.y*39.-t*11.));c+=mix(tint,vec3(1.),.65)*exp(-bolt*90.)*.7;float fold=abs(r-.5-.16*sin(a*6.+t*3.)-.07*sin(a*13.-t*4.));c+=tint*exp(-fold*45.)*.8;}float revealBurst=exp(-abs(progress-.72)*20.);c+=tint*exp(-r*2.)*revealBurst*(.3+g*.2);float halo=exp(-abs(r-.28-progress*.35)*48.);float sweep=pow(max(0.,cos(a-t*2.)),24.);if(g<3.&&g>0.)c+=tint*(halo*.45+sweep*.24+exp(-r*3.)*.18);c+=tint*exp(-r*4.)*(.12+pulse*.18);c*=1.-.28*smoothstep(.5,1.4,r);if((mode>1.5&&mode<2.5&&progress>.33&&progress<.46)||(mode>2.5&&mode<3.5&&progress<.13))c=vec3(0.);gl_FragColor=vec4(1.-exp(-c*1.7),1.);}
`;
const colors=[[.38,.49,.68],[.15,.85,.54],[.15,.52,1],[1,.22,.09],[.68,.22,1],[1,.64,.13],[.4,.75,1]];
export function CGScene({grade,variant,ms=5000,mode="battle"}:{grade:number;variant:number;ms?:number;mode?:string}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{const canvas=ref.current;if(!canvas)return;const gl=canvas.getContext("webgl",{alpha:false,antialias:false});if(!gl)return;
 const compile=(type:number,src:string)=>{const s=gl.createShader(type)!;gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);return null;}return s;};
 const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment);if(!vs||!fs)return;const program=gl.createProgram()!;gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(program,"p");gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);const u=(n:string)=>gl.getUniformLocation(program,n);gl.uniform1f(u("g"),grade);gl.uniform1f(u("v"),variant);gl.uniform1f(u("mode"),mode==="reach"?1:0);gl.uniform3fv(u("tint"),colors[grade]||colors[1]);let raf=0;const start=performance.now();const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;const frame=(now:number)=>{const w=Math.min(720,Math.round(canvas.clientWidth*1.5)),h=Math.min(1200,Math.round(canvas.clientHeight*1.5));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);gl.uniform2f(u("res"),w,h);gl.uniform1f(u("t"),reduced?1:(now-start)/1000);const progress=reduced?.85:Math.min(1,(now-start)/ms);const visibleGrade=grade>=3&&progress<(mode==="revival"?.43:.30)?1:grade;gl.uniform1f(u("g"),visibleGrade);gl.uniform3fv(u("tint"),colors[visibleGrade]||colors[1]);gl.uniform1f(u("progress"),progress);gl.drawArrays(gl.TRIANGLES,0,3);if(!reduced)raf=requestAnimationFrame(frame);};raf=requestAnimationFrame(frame);return()=>{cancelAnimationFrame(raf);gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);};},[grade,variant,ms,mode]);
 return <canvas ref={ref} className="cg-scene" aria-hidden="true"/>;
}