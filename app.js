// VidDJ Pro v37 — local-file Web Audio engine
const audio = {ctx:null, master:null, decks:{A:null,B:null}};
const channel={A:1,B:1},bend={A:1,B:1};
let crossfader=50,masterLevel=.8,lastCrossfader=50;
const $=id=>document.getElementById(id);
const fmt=s=>{if(!Number.isFinite(s)||s<0)return '--:--';s=Math.floor(s);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
function status(d,msg){$('state'+d).textContent=msg}
function ensureAudio(){
 if(!audio.ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw new Error('Browser ini tidak mendukung Web Audio API.');audio.ctx=new AC();audio.master=audio.ctx.createGain();audio.master.gain.value=masterLevel;audio.master.connect(audio.ctx.destination);}
 if(audio.ctx.state==='suspended')audio.ctx.resume();
}
function makeDeck(d){
 const ctx=audio.ctx,input=ctx.createGain(),low=ctx.createBiquadFilter(),mid=ctx.createBiquadFilter(),high=ctx.createBiquadFilter(),gain=ctx.createGain();
 low.type='lowshelf';low.frequency.value=180;low.gain.value=0;
 mid.type='peaking';mid.frequency.value=1000;mid.Q.value=.8;mid.gain.value=0;
 high.type='highshelf';high.frequency.value=5000;high.gain.value=0;
 input.connect(low);low.connect(mid);mid.connect(high);high.connect(gain);gain.connect(audio.master);
 return {input,low,mid,high,gain,buffer:null,source:null,bpm:null,beatOffset:0,playing:false,startedAt:0,offset:0,rate:1,title:'',duration:0};
}
function getDeck(d){return audio.decks[d]}
function currentTime(t){
 if(!t)return 0;
 if(t.playing&&audio.ctx)return Math.min(t.duration,Math.max(0,t.offset+(audio.ctx.currentTime-t.startedAt)*t.rate));
 return Math.min(t.duration,Math.max(0,t.offset));
}
function stopSource(t){if(t.source){try{t.source.onended=null;t.source.stop()}catch(e){}try{t.source.disconnect()}catch(e){}t.source=null;}t.playing=false}
function setDeckGain(d){
 const t=getDeck(d);if(!t)return;
 const x=crossfader/100,pan=d==='A'?Math.cos(x*Math.PI/2):Math.sin(x*Math.PI/2);
 t.gain.gain.setTargetAtTime(channel[d]*pan,audio.ctx.currentTime,.015);
 $('volValue'+d).textContent=Math.round(channel[d]*100)+'%';
 $('meter'+d).style.width=Math.round(channel[d]*pan*masterLevel*100)+'%';
}
function applyMix(){
 if(!audio.ctx)return;
 audio.master.gain.setTargetAtTime(masterLevel,audio.ctx.currentTime,.015);
 ['A','B'].forEach(setDeckGain);
 $('crossValue').textContent=crossfader===50?'CENTER':crossfader<50?'A '+(100-crossfader)+'%':'B '+crossfader+'%';
 $('masterValue').textContent=Math.round(masterLevel*100)+'%';
 const el=$('crossfader');el.style.setProperty('--active-start',Math.min(crossfader,50)+'%');el.style.setProperty('--active-end',Math.max(crossfader,50)+'%');
}
function analyzeBpm(buffer){
 const data=buffer.getChannelData(0),sr=buffer.sampleRate,step=Math.max(1,Math.floor(sr*.01)),env=[];
 let prev=0;
 for(let i=0;i<data.length&&env.length<9000;i+=step){
  let sum=0,n=Math.min(step,data.length-i);for(let j=0;j<n;j+=4){const v=data[i+j];sum+=v*v;}
  const rms=Math.sqrt(sum/Math.max(1,Math.ceil(n/4)));env.push(Math.max(0,rms-prev));prev=rms;
 }
 const mean=env.reduce((a,b)=>a+b,0)/env.length;for(let i=0;i<env.length;i++)env[i]=Math.max(0,env[i]-mean);
 let best={score:-Infinity,lag:0};
 for(let lag=33;lag<=86;lag++){
  let score=0;for(let i=lag;i<env.length;i++)score+=env[i]*env[i-lag];
  if(score>best.score)best={score,lag};
 }
 if(!best.lag||best.score<=0)return {bpm:null,offset:0};
 const period=best.lag/100;let phaseBest=0,phaseScore=-Infinity;
 for(let phase=0;phase<best.lag;phase++){
  let score=0;for(let i=phase;i<env.length;i+=best.lag)score+=env[i];
  if(score>phaseScore){phaseScore=score;phaseBest=phase;}
 }
 return {bpm:60/period,offset:phaseBest/100};
}
async function loadFile(d,file){
 if(!file)return;
 if(!/\.(mp3|wav|flac|m4a|aac|ogg|opus|aiff?)$/i.test(file.name)){alert('Format file tidak dikenali. Coba MP3, WAV, FLAC, M4A, AAC, OGG atau AIFF.');return;}
 try{
  ensureAudio();status(d,'LOADING');$('title'+d).textContent='Decoding audio…';
  const bytes=await file.arrayBuffer(),buffer=await audio.ctx.decodeAudioData(bytes);
  const analysis=analyzeBpm(buffer);
  if(!audio.decks[d])audio.decks[d]=makeDeck(d);
  const t=getDeck(d);stopSource(t);t.buffer=buffer;t.bpm=analysis.bpm;t.beatOffset=analysis.offset;t.offset=0;t.duration=buffer.duration;t.rate=1;t.title=file.name;
  $('title'+d).textContent=file.name;$('empty'+d).classList.add('hidden');
  ['play','pause','stop','bendDown','bendUp'].forEach(x=>$(x+d).disabled=false);
  status(d,analysis.bpm?'READY · BEAT FOUND':'READY · NO BEAT GRID');
  applyMix();updateTime(d);
 }catch(err){console.error(err);status(d,'LOAD ERROR');alert('Tidak bisa membaca file audio ini. Coba file MP3 atau WAV.');}
}
function updateTime(d){
 const t=getDeck(d);if(!t)return;
 const now=currentTime(t);$('elapsed'+d).textContent=fmt(now);$('remaining'+d).textContent='-'+fmt(Math.max(0,t.duration-now));
}
function startDeck(d,when=audio.ctx.currentTime+.02,offset=null,rate=null){
 const t=getDeck(d);if(!t?.buffer)return;
 ensureAudio();stopSource(t);
 const src=audio.ctx.createBufferSource();src.buffer=t.buffer;src.playbackRate.value=rate||t.rate||1;src.connect(t.input);
 const startOffset=offset===null?t.offset:offset;
 t.source=src;t.offset=startOffset;t.rate=src.playbackRate.value;t.startedAt=when;t.playing=true;
 src.onended=()=>{if(t.source===src){t.playing=false;t.offset=t.duration;t.source=null;status(d,'ENDED');}};
 src.start(when,startOffset);
 status(d,'PLAYING');
}
function play(d){const t=getDeck(d);if(!t?.buffer)return;ensureAudio();startDeck(d);}
function pause(d){const t=getDeck(d);if(!t?.playing)return;t.offset=currentTime(t);stopSource(t);status(d,'PAUSED');}
function stop(d){const t=getDeck(d);if(!t)return;stopSource(t);t.offset=0;status(d,'READY');updateTime(d);}
function setEQ(d,band,value){
 const t=getDeck(d);if(!t)return;
 const db=(Number(value)-50)*.24;
 const node=band==='low'?t.low:band==='mid'?t.mid:t.high;
 node.gain.setTargetAtTime(db,audio.ctx.currentTime,.012);
 $(band+d+'Value').textContent=(db>0?'+':'')+db.toFixed(1)+' dB';
}
function pitchBend(d,dir){
 const t=getDeck(d);if(!t?.playing)return;
 const next=Math.max(.85,Math.min(1.15,t.rate*(dir>0?1.03:1/1.03)));
 t.source.playbackRate.setTargetAtTime(next,audio.ctx.currentTime,.025);
 $('bend'+(dir>0?'Up':'Down')+d).classList.add('active');
}
function releaseBend(d){
 const t=getDeck(d);if(t?.playing)t.source.playbackRate.setTargetAtTime(t.rate,audio.ctx.currentTime,.06);
 ['bendDown','bendUp'].forEach(x=>$(x+d).classList.remove('active'));
}
function syncStart(source,target){
 const a=getDeck(source),b=getDeck(target);if(!b?.buffer)return;
 ensureAudio();
 if(a?.playing&&a.bpm&&b.bpm){
  // Match target tempo to the playing deck; this MVP changes pitch with tempo.
  const matched=Math.max(.75,Math.min(1.33,a.bpm/b.bpm));
  const beatA=60/a.bpm,beatB=60/b.bpm;
  const now=currentTime(a),nextBeat=a.beatOffset+Math.ceil((now-a.beatOffset)/beatA)*beatA;
  const delay=Math.max(.04,(nextBeat-now)/a.rate);
  const when=audio.ctx.currentTime+delay;
  const targetBeat=b.beatOffset;
  const targetOffset=targetBeat+Math.max(0,(nextBeat-now))*matched;
  const offset=((targetOffset%b.duration)+b.duration)%b.duration;
  startDeck(target,when,offset,matched);status(target,'SYNCED · TEMPO MATCH');
 }else{
  startDeck(target);status(target,'PLAYING · MANUAL START');
 }
}
function moveCrossfader(next){
 const direction=next>lastCrossfader?1:next<lastCrossfader?-1:0;
 if(direction){
  const source=direction>0?'A':'B',target=direction>0?'B':'A';
  const t=getDeck(target),s=getDeck(source);
  if(t?.buffer&&!t.playing){
   if(s?.playing)syncStart(source,target);
   else play(target);
  }
 }
 crossfader=next;lastCrossfader=next;applyMix();
}
['A','B'].forEach(d=>{
 $('file'+d).addEventListener('change',e=>loadFile(d,e.target.files?.[0]));
 $('play'+d).addEventListener('click',()=>play(d));$('pause'+d).addEventListener('click',()=>pause(d));$('stop'+d).addEventListener('click',()=>stop(d));
 $('channel'+d).addEventListener('input',e=>{channel[d]=Number(e.target.value)/100;if(audio.ctx)applyMix();else $('volValue'+d).textContent=e.target.value+'%';});
 ['low','mid','high'].forEach(b=>$(b+d).addEventListener('input',e=>setEQ(d,b,e.target.value)));
 [[ $('bendDown'+d),-1],[ $('bendUp'+d),1]].forEach(([btn,dir])=>{
  btn.addEventListener('pointerdown',e=>{e.preventDefault();btn.setPointerCapture?.(e.pointerId);pitchBend(d,dir);});
  ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>btn.addEventListener(ev,()=>releaseBend(d)));
 });
});
$('crossfader').addEventListener('input',e=>moveCrossfader(Number(e.target.value)));
$('master').addEventListener('input',e=>{masterLevel=Number(e.target.value)/100;if(audio.ctx)applyMix();$('masterValue').textContent=e.target.value+'%';});
$('searchForm').addEventListener('submit',e=>{e.preventDefault();const q=$('searchQuery').value.trim();if(q)window.open('https://www.youtube.com/results?search_query='+encodeURIComponent(q),'_blank','noopener');});
function updateAll(){['A','B'].forEach(updateTime)}
setInterval(updateAll,250);
$('crossfader').value=50;$('master').value=80;
$('masterValue').textContent='80%';$('crossValue').textContent='CENTER';
