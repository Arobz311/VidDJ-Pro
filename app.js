const players = {A:null,B:null};
const states = {A:document.getElementById('stateA'),B:document.getElementById('stateB')};
const channel = {A:70,B:70};
let crossfader = 50;
let master = 80;

function videoId(input){
  const s=input.trim();
  if(/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  try{
    const u=new URL(s);
    if(u.hostname==='youtu.be') return u.pathname.slice(1).split('/')[0];
    if(u.hostname.endsWith('youtube.com')){
      if(u.pathname==='/watch') return u.searchParams.get('v');
      const m=u.pathname.match(/^\/(embed|shorts|live)\/([A-Za-z0-9_-]{11})/);
      if(m) return m[2];
    }
  }catch(e){}
  return null;
}
function effectiveVolume(deck){
  const crossGain = deck==='A' ? (100-crossfader)/100 : crossfader/100;
  return Math.round(channel[deck] * crossGain * master / 100);
}
function applyMix(){
  ['A','B'].forEach(deck=>{
    if(players[deck] && typeof players[deck].setVolume==='function'){
      try{players[deck].setVolume(effectiveVolume(deck));}catch(e){}
    }
    const value=effectiveVolume(deck);
    document.getElementById('volValue'+deck).textContent=value+'%';
    document.getElementById('meter'+deck).style.width=value+'%';
  });
  document.getElementById('crossValue').textContent=crossfader===50?'CENTER':crossfader<50?'A '+(100-crossfader)+'%':'B '+crossfader+'%';
  document.getElementById('masterValue').textContent=master+'%';
}
function setLoaded(deck,ok){
  document.getElementById('empty'+deck).classList.toggle('hidden',ok);
  ['play','pause','stop'].forEach(x=>document.getElementById(x+deck).disabled=!ok);
  states[deck].textContent=ok?'READY':'EMPTY';
  applyMix();
}
function load(deck){
  const id=videoId(document.getElementById('url'+deck).value);
  if(!id){alert('Paste a valid YouTube video URL or 11-character video ID.');return;}
  if(!window.YT||!YT.Player){alert('YouTube player is still loading. Try again in a moment.');return;}
  if(players[deck]){players[deck].destroy();players[deck]=null;}
  setLoaded(deck,false);states[deck].textContent='LOADING';
  players[deck]=new YT.Player('player'+deck,{
    width:'100%',height:'100%',videoId:id,
    playerVars:{playsinline:1,controls:1,rel:0},
    events:{
      onReady:()=>{setLoaded(deck,true);},
      onStateChange:e=>{
        if(e.data===YT.PlayerState.PLAYING) states[deck].textContent='PLAYING';
        else if(e.data===YT.PlayerState.PAUSED) states[deck].textContent='PAUSED';
        else if(e.data===YT.PlayerState.ENDED) states[deck].textContent='ENDED';
      },
      onError:()=>{states[deck].textContent='UNAVAILABLE';alert('This video cannot be played in the embedded YouTube player. Try another video.');}
    }
  });
}
['A','B'].forEach(deck=>{
  document.getElementById('form'+deck).addEventListener('submit',e=>{e.preventDefault();load(deck);});
  document.getElementById('play'+deck).addEventListener('click',()=>players[deck]?.playVideo());
  document.getElementById('pause'+deck).addEventListener('click',()=>players[deck]?.pauseVideo());
  document.getElementById('stop'+deck).addEventListener('click',()=>players[deck]?.stopVideo());
  document.getElementById('channel'+deck).addEventListener('input',e=>{channel[deck]=Number(e.target.value);applyMix();});
  ['low','mid','high'].forEach(band=>{
    const slider=document.getElementById(band+deck);
    slider.addEventListener('input',()=>{
      const value=Number(slider.value);
      document.getElementById(band+deck+'Value').textContent=value>0?'+'+value:value;
    });
  });
});
document.getElementById('crossfader').addEventListener('input',e=>{crossfader=Number(e.target.value);applyMix();});
document.getElementById('master').addEventListener('input',e=>{master=Number(e.target.value);applyMix();});
document.getElementById('searchForm').addEventListener('submit',e=>{
  e.preventDefault();const q=document.getElementById('searchQuery').value.trim();
  if(q) window.open('https://www.youtube.com/results?search_query='+encodeURIComponent(q),'_blank','noopener');
});
window.onYouTubeIframeAPIReady=()=>{};
const tag=document.createElement('script');tag.src='https://www.youtube.com/iframe_api';document.head.appendChild(tag);
applyMix();