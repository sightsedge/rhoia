// Temporary device-generated voice, not recorded Almar dialogue.
let enabled=true,armed=false;
const b=document.querySelector('#voice');
try { enabled = localStorage.getItem('arnaga.voice') !== 'off'; } catch {}
function available(){return 'speechSynthesis' in window&&typeof SpeechSynthesisUtterance==='function';}
function update(){b.disabled=!available();b.textContent=available()?(enabled?'On':'Off'):'N/A';b.setAttribute('aria-pressed',String(enabled&&available()));}
function arm(){armed=true;document.removeEventListener('pointerdown',arm,true);}
document.addEventListener('pointerdown',arm,true);
b.addEventListener('click',()=>{enabled=!enabled;if(!enabled)stopVoice();update();
 try { localStorage.setItem('arnaga.voice', enabled?'on':'off'); } catch {}});
export function stopVoice(){if(available())window.speechSynthesis.cancel();}
export function speakLine(line,level){
 if(!armed||!enabled||!available())return;
 try{stopVoice();const u=new SpeechSynthesisUtterance(line);u.lang='en-GB';u.rate=level>=4?1.02:.89;u.pitch=level>=4?.89:.95;u.volume=.8;const voices=window.speechSynthesis.getVoices();const voice=voices.find(v=>v.lang==='en-GB')||voices.find(v=>v.lang.startsWith('en'));if(voice)u.voice=voice;window.speechSynthesis.speak(u);}catch{}
}
update();
