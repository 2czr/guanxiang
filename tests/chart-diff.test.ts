import assert from 'node:assert/strict';
import type {ZiweiChart} from '../src/ziwei/types';
import {BRANCHES,buildChartDiff,type OtherChart} from '../src/ziwei/chart-diff';
const chart={mingGongBranch:0,shenGongBranch:1,palaces:BRANCHES.map((_,branch)=>({branch,name:branch===0?'命宫':branch===1?'交友':'宫'+branch,stars:branch===0?[{name:'天机',type:'major',siHua:'禄'},{name:'紫微',type:'major',siHua:'权'},{name:'文曲',type:'minor',siHua:'科'},{name:'廉贞',type:'major',siHua:'忌'}]:[]}))} as ZiweiChart;
const other:OtherChart={ming_gong:{branch:'子'},shen_gong:{branch:'丑'},palaces:BRANCHES.map((branch,i)=>({branch,name:i===0?'命宮':i===1?'僕役':('宫'+i),major_stars:i===0?[{name:'廉贞'},{name:'紫微'},{name:'天机'}]:[]})),year_sihua:[['化禄','天机'],['化权','紫微'],['化科','文曲'],['化忌','廉贞']].map(([type,star])=>({type,star,branch:'子'}))};
let rows=buildChartDiff(chart,other);
assert.equal(rows.length,30);
assert.equal(rows.filter(r=>r.status==='same').length,30);
const changed=structuredClone(other);changed.palaces![0].major_stars!.pop();changed.year_sihua![3].branch='丑';changed.shen_gong!.branch='寅';
rows=buildChartDiff(chart,changed);
assert.deepEqual(rows.filter(r=>r.status==='different').map(v=>v.group+v.label),['定位身宫地支','主星子位','生年四化化忌']);
const missing=structuredClone(other);missing.palaces!.splice(1,1);missing.year_sihua!.splice(1,1);
rows=buildChartDiff(chart,missing);
assert.deepEqual(rows.filter(r=>r.status==='unavailable').map(v=>v.group+v.label),['宫名丑位','主星丑位','生年四化化权']);
const dup=structuredClone(other);dup.palaces!.push(dup.palaces![0]);assert.equal(buildChartDiff(chart,dup).filter(v=>v.status==='unavailable').length,2);
console.log('chart-diff: 30 fields; equal, different, missing and duplicate cases passed');

