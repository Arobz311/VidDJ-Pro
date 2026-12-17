const players={A:null,B:null};
const pitchBendState={A:{base:1,active:false},B:{base:1,active:false}};
let matchData={A:null,B:null},captureContext=null,matchBusy=false;
function estimateBeat(samples,sampleRate){
 const step=0.02,windowSize=Math.max(1,Math.floor(sampleRate*step)),env=[];
 for(let i=0;i<samples.length;i+=windowSize){
  let sum=0,n=0;for(let j=i;j<Math.min(samples.length,i+windowSize);j++){sum+=samples[j]*samples[j];n++;}
  env.push(Math.sqrt(sum/Math.max(1,n)));
 }
 if(env.length<100)throw new Error('Audio terlalu pendek untuk analisis.');
 const mean=env.reduce((a,b)=>a+b,0)/env.length;
 const onset=env.map((v,i)=>Math.max(0,v-(env[i-1]||v)-mean*0.08));
 let best={score:-Infinity,lag:0};
 const minLag=Math.floor(60/180/step),maxLag=Math.ceil(60/65/step);
 for(let lag=minLag;lag<=maxLag;lag++){
  let score=0;for(let i=lag;i<onset.length;i++)score+=onset[i]*onset[i-lag];
  if(score>best.score)best={score,lag};
 }
 if(!best.lag||best.score<=0)throw new Error('Beat tidak terdeteksi. Coba lagu dengan kick yang lebih jelas.');
 let bpm=60/(best.lag*step);if(bpm<70)bpm*=2;if(bpm>160)bpm/=2;
 const peaks=[];
 for(let i=1;i<onset.length-1;i++)if(onset[i]>onset[i-1]&&onset[i]>=onset[i+1]&&onset[i]>mean*0.08)peaks.push({t:i*step,v:onset[i]});
 const firstWindow=peaks.filter(p=>p.t<2.5).sort((a,b)=>b.v-a.v);
 const phase=(firstWindow[0]||peaks[0]||{t:0}).t;
 return {bpm,phase,beatPeriod:60/bpm};
}
async function captureDeck(d,stream){
 const p=players[d];if(!p)throw new Error('Deck '+d+' belum dimuat.');
 const other=d==='A'?'B':'A';if(players[other])players[other].pauseVideo();
 p.pauseVideo();p.playVideo();
 const waitStart=performance.now();
 while(p.getPlayerState()!==YT.PlayerState.PLAYING&&performance.now()-waitStart<5000)await new Promise(r=>setTimeout(r,100));
 if(p.getPlayerState()!==YT.PlayerState.PLAYING)throw new Error('Deck '+d+' gagal mulai diputar untuk analisis.');
 const startMedia=p.getCurrentTime();
 const mime=['audio/webm;codecs=opus','audio/webm'].find(t=>MediaRecorder.isTypeSupported(t));
 if(!window.MediaRecorder||!mime)throw new Error('Browser tidak mendukung perekaman audio tab untuk analisis.');
 const recorder=new MediaRecorder(stream,{mimeType:mime}),chunks=[];
 recorder.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data);};
 const stopped=new Promise(resolve=>{recorder.onstop=resolve;});
 recorder.start(250);
 await new Promise(r=>setTimeout(r,12000));
 recorder.stop();await stopped;p.pauseVideo();
 const blob=new Blob(chunks,{type:mime}),bytes=await blob.arrayBuffer();
 const audioContext=new (window.AudioContext||window.webkitAudioContext)();
 const decoded=await audioContext.decodeAudioData(bytes);
 const channel=decoded.getChannelData(0);
 const result=estimateBeat(channel,decoded.sampleRate);
 result.mediaPhase=startMedia+result.phase;
 await audioContext.close();
 return result;
}
async function runBeatMatch(){
 if(matchBusy)return;
 if(!players.A||!players.B){setAutoStatus('LOAD BOTH DECKS BEFORE BEATMATCH');return;}
 if(!navigator.mediaDevices?.getDisplayMedia){setAutoStatus('TAB AUDIO CAPTURE IS NOT SUPPORTED IN THIS BROWSER');return;}
 matchBusy=true;const button=document.getElementById('beatMatchButton');if(button)button.disabled=true;
 let stream;
 try{
  setAutoStatus('SELECT THIS CHROME TAB AND ENABLE SHARE TAB AUDIO');
  stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:true});
  if(!stream.getAudioTracks().length)throw new Error('Share tab audio belum diaktifkan. Pilih tab VidDJ Pro dan centang Share tab audio.');
  setAutoStatus('ANALYZING DECK A · 14 SECONDS');
  matchData.A=await captureDeck('A',stream);
  setAutoStatus('ANALYZING DECK B · 14 SECONDS');
  matchData.B=await captureDeck('B',stream);
  const a=matchData.A.bpm,b=matchData.B.bpm,ratio=a/b;
  const available=players.B.getAvailablePlaybackRates?.()||[0.5,0.75,1,1.25,1.5,2];
  const desired=available.reduce((best,r)=>Math.abs(r-ratio)<Math.abs(best-ratio)?r:best,available[0]);
  players.B.setPlaybackRate(desired);
  pitchBendState.A.base=1;pitchBendState.B.base=desired;
  matchData.ratio=desired;
  const inverse=1/ratio;matchData.inverseRatio=available.reduce((best,r)=>Math.abs(r-inverse)<Math.abs(best-inverse)?r:best,available[0]);
  setAutoStatus('BEAT ANALYSIS READY · DECK A '+a.toFixed(1)+' BPM / DECK B '+b.toFixed(1)+' BPM · RATE '+desired+'×');
 }catch(error){setAutoStatus(error.message||'BEAT ANALYSIS FAILED');}
 finally{if(stream)stream.getTracks().forEach(t=>t.stop());matchBusy=false;if(button)button.disabled=false;}
}

