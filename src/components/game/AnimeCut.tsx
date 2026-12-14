import {useEffect,useRef} from "react";
const load=(name:string)=>fetch(import.meta.env.BASE_URL+"art/"+name+".b64").then(r=>{if(!r.ok)throw Error("art");return r.text()}).then(b=>new Promise<HTMLImageElement>((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src="data:image/png;base64,"+b.trim()}));
let premium:Promise<HTMLImageElement|null>|undefined, success:Promise<HTMLImageElement|null>|undefined;
const premiumArt=()=>premium??=load("premium").catch(()=>null);
const successArt=()=>success??=load("success").catch(()=>null);
export function preloadCutArt(){void premiumArt();void successArt();}
export function AnimeCut({grade,mode,ms,variant,text,sub,fromSuccess}:{grade:number;mode:string;ms:number;variant:number;text:string;sub:string;fromSuccess:boolean}){
const ref=useRef<HTMLCanvasElement>(null);
useEffect(()=>{let raf=0,alive=true;let normal:HTMLImageElement|null=null,rare:HTMLImageElement|null=null;const art=grade>=3&&mode!=="loss"&&mode!=="reach";const successShot=mode==="battle"&&text==="任務成功";if(art||mode==="reach")premiumArt().then(x=>rare=x);if(successShot)successArt().then(x=>normal=x);const foil=new Image();foil.src="data:image/webp;base64,UklGRlgCAABXRUJQVlA4IEwCAACQCwCdASowACQAPt1Yok2opSMiNUgBEBuJbACxHr1lXzIavdJG2v54fTdCQDN26rpGI6pnWuKK01LnvNujuXRV4c9T1zlLBnjmT+8Z/pvs3JbMAy9n46+I5ErzVVLd91VOxw/pwAD+7UOQH/XyFyPxSRiJGLOr4Yx2uK1D5hSWuk3iBsJ1wIUDWORUZLGEXecrpwmNpB7/+FYZqmeDMDdXF3Iwcbq5s30veRvu3Tnr7V8ENIqpAm14ZmUlf4BR2PIN5GYsvWroJDtiIrc1p4wvSvu+6zPzmaKmADGcfhjPme+xYXbSCLM3erluUoCw/PrwOuf4j1eWvZZK58xQI+Z/p0QrO2HaXcjwUdkfkzDUNyAtTaOY71PUSMbf1/YeQOZbySp9UROdIcetJaX7Y2NoM++T3zxKdd457oHKRDwFen+RUKWnsBlbqZ/fXGAKElvaaSbBKpi3EP86JE4wazGIRYxGnCPXsJzrTow2AI4iMFYA5+WC5FLiM8uh5GJbtNZZxF6WmOfU8BJ4f1NmpKz04tpwDXFxrF9IY4Z6SaLf7UbVRniKUgtzhLdpgSC+w3ETt2O5MFQd8QHuuRcWDXQOp61LHUfMSFqTHrOwNh6l2tlPJrwg/yrs1+yV1jjm8z5Zza91r7CnwHNQESvruW/RT4h/AauIDG6kE/JN40v7vm156R9tp+me/hNqpelT4m76UbQ6ZkiVN5L8WumfZ8bYrBwkacycFJHk+g30Ow14iyI2TwE0YjrEAj/3h0BcO/8cCzDfnLkPjjgAAAA=";const tile=document.createElement("canvas");tile.width=48;tile.height=36;foil.onload=()=>{const tc=tile.getContext("2d");if(tc){tc.filter=grade<3&&mode!=="reach"?"grayscale(1) contrast(1.25)":"contrast(1.12)";tc.drawImage(foil,0,0);}};const start=performance.now();const canvas=ref.current!;const c=canvas.getContext("2d")!;const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
function draw(now:number){if(!alive)return;const w=canvas.clientWidth,h=canvas.clientHeight,d=window.devicePixelRatio||1;if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,w,h);const p=reduced?.9:Math.min(1,(now-start)/ms);const revival=mode==="revival",loss=mode==="loss",reach=mode==="reach";const black=!reduced&&((revival&&p>.30&&p<.48)||(grade>=4&&!revival&&p>(grade>=5?.59:.46)&&p<(grade>=5?.67:.54)));if(black){c.fillStyle="#000";c.fillRect(0,0,w,h);if(revival&&p<.34){c.fillStyle="#fff";c.fillRect(w*.1,h*.5,w*.8,Math.max(1,5*(.34-p)/.04))}}else{
const pre=revival&&p<.30;const begin=revival?.48:grade>=5?.69:grade===4?.56:.34,end=begin+Math.min(.18,1800/ms);
const teaser=reach||art&&!pre&&p<begin;
const im=successShot&&normal?normal:(!loss&&!pre&&(art||reach)?rare:null);
const panel=reach?(variant%4):grade===3?0:grade===4?1:grade===5?2:3;
if(im){
  const full=im===normal, sw=full?im.width:Math.floor(im.width/2), sh=full?im.height:Math.floor(im.height/2);
  const sx=full?0:(panel%2)*sw, sy=full?0:Math.floor(panel/2)*sh;
  const q=reduced?1:Math.max(0,Math.min(1,(p-begin)/(Math.max(.05,end-begin))));
  // Full bleed, no letterbox: mobile intentionally crops the image around the face.
  const zoom=reduced?1.025:teaser?1.12+.12*p:1.15-.10*q+.035*Math.sin(p*8);
  const scale=Math.max(w/sw,h/sh)*zoom, dw=sw*scale, dh=sh*scale;
  const focal=w/h<1?(full?.56:panel===0?.65:panel===1?.58:panel===2?.60:.48):.5;
  const pan=reduced?0:Math.sin(p*4+variant)*Math.min(w*.025,Math.max(0,dw-w)*.1);
  c.save();c.fillStyle="#080711";c.fillRect(0,0,w,h);c.imageSmoothingEnabled=true;c.imageSmoothingQuality="high";
  c.filter=teaser?"brightness(.44) saturate(1.1)":"saturate(1.20) contrast(1.08)";
  c.drawImage(im,sx,sy,sw,sh,Math.max(w-dw,Math.min(0,(w-dw)*focal+pan)),(h-dh)*.38,dw,dh);
  c.filter="none";c.restore();
}
if(!reduced&&p<.72){const r=Math.min(w,h)*(.17+.09*Math.sin(Math.PI*p));c.save();c.translate(w/2,h*.45);c.rotate(p*8);c.strokeStyle=grade>=4?"#e8baff":"#80caff";c.shadowColor=c.strokeStyle;c.shadowBlur=12;c.lineWidth=2;for(const k of [1,1.18]){c.beginPath();c.arc(0,0,r*k,0,Math.PI*2);c.stroke()}for(let i=0;i<12;i++){c.rotate(Math.PI/6);c.fillStyle=c.strokeStyle;c.fillRect(r*.91,-2,r*.23,4)}c.restore();}const shade=c.createLinearGradient(0,0,0,h);shade.addColorStop(0,"#0008");shade.addColorStop(.3,"#0000");shade.addColorStop(.6,"#0000");shade.addColorStop(1,"#08071188");c.fillStyle=shade;c.fillRect(0,0,w,h);
const color=["#d4dbe8","#8fffc9","#a8eaff","#b7e6ff","#ff4c64","#ffd05a","#fff4c7"][grade]||"#fff";
/* v065: foreground effects over the full-bleed artwork, never under it. */
if(!reduced&&!loss&&(grade>=3||reach)&&(!revival||p>=.48)){
  const time=(now-start)/1000, peak=revival?.51:reach?.48:grade>=5?.70:grade===4?.56:.35;
  const energy=Math.max(0,Math.min(1,(p-peak+.24)*6)), pulse=Math.exp(-Math.pow((p-peak)*30,2));
  const fire=grade>=5||grade===4||variant%3===1, lightning=grade>=3||reach;
  const seed=(n:number)=>{const v=Math.sin(n*127.1+variant*71.3)*43758.5453;return v-Math.floor(v)};
  c.save();c.globalCompositeOperation="screen";
  if(fire&&energy>0){
    for(let k=0;k<19;k++){
      const x=w*(k/18), hh=h*(.13+seed(k)*.30+.035*Math.sin(time*5+k)), lean=Math.sin(time*2+k)*w*.08;
      const g=c.createLinearGradient(x,h,x+lean,h-hh);g.addColorStop(0,"#fff7b9");g.addColorStop(.22,"#ffac17");g.addColorStop(.58,"#ff3800aa");g.addColorStop(1,"#ff310000");
      c.globalAlpha=energy*(.35+.45*seed(k+22));c.fillStyle=g;c.beginPath();c.moveTo(x-w*.075,h);c.bezierCurveTo(x-w*.10,h-hh*.35,x+lean+w*.04,h-hh*.65,x+lean,h-hh);c.bezierCurveTo(x+lean+w*.10,h-hh*.45,x+w*.04,h-hh*.15,x+w*.09,h);c.fill();
    }
  }
  if(lightning&&energy>0){
    const strike=Math.floor(time*2.4), fade=.35+.48*Math.pow(1-(time*2.4%1),2);
    function bolt(x:number,y:number,tx:number,ty:number,id:number,weight:number){
      c.beginPath();c.moveTo(x,y);let bx=x,by=y;
      for(let j=1;j<=12;j++){const f=j/12,xx=x+(tx-x)*f+(seed(id+j+strike*71)-.5)*w*.18*Math.sin(f*Math.PI),yy=y+(ty-y)*f; c.lineTo(xx,yy);if(j===6){bx=xx;by=yy}}
      c.lineJoin="round";c.lineCap="round";c.strokeStyle=grade>=5?"#ffbc5d":"#a85cff";c.shadowColor=c.strokeStyle;c.shadowBlur=22;c.lineWidth=weight*6;c.globalAlpha=energy*fade*.32;c.stroke();c.lineWidth=weight*2.6;c.globalAlpha=energy*fade*.85;c.stroke();c.strokeStyle="#fff7ed";c.lineWidth=weight*.75;c.globalAlpha=energy*fade;c.stroke();c.shadowBlur=0;
      c.beginPath();c.moveTo(bx,by);c.lineTo(bx+(seed(id+80)-.5)*w*.21,by+h*.10);c.lineTo(bx+(seed(id+81)-.5)*w*.38,by+h*.20);c.lineWidth=weight*.65;c.stroke();
    }
    bolt(w*.06,-h*.04,w*.25,h*.86,11,Math.max(2,w*.007));
    bolt(w*.96,-h*.06,w*.67,h*.90,41,Math.max(2,w*.006));
    if(grade>=5)bolt(w*.47,-h*.05,w*.50,h*.60,83,Math.max(2,w*.006));
  }
  for(let k=0;k<(grade>=5?105:55);k++){
    const x=((seed(k+91)+time*(seed(k+13)-.5)*.35+100)%1)*w,y=((seed(k+61)-time*(.12+seed(k+27)*.33)+100)%1)*h;
    const r=1+seed(k+32)*Math.min(w,h)*.009;c.globalAlpha=energy*(.25+.7*seed(k+9));c.fillStyle=k%4===0?"#fff":fire?"#ffc04d":"#d3a0ff";c.shadowColor=c.fillStyle;c.shadowBlur=8;
    c.beginPath();c.ellipse(x,y,r,r*.45,-.75,0,Math.PI*2);c.fill();
  }
  c.shadowBlur=0;c.globalAlpha=pulse*.32;
  const bloom=c.createRadialGradient(w*.5,h*.42,0,w*.5,h*.42,Math.max(w,h)*.7);bloom.addColorStop(0,"#fff8e6");bloom.addColorStop(.22,grade>=5?"#ffd26b":"#d6a5ff");bloom.addColorStop(1,"#0000");c.fillStyle=bloom;c.fillRect(0,0,w,h);
  // Gold/rainbow chakra shockwaves spread across the entire scene, above the artwork.
  if(grade>=4&&!reach){
    const wave=(Math.max(0,p-peak)*2.1)%1, r=Math.min(w,h)*(.12+wave*1.2);
    c.globalAlpha=energy*(1-wave)*.68;c.strokeStyle=grade===6?"#e7b5ff":"#ffe6a0";c.lineWidth=3+10*(1-wave);c.shadowColor=c.strokeStyle;c.shadowBlur=22;
    for(let j=0;j<3;j++){c.beginPath();c.ellipse(w*.5,h*.48,r*(1+j*.13),r*(1+j*.13)*.72,-.22,0,Math.PI*2);c.stroke();}
  }
  c.restore();
}

const clamp=(n:number)=>Math.max(0,Math.min(1,n));
function label(s:string,y:number,size:number,q:number,exit:boolean=false){if(q<0||q>1)return;const e=reduced?1:clamp(q/.18),out=exit&&!reduced?clamp((q-.78)/.22):0;const x=w/2-w*Math.pow(1-e,3)+w*out*out;size=Math.min(size,Math.min(w,h)*.43);const rich=grade>=3||reach;const clock=reduced?0:now/1000;c.save();c.font="900 "+size+"px 'Yuji Syuku','Noto Serif JP','Hiragino Mincho ProN','Yu Mincho',serif";c.textAlign="center";c.textBaseline="middle";c.lineJoin="round";c.translate(x,y);c.scale(Math.min(1,(w-12)/Math.max(1,c.measureText(s).width)),1);c.transform(1,0,-.10,1,0,0);const chars=Array.from(s);const widths=chars.map(ch=>c.measureText(ch).width);let left=-widths.reduce((sum,v)=>sum+v,0)/2;for(let k=0;k<chars.length;k++){const ch=chars[k],cw=widths[k];const local=reduced?1:clamp((e-k*.065)*1.7);const warp=rich&&!reduced?Math.sin(clock*12+k*1.6)*.035:0;c.save();c.translate(left+cw/2,(1-local)*size*.65);c.scale(.65+.35*local+warp,.5+.5*local-warp);c.rotate((1-local)*.28);c.globalAlpha=local;c.strokeStyle="#08040b";c.lineWidth=size*.17;c.strokeText(ch,0,0);for(let depth=rich?9:3;depth>=1;depth--){c.fillStyle=depth%2?"#512419":"#251023";c.fillText(ch,depth*.65,depth*.85);}c.strokeStyle=rich?"#fff0a0":color;c.lineWidth=size*.065;c.strokeText(ch,0,0);const g=c.createLinearGradient(0,-size*.5,0,size*.5);const sweep=.28+.44*(.5+.5*Math.sin(clock*5+k*.4));g.addColorStop(0,"#fffde8");g.addColorStop(.18,color);g.addColorStop(sweep-.08,"#633719");g.addColorStop(sweep,"#ffffff");g.addColorStop(sweep+.08,color);g.addColorStop(1,rich?"#8d370d":"#477584");c.fillStyle=g;c.shadowColor=color;c.shadowBlur=rich?size*.19:3;c.fillText(ch,0,0);c.shadowBlur=0;if(foil.complete&&foil.naturalWidth){const pat=c.createPattern(tile,"repeat");if(pat){pat.setTransform(new DOMMatrix().translate(clock*9,k*5).scale(size/48));c.fillStyle=pat;c.globalAlpha=local*(rich?.64:.38);c.fillText(ch,0,0);c.globalAlpha=local;}}if(rich&&!reduced){c.globalAlpha=local*.75;for(let n=0;n<4;n++){const angle=n*1.57+clock*2+k;const rr=size*(.28+.13*Math.sin(clock*5+n));const px=Math.cos(angle)*rr,py=Math.sin(angle)*rr;c.strokeStyle="#fff9ce";c.lineWidth=1.3;c.beginPath();c.moveTo(px-4,py);c.lineTo(px+4,py);c.moveTo(px,py-4);c.lineTo(px,py+4);c.stroke();}}c.restore();left+=cw;}c.restore();}
function slash(q:number){if(reduced||q<0||q>1)return;c.save();c.translate(w*(q*1.8-.4),h*.48);c.rotate(-.24);c.globalAlpha=Math.sin(q*Math.PI)*.8;c.fillStyle=color;c.fillRect(-w*.55,-5,w*1.1,10);c.fillStyle="#fff";c.fillRect(-w*.45,-1,w*.9,2);c.restore()}
function impact(q:number){if(reduced||q<0||q>1)return;const f=1-q;c.save();c.translate(w/2,h*.47);c.strokeStyle=color;c.globalAlpha=f*.75;for(let k=0;k<32;k++){const angle=k*Math.PI/16+variant*.21;const inner=w*(.12+q*.7),outer=inner+w*(.12+(k%5)*.035);c.lineWidth=1+k%3;c.beginPath();c.moveTo(Math.cos(angle)*inner,Math.sin(angle)*inner);c.lineTo(Math.cos(angle)*outer,Math.sin(angle)*outer);c.stroke()}c.beginPath();c.arc(0,0,w*(.12+q*.85),0,Math.PI*2);c.lineWidth=5*f;c.stroke();c.restore()}
const urgent=reach||grade>=4||art||revival;
function kinetic(s:string,q:number,y:number,size:number,dir:number){if(q<0||q>1)return;const e=clamp(q/.23),o=clamp((q-.65)/.35);const x=dir*w*(Math.pow(o,2)-Math.pow(1-e,3));c.save();c.translate(reduced?0:x, reduced?0:(1-e)*h*.14*dir-o*h*.12*dir);c.translate(w/2,y);c.rotate(reduced?0:dir*(-.16*(1-e)-.12*o));const z=reduced?1:1+.55*Math.exp(-Math.pow((e-.65)*5,2))+o*.4;c.scale(z,z);c.translate(-w/2,-y);label(s,y,size,.5);c.restore();}
function barrage(q:number){if(reduced||q<0||q>1)return;c.save();c.globalAlpha=Math.sin(Math.PI*q)*.8;for(let k=0;k<18;k++){const yy=((k*.137+q*.8)%1)*h;const xx=((k*.271+q*2.2)%1)*w;c.fillStyle=k%3===0?"#fff":color;c.beginPath();c.moveTo(xx-w*.7,yy+h*.12);c.lineTo(xx+w*.6,yy-h*.12);c.lineTo(xx+w*.6,yy-h*.12+2+k%4);c.closePath();c.fill();}c.restore();}
function shutters(q:number){if(reduced||q<0||q>1)return;const z=Math.sin(Math.PI*q);c.save();c.fillStyle="#080911";for(let k=0;k<6;k++){const y=k*h/6;c.fillRect(k%2? w*(1-z):0,y,w*z,h/6+1);c.fillStyle=color;c.fillRect(k%2?w*(1-z):w*z-3,y,3,h/6);c.fillStyle="#080911";}c.restore();}
function cinematic(q:number){if(reduced||q<0||q>1)return;const cx=w/2,cy=h*.43;const time=now/1000;c.save();const fog=c.createRadialGradient(cx,cy,0,cx,cy,h*.65);fog.addColorStop(0,"#0000");fog.addColorStop(1,"#02030be8");c.fillStyle=fog;c.fillRect(0,0,w,h);for(let k=0;k<42;k++){const angle=k*2.399+time*.28;const radius=w*(.08+((k*.137-time*.12+100)%1)*.8)*(1-q*.55);const x=cx+Math.cos(angle)*radius,y=cy+Math.sin(angle)*radius*1.5;c.fillStyle=k%4===0?"#fff":color;c.globalAlpha=.25+q*.55;c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(angle)*12,y+Math.sin(angle)*12);c.lineTo(x+3,y-3);c.fill();}c.globalAlpha=1;c.strokeStyle=color;c.shadowColor=color;c.shadowBlur=18;for(let k=0;k<3;k++){c.beginPath();for(let n=0;n<=90;n++){const t=n/90*Math.PI*2;const rr=w*(.16+k*.08)*(1+Math.sin(t*7+time*3+k)*.12);const x=cx+Math.cos(t)*rr,y=cy+Math.sin(t)*rr*.75;if(n===0)c.moveTo(x,y);else c.lineTo(x,y);}c.stroke();}c.restore();}
if(successShot&&normal){if(p<.28)impact(p/.28);if(p>.72&&!reduced)slash((p-.72)/.28);if(p>.62&&sub)label(sub,h*.89,Math.min(w*.11,h*.075),clamp((p-.62)/.38));}else if(!urgent){if(p<.40)kinetic(text,p/.40,h*.46,Math.min(58,w*.14),1);if(p>.42||reduced){label(text,h*.68,Math.min(48,w*.12),clamp((p-.42)/.58));label(sub,h*.79,Math.min(23,w*.055),clamp((p-.52)/.48));}if(grade>=2)impact((p-.25)/.35);}
else if(reach){barrage(p);shutters(p/.23);kinetic("緊急", (p-.12)/.30,h*.32,w*.30,1);kinetic("任務", (p-.26)/.32,h*.58,w*.30,-1);impact((p-.48)/.38);slash((p-.48)/.25);if(p>.55||reduced){label(text,h*.48,Math.min(w*.35,h*.31),clamp((p-.55)/.45));label(sub,h*.70,Math.min(w*.085,h*.08),clamp((p-.65)/.35));}}
else {if(grade>=4&&p<begin&&(!revival||p>=.48)){cinematic(p/begin);if(p>.08&&p<.24&&!revival)kinetic("異変",(p-.08)/.16,h*.72,w*.15,1);if(p>.34&&p<.46)kinetic("封印解除",(p-.34)/.12,h*.72,w*.16,-1);if(p>.49&&p<.58&&grade>=5)kinetic("限界を超えろ",(p-.49)/.09,h*.72,w*.15,1);}if(revival&&p<.30){label(fromSuccess?"任務成功":"任務失敗",h*.57,w*.17,clamp(p/.30));label(fromSuccess?"報酬獲得":"任務終了",h*.72,w*.06,clamp((p-.12)/.18));}else if(!revival&&grade<4){barrage((p-.02)/.25);kinetic("チャクラ解放",p/.24,h*.45,w*.19,1);shutters((p-.18)/.16);}if(revival&&p>=.48&&p<.64){kinetic("まだ終わらない！",(p-.48)/.16,h*.26,w*.16,1);impact((p-.48)/.16);}if(p>begin&&p<end){slash((p-begin)/(end-begin));kinetic(grade===6?"神域":grade===5?"極限":"覚醒",(p-begin)/(end-begin),h*.68,w*.26,-1);}const hit=end+.015;impact((p-hit)/.20);barrage((p-hit)/.32);slash((p-hit)/.16);kinetic(grade===6?"神域解放":grade===5?"極限覚醒":grade===4?"超覚醒":"覚醒",(p-hit)/.24,h*.25,Math.min(w*.30,h*.29),1);if(p>hit+.035||reduced){const q=clamp((p-hit-.035)/Math.max(.01,1-hit-.035));label(text,h*.73,Math.min(h*.34,w*.37),q);label(sub,h*.88,Math.min(h*.11,w*.095),clamp((p-hit-.10)/Math.max(.01,1-hit-.10)));}}

if(!reduced&&grade>=4&&p>.60&&p<.78){c.globalCompositeOperation="screen";const f=Math.max(0,1-Math.abs(p-.65)*12);const glow=c.createRadialGradient(w*.5,h*.45,0,w*.5,h*.45,w*.8);glow.addColorStop(0,"rgba(255,240,190,"+(f*.35)+")");glow.addColorStop(1,"transparent");c.fillStyle=glow;c.fillRect(0,0,w,h);c.globalCompositeOperation="source-over";}
}if(p<1||reduced&&now-start<ms&&((art||reach)&&!rare||successShot&&!normal))raf=requestAnimationFrame(draw)}raf=requestAnimationFrame(draw);return()=>{alive=false;cancelAnimationFrame(raf)}},[grade,mode,ms,variant,text,sub,fromSuccess]);return <canvas ref={ref} className="cg-titles" aria-hidden="true"/>}
