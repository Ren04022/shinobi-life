import { useCallback, useEffect, useRef, useState } from "react";
import { ABILITIES, ABILITY_BY_ID, BIJUU, BLOODLINES, BOSSES, MASTERS, NATURE_COUNT, PATHS, STAT_KEYS, STAT_LABEL, TIERS } from "@/lib/game/data";
import {
  MAX_SPIN, adjusted, ageAt, choose, newRun, power, rollBirth, spin, titleFor, totalMult,
  type Birth, type ChoiceOutcome, type RunState,
} from "@/lib/game/engine";
import { setMuted, sfx, startBgm, stopBgm } from "@/lib/game/audio";
import { emptySave, loadSave, recordRun, writeSave, type Save } from "@/lib/game/storage";
import { PixelScene } from "./PixelScene";

type Screen = "title" | "birth" | "play" | "result" | "dex";
type Tone = "normal" | "aka" | "gold" | "rainbow";
const SPEEDS = [
  { id: "1", label: "×1", ms: 650 },
  { id: "2", label: "×2", ms: 325 },
  { id: "5", label: "×5", ms: 130 },
  { id: "skip", label: "SKIP", ms: 0 },
] as const;
type SpeedId = (typeof SPEEDS)[number]["id"];

const rng = () => Math.random();
const toneFor = (w: number): Tone => (w <= 0.2 ? "rainbow" : w <= 2 ? "gold" : w <= 6 ? "aka" : "normal");
const toneText: Record<Tone, string> = { normal: "text-washi", aka: "text-aka", gold: "text-kin", rainbow: "text-rainbow" };
const fmt = (n: number) => Math.round(n).toLocaleString("ja-JP");