const states={A:document.getElementById('stateA'),B:document.getElementById('stateB')};
const channel={A:100,B:100};
let crossfader=50,master=80,lastCrossfader=50;

function setPitchBend(d,direction){
 const p=players[d];if(!p)return;
 const available=p.getAvailablePlaybackRates?.()||[0.5,0.75,1,1.25,1.5,2];
 const base=pitchBendState[d].base||1;
 const sorted=[...available].sort((a,b)=>a-b);
 let target=base;
 if(direction>0)target=sorted.find(r=>r>base+0.001)||base;
 else target=[...sorted].reverse().find(r=>r<base-0.001)||base;
 if(target===base){setAutoStatus('PITCH BEND STEP NOT AVAILABLE FOR DECK '+d);return;}
 try{p.setPlaybackRate(target);pitchBendState[d].active=true;document.getElementById('bend'+(direction>0?'Up':'Down')+d)?.classList.add('active');}
 catch(e){setAutoStatus('PITCH BEND NOT SUPPORTED BY THIS VIDEO');}
}
function releasePitchBend(d){
 if(!pitchBendState[d].active||!players[d])return;
 try{players[d].setPlaybackRate(pitchBendState[d].base||1);}catch(e){}
 pitchBendState[d].active=false;
 ['bendDown','bendUp'].forEach(id=>document.getElementById(id+d)?.classList.remove('active'));
}

