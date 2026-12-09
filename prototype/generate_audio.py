from voices import ROOT,env,request
import json,base64,sys,math

def valid_alignment(data):
 try:
  a=data.get("normalized_alignment") or data["alignment"]
  chars=a["characters"]; starts=a["character_start_times_seconds"]; ends=a["character_end_times_seconds"]
  return (bool(chars) and all(isinstance(c,str) for c in chars)
   and len(chars)==len(starts)==len(ends)
   and all(type(t) in (int,float) and math.isfinite(t) for t in starts+ends)
   and all(0 <= start <= end for start,end in zip(starts,ends))
   and all(x<=y for x,y in zip(starts,starts[1:]))
   and all(x<=y for x,y in zip(ends,ends[1:])) and ends[-1]>0)
 except (KeyError,TypeError,AttributeError):
  return False

def cached_pair_valid(target,alignment):
 try:
  return target.is_file() and target.stat().st_size>0 and valid_alignment(json.loads(alignment.read_text()))
 except (OSError,ValueError):
  return False

script="Where does a puddle go after the rain? The water doesn't disappear. Its molecules are always moving. Some escape from the surface and become water vapour in the air. That's evaporation. As more molecules leave, the puddle shrinks. The water is still here. It's just changed form."
out=ROOT/'prototype/output'
out.mkdir(parents=True,exist_ok=True)
if '--defaults' in sys.argv:
 env['ELEVENLABS_MALE_VOICE_ID']='JBFqnCBsd6RMkjVDRZzb'
 env['ELEVENLABS_FEMALE_VOICE_ID']='Xb7hH8MSUJpSbSDYk0k2'
 (out/'voice-selection.json').write_text(json.dumps({'male':{'name':'George','accent':'British','voice_id':env['ELEVENLABS_MALE_VOICE_ID']},'female':{'name':'Alice','accent':'British','voice_id':env['ELEVENLABS_FEMALE_VOICE_ID']},'reason':'Configured library voices require a paid API plan. Defaults used for this prototype only.'},indent=2))
(out/'script.txt').write_text(script+'\n')
failed=False
for gender in ['MALE','FEMALE']:
 target=out/(gender.lower()+'.mp3')
 alignment=out/(gender.lower()+'-alignment.json')
 if cached_pair_valid(target,alignment):
  print(gender,'already generated');continue
 try:
  result=request('text-to-speech/'+env['ELEVENLABS_'+gender+'_VOICE_ID']+'/with-timestamps',{'text':script,'model_id':env['ELEVENLABS_MODEL'],'voice_settings':{'stability':0.5,'similarity_boost':0.75}})
  if not isinstance(result,dict) or not result.get('audio_base64') or not valid_alignment(result):
   raise ValueError('Synthesis did not return audio and usable alignment')
  audio=base64.b64decode(result.pop('audio_base64'),validate=True)
  if not audio:
   raise ValueError('Synthesis returned empty audio')
  # Remove the old alignment first so an interrupted write cannot leave a reusable pair.
  alignment.unlink(missing_ok=True)
  target.write_bytes(audio)
  alignment.write_text(json.dumps(result,indent=2))
  print(gender,'generated',target.stat().st_size,'bytes')
 except Exception as error:
  failed=True
  print(gender,'generation failed:',type(error).__name__,file=sys.stderr)
sys.exit(1 if failed else 0)
