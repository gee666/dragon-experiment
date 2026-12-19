// Bottom-left status line: shows a message for a while, then falls back to the idle text.
export function createStatus() {
  const status=document.getElementById('status');
  let statusTimer=0;
  function say(text,duration=2) { status.textContent=text;statusTimer=duration; }
  function update(dt,fireActive) {
    if(statusTimer>0){statusTimer-=dt;if(statusTimer<=0)status.textContent=fireActive?'Breathing fire':'Watching the horizon';}
  }
  return { say, update };
}
