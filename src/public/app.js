'use strict';
const form=document.querySelector('#birth'),status=document.querySelector('#status'),hour=document.querySelector('#hour'),chart=document.querySelector('#chart'),compare=document.querySelector('#compare'),reading=document.querySelector('#reading');
const branches=[...'子丑寅卯辰巳午未申酉戌亥'];
const node=(tag,text)=>{const x=document.createElement(tag);if(text!==undefined)x.textContent=text;return x};
branches.forEach((b,i)=>{const o=node('option',b+'时');o.value=String(i);hour.append(o)});hour.value='5';
const headings={overview:'总览',personality:'性格',love:'感情',career:'事业',wealth:'财富',health:'健康',family:'家庭',children:'子女',friends:'朋友',move:'迁移',home:'田宅',spirit:'福德',parents:'父母'};
const out=(v)=>v===null?'未提供':v.length?v.join('、'):'空宫';
let pending=null,hasRun=false;
const controls=[...form.querySelectorAll("button")];
const setBusy=(busy)=>controls.forEach(b=>{b.disabled=busy});
const readInput=()=>({date:document.querySelector("#date").value,hour:Number(hour.value),gender:document.querySelector("#gender").value});
const inputText=(input)=>"本次输入："+input.date+" · "+branches[input.hour]+"时 · "+(input.gender==="male"?"男":"女");
const resetResults=()=>{for(const section of [chart,compare,reading]){section.hidden=true;section.replaceChildren();}};
function rows(section,head,values){
 const wrapper=node('div');wrapper.className='table-wrap';wrapper.tabIndex=0;wrapper.setAttribute('role','region');wrapper.setAttribute('aria-label','结果表格');const table=node('table'),thead=node('thead'),h=node('tr'),tbody=node('tbody');head.forEach(s=>{const c=node('th',s);c.scope='col';h.append(c)});thead.append(h);table.append(thead,tbody);values.forEach(row=>{const tr=node('tr');row.forEach(v=>tr.append(node('td',v)));tbody.append(tr)});wrapper.append(table);section.append(wrapper);
}
function showChart(d,input){
 chart.replaceChildren(node('h2','观象盘面'),node('p',inputText(input)),node('p','命宫 '+d.chart.ming+' · 身宫 '+d.chart.shen+' · '+d.chart.element));
 rows(chart,['宫位','地支','主星'],d.chart.palaces.map(p=>[p.name,p.branch,p.stars.join('、')||'空宫']));chart.hidden=false;
 const all=d.compare,diff=all.filter(x=>x.status!=='same'),btn=node('button','查看全部项目'),target=node('div');btn.type='button';btn.setAttribute('aria-pressed','false');
 const set=(expanded)=>{btn.setAttribute('aria-pressed',String(expanded));btn.textContent=expanded?'只看不同和不可比':'查看全部项目';target.replaceChildren();const view=expanded?all:diff;if(view.length)rows(target,['项目','观象','独立引擎','结果'],view.map(r=>[r.group+' · '+r.label,out(r.left),out(r.right),{same:'一致',different:'不同',unavailable:'不可比'}[r.status]]));else target.append(node('p','已核对的项目未发现差异。'));};
 let expanded=false;btn.addEventListener('click',()=>set(expanded=!expanded));set(false);
 compare.replaceChildren(node('h2','排盘差异对照'),node('p','一致 '+all.filter(x=>x.status==='same').length+' 项 · 不同 '+all.filter(x=>x.status==='different').length+' 项 · 不可比 '+all.filter(x=>x.status==='unavailable').length+' 项'),node('p','独立引擎采用已换算的农历 '+d.lunarDate+(d.isLeap?'（闰月）':'')+'。口径不同可能导致差异，不代表谁更准。'),btn,target);compare.hidden=false;
}
function showReading(d,input){
 const label=node('label','解读主题 '),select=node('select'),body=node('article');
 for(const key of Object.keys(d.topics)){const o=node('option',headings[key]||key);o.value=key;select.append(o)}
 select.addEventListener('change',()=>{body.textContent=d.topics[select.value]||''});label.append(select);
 reading.replaceChildren(node('h2','GitHub v4.0 原版资料'),node('p',inputText(input)),node('p','这里保留发布版原文，不代表盘面已完全一致。'),label,body);
 const link=node('a','查看原发布与许可');link.href='https://github.com/Renhuai123/ziwei-doushu/releases/tag/v4.0-13d';reading.append(link);select.dispatchEvent(new Event('change'));reading.hidden=false;
}
async function run(kind){
 if(pending||!form.reportValidity())return;
 if(hour.value===''){status.textContent='请选择时辰。';return;}
 const input=readInput(), request=new AbortController();
 pending=request;hasRun=true;
 const section=kind==='chart'?[chart,compare]:[reading];for(const s of section){s.hidden=true;s.replaceChildren();}
 setBusy(true);status.textContent=kind==='chart'?'正在对照两个本地引擎…':'正在读取资料；首次需要下载该年份包…';
 try{
  const r=await fetch('/api/'+kind,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:request.signal});
  const d=await r.json();if(!r.ok)throw Error(d.error||'处理失败。');
  if(pending!==request||JSON.stringify(readInput())!==JSON.stringify(input))return;
  if(kind==='chart')showChart(d,input);else showReading(d,input);
  status.textContent=kind==='chart'?'排盘与对照已完成。':'原版资料已读取。';
 }catch(e){if(pending===request&&e.name!=='AbortError')status.textContent=e.message;}
 finally{if(pending===request){pending=null;setBusy(false);}}
}
form.addEventListener('submit',e=>{e.preventDefault();void run('chart')});
document.querySelector('#dataset').addEventListener('click',()=>void run('dataset'));
function inputChanged(){
 if(!hasRun)return;
 const running=pending;pending=null;running?.abort();
 setBusy(false);resetResults();status.textContent='输入已修改，请按新条件重新运行。';
}
form.addEventListener('input',inputChanged);
form.addEventListener('change',inputChanged);
