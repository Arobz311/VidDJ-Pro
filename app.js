const players={A:null,B:null},states={A:document.getElementById('stateA'),B:document.getElementById('stateB')};
const channel={A:100,B:100};let crossfader=50,master=80;
let lastCrossfader=50;
function videoId(input){const s=input.trim();if(/^[A-Za-z0-9_-]{11}$/.test(s))return s;try{const u=new URL(s);if(u.hostname==='youtu.be')return u.pathname.slice(1).split('/')[0];if(u.hostname.endsWith('youtube.com')){if(u.pathname==='/watch')return u.searchParams.get('v');const m=u.pathname.match(/^\/(embed|shorts|live)\/([A-Za-z0-9_-]{11})/);if(m)return m[2];}}catch(e){}return null;}
function effectiveVolume(d){const x=d==='A'?(100-crossfader)/100:crossfader/100;return Math.round(channel[d]*x*master/100);}
function applyMix(){['A','B'].forEach(d=>{if(players[d])try{players[d].setVolume(effectiveVolume(d));}catch(e){}const v=effectiveVolume(d);document.getElementById('volValue'+d).textContent=channel[d]+'%';document.getElementById('meter'+d).style.width=v+'%';});document.getElementById('crossValue').textContent=crossfader===50?'CENTER':crossfader<50?'A '+(100-crossfader)+'%':'B '+crossfader+'%';document.getElementById('masterValue').textContent=master+'%';}
function formatTime(seconds){if(!Number.isFinite(seconds)||seconds<0)return '--:--';const s=Math.floor(seconds);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function updateTime(d){const p=players[d];if(!p)return;try{const duration=p.getDuration(),current=p.getCurrentTime();document.getElementById('elapsed'+d).textContent=formatTime(current);document.getElementById('remaining'+d).textContent=duration>0?'-'+formatTime(Math.max(0,duration-current)):'--:--';}catch(e){}}
function setLoaded(d,ok){document.getElementById('empty'+d).classList.toggle('hidden',ok);['play','pause','stop'].forEach(x=>document.getElementById(x+d).disabled=!ok);states[d].textContent=ok?'READY':'EMPTY';applyMix();}
function load(d){const id=videoId(document.getElementById('url'+d).value);if(!id){alert('Paste a valid YouTube URL or video ID.');return;}if(!window.YT||!YT.Player){alert('YouTube player is still loading.');return;}if(players[d]){players[d].destroy();players[d]=null;}setLoaded(d,false);states[d].textContent='LOADING';players[d]=new YT.Player('player'+d,{width:'100%',height:'100%',videoId:id,playerVars:{playsinline:1,controls:1,rel:0},events:{onReady:()=>{setLoaded(d,true);try{document.getElementById('title'+d).textContent=players[d].getVideoData().title||'YouTube video';}catch(e){}},onStateChange:e=>{if(e.data===YT.PlayerState.PLAYING){states[d].textContent='PLAYING';}else{if(e.data===YT.PlayerState.PAUSED)states[d].textContent='PAUSED';else if(e.data===YT.PlayerState.ENDED)states[d].textContent='ENDED';}updateTime(d);},onError:()=>{states[d].textContent='UNAVAILABLE';alert('This video cannot be played in the embedded YouTube player.');}}});}

function setAutoStatus(message){const el=document.getElementById('autoMixStatus');if(el)el.textContent=message;}
function prepareCrossfadeMatch(nextValue){
 const direction=nextValue>lastCrossfader?1:nextValue<lastCrossfader?-1:0;
 if(direction){
  const source=direction>0?'A':'B',target=direction>0?'B':'A';
  if(players[source]&&players[target])autoMatchDeck(source,target);
  else if(players[target]){players[target].playVideo();setAutoStatus('DECK '+target+' STARTED · LOAD BOTH DECKS FOR SMART CROSSFADE');}
  else setAutoStatus('LOAD DECK '+target+' TO CROSSFADE');
 }
 if(nextValue===0&&players.B){players.B.pauseVideo();setAutoStatus('CROSSFADE COMPLETE · DECK A');}
 if(nextValue===100&&players.A){players.A.pauseVideo();setAutoStatus('CROSSFADE COMPLETE · DECK B');}
 lastCrossfader=nextValue;
}

function updateCrossfader(){const start=Math.min(crossfader,50),end=Math.max(crossfader,50);const el=document.getElementById('crossfader');el.style.setProperty('--active-start',start+'%');el.style.setProperty('--active-end',end+'%');}document.getElementById('crossfader').value=50;updateCrossfader();document.getElementById('crossfader').addEventListener('input',e=>{const next=Number(e.target.value);prepareCrossfadeMatch(next);crossfader=next;updateCrossfader();applyMix();});document.getElementById('master').addEventListener('input',e=>{master=Number(e.target.value);applyMix();});
document.getElementById('searchForm').addEventListener('submit',e=>{e.preventDefault();const q=document.getElementById('searchQuery').value.trim();if(q)window.open('https://www.youtube.com/results?search_query='+encodeURIComponent(q),'_blank','noopener');});
window.onYouTubeIframeAPIReady=()=>{};const tag=document.createElement('script');tag.src='https://www.youtube.com/iframe_api';document.head.appendChild(tag);applyMix();setInterval(()=>['A','B'].forEach(d=>updateTime(d)),250)function autoMatchDeck(source,target){
 if(!players[source]||!players[target]){setAutoStatus('LOAD BOTH DECKS TO USE SMART CROSSFADER');return false;}
 try{
  const targetState=players[target].getPlayerState();
  if(targetState!==YT.PlayerState.PLAYING)players[target].playVideo();
  setAutoStatus('SMART CROSSFADE ACTIVE · DECK '+source+' → DECK '+target);
  return true;
 }catch(e){setAutoStatus('SMART CROSSFADE READY · CHECK DECK PLAYBACK');return false;}
}
function setAutoStatus(message){const el=document.getElementById('autoMixStatus');if(el)el.textContent=message;}
function prepareCrossfadeMatch(nextValue){
 const direction=nextValue>lastCrossfader?1:nextValue<lastCrossfader?-1:0;
 if(direction&&!crossfadePrepared){
  const source=direction>0?'A':'B',target=direction>0?'B':'A';
  crossfadePrepared=autoMatchDeck(source,target);
 }
 lastCrossfader=nextValue;
 if(nextValue===0||nextValue===100)crossfadePrepared=false;
}

function updateCrossfader(){const start=Math.min(crossfader,50),end=Math.max(crossfader,50);const el=document.getElementById('crossfader');el.style.setProperty('--active-start',start+'%');el.style.setProperty('--active-end',end+'%');}document.getElementById('crossfader').value=50;updateCrossfader();document.getElementById('crossfader').addEventListener('input',e=>{const next=Number(e.target.value);prepareCrossfadeMatch(next);crossfader=next;updateCrossfader();applyMix();});document.getElementById('master').addEventListener('input',e=>{master=Number(e.target.value);applyMix();});
document.getElementById('searchForm').addEventListener('submit',e=>{e.preventDefault();const q=document.getElementById('searchQuery').value.trim();if(q)window.open('https://www.youtube.com/results?search_query='+encodeURIComponent(q),'_blank','noopener');});
window.onYouTubeIframeAPIReady=()=>{};const tag=document.createElement('script');tag.src='https://www.youtube.com/iframe_api';document.head.appendChild(tag);applyMix();setInterval(()=>['A','B'].forEach(d=>updateTime(d)),250);