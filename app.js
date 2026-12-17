const players={A:null,B:null};
const pitchBendState={A:{base:1,active:false},B:{base:1,active:false}};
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
  onReady:()=>{setLoaded(d,true);try{document.getElementById('title'+d).textContent=players[d].getVideoData().title||'YouTube video';pitchBendState[d].base=players[d].getPlaybackRate?.()||1;}catch(e){pitchBendState[d].base=1;}},
  onStateChange:e=>{if(e.data===YT.PlayerState.PLAYING)states[d].textContent='PLAYING';else if(e.data===YT.PlayerState.PAUSED)states[d].textContent='PAUSED';else if(e.data===YT.PlayerState.ENDED)states[d].textContent='ENDED';updateTime(d);},
  onError:()=>{states[d].textContent='UNAVAILABLE';alert('This video cannot be played in the embedded YouTube player.');}
 }});
}
function setAutoStatus(message){const el=document.getElementById('autoMixStatus');if(el)el.textContent=message;}
function startTargetDeck(source,target){if(!players[target])return;try{players[target].playVideo();}catch(e){}}

function prepareCrossfade(nextValue){
 const direction=nextValue>lastCrossfader?1:nextValue<lastCrossfader?-1:0;
 if(direction){
  const source=direction>0?'A':'B',target=direction>0?'B':'A';
  if(players[source]&&players[target])startTargetDeck(source,target);
  else if(players[target])players[target].playVideo();
 }
 if(nextValue===0&&players.B)players.B.pauseVideo();
 if(nextValue===100&&players.A)players.A.pauseVideo();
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

document.getElementById('crossfader').value=50;updateCrossfader();
document.getElementById('crossfader').addEventListener('input',e=>{const next=Number(e.target.value);prepareCrossfade(next);crossfader=next;updateCrossfader();applyMix();});
document.getElementById('master').addEventListener('input',e=>{master=Number(e.target.value);applyMix();});
document.getElementById('searchForm').addEventListener('submit',e=>{e.preventDefault();const q=document.getElementById('searchQuery').value.trim();if(q)window.open('https://www.youtube.com/results?search_query='+encodeURIComponent(q),'_blank','noopener');});
window.onYouTubeIframeAPIReady=()=>{};
const tag=document.createElement('script');tag.src='https://www.youtube.com/iframe_api';document.head.appendChild(tag);
applyMix();setInterval(()=>['A','B'].forEach(d=>updateTime(d)),250);
