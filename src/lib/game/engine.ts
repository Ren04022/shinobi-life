import {
  ABILITY_BY_ID, BIJUU, BLOODLINES, BOND_CHARS, BOSSES, FAMILIES, GROWTH, MANGEKYO_TECH, MASTERS,
  NATURES, NATURE_COUNT, ORIGINS, PATHS, REWARD_RARITY, STAT_KEYS, TALENTS, TIERS, TRAITS,
  pickWeighted, type Bloodline, type Boss, type Master, type PathId, type Rng, type Simple, type Stats, type Talent,
} from "./data";

export const MAX_SPIN = 50;
export const MASTER_SPIN = 19; // 13歳
export const PATH_SPIN = 32; // 17歳
export const FIXED_SPINS = [5, 15, 20, 25, 30, 35, 40, 45, 50];

export interface Birth {
  origin: Simple;
  bloodline: Bloodline;
  talent: Talent;
  natures: string[];
  family: Simple;
  trait: Simple;
}

export function rollBirth(rng: Rng): Birth {
  const bloodline = pickWeighted(BLOODLINES, rng);
  const n = pickWeighted(NATURE_COUNT, rng).n;
  const pool: string[] = [...NATURES];
  const natures: string[] = [];
  if (bloodline.nature) {
    natures.push(bloodline.nature);
    pool.splice(pool.indexOf(bloodline.nature), 1);
  }
  while (natures.length < n && pool.length) {
    const i = Math.floor(rng() * pool.length);
    const v = pool.splice(i, 1)[0];
    if (v) natures.push(v);
  }
  return {
    origin: pickWeighted(ORIGINS, rng),
    bloodline,
    talent: pickWeighted(TALENTS, rng),
    natures,
    family: pickWeighted(FAMILIES, rng),
    trait: pickWeighted(TRAITS, rng),
  };
}

export function ageAt(spin: number): number {
  const pts: [number, number][] = [[0, 0], [5, 6], [15, 12], [30, 16], [40, 22], [50, 30]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (!a || !b) continue;
    if (spin <= b[0]) return Math.floor(a[1] + ((spin - a[0]) * (b[1] - a[1])) / (b[0] - a[0]));
  }
  return 30;
}

export interface Choice {
  label: string;
  desc: string;
  success: number;
  fail: number;
  death: number;
  reward: number;
  effect?: string;
}
export interface GameEvent {
  id: string;
  title: string;
  text: string;
  choices: Choice[];
  important?: boolean;
}

export interface LogEntry {
  spin: number;
  text: string;
  tone: "normal" | "good" | "gold" | "rainbow" | "bad";
}

export interface RunState {
  birth: Birth;
  stats: Stats;
  spin: number;
  kakuhen: number;
  abilities: Record<string, string>;
  bonds: string[];
  master: string | null;
  path: PathId | null;
  bijuu: string | null;
  flags: string[];
  log: LogEntry[];
  event: GameEvent | null;
  status: "playing" | "dead" | "won" | "lost";
  boss: string | null;
  bestTier: number;
  eventsCleared: number;
}

export function newRun(birth: Birth): RunState {
  const stats: Stats = { nin: 10, tai: 10, gen: 10, chakra: 10, int: 10 };
  const abilities: Record<string, string> = {};
  const s = birth.bloodline.startAbility;
  if (s) {
    const a = ABILITY_BY_ID[s];
    if (a) abilities[a.family] = a.id;
  }
  const flags: string[] = [];
  if (birth.bloodline.ashura) flags.push("ashura");
  if (birth.bloodline.indra) flags.push("indra");
  if (birth.bloodline.hamura) flags.push("hamura");
  return {
    birth, stats, spin: 0, kakuhen: 0, abilities, bonds: [], master: null, path: null, bijuu: null,
    flags, log: [], event: null, status: "playing", boss: null, bestTier: 0, eventsCleared: 0,
  };
}

export function power(s: Stats): number {
  return STAT_KEYS.reduce((t, k) => t + s[k], 0);
}