function useCountUp(target: number, ms = 500) {
  const [v, setV] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const step = (t: number) => {
      const p = ms === 0 ? 1 : Math.min(1, (t - start) / ms);
      const cur = a + (target - a) * (1 - Math.pow(1 - p, 3));
      setV(cur);
      from.current = cur;
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

function Btn({ children, onClick, variant = "kin", className = "", disabled, label }: { children: React.ReactNode; onClick: () => void; variant?: "kin" | "ghost" | "aka"; className?: string; disabled?: boolean; label?: string }) {
  const v = variant === "kin" ? "bg-kin text-sumi border-kin" : variant === "aka" ? "bg-aka text-washi border-aka" : "bg-transparent text-washi border-border";
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={() => { sfx.tap(); onClick(); }} className={`min-h-11 rounded-sm border-2 px-4 font-bold tracking-wider transition active:translate-y-0.5 disabled:opacity-40 ${v} ${className}`}>
      {children}
    </button>
  );
}

interface CutIn { grade: number; theme: string; reveal: number; variant: number; mode: "reach" | "battle" | "revival" | "jackpot" | "loss"; text: string; sub: string; tone: Tone; key: number; ms: number }

export function Game() {
  const [screen, setScreen] = useState<Screen>("title");
  const [birth, setBirth] = useState<Birth | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [run, setRun] = useState<RunState | null>(null);
  const [auto, setAuto] = useState(false);
  const [speed, setSpeed] = useState<SpeedId>("1");
  const [muted, setMute] = useState(false);
  const [lastTier, setLastTier] = useState<{ tier: number; key: number } | null>(null);
  const [cutin, setCutin] = useState<CutIn | null>(null);
  const [outcome, setOutcome] = useState<ChoiceOutcome | null>(null);
  const [save, setSave] = useState<Save>(emptySave());
  const [copied, setCopied] = useState(false);
  const runRef = useRef<RunState | null>(null);
  const speedRef = useRef(speed);

  const nextSpinAt = useRef(0);
  const cutTimer = useRef<number | undefined>(undefined);
  const cutUntil = useRef(0);
  const announced = useRef(-1);
  const previousFx = useRef(-1);
  const autoRef = useRef(false);


  useEffect(() => setSave(loadSave()), []);
  useEffect(() => () => stopBgm(), []);

  const showCut = useCallback((text: string, sub: string, tone: Tone, mode: CutIn["mode"] = "jackpot", gradeOverride?: number, theme = "training") => {
    window.clearTimeout(cutTimer.current);
    const grade = gradeOverride ?? (mode === "loss" ? 0 : mode === "reach" ? 2 : /神域/.test(text) ? 6 : /極限/.test(text) ? 5 : text === "超覚醒" ? 4 : text === "大当たり" || text === "確変突入" ? 3 : text === "大成功" ? 2 : 1);
    const pools = [[6,3],[3,6],[3,4,6],[1,3,4,6,8],[1,5,8,9,10],[2,5,8,9,10],[2,7,10,11]];
    const pool = pools[grade] ?? pools[1];
    const variants = pool.filter(v => v !== previousFx.current);
    const variant = grade >= 5 && previousFx.current !== 0 && Math.random() < (grade === 6 ? .35 : .08) ? 0 : (variants[Math.floor(Math.random()*variants.length)] ?? pool[0]);
    previousFx.current = variant;
    const ms = mode === "revival" ? 6500 : mode === "reach" ? 3200 : [2200,2800,3800,5200,6500,7800,9500][grade];
    sfx.spectacle(variant, ms, mode === "loss");
    cutUntil.current = performance.now() + ms;
    setCutin({ grade, theme, reveal: Math.floor(Math.random()*(grade >= 4 ? 5 : 2)), variant, mode, text, sub, tone, key: Date.now() + Math.random(), ms });
    cutTimer.current = window.setTimeout(() => { cutUntil.current = 0; setCutin(null); }, ms);
  }, []);

  const toggleMute = () => {
    setMute((m) => {
      setMuted(!m);
      return !m;
    });
  };

  const startBirth = () => {
    startBgm();
    if (cutUntil.current > performance.now()) return;
    const next = rollBirth(rng);
    setBirth(next);
    setRevealed(6);
    setScreen("birth");
    const rare = birthRows(next).filter(row => row.w <= 6).sort((a,b) => a.w-b.w);
    if (rare.length) {
      const w = rare[0].w;
      const grade = w <= .2 ? 6 : w <= 1 ? 5 : w <= 2 ? 4 : 3;
      sfx.jackpot();
      showCut(grade === 6 ? "奇跡の誕生" : grade === 5 ? "伝説の血脈" : "希少な運命", rare.map(row => row.value).join("・"), toneFor(w), "jackpot", grade, "birth");
    } else sfx.event();
  };

  const revealNext = () => {
    if (!birth) return;
    const ws = birthRows(birth).map((r) => r.w);
    const w = ws[revealed] ?? 100;
    const t = toneFor(w);
    if (t === "rainbow") { sfx.awaken(); showCut("神引き！", birthRows(birth)[revealed]?.value ?? "", "rainbow"); }
    else if (t === "gold") sfx.jackpot();
    else if (t === "aka") sfx.good();
    else sfx.spin();
    setRevealed((r) => r + 1);
  };

  const beginLife = () => {
    if (!birth || cutUntil.current > performance.now()) return;
    const initial = newRun(birth);
    runRef.current = initial;
    nextSpinAt.current = 0;
    announced.current = -1;
    speedRef.current = "1"; setSpeed("1");
    setRun(initial);
    setOutcome(null);
    setLastTier(null);
    autoRef.current = false;
    setAuto(false);
    setScreen("play");
  };

  const finish = useCallback((st: RunState) => {
    const title = titleFor(st);
    setSave((s) => {
      const n = recordRun(s, { bloodline: st.birth.bloodline.id, abilities: Object.values(st.abilities), boss: st.boss, bijuu: st.bijuu, title, power: power(st.stats), status: st.status });
      writeSave(n);
      return n;
    });
    setAuto(false);
    window.setTimeout(() => setScreen("result"), Math.max(st.status === "won" ? 1500 : 900, cutUntil.current - performance.now()));
  }, []);

  const doSpin = useCallback((silent = false) => {
    const cur = runRef.current;
    if (!cur || cur.event || cur.status !== "playing" || cur.spin >= MAX_SPIN) return null;
    const { state, result } = spin(cur, rng);
    runRef.current = state;
    if (!silent || result.tier >= 1 || result.kakuhenStart) {
      setLastTier({ tier: result.tier, key: Date.now() + Math.random() });
      if (result.tier >= 3) { sfx.awaken(); showCut(TIERS[result.tier]?.name ?? "", `全能力 +${TIERS[result.tier]?.bonus}`, "rainbow"); }
      else if (result.tier === 2) { sfx.jackpot(); showCut("大当たり", "全能力 +50", "gold"); }
      else if (result.tier === 1) { sfx.good(); showCut("大成功", "全能力 +30", "gold"); }
      else if (!silent) sfx.spin();
      if (result.kakuhenStart) { sfx.kakuhen(); if(result.tier < 2) showCut("確変突入", "残り5回転", "gold"); }
    }

    if (result.tier === 0 && !state.event && (state.spin % 4 === 0 || Math.random() < .12)) showCut("修行突破", "チャクラ増幅", "gold", "battle");
    return state;
  }, [showCut]);

  const changeSpeed = (v: SpeedId) => {
    speedRef.current = v;
    nextSpinAt.current = 0;
    setSpeed(v);
  };
  const advance = useCallback(() => {
    const cur = runRef.current;
    if (!cur || cur.event || cur.status !== "playing") return;
    const rate = speedRef.current;
    if (performance.now() + 2 < Math.max(nextSpinAt.current, cutUntil.current)) return;
    setOutcome(null);
    if (rate === "skip") {
      for (let i = 0; i < 1; i++) {
        const st = doSpin(true);
        if (!st || st.event || st.status !== "playing" || cutUntil.current > performance.now()) break;
      }
      nextSpinAt.current = performance.now() + 70;
      setRun(runRef.current);
    } else {
      const st = doSpin();
      nextSpinAt.current = performance.now() + (SPEEDS.find(x => x.id === rate)?.ms ?? 650);
      if (st) setRun(st);
    }
  }, [doSpin]);
  const toggleAuto = () => {
    autoRef.current = !autoRef.current;
    setAuto(autoRef.current);
  };
  useEffect(() => {
    if ((!auto && speed !== "skip") || !run || run.event || run.status !== "playing" || screen !== "play") return;
    const delay = Math.max(0, nextSpinAt.current - performance.now(), cutUntil.current - performance.now());
    const t = window.setTimeout(() => { if (autoRef.current || speedRef.current === "skip") advance(); }, Math.ceil(delay) + 8);
    return () => window.clearTimeout(t);
  }, [auto, run, speed, screen, cutin, advance]);
  useEffect(() => {
    if (screen === "play" && run?.event) { stopBgm(); if (announced.current !== run.spin) { announced.current = run.spin; sfx.event(); } }
    else if (screen === "play") startBgm();
  }, [screen, run?.event]);
  useEffect(() => {
    if (screen !== "play" || !run?.event || cutin || announced.current !== run.spin) return;
    if (run.event.important || [5,15,16,20,25,30,31,35,40,45,50].includes(run.spin)) {
      announced.current = -2;
      sfx.reach(); showCut("重要任務", run.event.title, "aka", "reach", 2, run.event.id);
    }
  }, [screen, run, cutin, showCut]);
  const pick = (i: number) => {
    const cur = runRef.current;
    if (!cur?.event || cur.status !== "playing" || cutUntil.current > performance.now()) return;
    const { state, outcome: o } = choose(cur, i, rng);
    runRef.current = state;
    setRun(state);
    setOutcome(o);
    if (o.result === "death" || state.status === "dead") { sfx.bad(); showCut("任務敗北", "忍の人生 終幕", "aka", "loss"); }
    else if (state.status === "won") { sfx.awaken(); showCut("勝利", titleFor(state), "rainbow", "battle", 4, cur.event.id); }
    else if (o.awakened.length) {
      sfx.awaken();
      const a = ABILITY_BY_ID[o.awakened[o.awakened.length - 1] ?? ""];
      showCut("覚醒", a?.name ?? "", "rainbow", "battle", /輪廻|六道|十尾|転生眼/.test(a?.name ?? "") ? 5 : 4, cur.event.id);
    } else if (["UR", "EX", "SSR"].includes(o.rarity)) { sfx.jackpot(); showCut(`報酬 ${o.rarity}`, "全能力大幅上昇", "rainbow", "jackpot", o.rarity === "EX" ? 6 : o.rarity === "UR" ? 5 : 4, cur.event.id); }
    else if (o.result === "success") { const revive = cur.event.choices[i]?.success < 100 && Math.random() < .22; if (revive) sfx.revival(); else sfx.battle(); showCut(o.rarity === "SR" ? "報酬 SR" : "任務成功", cur.event.title, "gold", revive ? "revival" : "battle", o.rarity === "SR" ? 3 : o.rarity === "R" ? 2 : 1, cur.event.id); }
    else { sfx.bad(); showCut("任務失敗", "生存", "aka", "loss"); }
    if (state.status !== "playing") finish(state);
  };

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden bg-background">
      <button type="button" onClick={toggleMute} aria-label={muted ? "音を出す" : "ミュート"} className="absolute top-2 right-2 z-40 min-h-10 rounded-sm border border-border bg-sumi/80 px-3 font-dot text-sm text-washi">
        {muted ? "♪ OFF" : "♪ ON"}
      </button>
      {screen === "title" && <Title onStart={startBirth} onDex={() => setScreen("dex")} save={save} />}
      {screen === "birth" && birth && <BirthScreen cinematicActive={!!cutin} birth={birth} revealed={revealed} onNext={revealNext} onAll={() => { sfx.jackpot(); setRevealed(6); }} onBegin={beginLife} onReroll={startBirth} />}
      {screen === "play" && run && (
        <Play cinematicActive={!!cutin} run={run} lastTier={lastTier} outcome={outcome} auto={auto} speed={speed} onSpin={advance} onAuto={toggleAuto} onSpeed={changeSpeed} onPick={pick} />
      )}
      {screen === "result" && run && (
        <Result run={run} copied={copied} onCopy={() => { void navigator.clipboard?.writeText(shareText(run)).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1500); }); }} onRetry={startBirth} onDex={() => setScreen("dex")} />
      )}
      {screen === "dex" && <DexScreen save={save} onBack={() => setScreen(run && run.status !== "playing" ? "result" : "title")} />}
      {cutin && (
        <div key={cutin.key} style={{ "--fx-time": `${cutin.ms}ms` } as React.CSSProperties} className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden" aria-live="polite">
          <div className={`cinematic modern-fx spectacle grade-${cutin.grade} theme-${cutin.theme} reveal-${cutin.reveal} variant-${cutin.variant} mode-${cutin.mode} ${cutin.text === "神域覚醒" ? "divine" : cutin.text === "極限覚醒" ? "extreme" : cutin.tone === "rainbow" ? "purple" : "golden"}`}>
          <div className="fx-nebula"/><div className="spectacle-black"/><div className="spectacle-prism"/><div className="spectacle-gems">{Array.from({length:48},(_,i)=><i key={i} style={{"--i":i,"--x":`${(i*73)%100}%`,"--y":`${(i*47)%100}%`,"--d":`${i%7*90}ms`} as React.CSSProperties}/>)}</div><div className="spectacle-door left"/><div className="spectacle-door right"/><div className="spectacle-intruder"><svg viewBox="0 0 320 320"><defs><linearGradient id="armor" x2="1" y2="1"><stop stopColor="#f9faff"/><stop offset=".4" stopColor="#64708c"/><stop offset=".55" stopColor="#111727"/><stop offset=".8" stopColor="#b7c7ed"/><stop offset="1" stopColor="#232a45"/></linearGradient></defs><path d="M160 12 192 55 260 22 235 110 290 180 238 170 285 300 160 260 35 300 82 170 30 180 85 110 60 22 128 55Z" fill="url(#armor)" stroke="#fff" strokeWidth="2"/><path d="M85 115 160 80 235 115 210 190 160 230 110 190Z" fill="#10162c" stroke="#e8c477" strokeWidth="5"/><path d="M104 132 149 145 137 159 108 150 M216 132 171 145 183 159 212 150" fill="#ffef9a" stroke="#fff" strokeWidth="3"/><path d="M160 88 175 115 160 139 145 115Z" fill="#ff5b48"/><path d="M126 188 160 205 194 188" fill="none" stroke="#a6b6d5" strokeWidth="4"/></svg><strong>乱入</strong></div><div className="spectacle-call">{["暗転","緊急乱入","金色の刻","次回予告","超加速","限界突破","神速連撃","虹の兆し","天降る光","覚醒の扉","時空崩壊","極光乱舞"][cutin.variant]}</div><div className="spectacle-beams">{Array.from({length:12},(_,i)=><i key={i} style={{"--i":i} as React.CSSProperties}/>)}</div><div className="spectacle-comets">{Array.from({length:16},(_,i)=><i key={i} style={{"--i":i} as React.CSSProperties}/>)}</div><div className="spectacle-fracture"/><div className="spectacle-orb"/><div className="spectacle-seal">忍<span>CHAKRA BURST</span></div><div className="fx-city"/><div className="fx-speedlines"/><div className="fx-slash fx-slash-a"/><div className="fx-slash fx-slash-b"/><div className="fx-warning">WARNING<span>運命の分岐点</span></div><div className="fx-fake-loss">敗北<span>・・・</span></div><div className="fx-revive">まだ終わらない！</div><div className="fx-crystal">{Array.from({length:18},(_,i)=><i key={i} style={{"--i":i} as React.CSSProperties}/>)}</div><div className="fx-tunnel">{Array.from({length:12},(_,i)=><i key={i} style={{"--i":i} as React.CSSProperties}/>)}</div>
          <div className="fx-metal fx-metal-left"/><div className="fx-metal fx-metal-right"/>
          <div className="fx-hud"><span>CHAKRA DRIVE</span><span>LIMIT BREAK</span></div>
          <div className="fx-charge"><small>ENERGY CHARGING</small><div><i/></div><strong>{cutin.mode === "reach" ? "任務発生" : cutin.mode === "battle" ? "激突" : "限界突破"}</strong></div>
          <div className="fx-reels">{[0,1,2].map(i=><div key={i} style={{"--i":i} as React.CSSProperties}><span>忍<br/>覚<br/>極<br/>神<br/>7</span><b>{cutin.grade < 3 ? [3,1,5][i] : 7}</b></div>)}</div>
          <div className="fx-impact"/><div className="fx-streaks">{Array.from({length:24},(_,i)=><i key={i} style={{"--i":i} as React.CSSProperties}/>)}</div>
          <div className="oripa-stage"><div className="oripa-card"><div className="oripa-foil"/><div className="oripa-symbol">忍</div><small>SHINOBI COLLECTION</small></div><div className="oripa-upgrade">{["覚醒の兆し","限界突破","昇格","再始動","運命解放"][cutin.reveal]}</div></div><div className="fx-final"><small>CHAKRA OVERDRIVE</small><strong data-text={cutin.text}>{cutin.text}</strong><div>{cutin.sub}</div><span>★ ★ ★</span></div>
          <div className="fx-frame"/>
        </div>
        </div>
      )}
    </div>
  );
}

