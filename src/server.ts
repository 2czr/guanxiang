import {createServer,type IncomingMessage} from 'node:http';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {generateChart} from './ziwei/algorithm';
import {BRANCHES,buildChartDiff,type OtherChart} from './ziwei/chart-diff';
import type {BirthInfo} from './ziwei/types';

const root=fileURLToPath(new URL('../',import.meta.url));
const HOST='127.0.0.1',PORT=Number(process.env.PORT||3177);
const publicFiles:Record<string,[string,string]>={'/':['index.html','text/html'],'/app.js':['app.js','application/javascript'],'/style.css':['style.css','text/css']};
const python=process.env.GUANXIANG_PYTHON||(process.platform==='win32'?'python':'python3');
function parseBirth(raw:unknown):BirthInfo {
  const v=raw as Record<string,unknown>|null;
  if(!v||typeof v.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v.date))throw Error('请填写有效公历日期。');
  const [year,month,day]=v.date.split('-').map(Number), d=new Date(Date.UTC(year,month-1,day));
  if(year<1950||year>2026||d.getUTCFullYear()!==year||d.getUTCMonth()!==month-1||d.getUTCDate()!==day)throw Error('此版本支持 1950–2026 年的有效公历日期。');
  if(typeof v.hour!=='number'||!Number.isInteger(v.hour)||v.hour<0||v.hour>11)throw Error('请选择已知的出生时辰。');
  if(v.gender!=='male'&&v.gender!=='female')throw Error('请选择排盘所用性别。');
  return {year,month,day,hour:v.hour,gender:v.gender};
}
async function readBody(req:IncomingMessage):Promise<unknown>{
  let total=0;const chunks:Buffer[]=[];
  for await(const part of req){const b=Buffer.from(part);total+=b.length;if(total>4096)throw Error('请求太长。');chunks.push(b);}
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw Error('输入格式有误。')}
}
function runPython(file:string,input:unknown):Promise<any>{
  return new Promise((resolveResult,reject)=>{
    const p=spawn(python,[resolve(root,file)],{cwd:root,windowsHide:true,env:{...process.env,PYTHONUTF8:'1',PYTHONIOENCODING:'utf-8',ZIWEI_CONFIG_DIR:resolve(root,'.local')},stdio:['pipe','pipe','pipe']});
    let out='',buf=0;const timer=setTimeout(()=>{p.kill();reject(Error('计算或下载超时，请稍后重试。'))},80000);
    p.stdin.on('error',()=>{});p.stderr.resume();
    p.stdout.setEncoding('utf8');p.stdout.on('data',s=>{buf+=Buffer.byteLength(s);if(buf>2_000_000){p.kill();reject(Error('结果超出大小限制。'));}else out+=s;});
    p.on('error',()=>{clearTimeout(timer);reject(Error('无法启动 Python，请按 README 安装运行依赖。'));});
    p.on('close',code=>{clearTimeout(timer);try{const data=JSON.parse(out);if(code!==0||data?.error)throw Error(typeof data?.error==='string'?data.error:'计算失败。');resolveResult(data);}catch(e){reject(e instanceof SyntaxError?Error('计算未完成，请检查 Python 依赖与网络。'):e);}});
    p.stdin.end(JSON.stringify(input));
  });
}
function publicChart(chart:ReturnType<typeof generateChart>){
  return {ming:BRANCHES[chart.mingGongBranch],shen:BRANCHES[chart.shenGongBranch],element:chart.wuxingJuName,palaces:chart.palaces.map(p=>({branch:BRANCHES[p.branch],name:p.name,stars:p.stars.filter(x=>x.type==='major').map(x=>x.name)}))};
}
const server=createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  const write=(status:number,data:unknown)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
  try{
    if(req.headers.host!==HOST+':'+PORT){write(400,{error:'仅限本机地址。'});return;}
    const path=new URL(req.url||'/', 'http://localhost').pathname;
    if(req.method==='GET'&&Object.hasOwn(publicFiles,path)){const [file,type]=publicFiles[path];res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});res.end(await readFile(resolve(root,'src/public',file)));return;}
    if(req.method!=='POST'||!['/api/chart','/api/dataset'].includes(path)){write(404,{error:'未找到。'});return;}
    if(req.headers.origin&&req.headers.origin!=='http://'+HOST+':'+PORT||!req.headers['content-type']?.startsWith('application/json')){write(403,{error:'只接受本机页面请求。'});return;}
    const body=await readBody(req), birth=parseBirth(body);
    if(path==='/api/dataset'){
      const reading=await runPython('python/dataset_v4.py',birth);
      write(200,{topics:reading.row.c,cache:reading.cache,contentVersion:reading.contentVersion});return;
    }
    const chart=generateChart(birth),l=chart.lunarInfo;
    const date=[l.lunarYear,String(Math.abs(l.lunarMonth)).padStart(2,'0'),String(l.lunarDay).padStart(2,'0')].join('-');
    const payload={calendar_type:'lunar',birth_time:date+'T'+String(birth.hour*2).padStart(2,'0')+':00',gender:birth.gender==='male'?'男':'女',is_leap_month:l.isLeapMonth,true_solar_time:false,location:{timezone:'Asia/Shanghai',longitude:120},late_zi_rule:'same_day',leap_month_rule:'current'};
    const other=await runPython('python/compare.py',payload);
    if(!other?.chart)throw Error('对照引擎未返回盘面。');
    write(200,{chart:publicChart(chart),compare:buildChartDiff(chart,other.chart as OtherChart),lunarDate:date,isLeap:l.isLeapMonth});
  }catch(e){if(!res.headersSent)write(400,{error:e instanceof Error?e.message:'无法处理本次请求。'});else res.end();}
});
server.listen(PORT,HOST,()=>console.log('观象 · 紫微核心版： http://'+HOST+':'+PORT));