export function totalMult(st: RunState): number {
  let m = st.birth.talent.mult * st.birth.bloodline.mult * (st.birth.family.mult ?? 1) * (st.birth.trait.mult ?? 1) * (st.birth.origin.mult ?? 1);
  for (const id of Object.values(st.abilities)) m *= ABILITY_BY_ID[id]?.mult ?? 1;
  for (const b of st.bonds) m *= BOND_CHARS.find((c) => c.name === b)?.mult ?? 1;
  if (st.bijuu) m *= BIJUU.find((b) => b.id === st.bijuu)?.mult ?? 1;
  return m;
}

function masterOf(st: RunState): Master | undefined {
  return MASTERS.find((m) => m.id === st.master);
}

function addStats(st: RunState, per: number | Stats, mult: number) {
  const gains: Stats = { nin: 0, tai: 0, gen: 0, chakra: 0, int: 0 };
  const ms = masterOf(st);
  for (const k of STAT_KEYS) {
    const base = typeof per === "number" ? per : per[k];
    const bias = (st.birth.bloodline.bias[k] ?? 1) * (ms?.bias[k] ?? 1);
    const g = Math.round(base * mult * bias);
    gains[k] = g;
    st.stats[k] += g;
  }
  return gains;
}

function clone(st: RunState): RunState {
  return { ...st, stats: { ...st.stats }, abilities: { ...st.abilities }, bonds: [...st.bonds], flags: [...st.flags], log: [...st.log] };
}

function log(st: RunState, text: string, tone: LogEntry["tone"] = "normal") {
  st.log.unshift({ spin: st.spin, text, tone });
  if (st.log.length > 80) st.log.length = 80;
}

export function has(st: RunState, id: string): boolean {
  const a = ABILITY_BY_ID[id];
  if (!a) return false;
  const cur = ABILITY_BY_ID[st.abilities[a.family] ?? ""];
  return !!cur && cur.rank >= a.rank && (a.family !== "eye" || eyeLine(cur.id) === eyeLine(id) || cur.id === "rinnegan");
}
function eyeLine(id: string) {
  return id === "byakugan" || id === "tenseigan" ? "hyuga" : "uchiha";
}
export function hasExact(st: RunState, id: string) {
  const a = ABILITY_BY_ID[id];
  return !!a && st.abilities[a.family] === id;
}

/** 能力を付与。同系統は上位のみ上書き。新規獲得ならtrue */
export function grant(st: RunState, id: string): boolean {
  const a = ABILITY_BY_ID[id];
  if (!a) return false;
  const cur = ABILITY_BY_ID[st.abilities[a.family] ?? ""];
  if (cur && cur.rank >= a.rank) return false;
  st.abilities[a.family] = a.id;
  log(st, `【覚醒】${a.name}を獲得！`, "rainbow");
  return true;
}

export interface SpinResult {
  tier: number;
  gains: Stats;
  kakuhenStart: boolean;
}

export function rollTier(inKakuhen: boolean, rng: Rng): number {
  return pickWeighted(TIERS.map((t) => ({ w: inKakuhen ? t.kakuhen : t.normal, id: t.id })), rng).id;
}

/** 確変状態の更新。戻り値: 新しい残り回数と突入したか */
export function updateKakuhen(remaining: number, tier: number, rng: Rng): { remaining: number; started: boolean } {
  const inK = remaining > 0;
  let r = inK ? remaining - 1 : 0;
  let started = false;
  if (tier >= 2) {
    if (inK) r = 5;
    else {
      const entry = TIERS[tier]?.entry ?? 0;
      if (rng() * 100 < entry) {
        r = 5;
        started = true;
      }
    }
  }
  return { remaining: r, started };
}

export function spin(prev: RunState, rng: Rng): { state: RunState; result: SpinResult } {
  const st = clone(prev);
  st.spin += 1;
  const tier = rollTier(st.kakuhen > 0, rng);
  const k = updateKakuhen(st.kakuhen, tier, rng);
  st.kakuhen = k.remaining;
  st.bestTier = Math.max(st.bestTier, tier);
  const t = TIERS[tier];
  const per: Stats = { nin: 0, tai: 0, gen: 0, chakra: 0, int: 0 };
  for (const key of STAT_KEYS) per[key] = pickWeighted(GROWTH, rng).v + (t?.bonus ?? 0);
  const gains = addStats(st, per, totalMult(st));
  if (tier >= 1) log(st, `${t?.name}！ 全能力+${t?.bonus}`, tier >= 4 ? "rainbow" : tier >= 2 ? "gold" : "good");
  if (k.started) log(st, "確変突入！ 残り5回転", "gold");
  st.event = nextEvent(st, rng);
  return { state: st, result: { tier, gains, kakuhenStart: k.started } };
}

