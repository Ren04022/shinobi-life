// ゲームの抽選テーブルと定義。確率は百分率。
export type Rng = () => number;
export type StatKey = "nin" | "tai" | "gen" | "chakra" | "int";
export type Stats = Record<StatKey, number>;
export const STAT_KEYS: StatKey[] = ["nin", "tai", "gen", "chakra", "int"];
export const STAT_LABEL: Record<StatKey, string> = {
  nin: "忍術",
  tai: "体術",
  gen: "幻術",
  chakra: "チャクラ",
  int: "知力",
};

export interface Weighted {
  w: number;
}

export function pickWeighted<T extends Weighted>(items: readonly T[], rng: Rng): T {
  const total = items.reduce((s, i) => s + i.w, 0);
  let r = rng() * total;
  for (const it of items) {
    r -= it.w;
    if (r < 0) return it;
  }
  const last = items[items.length - 1];
  if (!last) throw new Error("empty table");
  return last;
}

export interface Bloodline extends Weighted {
  id: string;
  name: string;
  mult: number;
  bias: Partial<Stats>;
  desc: string;
  startAbility?: string;
  ashura?: boolean;
  indra?: boolean;
  hamura?: boolean;
  kekkei?: string;
  nature?: string;
}

export const BLOODLINES: Bloodline[] = [
  { id: "general", name: "一般", w: 57, mult: 1, bias: {}, desc: "名もなき家に生まれた。だが可能性は無限だ。" },
  { id: "nara", name: "奈良一族", w: 5, mult: 1.06, bias: { int: 1.5, gen: 1.1 }, desc: "影を操る頭脳派の一族。" },
  { id: "akimichi", name: "秋道一族", w: 5, mult: 1.06, bias: { tai: 1.4, chakra: 1.2 }, desc: "倍化の術を受け継ぐ。" },
  { id: "yamanaka", name: "山中一族", w: 5, mult: 1.06, bias: { gen: 1.5, int: 1.1 }, desc: "心を操る秘伝の一族。" },
  { id: "inuzuka", name: "犬塚一族", w: 5, mult: 1.05, bias: { tai: 1.5 }, desc: "忍犬と共に戦う。" },
  { id: "aburame", name: "油女一族", w: 5, mult: 1.06, bias: { chakra: 1.3, int: 1.2 }, desc: "蟲を宿す寡黙な一族。" },
  { id: "hyuga", name: "日向一族", w: 4, mult: 1.1, bias: { tai: 1.4, chakra: 1.1 }, desc: "白眼を宿す木ノ葉の名門。", startAbility: "byakugan" },
  { id: "hozuki", name: "鬼灯一族", w: 3, mult: 1.08, bias: { nin: 1.3 }, desc: "身体を水に変える。", startAbility: "suika", nature: "水" },
  { id: "sarutobi", name: "猿飛一族", w: 4, mult: 1.08, bias: { nin: 1.3, int: 1.2 }, desc: "火の意志を継ぐ一族。", nature: "火" },
  { id: "yuki", name: "雪一族", w: 2.7, mult: 1.1, bias: { nin: 1.3, chakra: 1.1 }, desc: "氷遁の血を引く。", kekkei: "hyoton" },
  { id: "uchiha", name: "うちは一族", w: 1.5, mult: 1.2, bias: { nin: 1.3, gen: 1.3 }, desc: "写輪眼を宿す呪われし血。", indra: true, nature: "火" },
  { id: "uzumaki", name: "うずまき一族", w: 1.5, mult: 1.2, bias: { chakra: 1.6 }, desc: "強靭な生命力と封印術。", ashura: true },
  { id: "kaguya", name: "かぐや一族", w: 0.8, mult: 1.15, bias: { tai: 1.6 }, desc: "骨を操る戦闘民族。", startAbility: "shikotsu" },
  { id: "senju", name: "千手一族", w: 0.3, mult: 1.25, bias: { chakra: 1.4, nin: 1.2 }, desc: "木遁の祖を生んだ一族。", ashura: true, kekkei: "mokuton" },
  { id: "rikudo", name: "六道の末裔", w: 0.19, mult: 1.5, bias: { chakra: 1.5, nin: 1.3, gen: 1.3 }, desc: "忍の祖の血を濃く継ぐ。", ashura: true, indra: true },
  { id: "otsutsuki", name: "大筒木", w: 0.01, mult: 2, bias: { chakra: 2, nin: 1.5 }, desc: "天より来た者の血。", hamura: true, ashura: true, indra: true },
];

