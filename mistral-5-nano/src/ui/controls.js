// Buttons and keyboard shortcuts (Space = fire, F = flap, R = roar). Held keys do not repeat an action, and keys
// pressed while a button has focus are left to that button, so one key press never starts two actions.
export function bindControls({ flap, fire, roar }, onReset) {
  document.getElementById('flap').addEventListener('click',flap);
  document.getElementById('fire').addEventListener('click',fire);
  document.getElementById('roar').addEventListener('click',roar);
  document.getElementById('reset').addEventListener('click',onReset);
  addEventListener('keydown',e=>{
    if(e.repeat||e.target instanceof HTMLButtonElement)return;
    if(e.code==='Space'){e.preventDefault();fire();}
    if(e.code==='KeyF')flap();
    if(e.code==='KeyR')roar();
  });
}

export function hideLoader() {
  document.getElementById('loader').classList.add('done');
}