// ---- イベント ----
const AVOID = (reward = 0.3): Choice => ({ label: "回避する", desc: "安全に見送る", success: 100, fail: 0, death: 0, reward });
function std(label: string, desc: string, reward: number, effect?: string): Choice {
  return { label, desc, success: 95, fail: 5, death: 0, reward, ...(effect ? { effect } : {}) };
}
function risky(label: string, desc: string, reward: number, effect?: string): Choice {
  return { label, desc, success: 70, fail: 27, death: 3, reward, ...(effect ? { effect } : {}) };
}

export function rewardScale(st: RunState): number {
  const p = st.path;
  return p === "rogue" ? 1.3 : p === "anbu" ? 1.2 : p === "akatsuki" ? 1.4 : 1;
}

export function masterCandidates(rng: Rng): Master[] {
  const pool = [...MASTERS];
  const out: Master[] = [];
  while (out.length < 3 && pool.length) {
    const m = pickWeighted(pool, rng);
    out.push(m);
    pool.splice(pool.indexOf(m), 1);
  }
  return out;
}

export function canAnbu(st: RunState) {
  return st.stats.int + st.stats.tai >= power(st.stats) * 0.38;
}

function natureHas(st: RunState, ...ns: string[]) {
  return ns.every((n) => st.birth.natures.includes(n));
}

export function kekkeiAptitude(st: RunState): string | null {
  const b = st.birth.bloodline.kekkei;
  if (natureHas(st, "土", "風", "火")) return "jinton";
  if (b) return b;
  if (st.flags.includes("hashiramaCells") && natureHas(st, "土", "水")) return "mokuton";
  if (natureHas(st, "風", "水")) return "hyoton";
  if (natureHas(st, "火", "水")) return "futton";
  if (natureHas(st, "火", "土")) return "yoton";
  if (natureHas(st, "雷", "水")) return "ranton";
  if (natureHas(st, "火", "風")) return "shakuton";
  if (natureHas(st, "風", "土")) return "jiton";
  return null;
}

function bondEvent(st: RunState, rng: Rng): GameEvent | null {
  const free = BOND_CHARS.filter((c) => !st.bonds.includes(c.name));
  const c = free[Math.floor(rng() * free.length)];
  if (!c) return null;
  return {
    id: "bond", title: `絆：${c.name}`, text: `${c.name}と任務を共にすることになった。心を通わせられるか。`,
    choices: [std("真正面からぶつかる", `成功で${c.name}との絆（永続×${c.mult}）`, 0.8, `bond:${c.name}`), AVOID()],
  };
}

