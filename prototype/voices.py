from pathlib import Path
import subprocess,json,base64,sys
ROOT=Path(__file__).resolve().parents[1]
env={}
for line in (ROOT/'.env.local').read_text().splitlines():
 if '=' in line and not line.lstrip().startswith('#'):
  k,v=line.split('=',1);env[k.strip()]=v.strip().strip('\"\'')
def request(path,body=None):
 config='header = "xi-api-key: '+env['ELEVENLABS_API_KEY']+'"\n'
 args=['curl','--silent','--show-error','--max-time','90','--config','-','https://api.elevenlabs.io/v1/'+path]
 if body is not None:
  args+=['-H','Content-Type: application/json','--data',json.dumps(body)]
 r=subprocess.run(args,input=config,text=True,capture_output=True)
 if r.returncode:raise RuntimeError(r.stderr)
 return json.loads(r.stdout)
if __name__=='__main__':
 sub=request('user/subscription')
 print('Subscription:',json.dumps({k:sub.get(k) for k in ['tier','character_count','character_limit','detail']}))
 for gender in ['MALE','FEMALE']:
  d=request('voices/'+env['ELEVENLABS_'+gender+'_VOICE_ID'])
  print(gender,json.dumps({k:d.get(k) for k in ['name','category','labels','sharing','detail']}))
