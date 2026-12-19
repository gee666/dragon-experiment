// Buttons and keyboard shortcuts (Space = fire, F = flap, R = roar).
export function bindControls({ flap, fire, roar }, onReset) {
  document.getElementById('flap').addEventListener('click',flap);
  document.getElementById('fire').addEventListener('click',fire);
  document.getElementById('roar').addEventListener('click',roar);
  document.getElementById('reset').addEventListener('click',onReset);
  addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();fire();}if(e.key.toLowerCase()==='f')flap();if(e.key.toLowerCase()==='r')roar();});
}

export function hideLoader() {
  document.getElementById('loader').classList.add('done');
}
