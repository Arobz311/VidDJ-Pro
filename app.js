// VidDJ Pro v38 — Essentia auto analysis, dual beat waveforms, beat-aligned Smart Fader
const audio={ctx:null,master:null,decks:{A:null,B:null}};
let essentiaInstance=null,essentiaPromise=null;
const channel={A:1,B:1};let crossfader=50,masterLevel=.8,lastCrossfader=50,raf=0;
const $=id=>document.getElementById(id);
const fmt=s=>{if(!Number.isFinite(s)||s<0)return '--:--';s=Math.floor(s);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')};
function status(d,msg){$('state'+d).textContent=msg}
function ensureAudio(){if(!audio.ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw new Error('Web Audio API tidak didukung browser ini.');audio.ctx=new AC();audio.master=audio.ctx.createGain();audio.master.gain.value=masterLevel;audio.master.connect(audio.ctx.destination);}if(audio.ctx.state==='suspended')audio.ctx.resume();}
async function ensureEssentia(){
 if(essentiaInstance)return essentiaInstance;
 if(!essentiaPromise)essentiaPromise=(async()=>{
  if(!window.EssentiaWASM||!window.Essentia)throw new Error('Essentia.js belum termuat. Periksa koneksi internet.');
  const wasm=await window.EssentiaWASM();essentiaInstance=new window.Essentia(wasm);return essentiaInstance;
 })();
 return essentiaPromise;
}
function makeDeck(d){
 const ctx=audio.ctx,input=ctx.createGain(),low=ctx.createBiquadFilter(),mid=ctx.createBiquadFilter(),high=ctx.createBiquadFilter(),gain=ctx.createGain();
 low.type='lowshelf';low.frequency.value=180;mid.type='peaking';mid.frequency.value=1000;mid.Q.value=.8;high.type='highshelf';high.frequency.value=5000;
 input.connect(low);low.connect(mid);mid.connect(high);high.connect(gain);gain.connect(audio.master);
 return {input,low,mid,high,gain,buffer:null,source:null,bpm:null,key:'—',scale:'',camelot:'—',beats:[],beatOffset:0,confidence:0,playing:false,startedAt:0,offset:0,rate:1,tempoAdjust:1,title:'',duration:0,wavePeaks:[]};
}
const getDeck=d=>audio.decks[d];
function currentTime(t){if(!t)return 0;return t.playing&&audio.ctx?Math.min(t.duration,Math.max(0,t.offset+(audio.ctx.currentTime-t.startedAt)*t.rate)):Math.min(t.duration,Math.max(0,t.offset));}
function stopSource(t){if(t.source){try{t.source.onended=null;t.source.stop()}catch(e){}try{t.source.disconnect()}catch(e){}t.source=null;}t.playing=false;}
function setDeckGain(d){const t=getDeck(d);if(!t)return;const x=crossfader/100,pan=d==='A'?Math.cos(x*Math.PI/2):Math.sin(x*Math.PI/2);t.gain.gain.setTargetAtTime(channel[d]*pan,audio.ctx.currentTime,.015);$('volValue'+d).textContent=Math.round(channel[d]*100)+'%';$('meter'+d).style.width=Math.round(channel[d]*pan*masterLevel*100)+'%';}
function applyMix(){if(!audio.ctx)return;audio.master.gain.setTargetAtTime(masterLevel,audio.ctx.currentTime,.015);['A','B'].forEach(setDeckGain);$('crossValue').textContent=crossfader===50?'CENTER':crossfader<50?'A '+(100-crossfader)+'%':'B '+crossfader+'%';$('masterValue').textContent=Math.round(masterLevel*100)+'%';const el=$('crossfader');el.style.setProperty('--active-start',Math.min(crossfader,50)+'%');el.style.setProperty('--active-end',Math.max(crossfader,50)+'%');}
function toCamelot(key,scale){
 const major={C:'8B',G:'9B',D:'10B',A:'11B',E:'12B',B:'1B','F#':'2B','C#':'3B','G#':'4B','D#':'5B','A#':'6B',F:'7B'};
 const minor={A:'8A',E:'9A',B:'10A','F#':'11A','C#':'12A','G#':'1A','D#':'2A','A#':'3A',F:'4A',C:'5A',G:'6A',D:'7A'};
 return (scale||'').toLowerCase().includes('minor')?minor[key]||'—':major[key]||'—';
}
function monoForAnalysis(buffer){
 const left=buffer.getChannelData(0);if(buffer.numberOfChannels===1)return left;
 const right=buffer.getChannelData(1),mono=new Float32Array(left.length);
 for(let i=0;i<left.length;i++)mono[i]=(left[i]+right[i])*.5;
 return mono;
}
async function analyzeTrack(buffer,d){
 status(d,'ANALYZING BPM · KEY · BEATS');$('analysis'+d).textContent='ANALYZING…';
 const es=await ensureEssentia(),signal=monoForAnalysis(buffer),vec=es.arrayToVector(signal);
 let rhythm=null,tonal=null;
 try{
  rhythm=es.RhythmExtractor2013(vec,208,'multifeature',40);
  tonal=es.TonalExtractor(vec,4096,2048,440);
  const bpm=Number(rhythm.bpm)||null;
  let ticks=[];try{ticks=Array.from(es.vectorToArray(rhythm.ticks)||[]).filter(Number.isFinite);}catch(e){}
  const key=String(tonal.key_key||'—'),scale=String(tonal.key_scale||'');
  const confidence=Number(rhythm.confidence)||0;
  // RhythmExtractor can choose half/double-time. Keep its result but expose confidence for manual correction.
  const usableTicks=ticks.filter((v,i)=>v>=0&&(i===0||v>ticks[i-1]));
  const t=getDeck(d);t.bpm=bpm;t.key=key;t.scale=scale;t.camelot=toCamelot(key,scale);t.beats=usableTicks;t.beatOffset=usableTicks[0]??0;t.confidence=confidence;
  $('analysis'+d).textContent=(bpm?bpm.toFixed(1)+' BPM':'BPM —')+' · '+(key!=='—'?key+' '+scale:'KEY —')+' · '+t.camelot;
  $('bpm'+d).textContent=bpm?bpm.toFixed(1):'—';$('key'+d).textContent=key!=='—'?key+' '+scale:'—';$('camelot'+d).textContent=t.camelot;
  $('confidence'+d).textContent=confidence?('Beat confidence '+confidence.toFixed(2)):'Beat confidence —';
  drawWaveform(d);return {bpm,key,scale,ticks:usableTicks,confidence};
 }finally{
  try{if(rhythm?.ticks?.delete)rhythm.ticks.delete();}catch(e){}
  try{vec.delete();}catch(e){}
 }
}
function makeWavePeaks(buffer,bins=1800){
 const data=buffer.getChannelData(0),step=Math.max(1,Math.floor(data.length/bins)),peaks=new Float32Array(bins);
 for(let b=0;b<bins;b++){let max=0,start=b*step,end=Math.min(data.length,start+step);for(let i=start;i<end;i+=4){const v=Math.abs(data[i]);if(v>max)max=v;}peaks[b]=max;}
 return peaks;
}
async function loadFile(d,file){
 if(!file)return;
 try{
  ensureAudio();status(d,'LOADING');$('title'+d).textContent='Decoding audio…';
  const bytes=await file.arrayBuffer(),buffer=await audio.ctx.decodeAudioData(bytes);
  if(!audio.decks[d])audio.decks[d]=makeDeck(d);
  const t=getDeck(d);stopSource(t);t.buffer=buffer;t.offset=0;t.duration=buffer.duration;t.rate=1;t.tempoAdjust=1;t.title=file.name;t.wavePeaks=makeWavePeaks(buffer);
  $('title'+d).textContent=file.name;$('empty'+d).classList.add('hidden');
  ['play','pause','stop','bendDown','bendUp','tempo'].forEach(x=>$(x+d).disabled=false);
  drawWaveform(d);updateTime(d);
  await analyzeTrack(buffer,d);
  status(d,t.bpm&&t.beats.length?'READY · ANALYZED':'READY · PARTIAL ANALYSIS');
  updateDeckMeta(d);applyMix();
 }catch(err){console.error(err);status(d,'ANALYSIS ERROR');$('analysis'+d).textContent='ANALYSIS FAILED';alert('Analisis gagal: '+(err.message||'Periksa format file dan koneksi internet.'));}
}
function updateDeckMeta(d){const t=getDeck(d);if(!t)return;$('bpm'+d).textContent=t.bpm?t.bpm.toFixed(1):'—';$('key'+d).textContent=t.key!=='—'?t.key+' '+t.scale:'—';$('camelot'+d).textContent=t.camelot||'—';}
function updateTime(d){const t=getDeck(d);if(!t)return;const now=currentTime(t);$('elapsed'+d).textContent=fmt(now);$('remaining'+d).textContent='-'+fmt(Math.max(0,t.duration-now));}
function startDeck(d,when=audio.ctx.currentTime+.03,offset=null,rate=null){
 const t=getDeck(d);if(!t?.buffer)return;ensureAudio();stopSource(t);
 const src=audio.ctx.createBufferSource();src.buffer=t.buffer;src.playbackRate.value=rate||t.rate||1;src.connect(t.input);
 const startOffset=offset===null?t.offset:offset;t.source=src;t.offset=startOffset;t.rate=src.playbackRate.value;t.startedAt=when;t.playing=true;
 src.onended=()=>{if(t.source===src){t.playing=false;t.offset=t.duration;t.source=null;status(d,'ENDED');}};
 src.start(when,startOffset);status(d,'PLAYING');
}
function play(d){const t=getDeck(d);if(!t?.buffer)return;ensureAudio();startDeck(d);}
function pause(d){const t=getDeck(d);if(!t?.playing)return;t.offset=currentTime(t);stopSource(t);status(d,'PAUSED');}
function stop(d){const t=getDeck(d);if(!t)return;stopSource(t);t.offset=0;status(d,'READY');updateTime(d);}
function setEQ(d,band,value){const t=getDeck(d);if(!t)return;const db=(Number(value)-50)*.24;const node=band==='low'?t.low:band==='mid'?t.mid:t.high;node.gain.setTargetAtTime(db,audio.ctx.currentTime,.012);$(band+d+'Value').textContent=(db>0?'+':'')+db.toFixed(1)+' dB';}
function pitchBend(d,dir){const t=getDeck(d);if(!t?.playing)return;const next=Math.max(.85,Math.min(1.15,t.source.playbackRate.value*(dir>0?1.015:1/1.015)));t.source.playbackRate.setTargetAtTime(next,audio.ctx.currentTime,.02);$('bend'+(dir>0?'Up':'Down')+d).classList.add('active');}
function releaseBend(d){const t=getDeck(d);if(t?.playing)t.source.playbackRate.setTargetAtTime(t.rate,audio.ctx.currentTime,.08);['bendDown','bendUp'].forEach(x=>$(x+d).classList.remove('active'));}
function setTempo(d,value){const t=getDeck(d);if(!t)return;const adjust=1+Number(value)/100;t.tempoAdjust=adjust;if(t.playing){t.rate=(t.bpm&&t.syncTargetBpm?t.syncTargetBpm/t.bpm:1)*adjust;t.source.playbackRate.setTargetAtTime(t.rate,audio.ctx.currentTime,.06);} $('tempoValue'+d).textContent=(value>0?'+':'')+Number(value).toFixed(1)+'%';}
function nearestBeat(t,now){const beats=t.beats;if(!beats?.length||!t.bpm)return null;const beatSec=60/t.bpm;const index=Math.max(0,Math.ceil((now-(beats[0]||0))/beatSec));return (beats[0]||0)+index*beatSec;}
function syncStart(source,target){
 const a=getDeck(source),b=getDeck(target);if(!a?.playing||!b?.buffer||!a.bpm||!b.bpm||!a.beats.length||!b.beats.length){status(target,'SYNC NEEDS BPM + BEAT GRID');return false;}
 const sourceNow=currentTime(a),sourceNext=nearestBeat(a,sourceNow);if(sourceNext===null)return false;
 // choose the first target beat marker; both decks begin on the same scheduled audio-clock instant
 const delay=Math.max(.025,(sourceNext-sourceNow)/Math.max(.01,a.source.playbackRate.value));
 const when=audio.ctx.currentTime+delay;
 const targetBeat=b.beats[0];
 const matched=a.bpm/b.bpm;
 // constrain extreme half/double-time errors; allow practical DJ tempo range
 if(matched<.75||matched>1.333){status(target,'BPM GAP TOO LARGE');return false;}
 const rate=matched*(b.tempoAdjust||1);
 b.syncTargetBpm=a.bpm;
 startDeck(target,when,targetBeat,rate);
 status(target,'SMART SYNC · '+a.bpm.toFixed(1)+' BPM');
 return true;
}
function moveCrossfader(next){
 const direction=next>lastCrossfader?1:next<lastCrossfader?-1:0;
 if(direction){const source=direction>0?'A':'B',target=direction>0?'B':'A',t=getDeck(target),s=getDeck(source);
  if(t?.buffer&&!t.playing){if(s?.playing){if(!syncStart(source,target))startDeck(target);}else startDeck(target);}
 }
 crossfader=next;lastCrossfader=next;applyMix();
}
function drawWaveform(d){
 const t=getDeck(d);if(!t?.wavePeaks)return;const canvas=$('wave'+d),ctx=canvas.getContext('2d'),w=canvas.width=canvas.clientWidth*devicePixelRatio,h=canvas.height=canvas.clientHeight*devicePixelRatio;
 ctx.clearRect(0,0,w,h);ctx.fillStyle='#0a1019';ctx.fillRect(0,0,w,h);
 const mid=h/2,peaks=t.wavePeaks,step=w/peaks.length;
 ctx.fillStyle=d==='A'?'#ff9a3d':'#49b9df';
 for(let i=0;i<peaks.length;i++){const amp=Math.max(1,peaks[i]*mid*.92),x=i*step;ctx.fillRect(x,mid-amp,Math.max(1,step*.8),amp*2);}
 if(t.beats?.length&&t.duration){ctx.strokeStyle='rgba(255,255,255,.23)';ctx.lineWidth=devicePixelRatio;for(let i=0;i<t.beats.length;i++){const x=t.beats[i]/t.duration*w;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();}}
 const now=currentTime(t),x=now/Math.max(1,t.duration)*w;ctx.strokeStyle='#fff';ctx.lineWidth=2*devicePixelRatio;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke();
}
function drawAll(){['A','B'].forEach(d=>{updateTime(d);drawWaveform(d);});raf=requestAnimationFrame(drawAll);}
['A','B'].forEach(d=>{
 $('file'+d).addEventListener('change',e=>loadFile(d,e.target.files?.[0]));
 $('play'+d).addEventListener('click',()=>play(d));$('pause'+d).addEventListener('click',()=>pause(d));$('stop'+d).addEventListener('click',()=>stop(d));
 $('channel'+d).addEventListener('input',e=>{channel[d]=Number(e.target.value)/100;if(audio.ctx)applyMix();else $('volValue'+d).textContent=e.target.value+'%';});
 ['low','mid','high'].forEach(band=>$ (band+d).addEventListener('input',e=>setEQ(d,band,e.target.value)));
 [[ $('bendDown'+d),-1],[ $('bendUp'+d),1]].forEach(([btn,dir])=>{btn.addEventListener('pointerdown',e=>{e.preventDefault();btn.setPointerCapture?.(e.pointerId);pitchBend(d,dir);});['pointerup','pointercancel','lostpointercapture'].forEach(ev=>btn.addEventListener(ev,()=>releaseBend(d)));});
 $('tempo'+d).addEventListener('input',e=>setTempo(d,e.target.value));
});
$('crossfader').addEventListener('input',e=>moveCrossfader(Number(e.target.value)));
$('master').addEventListener('input',e=>{masterLevel=Number(e.target.value)/100;if(audio.ctx)applyMix();$('masterValue').textContent=e.target.value+'%';});
$('searchForm').addEventListener('submit',e=>{e.preventDefault();const q=$('searchQuery').value.trim();if(q)window.open('https://www.youtube.com/results?search_query='+encodeURIComponent(q),'_blank','noopener');});
$('crossfader').value=50;$('master').value=80;$('masterValue').textContent='80%';$('crossValue').textContent='CENTER';
window.addEventListener('resize',()=>['A','B'].forEach(drawWaveform));
if(!raf)drawAll();