function randomEvent(st: RunState, rng: Rng): GameEvent | null {
  const opts: (() => GameEvent | null)[] = [];
  const age = ageAt(st.spin);
  const push = (w: number, f: () => GameEvent | null) => { for (let i = 0; i < w; i++) opts.push(f); };
  push(3, () => ({ id: "train", title: "秘密の修行", text: "山奥で己を鍛える機会を得た。", choices: [std("限界まで鍛える", "能力上昇", 1), risky("禁じられた修行", "大きく上昇", 2.2), AVOID()] }));
  push(3, () => ({ id: "mission", title: "突発任務", text: "国境付近で不審な影。追うか？", choices: [std("追跡する", "能力上昇", 1.1), risky("単独で殲滅", "大きく上昇", 2.4), AVOID()] }));
  push(4, () => bondEvent(st, rng));
  push(2, () => ({ id: "scroll_trial", title: "秘伝の巻物", text: "古い巻物に修行の極意が記されている。", choices: [{label:"解読する",desc:"安全に能力上昇",success:100,fail:0,death:0,reward:0.9}, AVOID()] }));
  push(2, () => ({ id: "rival_trial", title: "ライバルとの競争", text: "同世代の忍が勝負を挑んできた。", choices: [{label:"勝負を受ける",desc:"成功で能力上昇・死亡なし",success:80,fail:20,death:0,reward:1.2}, AVOID()] }));
  if(age >= 13) push(2, () => ({ id: "chakra_trial", title: "チャクラの限界", text: "新たな力を引き出す機会が訪れた。", choices: [{label:"集中する",desc:"成功で能力上昇・死亡なし",success:85,fail:15,death:0,reward:1.5}, AVOID()] }));
  if (st.birth.bloodline.id === "uchiha" && !has(st, "sharingan"))
    push(6, () => ({ id: "emotion", title: "仲間の危機", text: "目の前で仲間が倒れた。瞳の奥が熱い。", important: true, choices: [std("守るために力を求める", "成功で写輪眼開眼", 0.8, "ability:sharingan"), AVOID()] }));
  if (hasExact(st, "mangekyo") && !has(st, "eternal"))
    push(4, () => ({ id: "transplant", title: "光を失う前に", text: "近親者が自らの万華鏡を託すと言う。", important: true, choices: [risky("瞳を受け継ぐ", "成功で永遠の万華鏡", 1, "ability:eternal"), AVOID()] }));
  if (has(st, "mangekyo") && st.flags.includes("ashura") && !has(st, "rinnegan"))
    push(4, () => ({ id: "fusion", title: "インドラとアシュラ", text: "二つの転生者のチャクラが体内で共鳴している。", important: true, choices: [risky("融合させる", "成功で輪廻眼", 1, "ability:rinnegan"), AVOID()] }));
  if (has(st, "byakugan") && !has(st, "tenseigan"))
    push(st.flags.includes("hamura") ? 5 : 2, () => ({ id: "hamura", title: "月の残光", text: st.flags.includes("hamura") ? "ハムラの系譜のチャクラが白眼に流れ込む。" : "ハムラの末裔と名乗る者が現れた。そのチャクラを受け取れば…", important: true, choices: [risky("チャクラを受け入れる", "成功で転生眼", 1, st.flags.includes("hamura") ? "ability:tenseigan" : "hamura"), AVOID()] }));
  if (has(st, "mangekyo") && !has(st, "susanoo5"))
    push(4, () => ({ id: "susanoo", title: "須佐能乎の修練", text: "瞳の力が巨人の姿を形作り始める。", choices: [std("さらに深く", "須佐能乎の段階上昇", 1, "susanoo"), AVOID()] }));
  const k = kekkeiAptitude(st);
  if (k && !has(st, k) && age >= 8)
    push(4, () => ({ id: "kekkei", title: "血の目覚め", text: "二つの性質変化が混ざり合う感覚がある。", important: true, choices: [std("混ぜ合わせる", `成功で${ABILITY_BY_ID[k]?.name}`, 0.8, `ability:${k}`), AVOID()] }));
  if (st.master) push(3, () => masterEvent(st));
  if ((st.path === "sennin" || st.master === "jiraiya" || st.master === "hashirama") && !has(st, "sage"))
    push(4, () => ({ id: "sage", title: "仙人修行", text: "自然エネルギーを取り込む修行。失敗すれば石になる。", important: true, choices: [risky("修行に挑む", "成功で仙術", 1, "ability:sage"), AVOID()] }));
  if (age >= 17 && !st.bijuu)
    push(st.path === "akatsuki" ? 5 : 3, () => ({ id: "bijuu", title: "尾獣との遭遇", text: "暴走した尾獣が現れた。封印の器となるか。", important: true, choices: [risky("自らに封印する", "成功で人柱力（九尾は8%）", 1, "jinchuriki"), AVOID()] }));
  const f = opts[Math.floor(rng() * opts.length)];
  return f ? f() : null;
}

