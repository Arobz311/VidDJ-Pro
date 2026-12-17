const players={A:null,B:null};
let matchData={A:null,B:null},captureContext=null,matchBusy=false;
function estimateBeat(samples,sampleRate){
 const step=0.05,env=[];
 for(let i=0;i<samples.length;i+=Math.max(1,Math.floor(sampleRate*step))){
  let sum=0,n=0;for(let j=i;j<Math.min(samples.length,i+Math.floor(sampleRate*step));j++){sum+=samples[j]*samples[j];n++;}
  env.push(Math.sqrt(sum/Math.max(1,n)));
 }
 const mean=env.reduce((a,b)=>a+b,0)/env.length;
 const flux=env.map((v,i)=>Math.max(0,v-(env[i-1]||v)-mean*0.015));
 let best={score:-Infinity,lag:0};
 const minLag=Math.floor(60/180/step),maxLag=Math.ceil(60/65/step);
 for(let lag=minLag;lag<=maxLag;lag++){
  let score=0;for(let i=lag;i<flux.length;i++)score+=flux[i]*flux[i-lag];
  if(score>best.score)best={score,lag};
 }
 let bpm=60/(best.lag*step);
 if(bpm<70)bpm*=2;if(bpm>160)bpm/=2;
 const peaks=[];for(let i=1;i<flux.length-1;i++)if(flux[i]>flux[i-1]&&flux[i]>=flux[i+1]&&flux[i]>mean*0.025)peaks.push(i*step);
 let phase=peaks.length?peaks[0]:0;
 return {bpm,phase};
}
async function captureDeck(d,stream){
 const p=players[d];if(!p)throw new Error('Deck '+d+' belum dimuat.');
 try{p.pauseVideo();}catch(e){}
 const audioContext=new (window.AudioContext||window.webkitAudioContext)();
 await audioContext.resume();
 const source=audioContext.createMediaStreamSource(stream),analyser=audioContext.createAnalyser();
 analyser.fftSize=2048;source.connect(analyser);
 const buffer=new Float32Array(analyser.fftSize),samples=[];
 const startTime=performance.now(),startMedia=p.getCurrentTime();
 p.playVideo();
 await new Promise(resolve=>{
  const collect=()=>{analyser.getFloatTimeDomainData(buffer);for(let i=0;i<buffer.length;i+=4)samples.push(buffer[i]);if(performance.now()-startTime<14000)requestAnimationFrame(collect);else resolve();};
  requestAnimationFrame(collect);
 });
 p.pauseVideo();source.disconnect();await audioContext.close();
 const result=estimateBeat(samples,audioContext.sampleRate/4);
 result.mediaPhase=startMedia+result.phase;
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
  matchData.ratio=desired;
  const inverse=1/ratio;matchData.inverseRatio=available.reduce((best,r)=>Math.abs(r-inverse)<Math.abs(best-inverse)?r:best,available[0]);
  setAutoStatus('BEAT ANALYSIS READY · DECK A '+a.toFixed(1)+' BPM / DECK B '+b.toFixed(1)+' BPM · RATE '+desired+'×');
 }catch(error){setAutoStatus(error.message||'BEAT ANALYSIS FAILED');}
 finally{if(stream)stream.getTracks().forEach(t=>t.stop());matchBusy=false;if(button)button.disabled=false;}
}

const states={A:document.getElementById('stateA'),B:document.getElementById('stateB')};
const channel={A:100,B:100};
let crossfader=50,master=80,lastCrossfader=50;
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
function setLoaded(d,ok){document.getElementById('empty'+d).classList.toggle('hidden',ok);['play','pause','stop'].forEach(x=>document.getElementById(x+d).disabled=!ok);states[d].textContent=ok?'READY':'EMPTY';applyMix();}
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
  if(matchData.A&&matchData.B){try{const rate=target==='B'?(matchData.ratio||1):(matchData.inverseRatio||1);players[target].setPlaybackRate(rate);}catch(e){}}\n  if(players[target].getPlayerState()!==YT.PlayerState.PLAYING)players[target].playVideo();
  setAutoStatus('SMART CROSSFADE ACTIVE · '+source+' → '+target);
 }catch(e){setAutoStatus('SMART CROSSFADE READY · CHECK DECK '+target);}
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
document.getElementById('beatMatchButton')?.addEventListener('click',runBeatMatch);\ndocument.getElementById('crossfader').value=50;updateCrossfader();
document.getElementById('crossfader').addEventListener('input',e=>{const next=Number(e.target.value);prepareCrossfade(next);crossfader=next;updateCrossfader();applyMix();});
document.getElementById('master').addEventListener('input',e=>{master=Number(e.target.value);applyMix();});
document.getElementById('searchForm').addEventListener('submit',e=>{e.preventDefault();const q=document.getElementById('searchQuery').value.trim();if(q)window.open('https://www.youtube.com/results?search_query='+encodeURIComponent(q),'_blank','noopener');});
window.onYouTubeIframeAPIReady=()=>{};
const tag=document.createElement('script');tag.src='https://www.youtube.com/iframe_api';document.head.appendChild(tag);
applyMix();setInterval(()=>['A','B'].forEach(d=>updateTime(d)),250);
