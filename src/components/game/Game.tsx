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

interface CutIn { text: string; sub: string; tone: Tone; key: number; ms: number }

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
  speedRef.current = speed;
  const nextSpinAt = useRef(0);
  const cutTimer = useRef<number | undefined>(undefined);
  const cutUntil = useRef(0);
  const autoRef = useRef(false);
  autoRef.current = auto;

  useEffect(() => setSave(loadSave()), []);
  useEffect(() => () => stopBgm(), []);

  const showCut = useCallback((text: string, sub: string, tone: Tone) => {
    window.clearTimeout(cutTimer.current);
    const rate = speedRef.current;
    if (rate === "skip") { cutUntil.current = 0; setCutin(null); return; }
    const ms = text === "神域覚醒" ? 4600 : text === "極限覚醒" ? 3800 : tone === "rainbow" ? 3200 : 2400;
    cutUntil.current = performance.now() + ms;
    setCutin({ text, sub, tone, key: Date.now() + Math.random(), ms });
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
    setBirth(rollBirth(rng));
    setRevealed(6);
    setScreen("birth");
    sfx.event();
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
    if (!birth) return;
    const initial = newRun(birth);
    runRef.current = initial;
    nextSpinAt.current = 0;
    setRun(initial);
    setOutcome(null);
    setLastTier(null);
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
    window.setTimeout(() => setScreen("result"), speedRef.current === "skip" ? 0 : Math.max(st.status === "won" ? 1500 : 900, cutUntil.current - performance.now()));
  }, []);

  const doSpin = useCallback((silent = false) => {
    const cur = runRef.current;
    if (!cur || cur.event || cur.status !== "playing" || cur.spin >= MAX_SPIN) return null;
    const { state, result } = spin(cur, rng);
    runRef.current = state;
    if (!silent) {
      setLastTier({ tier: result.tier, key: Date.now() + Math.random() });
      if (result.tier >= 3) { sfx.awaken(); showCut(TIERS[result.tier]?.name ?? "", `全能力 +${TIERS[result.tier]?.bonus}`, "rainbow"); }
      else if (result.tier === 2) { sfx.jackpot(); showCut("大当たり", "全能力 +50", "gold"); }
      else if (result.tier === 1) sfx.good();
      else if (!silent) sfx.spin();
      if (result.kakuhenStart) { sfx.kakuhen(); if(result.tier < 2) showCut("確変突入", "残り5回転", "gold"); }
    }
    if (state.event) sfx.event();
    return state;
  }, [showCut]);

  const changeSpeed = (v: SpeedId) => {
    speedRef.current = v;
    nextSpinAt.current = 0;
    if (v === "skip") {
      cutUntil.current = 0;
      window.clearTimeout(cutTimer.current);
      setCutin(null);
    }
    setSpeed(v);
  };
  const advance = useCallback(() => {
    const cur = runRef.current;
    if (!cur || cur.event || cur.status !== "playing") return;
    const rate = speedRef.current;
    if (rate !== "skip" && performance.now() < Math.max(nextSpinAt.current, cutUntil.current)) return;
    setOutcome(null);
    if (rate === "skip") {
      for (let i = 0; i < MAX_SPIN; i++) {
        const st = doSpin(true);
        if (!st || st.event || st.status !== "playing") break;
      }
      setLastTier(null);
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
    if (!auto || !run || run.event || run.status !== "playing" || screen !== "play") return;
    const delay = speed === "skip" ? 0 : Math.max(0, nextSpinAt.current - performance.now(), cutUntil.current - performance.now());
    const t = window.setTimeout(() => { if (autoRef.current) advance(); }, Math.ceil(delay) + 1);
    return () => window.clearTimeout(t);
  }, [auto, run, speed, screen, cutin, advance]);
  const pick = (i: number) => {
    const cur = runRef.current;
    if (!cur?.event || cur.status !== "playing") return;
    const { state, outcome: o } = choose(cur, i, rng);
    runRef.current = state;
    setRun(state);
    setOutcome(o);
    if (o.result === "death" || state.status === "dead") { sfx.bad(); }
    else if (state.status === "won") { sfx.awaken(); showCut("勝利", titleFor(state), "rainbow"); }
    else if (o.awakened.length) {
      sfx.awaken();
      const a = ABILITY_BY_ID[o.awakened[o.awakened.length - 1] ?? ""];
      showCut("覚醒", a?.name ?? "", "rainbow");
    } else if (["UR", "EX", "SSR"].includes(o.rarity)) { sfx.jackpot(); showCut(`報酬 ${o.rarity}`, "全能力大幅上昇", "rainbow"); }
    else if (o.result === "success") sfx.good();
    else sfx.bad();
    if (state.status !== "playing") finish(state);
  };

  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-hidden bg-background">
      <button type="button" onClick={toggleMute} aria-label={muted ? "音を出す" : "ミュート"} className="absolute top-2 right-2 z-40 min-h-10 rounded-sm border border-border bg-sumi/80 px-3 font-dot text-sm text-washi">
        {muted ? "♪ OFF" : "♪ ON"}
      </button>
      {screen === "title" && <Title onStart={startBirth} onDex={() => setScreen("dex")} save={save} />}
      {screen === "birth" && birth && <BirthScreen birth={birth} revealed={revealed} onNext={revealNext} onAll={() => { sfx.jackpot(); setRevealed(6); }} onBegin={beginLife} onReroll={startBirth} />}
      {screen === "play" && run && (
        <Play run={run} lastTier={lastTier} outcome={outcome} auto={auto} speed={speed} onSpin={advance} onAuto={toggleAuto} onSpeed={changeSpeed} onPick={pick} />
      )}
      {screen === "result" && run && (
        <Result run={run} copied={copied} onCopy={() => { void navigator.clipboard?.writeText(shareText(run)).then(() => { setCopied(true); window.setTimeout(() => setCopied(false), 1500); }); }} onRetry={startBirth} onDex={() => setScreen("dex")} />
      )}
      {screen === "dex" && <DexScreen save={save} onBack={() => setScreen(run && run.status !== "playing" ? "result" : "title")} />}
      {cutin && (
        <div key={cutin.key} style={{ "--fx-time": `${cutin.ms}ms` } as React.CSSProperties} className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden" aria-live="polite">
          <div className={`cinematic ${cutin.text === "神域覚醒" ? "divine" : cutin.text === "極限覚醒" ? "extreme" : cutin.tone === "rainbow" ? "purple" : "golden"}`}><svg viewBox="0 0 360 640" className="cinematic-art" preserveAspectRatio="xMidYMid slice"><g className="fx-rings" fill="none" stroke="currentColor">{[45,85,125,165].map((r,i)=><circle key={r} cx="180" cy="320" r={r} strokeWidth={i%2?2:5} strokeDasharray="18 9"/>)}</g><g className="fx-scroll"><path d="M75 250 H285 V390 H75Z" fill="#f1d6a0" stroke="#a86d27" strokeWidth="5"/><path d="M65 245 H85 V395 H65Z M275 245 H295 V395 H275Z" fill="#8c381e"/><path d="M110 280 H250 M110 305 H250 M110 330 H250 M110 355 H250" stroke="#71482b" strokeWidth="4"/></g><g className="rays">{Array.from({length:24},(_,i)=><path key={i} d="M180 320 L170 -400 L190 -400 Z" transform={`rotate(${i*15} 180 320)`} fill="currentColor" opacity=".35"/>)}</g><g className="ninja"><path d="M90 560 L120 380 145 345 125 280 135 205 180 170 225 205 235 280 215 345 240 380 270 560Z" fill="#101020" stroke="currentColor" strokeWidth="4"/><path d="M130 235 L230 235 235 260 125 260Z" fill="#9ca3af"/><path d="M137 280 Q155 260 175 280 Q155 300 137 280 M185 280 Q205 260 223 280 Q205 300 185 280" fill="currentColor"/><path d="M130 310 L230 310 215 345 145 345Z" fill="#29213d"/></g><g className="eye"><path d="M20 320 Q180 180 340 320 Q180 460 20 320Z" fill="#100c20" stroke="currentColor" strokeWidth="6"/><circle cx="180" cy="320" r="64" fill="currentColor"/><circle cx="180" cy="320" r="42" fill="none" stroke="#160d24" strokeWidth="7"/><circle cx="180" cy="320" r="15" fill="#160d24"/></g><g className="fx-bolts" fill="none" stroke="currentColor" strokeWidth="4">{Array.from({length:8},(_,i)=><path key={i} d="M180 320 L145 235 190 210 150 125 180 -30" transform={`rotate(${i*45} 180 320)`}/>)}</g><g className="fx-shards" fill="currentColor">{Array.from({length:20},(_,i)=><path key={i} d="M180 320 l-9 -48 23 16Z" style={{"--angle":`${i*18}deg`,"--distance":`${90+i%5*45}px`} as React.CSSProperties}/>)}</g><g className="sparks">{Array.from({length:32},(_,i)=><circle key={i} cx={(i*73)%360} cy={(i*137)%640} r={2+i%5} fill="currentColor" style={{animationDelay:`${i%8*0.06}s`}}/>)}</g></svg><div className="fx-sweep"/><div className="fx-preview"> {cutin.tone === "rainbow" ? "覚醒の兆し" : "好機到来"} </div><div className={`anim-cutin w-[130%] border-y-4 py-6 text-center ${cutin.tone === "rainbow" ? "glow-rainbow border-kin bg-sumi" : "border-kin bg-aka"}`}>
            <div className={`font-serif text-5xl font-black tracking-[0.2em] ${cutin.tone === "rainbow" ? "text-rainbow" : "text-kin"}`}>{cutin.text}</div>
            <div className="mt-1 font-dot text-lg text-washi">{cutin.sub}</div>
          </div></div>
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
          <p className="font-dot text-xs tracking-widest text-kin">非公式IF試作 Ver.0.3.3</p>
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

function BirthScreen({ birth, revealed, onNext, onAll, onBegin, onReroll }: { birth: Birth; revealed: number; onNext: () => void; onAll: () => void; onBegin: () => void; onReroll: () => void }) {
  const rows = birthRows(birth);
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
            <Btn onClick={onBegin} className="glow-kin min-h-14 text-xl">この運命で生きる</Btn>
            <Btn onClick={onReroll} variant="ghost">生まれ直す</Btn>
          </>
        )}
      </div>
    </div>
  );
}