function masterEvent(st: RunState): GameEvent {
  const m = masterOf(st);
  const name = m?.name ?? "師匠";
  let effect: string | undefined;
  let desc = "能力上昇";
  const want = (id: string) => (!has(st, id) ? id : undefined);
  switch (st.master) {
    case "asuma": effect = want("hien"); break;
    case "kurenai": effect = want("genjutsu"); break;
    case "kakashi": effect = want("chidori"); break;
    case "gai": {
      const cur = ABILITY_BY_ID[st.abilities["gates"] ?? ""]?.rank ?? 0;
      if (cur < 8) effect = `gate${cur + 1}`;
      break;
    }
    case "yamato": effect = !st.flags.includes("hashiramaCells") ? "flag:hashiramaCells" : undefined; break;
    case "tsunade": effect = want("medical") ?? (st.stats.chakra > 400 ? want("byakugo") : undefined); break;
    case "orochimaru": effect = want("juin") ?? (!st.flags.includes("hashiramaCells") ? "flag:hashiramaCells" : undefined); break;
    case "jiraiya": effect = want("rasengan"); break;
    case "minato": effect = want("rasengan") ?? want("hiraishin"); break;
    case "madara": effect = has(st, "mangekyo") && !has(st, "susanoo5") ? "susanoo" : undefined; break;
    case "hashirama": effect = !st.flags.includes("ashura") ? "flag:ashura" : !st.flags.includes("hashiramaCells") ? "flag:hashiramaCells" : undefined; break;
    case "rikudo": effect = want("rinnegan") ?? want("rikudosage"); break;
  }
  if (effect) {
    const a = ABILITY_BY_ID[effect];
    desc = a ? `成功で${a.name}` : effect === "susanoo" ? "須佐能乎の段階上昇" : effect === "flag:ashura" ? "アシュラのチャクラ" : "柱間細胞";
  }
  const e = effect && ABILITY_BY_ID[effect] ? `ability:${effect}` : effect;
  return { id: "master", title: `${name}の特訓`, text: `${name}「今日の修行は厳しいぞ」`, important: !!effect, choices: [std("教えを受ける", desc, 1, e), AVOID()] };
}

function fixedEvent(st: RunState, rng: Rng): GameEvent | null {
  const s = st.spin;
  if (s === MASTER_SPIN) {
    const c = masterCandidates(rng);
    return { id: "masterSelect", title: "13歳：師匠選び", text: "三人の忍が君を弟子にしたいと言う。", important: true, choices: c.map((m) => ({ label: m.name, desc: m.desc, success: 100, fail: 0, death: 0, reward: 0.5, effect: `master:${m.id}` })) };
  }
  if (s === PATH_SPIN) {
    return {
      id: "pathSelect", title: "17歳：進路", text: "君はどの道を歩む？", important: true,
      choices: PATHS.filter((p) => p.id !== "anbu" || canAnbu(st)).map((p) => ({ label: p.name, desc: p.desc, success: 100, fail: 0, death: 0, reward: 0.5, effect: `path:${p.id}` })),
    };
  }
  const T: Record<number, [string, string]> = {
    5: ["アカデミー入学", "忍者学校の門をくぐる。最初の実技試験だ。"],
    15: ["卒業試験", "分身の術を披露せよ。"],
    20: ["中忍試験", "死の森を抜け、本戦へ。"],
    25: ["喪失", "大切な人が戦いに散った。心が軋む。"],
    30: ["上忍昇格任務", "Sランク任務の隊長に抜擢された。"],
    35: ["里の危機", "里が襲撃を受けている！"],
    40: ["尾獣争奪", "各国が尾獣を巡って動き出した。"],
    45: ["忍界大戦", "五大国連合と強大な敵との大戦が始まる。"],
  };
  if (s === 50) return finalEvent(st);
  const t = T[s];
  if (!t) return null;
  const choices: Choice[] = [std("全力で挑む", "能力上昇＋レア報酬抽選", 1.5)];
  if (s === 25 && has(st, "sharingan") && !has(st, "mangekyo")) choices.unshift(std("悲しみを瞳に刻む", "成功で万華鏡写輪眼", 1.2, "mangekyo"));
  if (s === 25 && st.birth.bloodline.id === "rikudo" && !has(st, "rinnegan")) choices.unshift(risky("祖の力を呼び起こす", "成功で輪廻眼", 1.2, "ability:rinnegan"));
  if (s === 40 && !st.bijuu && ageAt(s) >= 17) choices.unshift(risky("尾獣を封印する", "成功で人柱力", 1.5, "jinchuriki"));
  if (s === 45 && st.bijuu && st.bijuu !== "10") choices.unshift({ label: "十尾をその身に", desc: "成功で十尾人柱力", success: 25, fail: 70, death: 5, reward: 2, effect: "jubi" });
  if (s === 35 && st.path === "sennin" && !has(st, "sage")) choices.unshift(std("仙人モードで迎え撃つ", "成功で仙術", 1.5, "ability:sage"));
  choices.push(risky("最前線へ", "大きく上昇＋レア報酬抽選", 3), AVOID(0.5));
  return { id: `fixed${s}`, title: `${ageAt(s)}歳：${t[0]}`, text: t[1], choices, important: true };
}