function videoId(input){
 const s=input.trim();
 if(/^[A-Za-z0-9_-]{11}$/.test(s))return s;
 try{const u=new URL(s);if(u.hostname==='youtu.be')return u.pathname.slice(1).split('/')[0];if(u.hostname.endsWith('youtube.com')){if(u.pathname==='/watch')return u.searchParams.get('v');const m=u.pathname.match(/^\/(embed|shorts|live)\/([A-Za-z0-9_-]{11})/);if(m)return m[2];}}catch(e){}
 return null;
}
function effectiveVolume(d){const position=d==='A'?(100-crossfader)/100:crossfader/100;return Math.round(channel[d]*position*master/100);}
function applyMix(){
 ['A','B'].forEach(d=>{if(players[d])try{players[d].setVolume(effectiveVolume(d));}catch(e){}document.getElementById('volValue'+d).textContent=channel[d]+'%';document.getElementById('meter'+d).style.width=effectiveVolume(d)+'%';});
 document.getElementById('crossValue').textContent=crossfader===50?'CENTER':crossfader<50?'A '+(100-crossfader)+'%':'B '+crossfader+'%';
 document.getElementById('masterValue').textContent=master+'%';
}
function formatTime(seconds){if(!Number.isFinite(seconds)||seconds<0)return '--:--';const s=Math.floor(seconds);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function updateTime(d){const p=players[d];if(!p)return;try{const duration=p.getDuration(),current=p.getCurrentTime();document.getElementById('elapsed'+d).textContent=formatTime(current);document.getElementById('remaining'+d).textContent=duration>0?'-'+formatTime(Math.max(0,duration-current)):'--:--';}catch(e){}}
function setLoaded(d,ok){document.getElementById('empty'+d).classList.toggle('hidden',ok);['play','pause','stop'].forEach(x=>document.getElementById(x+d).disabled=!ok);['bendDown','bendUp'].forEach(x=>{const b=document.getElementById(x+d);if(b)b.disabled=!ok;});states[d].textContent=ok?'READY':'EMPTY';applyMix();}
function load(d){
 const id=videoId(document.getElementById('url'+d).value);
 if(!id){alert('Paste a valid YouTube URL or video ID.');return;}
 if(!window.YT||!YT.Player){alert('YouTube player is still loading.');return;}
 if(players[d]){players[d].destroy();players[d]=null;}
 setLoaded(d,false);states[d].textContent='LOADING';
 players[d]=new YT.Player('player'+d,{width:'100%',height:'100%',videoId:id,playerVars:{playsinline:1,controls:1,rel:0},events:{
  onReady:()=>{setLoaded(d,true);try{document.getElementById('title'+d).textContent=players[d].getVideoData().title||'YouTube video';}catch(e){}},
  onStateChange:e=>{if(e.data===YT.PlayerState.PLAYING)states[d].textContent='PLAYING';else if(e.data===YT.PlayerState.PAUSED)states[d].textContent='PAUSED';else if(e.data===YT.PlayerState.ENDED)states[d].textContent='ENDED';updateTime(d);},
  onError:()=>{states[d].textContent='UNAVAILABLE';alert('This video cannot be played in the embedded YouTube player.');}
 }});
}
function setAutoStatus(message){const el=document.getElementById('autoMixStatus');if(el)el.textContent=message;}
function startTargetDeck(source,target){
 if(!players[target]){setAutoStatus('LOAD DECK '+target+' TO COMPLETE THE CROSSFADE');return;}
 try{
  if(matchData.A&&matchData.B){
   const rate=target==='B'?(matchData.ratio||1):(matchData.inverseRatio||1);
   players[target].setPlaybackRate(rate);
   const sourceData=matchData[source],targetData=matchData[target];
   const sourceNow=players[source].getCurrentTime(),sourcePeriod=sourceData.beatPeriod;
   const targetPeriod=targetData.beatPeriod;
   const nextSourceBeat=sourceData.mediaPhase+(Math.floor((sourceNow-sourceData.mediaPhase)/sourcePeriod)+1)*sourcePeriod;
   const sourceRate=source==='B'?(matchData.ratio||1):1;const delay=Math.max(0,((nextSourceBeat-sourceNow)/sourceRate)*1000);
   const targetNow=players[target].getCurrentTime();
   const targetBeat=targetData.mediaPhase+Math.max(0,Math.ceil((targetNow-targetData.mediaPhase)/targetPeriod))*targetPeriod;
   players[target].seekTo(targetBeat,true);
   setAutoStatus('BEAT SYNC · ALIGNING '+source+' → '+target);
   setTimeout(()=>{try{players[target].playVideo();setAutoStatus('BEAT SYNC ACTIVE · '+source+' → '+target);}catch(e){}},Math.min(delay,2000));
  }else{
   players[target].playVideo();
   setAutoStatus('SMART CROSSFADE ACTIVE · RUN ANALYZE & BEATMATCH FIRST');
  }
 }catch(e){players[target].playVideo();setAutoStatus('CROSSFADE ACTIVE · BEAT SYNC UNAVAILABLE');}
}
function prepareCrossfade(nextValue){
 const direction=nextValue>lastCrossfader?1:nextValue<lastCrossfader?-1:0;
 if(direction){
  const source=direction>0?'A':'B',target=direction>0?'B':'A';
  if(players[source]&&players[target])startTargetDeck(source,target);
  else if(players[target]){players[target].playVideo();setAutoStatus('DECK '+target+' STARTED · LOAD BOTH DECKS FOR SMART CROSSFADE');}
  else setAutoStatus('LOAD DECK '+target+' TO CROSSFADE');
 }
 if(nextValue===0&&players.B){players.B.pauseVideo();setAutoStatus('CROSSFADE COMPLETE · DECK A');}
 if(nextValue===100&&players.A){players.A.pauseVideo();setAutoStatus('CROSSFADE COMPLETE · DECK B');}
 lastCrossfader=nextValue;
}
function updateCrossfader(){
 const el=document.getElementById('crossfader');
 el.style.setProperty('--active-start',Math.min(crossfader,50)+'%');
 el.style.setProperty('--active-end',Math.max(crossfader,50)+'%');
}
['A','B'].forEach(d=>{
 document.getElementById('form'+d).addEventListener('submit',e=>{e.preventDefault();load(d);});
 document.getElementById('play'+d).addEventListener('click',()=>players[d]?.playVideo());
 document.getElementById('pause'+d).addEventListener('click',()=>players[d]?.pauseVideo());
 document.getElementById('stop'+d).addEventListener('click',()=>players[d]?.stopVideo());
 document.getElementById('channel'+d).addEventListener('input',e=>{channel[d]=Number(e.target.value);applyMix();});
 ['low','mid','high'].forEach(b=>{const slider=document.getElementById(b+d);slider.addEventListener('input',()=>{document.getElementById(b+d+'Value').textContent=slider.value+'%';});});
});

 ['A','B'].forEach(d=>{
  const down=document.getElementById('bendDown'+d),up=document.getElementById('bendUp'+d);
  [[down,-1],[up,1]].forEach(([button,direction])=>{
   if(!button)return;
   button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture?.(e.pointerId);setPitchBend(d,direction);});
   ['pointerup','pointercancel','lostpointercapture','pointerleave'].forEach(evt=>button.addEventListener(evt,()=>releasePitchBend(d)));
  });
 });

document.getElementById('beatMatchButton')?.addEventListener('click',runBeatMatch);
document.getElementById('crossfader').value=50;updateCrossfader();
document.getElementById('crossfader').addEventListener('input',e=>{const next=Number(e.target.value);prepareCrossfade(next);crossfader=next;updateCrossfader();applyMix();});
document.getElementById('master').addEventListener('input',e=>{master=Number(e.target.value);applyMix();});
document.getElementById('searchForm').addEventListener('submit',e=>{e.preventDefault();const q=document.getElementById('searchQuery').value.trim();if(q)window.open('https://www.youtube.com/results?search_query='+encodeURIComponent(q),'_blank','noopener');});
window.onYouTubeIframeAPIReady=()=>{};
const tag=document.createElement('script');tag.src='https://www.youtube.com/iframe_api';document.head.appendChild(tag);
applyMix();setInterval(()=>['A','B'].forEach(d=>updateTime(d)),250);
