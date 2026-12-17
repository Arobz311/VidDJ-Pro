const players={A:null,B:null},states={A:document.getElementById('stateA'),B:document.getElementById('stateB')};
const channel={A:100,B:100};let crossfader=50,master=80;
const pitch={A:0,B:0},baseRate={A:1,B:1},bendActive={A:false,B:false};
function videoId(input){const s=input.trim();if(/^[A-Za-z0-9_-]{11}$/.test(s))return s;try{const u=new URL(s);if(u.hostname==='youtu.be')return u.pathname.slice(1).split('/')[0];if(u.hostname.endsWith('youtube.com')){if(u.pathname==='/watch')return u.searchParams.get('v');const m=u.pathname.match(/^\/(embed|shorts|live)\/([A-Za-z0-9_-]{11})/);if(m)return m[2];}}catch(e){}return null;}
function effectiveVolume(d){const x=d==='A'?(100-crossfader)/100:crossfader/100;return Math.round(channel[d]*x*master/100);}
function applyMix(){['A','B'].forEach(d=>{if(players[d])try{players[d].setVolume(effectiveVolume(d));}catch(e){}const v=effectiveVolume(d);document.getElementById('volValue'+d).textContent=channel[d]+'%';document.getElementById('meter'+d).style.width=v+'%';});document.getElementById('crossValue').textContent=crossfader===50?'CENTER':crossfader<50?'A '+(100-crossfader)+'%':'B '+crossfader+'%';document.getElementById('masterValue').textContent=master+'%';}
function drawWave(d){const host=document.querySelector('#wave'+d+' .wave-content');if(!host)return;host.innerHTML='';let seed=d.charCodeAt(0)*37;const bpm=Number(document.getElementById('bpm'+d).value)||120;const beatWidth=80*60/bpm;const barsPerBeat=8;for(let beat=0;beat<32;beat++){const marker=document.createElement('i');marker.className='beat-marker'+(beat%4===0?' downbeat':'');marker.style.left=(beat*beatWidth)+'px';host.appendChild(marker);for(let n=0;n<barsPerBeat;n++){seed=(seed*9301+49297)%233280;const bar=document.createElement('i');bar.className='wave-bar';const amplitude=5+Math.round((seed/233280)*26);bar.style.height=amplitude+'px';bar.style.left=(beat*beatWidth+(n+0.5)*beatWidth/barsPerBeat)+'px';host.appendChild(bar);}}host.style.width=(32*beatWidth)+'px';host.dataset.loopWidth=String(32*beatWidth);host.dataset.beatWidth=String(beatWidth);updateWave(d);}
function updateWave(d){const p=players[d];const host=document.querySelector('#wave'+d+' .wave-content');const panel=document.getElementById('wave'+d);const bpm=Number(document.getElementById('bpm'+d).value);const state=document.getElementById('beatState'+d);if(!host||!panel)return;if(!bpm||bpm<40||bpm>240){state.textContent='ENTER BPM';host.style.transform='translateX(0px)';return;}if(!host.dataset.loopWidth)drawWave(d);const beatWidth=80*60/bpm;const loopWidth=beatWidth*32;let current=0;try{current=p?p.getCurrentTime():0;}catch(e){}const offset=(current*80)%loopWidth;host.style.transform='translateX('+(-offset)+'px)';state.textContent=p&&p.getPlayerState?.()===YT.PlayerState.PLAYING?'PLAYING · '+bpm.toFixed(1)+' BPM':bpm.toFixed(1)+' BPM · STANDBY';}
function formatTime(seconds){if(!Number.isFinite(seconds)||seconds<0)return '--:--';const s=Math.floor(seconds);return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function updateTime(d){const p=players[d];if(!p)return;try{const duration=p.getDuration(),current=p.getCurrentTime();document.getElementById('elapsed'+d).textContent=formatTime(current);document.getElementById('remaining'+d).textContent=duration>0?'-'+formatTime(Math.max(0,duration-current)):'--:--';}catch(e){}}
function setLoaded(d,ok){document.getElementById('empty'+d).classList.toggle('hidden',ok);['play','pause','stop'].forEach(x=>document.getElementById(x+d).disabled=!ok);states[d].textContent=ok?'READY':'EMPTY';if(ok)drawWave(d);applyMix();}
function load(d){const id=videoId(document.getElementById('url'+d).value);if(!id){alert('Paste a valid YouTube URL or video ID.');return;}if(!window.YT||!YT.Player){alert('YouTube player is still loading.');return;}if(players[d]){players[d].destroy();players[d]=null;}setLoaded(d,false);states[d].textContent='LOADING';players[d]=new YT.Player('player'+d,{width:'100%',height:'100%',videoId:id,playerVars:{playsinline:1,controls:1,rel:0},events:{onReady:()=>{setLoaded(d,true);try{document.getElementById('title'+d).textContent=players[d].getVideoData().title||'YouTube video';}catch(e){}baseRate[d]=1;applyPitch(d);},onStateChange:e=>{if(e.data===YT.PlayerState.PLAYING){states[d].textContent='PLAYING';document.getElementById('wave'+d).classList.add('playing');}else{document.getElementById('wave'+d).classList.remove('playing');if(e.data===YT.PlayerState.PAUSED)states[d].textContent='PAUSED';else if(e.data===YT.PlayerState.ENDED)states[d].textContent='ENDED';}updateTime(d);},onError:()=>{states[d].textContent='UNAVAILABLE';alert('This video cannot be played in the embedded YouTube player.');}}});}
function supportedRates(d){try{const r=players[d]?.getAvailablePlaybackRates?.();return Array.isArray(r)&&r.length?r:[0.5,0.75,1,1.25,1.5,2];}catch(e){return [0.5,0.75,1,1.25,1.5,2];}}
function nearestRate(d,target){return supportedRates(d).reduce((a,b)=>Math.abs(b-target)<Math.abs(a-target)?b:a,supportedRates(d)[0]);}
function setRate(d,rate){if(!players[d])return;try{players[d].setPlaybackRate(rate);}catch(e){}}
function applyPitch(d){baseRate[d]=nearestRate(d,1+pitch[d]/100);if(!bendActive[d])setRate(d,baseRate[d]);}
function bend(d,direction){if(!players[d])return;const rates=supportedRates(d).slice().sort((a,b)=>a-b);let index=rates.findIndex(r=>Math.abs(r-baseRate[d])<0.001);if(index<0)index=rates.indexOf(nearestRate(d,baseRate[d]));const next=Math.max(0,Math.min(rates.length-1,index+direction));setRate(d,rates[next]);}
function endBend(d){bendActive[d]=false;setRate(d,baseRate[d]);}
function setupBend(d,direction){const btn=document.getElementById((direction<0?'bendDown':'bendUp')+d);const start=()=>{if(bendActive[d])return;bendActive[d]=true;bend(d,direction);};const end=()=>{if(bendActive[d])endBend(d);};btn.addEventListener('pointerdown',e=>{e.preventDefault();try{btn.setPointerCapture(e.pointerId);}catch(err){}start();});['pointerup','pointercancel','lostpointercapture','blur'].forEach(ev=>btn.addEventListener(ev,end));btn.addEventListener('contextmenu',e=>e.preventDefault());}
['A','B'].forEach(d=>{document.getElementById('form'+d).addEventListener('submit',e=>{e.preventDefault();load(d);});document.getElementById('play'+d).addEventListener('click',()=>players[d]?.playVideo());document.getElementById('pause'+d).addEventListener('click',()=>players[d]?.pauseVideo());document.getElementById('stop'+d).addEventListener('click',()=>players[d]?.stopVideo());document.getElementById('channel'+d).addEventListener('input',e=>{channel[d]=Number(e.target.value);applyMix();});['low','mid','high'].forEach(b=>{const s=document.getElementById(b+d);s.addEventListener('input',()=>{const v=Number(s.value);document.getElementById(b+d+'Value').textContent=v+'%';});});document.getElementById('pitch'+d).addEventListener('input',e=>{pitch[d]=Number(e.target.value);document.getElementById('pitch'+d+'Value').textContent=(pitch[d]>0?'+':'')+pitch[d]+'%';applyPitch(d);});document.getElementById('pitchReset'+d).addEventListener('click',()=>{pitch[d]=0;document.getElementById('pitch'+d).value=0;document.getElementById('pitch'+d+'Value').textContent='0%';applyPitch(d);});setupBend(d,-1);setupBend(d,1);const bpm=document.getElementById('bpm'+d);try{bpm.value=localStorage.getItem('viddj-'+d+'-bpm')||'';}catch(e){}drawWave(d);bpm.addEventListener('input',()=>{try{localStorage.setItem('viddj-'+d+'-bpm',bpm.value);}catch(e){}drawWave(d);});});

function syncDeck(source,target){
  const sourceBpm=Number(document.getElementById('bpm'+source).value);
  const targetBpm=Number(document.getElementById('bpm'+target).value);
  if(!players[source]||!players[target]){alert('Load both YouTube decks before using SYNC.');return;}
  if(!sourceBpm||!targetBpm||sourceBpm<40||sourceBpm>240||targetBpm<40||targetBpm>240){alert('Enter a valid manual BPM for both decks first.');return;}
  try{
    const sourceRate=players[source].getPlaybackRate?.()||1;
    const desiredRate=sourceRate*sourceBpm/targetBpm;
    const chosenRate=nearestRate(target,desiredRate);
    baseRate[target]=chosenRate;
    pitch[target]=Math.round((chosenRate-1)*100);
    document.getElementById('pitch'+target).value=Math.max(-8,Math.min(8,pitch[target]));
    document.getElementById('pitch'+target+'Value').textContent=(pitch[target]>0?'+':'')+pitch[target]+'%';
    setRate(target,chosenRate);
    const effectiveSourceBpm=sourceBpm*sourceRate;
    const effectiveTargetBpm=targetBpm*chosenRate;
    const sourceTime=players[source].getCurrentTime();
    const targetTime=players[target].getCurrentTime();
    const sourcePhase=((sourceTime*effectiveSourceBpm/60)%1+1)%1;
    const targetPhase=((targetTime*effectiveTargetBpm/60)%1+1)%1;
    let phaseDelta=sourcePhase-targetPhase;
    if(phaseDelta>0.5)phaseDelta-=1;
    if(phaseDelta< -0.5)phaseDelta+=1;
    const correctedTime=Math.max(0,targetTime+phaseDelta*60/effectiveTargetBpm);
    players[target].seekTo(correctedTime,true);
    players[target].playVideo();
    const achieved=effectiveTargetBpm;
    document.getElementById('beatState'+target).textContent='SYNC ~ '+achieved.toFixed(1)+' BPM';
  }catch(e){alert('This video does not support the requested sync controls.');}
}
document.getElementById('syncA').addEventListener('click',()=>syncDeck('A','B'));
document.getElementById('syncB').addEventListener('click',()=>syncDeck('B','A'));

function updateCrossfader(){const start=Math.min(crossfader,50),end=Math.max(crossfader,50);const el=document.getElementById('crossfader');el.style.setProperty('--active-start',start+'%');el.style.setProperty('--active-end',end+'%');}document.getElementById('crossfader').value=50;updateCrossfader();document.getElementById('crossfader').addEventListener('input',e=>{crossfader=Number(e.target.value);updateCrossfader();applyMix();});document.getElementById('master').addEventListener('input',e=>{master=Number(e.target.value);applyMix();});
document.getElementById('searchForm').addEventListener('submit',e=>{e.preventDefault();const q=document.getElementById('searchQuery').value.trim();if(q)window.open('https://www.youtube.com/results?search_query='+encodeURIComponent(q),'_blank','noopener');});
window.onYouTubeIframeAPIReady=()=>{};const tag=document.createElement('script');tag.src='https://www.youtube.com/iframe_api';document.head.appendChild(tag);applyMix();setInterval(()=>['A','B'].forEach(d=>{updateTime(d);updateWave(d);}),50);