export function selectBoss(p: number): Boss {
  let b = BOSSES[0] as Boss;
  for (const x of BOSSES) if (p >= x.min) b = x;
  return b;
}

export function finalOdds(p: number): { win: number; lose: number; death: number } {
  const b = selectBoss(p);
  const i = BOSSES.indexOf(b);
  const next = BOSSES[i + 1]?.min ?? b.min * 2;
  const prog = Math.min(1, Math.max(0, (p - b.min) / Math.max(1, next - b.min)));
  const win = Math.round((40 + 45 * prog) * 10) / 10;
  const death = Math.round((100 - win) * 0.2 * 10) / 10;
  return { win, lose: Math.round((100 - win - death) * 10) / 10, death };
}

function finalEvent(st: RunState): GameEvent {
  const p = power(st.stats);
  const b = selectBoss(p);
  const o = finalOdds(p);
  st.boss = b.id;
  return { id: "final", title: `30歳：最終決戦 vs ${b.name}`, text: `戦闘力 ${p.toLocaleString()}。運命が選んだ相手は「${b.name}」。`, important: true, choices: [{ label: "挑む", desc: "一度の判定で全てが決まる", success: o.win, fail: o.lose, death: o.death, reward: 0, effect: "final" }] };
}

function nextEvent(st: RunState, rng: Rng): GameEvent | null {
  if (FIXED_SPINS.includes(st.spin) || st.spin === MASTER_SPIN || st.spin === PATH_SPIN) return fixedEvent(st, rng);
  const rate = st.path === "wander" ? 55 : 45;
  if (rng() * 100 < rate) return randomEvent(st, rng);
  return null;
}

export function luck(st: RunState): number {
  return (st.birth.trait.luck ?? 0) + (st.path === "village" ? 5 : 0);
}

/** 表示用の確率（運補正後） */
export function adjusted(st: RunState, c: Choice): { success: number; fail: number; death: number } {
  if (c.effect === "final" || c.success >= 100) return { success: c.success, fail: c.fail, death: c.death };
  const success = Math.min(99, (c.death > 0 ? Math.max(70,c.success) : Math.max(95,c.success)) + luck(st));
  const deathMul = st.path === "akatsuki" || st.path === "rogue" ? 1.5 : 1;
  const death = Math.round(Math.min(100 - success, c.death * deathMul) * 10) / 10;
  return { success, fail: Math.round((100 - success - death) * 10) / 10, death };
}

export function rewardOdds(c: Choice): number[] { return c.label === "回避する" ? [100,0,0,0,0,0] : c.death > 0 ? [40,25,20,11,3.5,.5] : [76,15,6,2.5,.45,.05]; }

export interface ChoiceOutcome {
  result: "success" | "fail" | "death";
  rarity: string;
  gains: Stats | null;
  messages: string[];
  awakened: string[];
}

export function choose(prev: RunState, index: number, rng: Rng): { state: RunState; outcome: ChoiceOutcome } {
  const st = clone(prev);
  const ev = st.event;
  const c = ev?.choices[index];
  st.event = null;
  const out: ChoiceOutcome = { result: "success", rarity: "なし", gains: null, messages: [], awakened: [] };
  if (!ev || !c) return { state: st, outcome: out };
  const a = adjusted(st, c);
  const r = rng() * 100;
  out.result = r < a.success ? "success" : r < a.success + a.fail ? "fail" : "death";
  const beforeAb = { ...st.abilities };
  if (c.effect === "final") {
    st.status = out.result === "success" ? "won" : out.result === "fail" ? "lost" : "dead";
    const bn = BOSSES.find((b) => b.id === st.boss)?.name ?? "";
    log(st, st.status === "won" ? `${bn}に勝利！` : st.status === "lost" ? `${bn}に敗れたが生き延びた` : `${bn}との戦いで散った…`, st.status === "won" ? "rainbow" : "bad");
    out.messages.push(st.status === "won" ? "勝利" : st.status === "lost" ? "敗北（生存）" : "死亡");
    return { state: st, outcome: out };
  }
  if (out.result === "death") {
    st.status = "dead";
    log(st, `${ev.title}で命を落とした…`, "bad");
    out.messages.push("命を落とした");
    return { state: st, outcome: out };
  }
  if (out.result === "fail") {
    log(st, `${ev.title}：失敗（生存）`, "bad");
    out.gains = addStats(st, 3 + st.spin * 0.3, totalMult(st) * rewardScale(st));
    out.messages.push("失敗したが生き延びた");
    return { state: st, outcome: out };
  }
  st.eventsCleared++;
  const base = (20 + st.spin * 2) * c.reward;
  const weights = rewardOdds(c);
  const rar = pickWeighted(REWARD_RARITY.map((r,i)=>({...r,w:weights[i]})), rng);
  out.rarity = rar.id;
  out.gains = addStats(st, base + rar.bonus, totalMult(st) * rewardScale(st));
  if (rar.id !== "なし") log(st, `報酬【${rar.id}】全能力+${rar.bonus}`, rar.id === "R" ? "good" : rar.id === "SR" ? "gold" : "rainbow");
  applyEffect(st, c.effect, rng, out);
  if (!c.effect || c.effect.startsWith("path") || c.effect.startsWith("master")) log(st, `${ev.title}：成功`, "good");
  for (const [f, id] of Object.entries(st.abilities)) if (beforeAb[f] !== id) out.awakened.push(id);
  return { state: st, outcome: out };
}

