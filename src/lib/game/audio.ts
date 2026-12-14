// 自作WebAudio効果音とBGM（ブラウザでのみ呼ぶ）
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
let bgmTimer: ReturnType<typeof setInterval> | null = null;

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const C = window.AudioContext;
    if (!C) return null;
    ctx = new C();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function setMuted(m: boolean) {
  muted = m;
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.5, ctx.currentTime, 0.05);
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "square", vol = 0.12) {
  const c = ac();
  if (!c || !master) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t = c.currentTime + start;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

// 都節音階 (D Eb G A Bb)
const SCALE = [293.7, 311.1, 392, 440, 466.2, 587.3, 622.3, 784];

export const sfx = {
  spectacle: (v: number, ms: number, loss: boolean) => { const t=ms/1000; [55,82,110].forEach(f=>tone(f,0,.6,"sine",.09)); for(let i=0;i<9;i++) tone(220*Math.pow(2,(i+v%3)/12),t*.25+i*.075,.15,"triangle",.08); if(!loss){[440,554,659,880,1109].forEach((f,i)=>tone(f,t*.69+i*.055,.65,"triangle",.08)); tone(55,t*.68,.65,"sine",.22);} },
  spectacle: (variant: number, ms: number, loss: boolean) => { const d=ms/1000; if(variant===0) tone(48,d*.28,.6,"sine",.22); else [90,135,180].forEach((f,i)=>tone(f,i*.14,.25,"triangle",.09)); if(!loss){ [220,330,440,660,880,1320,1760].forEach((f,i)=>tone(f,d*.38+i*.085,.24,"triangle",.09)); [440,554,659,880].forEach(f=>tone(f,d*.68,.85,"triangle",.07)); } tone(52,d*.61,.7,"sine",.2); },
  reach: () => { [180,240,180,360].forEach((f,i)=>tone(f,i*.19,.17,"sawtooth",.08)); tone(65,.8,.7,"sine",.2); },
  battle: () => { [100,150,220,330,440,660,880].forEach((f,i)=>tone(f,i*.12,.2,"triangle",.1)); tone(55,1.8,.8,"sine",.25); [440,554,659,880].forEach(f=>tone(f,2,.65,"triangle",.08)); },
  revival: () => { tone(110,0,.8,"triangle",.12); tone(55,1.6,.6,"sine",.18); [220,330,440,660,880,1320].forEach((f,i)=>tone(f,2.3+i*.14,.35,"sawtooth",.07)); [440,554,659,880].forEach(f=>tone(f,3.6,1,"triangle",.1)); },
  tap: () => tone(880, 0, 0.05, "square", 0.05),
  spin: () => { tone(220, 0, 0.06, "triangle", 0.1); tone(330, 0.04, 0.06, "triangle", 0.08); },
  good: () => [0, 2, 5].forEach((n, i) => tone(SCALE[n] ?? 440, i * 0.06, 0.18, "square", 0.08)),
  jackpot: () => [0, 2, 3, 5, 7, 5, 7].forEach((n, i) => tone((SCALE[n] ?? 440) * 1, i * 0.07, 0.25, "square", 0.1)),
  awaken: () => {
    [0, 3, 5, 7].forEach((n, i) => tone((SCALE[n] ?? 440) * 2, i * 0.09, 0.5, "sawtooth", 0.07));
    tone(110, 0, 1.2, "sine", 0.25);
  },
  kakuhen: () => [0, 1, 2, 3, 4, 5, 6, 7].forEach((n, i) => tone(SCALE[n] ?? 440, i * 0.05, 0.12, "square", 0.08)),
  bad: () => { tone(196, 0, 0.3, "sawtooth", 0.1); tone(146.8, 0.2, 0.5, "sawtooth", 0.1); },
  event: () => { tone(587.3, 0, 0.12, "triangle", 0.12); tone(784, 0.1, 0.25, "triangle", 0.12); },
};

const MELODY = [0, 2, 3, 2, 0, -1, 1, 0, 3, 4, 5, 4, 3, 2, 0, -1];
export function startBgm() {
  const c = ac();
  if (!c || bgmTimer) return;
  let step = 0;
  bgmTimer = setInterval(() => {
    const n = MELODY[step % MELODY.length] ?? -1;
    if (n >= 0) tone((SCALE[n] ?? 440) / 2, 0, 0.5, "triangle", 0.05);
    if (step % 4 === 0) tone(73.4, 0, 0.6, "sine", 0.12);
    if (step % 2 === 1) tone(1200, 0, 0.03, "square", 0.015);
    step++;
  }, 330);
}
export function stopBgm() {
  if (bgmTimer) clearInterval(bgmTimer);
  bgmTimer = null;
}