export interface Talent extends Weighted {
  id: string;
  name: string;
  mult: number;
}
export const TALENTS: Talent[] = [
  { id: "ochikobore", name: "落ちこぼれ", w: 15, mult: 0.7 },
  { id: "bonjin", name: "凡人", w: 45, mult: 1 },
  { id: "shusai", name: "秀才", w: 25, mult: 1.2 },
  { id: "tensai", name: "天才", w: 12, mult: 1.5 },
  { id: "shindo", name: "神童", w: 2.9, mult: 2 },
  { id: "singularity", name: "時代の特異点", w: 0.1, mult: 3 },
];

export const NATURES = ["火", "風", "水", "雷", "土"] as const;
export const NATURE_COUNT: (Weighted & { n: number })[] = [
  { n: 1, w: 70 },
  { n: 2, w: 23 },
  { n: 3, w: 6 },
  { n: 4, w: 0.9 },
  { n: 5, w: 0.1 },
];

export interface Simple extends Weighted {
  id: string;
  name: string;
  desc: string;
  mult?: number;
  luck?: number;
}
export const ORIGINS: Simple[] = [
  { id: "konoha", name: "木ノ葉隠れ", w: 30, desc: "火の国の大里。" },
  { id: "suna", name: "砂隠れ", w: 15, desc: "風の国の砂漠の里。" },
  { id: "kiri", name: "霧隠れ", w: 15, desc: "血霧と呼ばれた水の国の里。" },
  { id: "kumo", name: "雲隠れ", w: 15, desc: "雷の国の武闘派の里。" },
  { id: "iwa", name: "岩隠れ", w: 15, desc: "土の国の頑固な里。" },
  { id: "ame", name: "雨隠れ", w: 5, desc: "雨の止まない小国。" },
  { id: "oto", name: "音隠れ", w: 4, desc: "怪しげな研究の里。", mult: 1.05 },
  { id: "uzushio", name: "渦潮隠れ跡", w: 1, desc: "滅びた里の生き残り。", mult: 1.1 },
];
export const FAMILIES: Simple[] = [
  { id: "commoner", name: "平民の家", w: 45, desc: "忍とは無縁の温かい家。" },
  { id: "shinobi", name: "忍の家", w: 30, desc: "親も忍。基礎は叩き込まれた。", mult: 1.05 },
  { id: "orphan", name: "孤児", w: 15, desc: "独りで生き抜く強さ。", mult: 1.08 },
  { id: "noble", name: "名家", w: 9, desc: "最高の教育環境。", mult: 1.1 },
  { id: "kage", name: "影の家系", w: 1, desc: "歴代の影を出した家。", mult: 1.25 },
];
export const TRAITS: Simple[] = [
  { id: "doryoku", name: "努力家", w: 25, desc: "成長が少し伸びる。", mult: 1.1 },
  { id: "reisei", name: "冷静沈着", w: 20, desc: "イベント成功率+3%。", luck: 3 },
  { id: "gekijo", name: "激情家", w: 18, desc: "感情で力が跳ね上がる。", mult: 1.05 },
  { id: "tennen", name: "天然", w: 17, desc: "なぜか何とかなる。", luck: 2 },
  { id: "kyoun", name: "強運", w: 12, desc: "イベント成功率+6%。", luck: 6 },
  { id: "konjo", name: "ど根性", w: 7, desc: "成長+15%、成功率+2%。", mult: 1.15, luck: 2 },
  { id: "shukumei", name: "宿命の子", w: 1, desc: "運命に選ばれし者。", mult: 1.3, luck: 5 },
];