function applyEffect(st: RunState, effect: string | undefined, rng: Rng, out: ChoiceOutcome) {
  if (!effect) return;
  const [kind, arg] = effect.split(":");
  switch (kind) {
    case "ability":
      if (arg) grant(st, arg);
      break;
    case "mangekyo": {
      grant(st, "mangekyo");
      const t = pickWeighted(MANGEKYO_TECH, rng).id;
      grant(st, t);
      break;
    }
    case "susanoo": {
      const cur = ABILITY_BY_ID[st.abilities["susanoo"] ?? ""]?.rank ?? 0;
      grant(st, `susanoo${Math.min(5, cur + 1)}`);
      break;
    }
    case "flag":
      if (arg && !st.flags.includes(arg)) {
        st.flags.push(arg);
        log(st, arg === "ashura" ? "アシュラのチャクラを宿した" : "柱間細胞を取り込んだ", "gold");
        out.messages.push(arg);
      }
      break;
    case "hamura":
      if (!st.flags.includes("hamura")) st.flags.push("hamura");
      log(st, "ハムラの系譜のチャクラを宿した", "gold");
      break;
    case "bond":
      if (arg && !st.bonds.includes(arg)) {
        st.bonds.push(arg);
        log(st, `${arg}との絆を結んだ！`, "gold");
        out.messages.push(`絆：${arg}`);
      }
      break;
    case "master":
      st.master = arg ?? null;
      log(st, `${MASTERS.find((m) => m.id === arg)?.name}に弟子入りした`, "gold");
      break;
    case "path":
      st.path = (arg as PathId) ?? null;
      log(st, `進路：${PATHS.find((p) => p.id === arg)?.name}`, "gold");
      break;
    case "jinchuriki": {
      const nine = rng() * 100 < 8;
      const b = nine ? BIJUU[8] : BIJUU[Math.floor(rng() * 8)];
      if (b) {
        st.bijuu = b.id;
        log(st, `${b.name}の人柱力となった！`, nine ? "rainbow" : "gold");
        out.messages.push(b.name);
      }
      break;
    }
    case "jubi":
      st.bijuu = "10";
      log(st, "十尾の人柱力となった！！", "rainbow");
      break;
    default:
      if (kind && kind.startsWith("gate")) grant(st, kind);
  }
}

// ---- 称号 ----
export function titleFor(st: RunState): string {
  const p = power(st.stats);
  const rank = p >= 1_000_000 ? "観測者を超えし者" : p >= 300_000 ? "神話の忍" : p >= 100_000 ? "六道級" : p >= 40_000 ? "伝説の忍" : p >= 15_000 ? "影級" : p >= 5_000 ? "上忍級" : p >= 2000 ? "中忍級" : "下忍級";
  const boss = BOSSES.find((b) => b.id === st.boss)?.name;
  if (st.status === "dead") return st.spin >= MAX_SPIN ? `${boss}と相討ちの${rank}` : `志半ばの${rank}（享年${ageAt(st.spin)}）`;
  if (st.status === "won") return `${boss}を討ちし${rank}`;
  return `生き延びた${rank}`;
}