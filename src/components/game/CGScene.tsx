import {useEffect,useRef} from "react";
const vertex = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const fragment = `precision mediump float;
uniform vec2 res;uniform float t,g,v;
uniform vec3 tint;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fb(vec2 p){float a=0.;float w=.5;for(int i=0;i<5;i++){a+=w*noise(p);p=mat2(.8,.6,-.6,.8)*p*2.1;w*=.5;}return a;}
void main(){vec2 p=(2.*gl_FragCoord.xy-res)/res.y;float r=length(p),a=atan(p.y,p.x);float z=t*.65;float n=fb(p*3.+vec2(z,-z));float m=fb(p*5.+n*3.-z);float ray=pow(max(0.,sin(a*(7.+mod(v,5.))+n*4.+t)),12.);float ring=abs(sin(18.*r-4.*t+sin(a*5.+v)*.5));float pulse=pow(max(0.,sin(t*1.5)),4.);vec3 c=vec3(.035,.055,.10)+tint*(.12+.7*pow(n*m,1.5));c+=tint*ray*(.12+g*.07)*exp(-r*.8);c+=tint*pow(1.-ring,20.)*.18*exp(-r);
if(mod(v,3.)<1.){float arc=abs(r-(.48+.06*sin(a*6.+t)));c+=tint*.015/max(.015,arc)*(.4+g*.12);}
if(mod(v,3.)>1.5){float b=abs(sin(a*3.+r*5.-t));c+=tint*pow(1.-b,35.)*.3;}
for(int i=0;i<3;i++){float k=float(i);vec2 q=p*(18.+k*12.)+vec2(t*(1.+k),-t*(2.+k));vec2 cell=floor(q);vec2 f=fract(q)-.5;float h=hash(cell+k);float d=length(f);float star=exp(-d*d*95.)+ .018/(abs(f.x)+.018)*.018/(abs(f.y)+.018);c+=mix(tint,vec3(1.,.95,.82),.65)*star*step(.83-g*.025,h)*(.4+g*.15);}
if(g>5.5)c+=.2*(.5+.5*cos(vec3(0.,2.,4.)+a*2.+r*8.-t));
c+=tint*exp(-r*4.)*(.12+pulse*.18);c*=1.-.28*smoothstep(.5,1.4,r);gl_FragColor=vec4(1.-exp(-c*1.7),1.);}
`;
const colors=[[.38,.49,.68],[.15,.85,.54],[.15,.52,1],[1,.22,.09],[.68,.22,1],[1,.64,.13],[.4,.75,1]];
export function CGScene({grade,variant}:{grade:number;variant:number}){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{const canvas=ref.current;if(!canvas)return;const gl=canvas.getContext("webgl",{alpha:false,antialias:false});if(!gl)return;
 const compile=(type:number,src:string)=>{const s=gl.createShader(type)!;gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);return null;}return s;};
 const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment);if(!vs||!fs)return;const program=gl.createProgram()!;gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(program,"p");gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);const u=(n:string)=>gl.getUniformLocation(program,n);gl.uniform1f(u("g"),grade);gl.uniform1f(u("v"),variant);gl.uniform3fv(u("tint"),colors[grade]||colors[1]);let raf=0;const start=performance.now();const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;const frame=(now:number)=>{const w=Math.min(720,Math.round(canvas.clientWidth*1.5)),h=Math.min(1200,Math.round(canvas.clientHeight*1.5));if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);gl.uniform2f(u("res"),w,h);gl.uniform1f(u("t"),reduced?1:(now-start)/1000);gl.drawArrays(gl.TRIANGLES,0,3);if(!reduced)raf=requestAnimationFrame(frame);};raf=requestAnimationFrame(frame);return()=>{cancelAnimationFrame(raf);gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);};},[grade,variant]);
 return <canvas ref={ref} className="cg-scene" aria-hidden="true"/>;
}