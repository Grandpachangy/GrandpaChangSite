// Same-origin recordings are optional. See README for the catalogue format.
const recordings = (() => {
  const catalogue = [];
  const $ = id => document.getElementById(id);
  const v = $("v"), box = $("recording"), seek = $("seek"), msg = $("msg");
  let timer, restore;
const play='<path fill="currentColor" d="M6 4 20 12 6 20Z"/>',pause='<path stroke-width="4" d="M8 5v14M16 5v14"/>',sound='<path d="M3 9h4l5-5v16l-5-5H3Z"/>',skip='<path d="M4 9a9 9 0 1 1 0 7M4 4v5h5"/>',ten='<text x="12" y="16" fill="currentColor" stroke="none" font-size="10" text-anchor="middle">10</text>';
function icon(id,label,shape,fn){let el=$(id);el.title=label;el.setAttribute('aria-label',label);el.innerHTML='<svg viewBox="0 0 24 24">'+shape+'</svg>';el.onclick=fn}
function wake(){clearTimeout(timer);box.classList.remove('quiet');if(!v.paused&&!box.hidden)timer=setTimeout(()=>{if(!document.activeElement.matches('select,:focus-visible')&&!seek.matches(':active'))box.classList.add('quiet')},2800)}
box.onpointermove=box.onfocusin=box.onpointerdown=wake;
function toggle(){if(v.paused)v.play().catch(()=>msg.textContent='Playback unavailable. Try an H.264 MP4.');else v.pause()}
function sync(){icon('play',v.paused?'Play':'Pause',v.paused?play:pause,toggle);$('center').hidden=!v.paused;wake()}
icon('center','Play',play,toggle);v.onclick=toggle;v.onplay=v.onpause=sync;sync();
icon('rew','Back 10 seconds',skip+ten,()=>v.currentTime=Math.max(0,v.currentTime-10));icon('fwd','Forward 10 seconds','<g transform="translate(24 0) scale(-1 1)">'+skip+'</g>'+ten,()=>v.currentTime+=10);
function volume(){let silent=v.muted||!v.volume;$('vol').value=silent?0:v.volume;icon('mute',silent?'Unmute':'Mute',sound+(silent?'<path d="m16 9 6 6m0-6-6 6"/>':'<path d="M16 8q4 4 0 8M19 5q7 7 0 14"/>'),()=>{if(!v.volume)v.volume=.5;v.muted=!silent})}
v.onvolumechange=volume;volume();$('vol').oninput=e=>{v.volume=+e.target.value;v.muted=false};$('speed').onchange=e=>v.playbackRate=+e.target.value;
function time(s){s=Math.floor(s);return (s>=3600?Math.floor(s/3600)+':':'')+String(Math.floor(s/60)%60).padStart(s>=3600?2:1,'0')+':'+String(s%60).padStart(2,'0')}
function tick(){if(!Number.isFinite(v.duration)||!v.duration)return;seek.max=v.duration;seek.value=v.currentTime;seek.style.setProperty('--p',100*v.currentTime/v.duration+'%');$('clock').textContent=time(v.currentTime)+' / '+time(v.duration)}
v.ontimeupdate=v.onloadedmetadata=tick;seek.oninput=()=>{v.currentTime=+seek.value;tick()};v.onerror=()=>msg.textContent='Unable to read the video. Try an H.264 MP4.';
icon('pip','Picture in picture','<rect x="2" y="4" width="20" height="16" rx="2"/><path fill="currentColor" d="M12 11h7v6h-7Z"/>',async()=>{try{document.pictureInPictureElement?await document.exitPictureInPicture():await v.requestPictureInPicture()}catch{msg.textContent='Picture in picture is unavailable in this browser.'}});$('pip').hidden=!document.pictureInPictureEnabled;
async function expand(){if(document.fullscreenElement)return document.exitFullscreen();if(box.classList.contains('big'))return box.classList.remove('big');try{await box.requestFullscreen()}catch{box.classList.add('big')}}
icon('full','Toggle fullscreen','<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',expand);

  function close() {
    if (box.hidden) return;
    box.hidden = true;
    if (document.fullscreenElement === box) document.exitFullscreen().catch(() => {});
    box.classList.remove("big");
    v.pause();
    v.removeAttribute("src");
    v.load();
    restore();
  }

  $("recording-close").onclick = close;
  box.onkeydown = e => {
    if (e.key === "Escape") {
      if (box.classList.contains("big")) box.classList.remove("big");
      else if (!document.fullscreenElement) close();
      return;
    }
    if (e.target.matches("input,select") || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === " " && e.target.closest("button")) return;
    const key = new Map([[" ", "play"], ["k", "play"], ["m", "mute"],
      ["f", "full"], ["ArrowLeft", "rew"], ["ArrowRight", "fwd"]]).get(e.key);
    if (key) {
      e.preventDefault();
      $(key).click();
      wake();
    }
  };

  return {
    close,
    get active() { return !box.hidden; },
    list(clips, range) {
      return catalogue.map((item, index) => ({ ...item, index })).filter(item => {
        if (item.kind !== (clips ? "clip" : "vod")) return false;
        if (!item.src.startsWith("/media/") || new URL(item.src, location.href).origin !== location.origin) return false;
        return !clips || range === "all" ||
          Date.parse(item.date) >= Date.now() - parseInt(range, 10) * 86400000;
      });
    },
    play(index, onClose) {
      const item = catalogue[index];
      restore = onClose;
      msg.textContent = "";
      $("nameplate").textContent = item.title;
      $("speed").value = 1;
      $("clock").textContent = "0:00 / 0:00";
      seek.value = 0;
      seek.style.setProperty("--p", "0%");
      box.hidden = false;
      box.focus({ preventScroll: true });
      box.scrollIntoView({ block: "center" });
      v.src = item.src;
      v.play().catch(error => {
        if (error.name !== "AbortError") msg.textContent = "Unable to play this recording.";
      });
    }
  };
})();