// 各能力の1回転ごとの成長量
export const GROWTH: (Weighted & { v: number })[] = [
  { v: 0, w: 10 },
  { v: 2, w: 25 },
  { v: 5, w: 30 },
  { v: 15, w: 20 },
  { v: 30, w: 10 },
  { v: 50, w: 4 },
  { v: 100, w: 1 },
];

export interface Tier {
  id: number;
  name: string;
  bonus: number;
  normal: number;
  kakuhen: number;
  entry: number; // 確変突入率
}
export const TIERS: Tier[] = [
  { id: 0, name: "通常", bonus: 0, normal: 90, kakuhen: 40, entry: 0 },
  { id: 1, name: "大成功", bonus: 30, normal: 8, kakuhen: 30, entry: 0 },
  { id: 2, name: "大当たり", bonus: 50, normal: 1.8, kakuhen: 28, entry: 20 },
  { id: 3, name: "超覚醒", bonus: 150, normal: 0.18, kakuhen: 1.98, entry: 50 },
  { id: 4, name: "極限", bonus: 500, normal: 0.019, kakuhen: 0.019, entry: 100 },
  { id: 5, name: "神域", bonus: 2000, normal: 0.001, kakuhen: 0.001, entry: 100 },
];

export const REWARD_RARITY: (Weighted & { id: string; bonus: number })[] = [
  { id: "なし", w: 85, bonus: 0 },
  { id: "R", w: 10, bonus: 40 },
  { id: "SR", w: 4, bonus: 120 },
  { id: "SSR", w: 0.9, bonus: 400 },
  { id: "UR", w: 0.099, bonus: 1500 },
  { id: "EX", w: 0.001, bonus: 6000 },
];

