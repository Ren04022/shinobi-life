// 端末内の図鑑と個人記録
export interface Records {
  runs: number;
  wins: number;
  deaths: number;
  bestPower: number;
  bestTitle: string;
}
export interface Dex {
  bloodlines: string[];
  abilities: string[];
  bosses: string[];
  bijuu: string[];
  titles: string[];
}
const KEY = "shinobi-if-v03";
export interface Save {
  records: Records;
  dex: Dex;
}
export const emptySave = (): Save => ({
  records: { runs: 0, wins: 0, deaths: 0, bestPower: 0, bestTitle: "" },
  dex: { bloodlines: [], abilities: [], bosses: [], bijuu: [], titles: [] },
});
export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptySave();
    const d = JSON.parse(raw) as Partial<Save>;
    const e = emptySave();
    return { records: { ...e.records, ...d.records }, dex: { ...e.dex, ...d.dex } };
  } catch {
    return emptySave();
  }
}
export function writeSave(s: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* 保存不可の端末では記録しない */
  }
}
const add = (a: string[], v: string | null | undefined) => (v && !a.includes(v) ? [...a, v] : a);
export function recordRun(s: Save, r: { bloodline: string; abilities: string[]; boss: string | null; bijuu: string | null; title: string; power: number; status: string }): Save {
  const dex = { ...s.dex };
  dex.bloodlines = add(dex.bloodlines, r.bloodline);
  for (const a of r.abilities) dex.abilities = add(dex.abilities, a);
  dex.bosses = add(dex.bosses, r.status === "won" ? r.boss : null);
  dex.bijuu = add(dex.bijuu, r.bijuu);
  dex.titles = add(dex.titles, r.title);
  const rec = { ...s.records, runs: s.records.runs + 1 };
  if (r.status === "won") rec.wins++;
  if (r.status === "dead") rec.deaths++;
  if (r.power > rec.bestPower) {
    rec.bestPower = r.power;
    rec.bestTitle = r.title;
  }
  return { records: rec, dex };
}