function Title({ onStart, onDex, save }: { onStart: () => void; onDex: () => void; save: Save }) {
  return (
    <div className="relative flex min-h-dvh flex-col">
      <div className="relative h-[52dvh]">
        <PixelScene kakuhen={false} />
        <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
          <p className="font-dot text-xs tracking-widest text-kin">非公式IF試作 Ver.0.4.4</p>
          <h1 className="mt-3 font-serif text-4xl leading-tight font-black text-washi drop-shadow-lg">もしも<span className="text-kin">忍</span>の世界に<br />生まれたら</h1>
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-3 bg-sumi px-6 py-6">
        <Btn onClick={onStart} className="glow-kin min-h-14 text-xl">誕生ガチャを回す</Btn>
        <Btn onClick={onDex} variant="ghost">図鑑・個人記録</Btn>
        {save.records.runs > 0 && (
          <p className="text-center font-dot text-xs text-muted-foreground">これまで {save.records.runs} 回の人生 ／ 最高戦闘力 {fmt(save.records.bestPower)}</p>
        )}
        <p className="mt-auto text-center text-[11px] leading-relaxed text-muted-foreground">本作はファンによる非公式のIF試作です。原作の公式画像・音源は使用していません。絵と音はすべて自作です。</p>
      </div>
    </div>
  );
}