export interface Ability {
  id: string;
  name: string;
  family: string;
  rank: number;
  mult: number;
  hint: string;
}
const A = (id: string, name: string, family: string, rank: number, mult: number, hint: string): Ability => ({ id, name, family, rank, mult, hint });
export const ABILITIES: Ability[] = [
  A("byakugan", "白眼", "eye", 1, 1.25, "日向の血に宿る"),
  A("sharingan", "写輪眼", "eye", 2, 1.3, "うちはの血と強い感情"),
  A("mangekyo", "万華鏡写輪眼", "eye", 3, 1.7, "写輪眼と精神的衝撃"),
  A("eternal", "永遠の万華鏡写輪眼", "eye", 4, 2.2, "近親者の万華鏡を移植"),
  A("tenseigan", "転生眼", "eye", 5, 2.6, "白眼とハムラの系譜のチャクラ"),
  A("rinnegan", "輪廻眼", "eye", 6, 2.8, "インドラとアシュラの融合、または六道の授与"),
  A("amaterasu", "天照", "mstech", 1, 1.3, "万華鏡に宿る黒炎"),
  A("tsukuyomi", "月読", "mstech", 2, 1.35, "万華鏡に宿る幻術"),
  A("kagutsuchi", "天照・加具土命", "mstech", 3, 1.45, "黒炎を操る万華鏡"),
  A("kamui", "神威", "mstech", 4, 1.7, "時空を司る万華鏡"),
  A("kotoamatsukami", "別天神", "mstech", 5, 2, "最強の幻術を宿す万華鏡"),
  A("susanoo1", "須佐能乎・肋骨", "susanoo", 1, 1.2, "万華鏡の先にある巨人"),
  A("susanoo2", "須佐能乎・骨格", "susanoo", 2, 1.35, "須佐能乎の修練"),
  A("susanoo3", "須佐能乎・人型", "susanoo", 3, 1.5, "須佐能乎の修練"),
  A("susanoo4", "須佐能乎・鎧武者", "susanoo", 4, 1.7, "須佐能乎の修練"),
  A("susanoo5", "完成体須佐能乎", "susanoo", 5, 2, "須佐能乎の極み"),
  A("hyoton", "氷遁", "kekkei", 1, 1.3, "雪の血、または風と水"),
  A("futton", "沸遁", "kekkei", 1, 1.25, "火と水の適性"),
  A("yoton", "溶遁", "kekkei", 1, 1.25, "火と土の適性"),
  A("ranton", "嵐遁", "kekkei", 1, 1.25, "雷と水の適性"),
  A("shakuton", "灼遁", "kekkei", 1, 1.25, "火と風の適性"),
  A("jiton", "磁遁", "kekkei", 1, 1.25, "風と土の適性"),
  A("mokuton", "木遁", "kekkei", 2, 1.5, "千手の血、または柱間の力と土水"),
  A("jinton", "塵遁", "kekkei", 3, 1.7, "土・風・火の三重適性"),
  A("sage", "仙術", "sage", 1, 1.6, "仙人の修行"),
  A("rikudosage", "六道仙術", "sage", 2, 2.4, "六道仙人の授与"),
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) =>
    A(`gate${n}`, `八門遁甲・${["開門", "休門", "生門", "傷門", "杜門", "景門", "驚門", "死門"][n - 1] ?? ""}`, "gates", n, n === 8 ? 2.2 : 1 + n * 0.1, "ガイの教え"),
  ),
  A("byakugo", "百豪の術", "byakugo", 1, 1.5, "綱手の教えと膨大なチャクラ"),
  A("medical", "医療忍術", "medical", 1, 1.15, "医療の道"),
  A("hiraishin", "飛雷神の術", "hiraishin", 1, 1.5, "ミナトの教え"),
  A("rasengan", "螺旋丸", "rasengan", 1, 1.25, "自来也かミナトの教え"),
  A("chidori", "雷切", "raikiri", 1, 1.3, "カカシの教え"),
  A("genjutsu", "幻術・樹縛殺", "genjutsu", 1, 1.2, "紅の教え"),
  A("hien", "飛燕", "hien", 1, 1.15, "アスマの教え"),
  A("juin", "天の呪印", "juin", 1, 1.35, "大蛇丸の誘い"),
  A("shikotsu", "屍骨脈", "shikotsu", 1, 1.3, "かぐやの血"),
  A("suika", "水化の術", "suika", 1, 1.15, "鬼灯の血"),
];
export const ABILITY_BY_ID: Record<string, Ability> = Object.fromEntries(ABILITIES.map((a) => [a.id, a]));
export const MANGEKYO_TECH: (Weighted & { id: string })[] = [
  { id: "amaterasu", w: 40 },
  { id: "tsukuyomi", w: 30 },
  { id: "kagutsuchi", w: 20 },
  { id: "kamui", w: 9 },
  { id: "kotoamatsukami", w: 1 },
];

export interface Master extends Weighted {
  id: string;
  name: string;
  desc: string;
  bias: Partial<Stats>;
}
export const MASTERS: Master[] = [
  { id: "jonin", name: "一般上忍", w: 30, desc: "堅実な基礎を教える。", bias: { tai: 1.1, nin: 1.1 } },
  { id: "asuma", name: "アスマ", w: 10, desc: "チャクラ刀の飛燕。", bias: { tai: 1.2, int: 1.1 } },
  { id: "kurenai", name: "紅", w: 10, desc: "幻術の名手。", bias: { gen: 1.4 } },
  { id: "kakashi", name: "カカシ", w: 9, desc: "千の術を持つ男。", bias: { nin: 1.3, int: 1.2 } },
  { id: "gai", name: "ガイ", w: 9, desc: "八門遁甲と青春。", bias: { tai: 1.6 } },
  { id: "yamato", name: "ヤマト", w: 7, desc: "木遁の継承者。", bias: { nin: 1.2, chakra: 1.1 } },
  { id: "tsunade", name: "綱手", w: 6, desc: "医療と百豪。", bias: { chakra: 1.3, tai: 1.2 } },
  { id: "orochimaru", name: "大蛇丸", w: 5, desc: "禁術と呪印。", bias: { nin: 1.4 } },
  { id: "jiraiya", name: "自来也", w: 5, desc: "仙術と螺旋丸。", bias: { nin: 1.3, chakra: 1.2 } },
  { id: "minato", name: "ミナト", w: 4, desc: "飛雷神の閃光。", bias: { nin: 1.3, tai: 1.2 } },
  { id: "madara", name: "マダラ", w: 2, desc: "伝説の修羅。", bias: { nin: 1.4, gen: 1.3, tai: 1.3 } },
  { id: "hashirama", name: "柱間", w: 2, desc: "忍の神。", bias: { chakra: 1.5, nin: 1.3 } },
  { id: "rikudo", name: "六道仙人", w: 1, desc: "忍宗の開祖。", bias: { chakra: 1.6, nin: 1.4, gen: 1.4 } },
];

