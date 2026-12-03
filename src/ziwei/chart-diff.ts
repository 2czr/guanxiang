import type { ZiweiChart } from '../ziwei/types';

export const BRANCHES = [...'子丑寅卯辰巳午未申酉戌亥'];
const TRANSFORMS = [...'禄权科忌'];
type ExternalPalace = { branch?: string; name?: string; major_stars?: {name?: string}[] };
type ExternalMark = { type?: string; star?: string; branch?: string };
export type OtherChart = {
  palaces?: ExternalPalace[];
  year_sihua?: ExternalMark[];
  ming_gong?: {branch?: string};
  shen_gong?: {branch?: string};
};
type Value = string[] | null;
export type DiffRow = {group: '定位'|'宫名'|'主星'|'生年四化'; label: string; left: Value; right: Value; status:'same'|'different'|'unavailable'};
const one = (v: unknown): Value => typeof v === 'string' && v.trim() ? [v.trim()] : null;
const sorted = (v: string[]) => [...v].sort();
const palaceNames: Record<string,string> = {'命':'命宫','奴仆':'交友','奴僕':'交友','仆役':'交友','僕役':'交友','事业':'官禄','事業':'官禄','財帛':'财帛','遷移':'迁移','僕役宮':'交友'};
const normalizePalace = (s:string) => {const bare=s==='命宫'||s==='命宮'?'命':s.replace(/[宫宮]$/u,'');return palaceNames[bare]??bare;};
const matchBranch = (v:unknown) => typeof v==='string'&&BRANCHES.includes(v) ? [v] : null;
const mark = (v:unknown) => typeof v==='string' ? v.trim().replace(/^化/u,'').replace(/祿/u,'禄').replace(/權/u,'权') : '';
function row(group: DiffRow['group'], label:string,left:Value,right:Value, norm?:(value:string)=>string): DiffRow {
  const canonical=(v:string[])=>sorted(v.map(s=>norm?norm(s):s));
  return {group,label,left,right,status:left===null||right===null?'unavailable':JSON.stringify(canonical(left))===JSON.stringify(canonical(right))?'same':'different'};
}
export function buildChartDiff(chart:ZiweiChart, other:OtherChart):DiffRow[]{
  const palaces=Array.isArray(other.palaces)?other.palaces:[];
  const rows:DiffRow[]=[
    row('定位','命宫地支',matchBranch(BRANCHES[chart.mingGongBranch]),matchBranch(other.ming_gong?.branch)),
    row('定位','身宫地支',matchBranch(BRANCHES[chart.shenGongBranch]),matchBranch(other.shen_gong?.branch)),
  ];
  for(const [index, branch] of BRANCHES.entries()){
    const own=chart.palaces.filter(p=>p.branch===index);
    const ext=palaces.filter(p=>p?.branch===branch);
    const a=own.length===1?own[0]:null,b=ext.length===1?ext[0]:null;
    rows.push(row('宫名',branch+'位',one(a?.name),one(b?.name),normalizePalace));
    const left=a?.stars.filter(s=>s.type==='major').map(s=>s.name);
    const right=Array.isArray(b?.major_stars)?b.major_stars.map(s=>s?.name):null;
    rows.push(row('主星',branch+'位',left?.every(s=>one(s)!==null)?left:null,right?.every((s):s is string=>one(s)!==null)?right:null));
  }
  for(const t of TRANSFORMS){
    const own=chart.palaces.flatMap(p=>p.stars.filter(s=>mark(s.siHua)===t).map(s=>one(s.name)&&BRANCHES[p.branch]?s.name+' · '+BRANCHES[p.branch]:null));
    const theirs=Array.isArray(other.year_sihua)?other.year_sihua.filter(s=>mark(s?.type)===t).map(s=>one(s.star)&&matchBranch(s.branch)?s.star+' · '+s.branch:null):[];
    const complete=(v:(string|null)[]):Value=>v.length&&v.every((s):s is string=>s!==null)?v:null;
    rows.push(row('生年四化','化'+t,complete(own),complete(theirs)));
  }
  return rows;
}
