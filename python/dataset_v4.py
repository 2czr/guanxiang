"""Verified official per-year zstd, bounded streaming lookup; never writes expanded JSONL."""
from pathlib import Path
import sys,os,json,hashlib,datetime,urllib.request,io,gzip,time
sys.path.insert(0,os.environ.get('DIVINATION_PYTHON_LIBS',''))
ROOT=Path(__file__).resolve().parent
MANIFEST_BYTES=(ROOT/'dataset-v4/MANIFEST.json').read_bytes()
if hashlib.sha256(MANIFEST_BYTES).hexdigest()!='770c64da335edfe01f9ca6a7536cc083e416a1b481782c662b6b1dcebf4fa866':
 raise ValueError('原版数据清单校验失败')
MANIFEST=json.loads(MANIFEST_BYTES)
BASE='https://github.com/Renhuai123/ziwei-doushu/releases/download/v4.0-13d/'
SOURCE='https://github.com/Renhuai123/ziwei-doushu/releases/tag/v4.0-13d'

def cache_root():
 return Path(os.environ.get('ZIWEI_CONFIG_DIR',str(ROOT.parents[1]/'.local')))/'dataset-v4-cache'

def prune(folder,pattern,keep,protected):
 files=sorted(folder.glob(pattern),key=lambda f:f.stat().st_mtime,reverse=True)
 for f in files[keep:]:
  if f!=protected:f.unlink(missing_ok=True)

def lookup(d):
 import zstandard
 y,m,day,h=(int(d[k]) for k in ['year','month','day','hour']);g=d['gender']
 datetime.date(y,m,day)
 if not 1950<=y<=2026:raise ValueError('原版 v4.0 仅覆盖 1950–2026 年，此生辰不在数据集范围内')
 if not 0<=h<=11 or g not in ['male','female']:raise ValueError('时辰或性别无效')
 key=f'{y:04}-{m:02}-{day:02}-{h}-{g}'
 item=next(x for x in MANIFEST['files'] if x['year']==y)
 root=cache_root();root.mkdir(parents=True,exist_ok=True)
 recdir=root/'records';recdir.mkdir(exist_ok=True)
 recfile=recdir/(key+'.json.gz')
 if recfile.exists():
  try:
   with gzip.open(recfile,'rt',encoding='utf8') as f:cached=json.load(f)
   if cached['row']['k']==key and cached['sha256']==item['sha256']:
    os.utime(recfile,None);return {**cached,'cache':'record','downloadBytes':0}
  except (OSError,ValueError,KeyError):pass
 filename=f'year-{y}.jsonl.zst';archive=root/filename
 downloaded=0
 if not archive.exists() or hashlib.sha256(archive.read_bytes()).hexdigest()!=item['sha256']:
  # A birth record, question, name or API key is never transmitted to GitHub. Only the year file is requested.
  req=urllib.request.Request(BASE+filename,headers={'User-Agent':'Guanxiang/1.8 official-open-dataset-reader'})
  tmp=root/(filename+'.'+str(os.getpid())+'.tmp')
  try:
   with urllib.request.urlopen(req,timeout=25) as response,tmp.open('wb') as out:
    digest=hashlib.sha256()
    while True:
     chunk=response.read(65536)
     if not chunk:break
     downloaded+=len(chunk)
     if downloaded>item['zstBytes']+1024:raise ValueError('年份下载大小与官方清单不符')
     digest.update(chunk);out.write(chunk)
   if downloaded!=item['zstBytes'] or digest.hexdigest()!=item['sha256']:raise ValueError('年份数据 SHA-256 校验失败，未读取未验证内容')
   os.replace(tmp,archive)
  finally:tmp.unlink(missing_ok=True)
 os.utime(archive,None)
 found=None;scanned=0;started=time.monotonic()
 # Validate the actual frame window before decoding; the C extension uses a byte limit.
 frame=zstandard.get_frame_parameters(archive.read_bytes()[:18])
 if frame.window_size>2**27:raise ValueError('压缩窗口超过官方 128 MiB 上限')
 # Search raw UTF-8 bytes for the target key; decode JSON only for candidate rows.
 needle=key.encode("ascii")
 with archive.open("rb") as source:
  with zstandard.ZstdDecompressor(max_window_size=2**27).stream_reader(source) as stream:
   tail=b""
   while True:
    chunk=stream.read(1<<20)
    scanned+=len(chunk)
    if scanned>item["rawBytes"]+4096:raise ValueError("解压数据超过官方声明上限")
    if time.monotonic()-started>50:raise ValueError("年份数据检索超时，可稍后重试；不会写入完整解压文件")
    data=tail+chunk
    if chunk:
     end=data.rfind(b"\n")+1
     if not end:
      tail=data
      continue
     tail=data[end:]
    else:
     end=len(data)
    pos=data.find(needle,0,end)
    while pos>=0:
     lo=data.rfind(b"\n",0,pos)+1
     hi=data.find(b"\n",pos,end)
     if hi<0:hi=end
     row=json.loads(data[lo:hi])
     if row.get("k")==key:
      found=row
      break
     pos=data.find(needle,hi+1,end)
    if found is not None or not chunk:break
 if not found:raise ValueError('官方年份文件未找到该盘，未使用相似生辰替代')
 if (found.get('y'),found.get('m'),found.get('d'),found.get('h'),found.get('g'))!=(y,m,day,h,g):raise ValueError('原始记录键与生辰不一致')
 if set(found.get('c',{}))!=set(MANIFEST['topics']):raise ValueError('原版解读主题不完整')
 result={'row':found,'sha256':item['sha256'],'source':SOURCE,'contentVersion':MANIFEST['contentVersion'],'yearCompressedBytes':item['zstBytes'],'cache':'year' if not downloaded else 'download','downloadBytes':downloaded,'scanMs':round((time.monotonic()-started)*1000),'scannedBytes':scanned}
 tmp=recfile.with_name(recfile.name+'.'+str(os.getpid())+'.tmp')
 try:
  with gzip.open(tmp,'wt',encoding='utf8',compresslevel=6) as out:json.dump(result,out,ensure_ascii=False)
  os.replace(tmp,recfile)
 finally:tmp.unlink(missing_ok=True)
 prune(root,'year-*.jsonl.zst',3,archive);prune(recdir,'*.json.gz',64,recfile)
 return result

if __name__=='__main__':
 sys.stdout.reconfigure(encoding='utf8');sys.stdin.reconfigure(encoding='utf8')
 try:print(json.dumps(lookup(json.load(sys.stdin)),ensure_ascii=False))
 except Exception as e:
  print(json.dumps({'error':str(e)},ensure_ascii=False));sys.exit(1)