export const BOND_CHARS: { name: string; mult: number }[] = [
  { name: "ナルト", mult: 1.15 }, { name: "サスケ", mult: 1.15 }, { name: "サクラ", mult: 1.08 },
  { name: "シカマル", mult: 1.08 }, { name: "ヒナタ", mult: 1.07 }, { name: "ネジ", mult: 1.07 },
  { name: "リー", mult: 1.07 }, { name: "我愛羅", mult: 1.1 }, { name: "テマリ", mult: 1.06 },
  { name: "キラービー", mult: 1.1 }, { name: "白", mult: 1.06 }, { name: "イタチ", mult: 1.12 },
  { name: "長門", mult: 1.12 }, { name: "小南", mult: 1.06 }, { name: "シスイ", mult: 1.1 },
  { name: "扉間", mult: 1.1 }, { name: "ヒルゼン", mult: 1.08 }, { name: "オビト", mult: 1.1 },
];

export const BIJUU = [
  { id: "1", name: "一尾・守鶴", mult: 1.3 }, { id: "2", name: "二尾・又旅", mult: 1.35 },
  { id: "3", name: "三尾・磯撫", mult: 1.4 }, { id: "4", name: "四尾・孫悟空", mult: 1.45 },
  { id: "5", name: "五尾・穆王", mult: 1.5 }, { id: "6", name: "六尾・犀犬", mult: 1.55 },
  { id: "7", name: "七尾・重明", mult: 1.6 }, { id: "8", name: "八尾・牛鬼", mult: 1.8 },
  { id: "9", name: "九尾・九喇嘛", mult: 2.2 }, { id: "10", name: "十尾", mult: 3.5 },
];

export interface Boss {
  id: string;
  name: string;
  min: number;
}
export const BOSSES: Boss[] = [
  { id: "chunin", name: "中忍", min: 0 },
  { id: "jonin", name: "上忍", min: 2500 },
  { id: "zabuza", name: "再不斬", min: 5000 },
  { id: "hidan", name: "飛段", min: 8000 },
  { id: "kakuzu", name: "角都", min: 12000 },
  { id: "deidara", name: "デイダラ", min: 17000 },
  { id: "itachi", name: "イタチ", min: 25000 },
  { id: "pain", name: "ペイン", min: 38000 },
  { id: "obito", name: "オビト", min: 55000 },
  { id: "edomadara", name: "穢土転生マダラ", min: 80000 },
  { id: "rikudomadara", name: "六道マダラ", min: 120000 },
  { id: "kaguya", name: "大筒木カグヤ", min: 200000 },
  { id: "momoshiki", name: "融合モモシキ", min: 350000 },
  { id: "isshiki", name: "大筒木イッシキ", min: 550000 },
  { id: "hidden", name: "？？？・終焉の観測者", min: 1000000 },
];

export const PATHS = [
  { id: "village", name: "里に仕える", desc: "安定した道。成功率+5%。" },
  { id: "wander", name: "放浪の旅", desc: "出会いが増える。追加イベント率25%。" },
  { id: "rogue", name: "抜け忍", desc: "報酬1.3倍、危険も増す。" },
  { id: "anbu", name: "暗部", desc: "条件: 知力と体術が高い。報酬1.2倍。" },
  { id: "sennin", name: "仙人の道", desc: "仙術修行の機会が訪れる。" },
  { id: "akatsuki", name: "暁", desc: "尾獣と強敵。報酬1.4倍、死亡率増。" },
] as const;
export type PathId = (typeof PATHS)[number]["id"];