function Play({ run, lastTier, outcome, auto, speed, onSpin, onAuto, onSpeed, onPick }: {
  run: RunState; lastTier: { tier: number; key: number } | null; outcome: ChoiceOutcome | null; auto: boolean; speed: SpeedId;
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
        <Btn onClick={onSpin} disabled={ended || !!run.event || auto} className="glow-kin min-h-16 w-full text-2xl">{auto ? "自動修行中" : speed === "skip" ? "次のイベントまで進む" : "修行する（回転）"}</Btn>
      </div>

      {run.event && !ended && (
        <div className="event-overlay fixed inset-0 z-40 flex items-start justify-center bg-sumi/90 px-3 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="ev-title">
          <div className="event-card anim-pop w-full max-w-md rounded-sm border-2 border-kin bg-background">
            <h3 id="ev-title" className="font-serif text-xl font-black text-kin">{run.event.title}</h3>
            <p className="mt-1 text-sm text-washi">{run.event.text}</p>{auto && <p className="mt-2 text-xs text-kin">AUTO一時停止中・選択後に自動再開</p>}
            <div className="event-choices mt-2 grid gap-1">
              {run.event.choices.map((c, i) => {
                const a = adjusted(run, c);
                return (
                  <button key={c.label} type="button" onClick={() => onPick(i)} className="event-choice rounded-sm border-2 border-border bg-sumi px-2 text-left active:border-kin">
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
    "【もしも忍の世界に生まれたら Ver.0.3.3（非公式IF試作）】",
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