function birthRows(b: Birth) {
  const nc = NATURE_COUNT.find((n) => n.n === b.natures.length)?.w ?? 100;
  return [
    { label: "出身", value: b.origin.name, desc: b.origin.desc, w: b.origin.w },
    { label: "血筋", value: b.bloodline.name, desc: b.bloodline.desc, w: b.bloodline.w },
    { label: "才能", value: b.talent.name, desc: `成長倍率 ×${b.talent.mult}`, w: b.talent.w },
    { label: "属性", value: b.natures.join("・"), desc: `${b.natures.length}属性`, w: nc },
    { label: "家庭", value: b.family.name, desc: b.family.desc, w: b.family.w },
    { label: "特性", value: b.trait.name, desc: b.trait.desc, w: b.trait.w },
  ];
}

function BirthScreen({ cinematicActive, birth, revealed, onNext, onAll, onBegin, onReroll }: { cinematicActive: boolean; birth: Birth; revealed: number; onNext: () => void; onAll: () => void; onBegin: () => void; onReroll: () => void }) {
  const [confirmReroll, setConfirmReroll] = useState(false);
  const rows = birthRows(birth);
  const precious = rows.filter(r => r.w <= 2).sort((a,b) => a.w-b.w);
  const requestReroll = () => { if (cinematicActive) return; if (precious.length) setConfirmReroll(true); else onReroll(); };
  const done = revealed >= rows.length;
  return (
    <div className="compact-page flex min-h-dvh flex-col bg-sumi px-4 pt-14 pb-6">
      <h2 className="text-center font-serif text-2xl font-black text-kin">誕生ガチャ</h2>
      <p className="mt-1 text-center text-xs text-muted-foreground">六つの運命が独立して抽選される</p>
      <ul className="mt-5 flex flex-col gap-2">
        {rows.map((r, i) => {
          const t = toneFor(r.w);
          const open = i < revealed;
          return (
            <li key={r.label} className={`grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-sm border-2 bg-background px-3 py-2.5 ${open ? (t === "rainbow" ? "glow-rainbow border-kin" : t === "gold" ? "glow-kin border-kin" : t === "aka" ? "border-aka" : "border-border") : "border-border/40"}`}>
              <span className="font-dot text-xs text-muted-foreground">{r.label}</span>
              {open ? (
                <div className="anim-pop min-w-0">
                  <div className={`truncate text-lg font-black ${toneText[t]}`}>{r.value}</div>
                  <div className="truncate text-[11px] text-muted-foreground">{r.desc}</div>
                </div>
              ) : (
                <div className="text-lg font-black text-muted-foreground/50">？？？</div>
              )}
              {open && <span className="font-dot text-[10px] text-muted-foreground">{r.w}%</span>}
            </li>
          );
        })}
      </ul>
      <div className="mt-4 grid grid-cols-5 gap-1 text-center">{STAT_KEYS.map(k => <div key={k} className="border border-border p-1"><div className="text-[10px]">{STAT_LABEL[k]}</div><strong>{fmt(newRun(birth).stats[k])}</strong></div>)}</div><div className="mt-auto flex flex-col gap-2 pt-6">
        {!done ? (
          <>
            <Btn onClick={onNext} className="glow-kin min-h-14 text-xl">開く（{revealed + 1}/6）</Btn>
            <Btn onClick={onAll} variant="ghost">全部開く</Btn>
          </>
        ) : (
          <>
            <Btn disabled={cinematicActive} onClick={onBegin} className="glow-kin min-h-14 text-xl">この運命で生きる</Btn>
            <Btn disabled={cinematicActive} onClick={requestReroll} variant="ghost">生まれ直す</Btn>
          </>
        )}
      </div>
      {confirmReroll && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-5" role="dialog" aria-modal="true" aria-labelledby="rare-birth-confirm"><div className="w-full max-w-sm rounded-xl border-2 border-kin bg-sumi p-5 shadow-2xl"><h3 id="rare-birth-confirm" className="text-center text-xl font-black text-kin">本当に生まれ直しますか？</h3><p className="mt-3 text-sm text-washi">希少な運命を引いています。生まれ直すと現在の誕生結果は失われます。</p><div className="my-4 space-y-2">{precious.map(r => <div key={r.label} className="rounded border border-kin/50 p-2"><span className="text-xs text-muted-foreground">{r.label} </span><strong className={toneText[toneFor(r.w)]}>{r.value}</strong><span className="float-right text-xs text-washi">{r.w}%</span></div>)}</div><div className="flex flex-col gap-3"><Btn onClick={()=>setConfirmReroll(false)} className="min-h-12">今の運命を残す</Btn><Btn variant="ghost" onClick={()=>{setConfirmReroll(false);onReroll();}}>それでも生まれ直す</Btn></div></div></div>}
    </div>
  );
}

function Play({ cinematicActive, run, lastTier, outcome, auto, speed, onSpin, onAuto, onSpeed, onPick }: {
  cinematicActive: boolean; run: RunState; lastTier: { tier: number; key: number } | null; outcome: ChoiceOutcome | null; auto: boolean; speed: SpeedId;
  onSpin: () => void; onAuto: () => void; onSpeed: (s: SpeedId) => void; onPick: (i: number) => void;
}) {
  const p = power(run.stats);
  const shown = useCountUp(p, speed === "skip" ? 0 : 600 / Number(speed));
  const kk = run.kakuhen > 0;
  const age = ageAt(run.spin);
  const ended = run.status !== "playing";
  const tier = lastTier ? TIERS[lastTier.tier] : null;
  return (
    <div className="play-screen flex flex-col">
      <div className={`play-hero relative shrink-0 ${lastTier && lastTier.tier >= 2 ? "anim-shake" : ""}`} key={lastTier && lastTier.tier >= 2 ? lastTier.key : "s"}>
        <PixelScene kakuhen={kk} />
        {kk && <div className="anim-kk absolute inset-0 border-4 border-kin" />}
        <div className="absolute inset-x-0 top-2 flex items-center gap-2 px-3 font-dot text-xs text-washi">
          <span className="rounded-sm bg-sumi/80 px-2 py-1">{age}歳</span>
          <span className="rounded-sm bg-sumi/80 px-2 py-1">{run.spin}/{MAX_SPIN}回転</span>
          {kk && <span className="rounded-sm bg-aka px-2 py-1 text-washi">確変 残{run.kakuhen}</span>}
        </div>
        <div className="absolute inset-x-0 bottom-3 text-center">
          <div className="font-dot text-xs text-kin">戦闘力</div>
          <div className={`font-dot text-4xl font-bold tabular-nums ${p >= 100000 ? "text-rainbow" : "text-washi"}`} data-testid="power">{fmt(shown)}</div>
          <div className="font-dot text-[11px] text-muted-foreground">成長倍率 ×{totalMult(run).toFixed(2)}</div>
        </div>
      </div>

      <div className="play-content flex-1 bg-sumi px-3">
        <div className="text-center text-xs text-muted-foreground">
          {run.birth.origin.name}・{run.birth.bloodline.name}・{run.birth.talent.name}・{run.birth.natures.join("")}
        </div>
        {tier && (
          <div key={lastTier?.key} className={`anim-pop text-center font-serif text-2xl font-black ${lastTier && lastTier.tier >= 3 ? "text-rainbow" : lastTier && lastTier.tier === 2 ? "text-kin" : lastTier && lastTier.tier === 1 ? "text-aka" : "text-muted-foreground"}`}>
            {tier.name}{tier.bonus ? ` 全+${tier.bonus}` : ""}
          </div>
        )}
        {outcome && (
          <div className={`anim-pop rounded-sm border-2 px-3 py-2 text-center text-sm ${outcome.result === "success" ? "border-kin text-kin" : "border-aka text-aka"}`}>
            {outcome.result === "success" ? "成功！" : outcome.result === "fail" ? "失敗（生存）" : "死亡"}
            {outcome.rarity !== "なし" && <span className="ml-2 font-bold">報酬【{outcome.rarity}】</span>}
          </div>
        )}
        <div className="grid grid-cols-5 gap-1.5">
          {STAT_KEYS.map((k) => (
            <div key={k} className="rounded-sm border border-border bg-background px-1 py-1.5 text-center">
              <div className="text-[10px] text-muted-foreground">{STAT_LABEL[k]}</div>
              <div className="truncate font-dot text-sm text-washi tabular-nums">{fmt(run.stats[k])}</div>
            </div>
          ))}
        </div>
        {(Object.keys(run.abilities).length > 0 || run.bonds.length > 0 || run.master || run.path || run.bijuu) && (
          <div className="play-chips flex flex-wrap gap-1">
            {run.master && <Chip tone="kin">師：{MASTERS.find((m) => m.id === run.master)?.name}</Chip>}
            {run.path && <Chip tone="kin">{PATHS.find((x) => x.id === run.path)?.name}</Chip>}
            {run.bijuu && <Chip tone="rainbow">{BIJUU.find((b) => b.id === run.bijuu)?.name}</Chip>}
            {Object.values(run.abilities).map((id) => <Chip key={id} tone="aka">{ABILITY_BY_ID[id]?.name}</Chip>)}
            {run.bonds.map((b) => <Chip key={b} tone="ghost">絆：{b}</Chip>)}
          </div>
        )}
        <ol className="play-log space-y-1 text-sm" aria-label="記録">
          {run.log.slice(0, 5).map((l, i) => (
            <li key={`${l.spin}-${i}`} className={`flex gap-2 ${l.tone === "rainbow" ? "text-rainbow font-bold" : l.tone === "gold" ? "text-kin" : l.tone === "bad" ? "text-aka" : l.tone === "good" ? "text-washi" : "text-muted-foreground"}`}>
              <span className="shrink-0 font-dot text-[10px] text-muted-foreground">{ageAt(l.spin)}歳</span>
              <span className="min-w-0">{l.text}</span>
            </li>
          ))}
        </ol>
      </div>

      <div className="play-controls z-30 w-full border-t-2 border-kin bg-sumi px-3">
        <div className="mb-2 grid grid-cols-[auto_minmax(0,1fr)] gap-2">
          <Btn onClick={onAuto} variant={auto ? "aka" : "ghost"} disabled={ended}>{auto ? "AUTO停止" : "AUTO開始"}</Btn>
          <div className="grid grid-cols-4 gap-1" role="group" aria-label="速度">
            {SPEEDS.map((s) => (
              <button key={s.id} type="button" onClick={() => onSpeed(s.id)} aria-pressed={speed === s.id} className={`min-h-11 rounded-sm border font-dot text-sm ${speed === s.id ? "border-kin bg-kin text-sumi" : "border-border text-washi"}`}>{s.label}</button>
            ))}
          </div>
        </div>
        <Btn onClick={onSpin} disabled={ended || !!run.event || auto} className="glow-kin min-h-16 w-full text-2xl">{auto ? "自動修行中" : speed === "skip" ? "次の当たり・イベントまで" : "修行する（回転）"}</Btn>
      </div>

      {run.event && !ended && (
        <div className="event-overlay fixed inset-0 z-40 flex items-start justify-center bg-sumi/90 px-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="ev-title">
          <div className="event-card anim-pop w-full max-w-md rounded-sm border-2 border-kin bg-background">
            <h3 id="ev-title" className="font-serif text-xl font-black text-kin">{run.event.title}</h3>
            <p className="mt-1 text-sm text-washi">{run.event.text}</p>{auto && <p className="mt-2 text-xs text-kin">AUTO一時停止中・選択後に自動再開</p>}<div className="grid grid-cols-4 gap-1 mt-2" aria-label="イベント中の速度変更">{SPEEDS.map(v => <button key={v.id} type="button" onClick={()=>onSpeed(v.id)} aria-pressed={speed===v.id} className={`min-h-9 rounded border text-xs ${speed===v.id ? "bg-kin text-sumi" : "border-border text-washi"}`}>{v.label}</button>)}</div>
            <div className="event-choices mt-2 grid gap-1">
              {run.event.choices.map((c, i) => {
                const a = adjusted(run, c);
                return (
                  <button key={c.label} type="button" disabled={cinematicActive} onClick={() => onPick(i)} className="event-choice rounded-sm border-2 border-border bg-sumi px-2 text-left active:border-kin">
                    <div className="font-bold text-washi">{c.label}</div>
                    <div className="text-xs text-muted-foreground">{c.desc}</div>
                    {a.success < 100 && (
                      <div className="mt-1 flex gap-3 font-dot text-[11px]">
                        <span className="text-kin">成功 {a.success}%</span>
                        <span className="text-washi">失敗生存 {a.fail}%</span>
                        <span className="text-aka">死亡 {a.death}%</span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Chip({ children, tone }: { children: React.ReactNode; tone: "kin" | "aka" | "ghost" | "rainbow" }) {
  const c = tone === "kin" ? "border-kin text-kin" : tone === "aka" ? "border-aka bg-aka/20 text-washi" : tone === "rainbow" ? "glow-rainbow border-kin bg-sumi text-rainbow" : "border-border text-muted-foreground";
  return <span className={`rounded-sm border px-2 py-0.5 text-xs ${c}`}>{children}</span>;
}

function shareText(run: RunState) {
  const boss = BOSSES.find((b) => b.id === run.boss)?.name ?? "—";
  const st = run.status === "won" ? "勝利" : run.status === "lost" ? "敗北（生存）" : "死亡";
  return [
    "【もしも忍の世界に生まれたら Ver.0.4.4（非公式IF試作）】",
    `称号：${titleFor(run)}`,
    `戦闘力：${fmt(power(run.stats))}`,
    `${run.birth.origin.name}／${run.birth.bloodline.name}／${run.birth.talent.name}／${run.birth.natures.join("")}／${run.birth.family.name}／${run.birth.trait.name}`,
    `最終決戦：${boss} → ${st}（${ageAt(run.spin)}歳）`,
    `能力：${Object.values(run.abilities).map((id) => ABILITY_BY_ID[id]?.name).join("、") || "なし"}`,
    run.bonds.length ? `絆：${run.bonds.join("、")}` : "",
  ].filter(Boolean).join("\n");
}

function Result({ run, copied, onCopy, onRetry, onDex }: { run: RunState; copied: boolean; onCopy: () => void; onRetry: () => void; onDex: () => void }) {
  const p = power(run.stats);
  const shown = useCountUp(p, 1600);
  const boss = BOSSES.find((b) => b.id === run.boss)?.name;
  const st = run.status === "won" ? "勝利" : run.status === "lost" ? "敗北・生存" : "死亡";
  return (
    <div className="compact-result flex min-h-dvh flex-col">
      <div className="relative h-56 shrink-0">
        <PixelScene kakuhen={run.status === "won"} />
        <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
          <div className={`font-serif text-3xl font-black ${run.status === "won" ? "text-kin" : "text-aka"}`}>{st}</div>
          <div className="mt-1 text-sm text-washi">{boss ? `${boss}戦` : `${ageAt(run.spin)}歳で散る`}</div>
          <div className={`mt-2 font-dot text-4xl tabular-nums ${p >= 100000 ? "text-rainbow" : "text-washi"}`}>{fmt(shown)}</div>
        </div>
      </div>
      <div className="flex-1 space-y-4 bg-sumi px-4 py-5">
        <div className="anim-pop text-center">
          <div className="font-dot text-xs text-muted-foreground">称号</div>
          <div className="font-serif text-2xl font-black text-kin">{titleFor(run)}</div>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {STAT_KEYS.map((k) => (
            <div key={k} className="rounded-sm border border-border bg-background px-1 py-1.5 text-center">
              <div className="text-[10px] text-muted-foreground">{STAT_LABEL[k]}</div>
              <div className="truncate font-dot text-sm text-washi">{fmt(run.stats[k])}</div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Chip tone="kin">{run.birth.bloodline.name}</Chip>
          <Chip tone="kin">{run.birth.talent.name}</Chip>
          {Object.values(run.abilities).map((id) => <Chip key={id} tone="aka">{ABILITY_BY_ID[id]?.name}</Chip>)}
          {run.bijuu && <Chip tone="rainbow">{BIJUU.find((b) => b.id === run.bijuu)?.name}</Chip>}
          {run.bonds.map((b) => <Chip key={b} tone="ghost">絆：{b}</Chip>)}
        </div>
        <div className="flex flex-col gap-2">
          <Btn onClick={onRetry} className="glow-kin min-h-14 text-xl">もう一度生まれる</Btn>
          <div className="grid grid-cols-2 gap-2">
            <Btn onClick={onCopy} variant="ghost">{copied ? "コピーしました" : "結果をコピー"}</Btn>
            <Btn onClick={onDex} variant="ghost">図鑑・記録</Btn>
          </div>
        </div>
      </div>
    </div>
  );
}

function DexScreen({ save, onBack }: { save: Save; onBack: () => void }) {
  const r = save.records;
  const sections: { title: string; items: { id: string; name: string; hint: string }[]; got: string[] }[] = [
    { title: "血筋", items: BLOODLINES.map((b) => ({ id: b.id, name: b.name, hint: b.w < 1 ? "極めて稀な血" : b.w < 5 ? "稀な血" : "よくある血" })), got: save.dex.bloodlines },
    { title: "能力", items: ABILITIES.map((a) => ({ id: a.id, name: a.name, hint: a.hint })), got: save.dex.abilities },
    { title: "撃破した宿敵", items: BOSSES.map((b) => ({ id: b.id, name: b.name, hint: `戦闘力${fmt(b.min)}以上で遭遇` })), got: save.dex.bosses },
    { title: "尾獣", items: BIJUU.map((b) => ({ id: b.id, name: b.name, hint: b.id === "10" ? "大戦の特殊な選択" : "17歳以降の遭遇" })), got: save.dex.bijuu },
  ];
  return (
    <div className="flex min-h-dvh flex-col bg-sumi px-4 pt-14 pb-6">
      <h2 className="font-serif text-2xl font-black text-kin">図鑑・個人記録</h2>
      <p className="text-xs text-muted-foreground">この端末にだけ保存されます</p>
      <div className="mt-3 grid grid-cols-4 gap-2 text-center">
        {[["人生", r.runs], ["勝利", r.wins], ["死亡", r.deaths], ["称号", save.dex.titles.length]].map(([l, v]) => (
          <div key={String(l)} className="rounded-sm border border-border bg-background py-2">
            <div className="text-[10px] text-muted-foreground">{l}</div>
            <div className="font-dot text-lg text-washi">{v}</div>
          </div>
        ))}
      </div>
      <div className="mt-2 rounded-sm border border-kin bg-background p-2 text-center">
        <div className="text-[10px] text-muted-foreground">最高戦闘力</div>
        <div className="font-dot text-xl text-kin">{fmt(r.bestPower)}</div>
        {r.bestTitle && <div className="text-xs text-washi">{r.bestTitle}</div>}
      </div>
      <div className="mt-4 flex-1 space-y-4">
        {sections.map((s) => (
          <section key={s.title}>
            <h3 className="mb-1.5 font-bold text-washi">{s.title} <span className="font-dot text-xs text-muted-foreground">{s.got.filter((g) => s.items.some((i) => i.id === g)).length}/{s.items.length}</span></h3>
            <ul className="grid grid-cols-2 gap-1.5">
              {s.items.map((it) => {
                const got = s.got.includes(it.id);
                return (
                  <li key={it.id} className={`rounded-sm border px-2 py-1.5 ${got ? "border-kin bg-background" : "border-border/50"}`}>
                    <div className={`truncate text-sm font-bold ${got ? "text-kin" : "text-muted-foreground/60"}`}>{got ? it.name : "？？？"}</div>
                    {!got && <div className="truncate text-[10px] text-muted-foreground">{it.hint}</div>}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {save.dex.titles.length > 0 && (
          <section>
            <h3 className="mb-1.5 font-bold text-washi">獲得称号</h3>
            <ul className="space-y-1 text-sm text-kin">{save.dex.titles.slice(-20).map((t) => <li key={t}>{t}</li>)}</ul>
          </section>
        )}
      </div>
      <Btn onClick={onBack} variant="ghost" className="mt-4">戻る</Btn>
    </div>
  );
}