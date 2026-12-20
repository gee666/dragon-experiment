'use strict';
const $=id=>document.getElementById(id);
const frame=$('rig'),film=$('source'),slider=$('bar'),ref=$('ref'),chart=$('chart');
const colors=['#fa6246','#e0ae00','#60bb67','#02bccc','#ac87ff','#ff65ac'];
let model=[],points=[],data,clock=0,ready=false;
for(const [key,d] of Object.entries(observations))ref.add(new Option(d.name,key));
function at(i){
 const n=data.rows.length-1;
 return [(data.offset||0)+(data.first+data.step*i)/data.rate,
         data.range[0]+(data.range[1]-data.range[0])*i/n];
}
function dots(c,list,x,y,w,h){
 list.forEach(([a,b],i)=>{
  if(a===null)return;
  c.fillStyle=colors[i];c.strokeStyle='#0a1721';c.lineWidth=2;
  c.beginPath();c.arc(x+w*a,y+h*b,7,0,2*Math.PI);c.fill();c.stroke();
 });
}
function reference(){
 const c=$('real').getContext('2d'),i=+slider.value,h=data.height,scale=Math.min(3,540/h);
 const w=320*scale,x=(960-w)/2,y=(540-h*scale)/2;
 c.fillStyle='#192a34';c.fillRect(0,0,960,540);
 if(film.readyState>=2&&!film.error&&!film.seeking)c.drawImage(film,...data.crop,x,y,w,h*scale);
 else {
  c.fillStyle='#b3c2ca';c.font='23px system-ui';
  c.fillText('Landmarks only · source clip not loaded',48,50);
 }
 dots(c,points[i],x,y,w,h*scale);
}
function traces(list,real){
 const index=data.axes==='rail'?5:data.axes==='bend'?0:1;
 return data.labels.map((_,k)=>list.map(row=>{
  if(row[k][0]===null)return null;
  if($('absolute').checked)return -row[k][1]*(real?data.height:540);
  if(row[index][0]===null)return null;
  const value=p=>real?p[1]*data.height+(data.axes==='bend'?.22*p[0]*320:0):
    data.axes==='bend'?p[1]*540:-p[2];
  return value(row[index])-value(row[k]);
 }));
}
function plot(){
 if(!ready)return;
 $('units').textContent=$('absolute').checked?'Screen height (includes camera motion)':
  data.axes==='bend'?'Cross-track offset from head':data.axes==='rail'?'Height above rail':'Height relative to wing root';
 const w=chart.clientWidth,h=335,c=chart.getContext('2d');
 chart.width=w*2;chart.height=h*2;c.scale(2,2);
 const left=w<570?109:155,step=(w-left-18)/(points.length-1);
 const series=[traces(points,true),traces(model,false)];
 for(let i=0;i<points.length;i++){
  c.fillStyle='#30434a';c.fillRect(left+i*step,0,1,h);
 }
 c.font='13px system-ui';
 data.labels.forEach((label,k)=>{
  const y=13+53*k;
  c.fillStyle=colors[k];c.fillRect(9,y+12,7,7);
  c.fillStyle='#ecf1f2';c.fillText(label,22,y+20,left-27);
  c.fillStyle='#30434a';c.fillRect(0,y+43,w,1);
  for(const [j,lines] of series.entries()){
   const line=lines[k],valid=line.filter(v=>v!==null);
   const lo=Math.min(...valid),hi=Math.max(...valid);
   if(hi===lo||!valid.length)continue;
   if(w>=720){
    const unit=j&&data.axes!=='bend'&&!$('absolute').checked?' m':' px';
    c.fillStyle=j?'#67dfd5':'#efb75f';
    c.font='11px monospace';
    c.fillText((hi-lo).toFixed(j?2:0)+unit,j?84:22,y+36);
    c.font='13px system-ui';
   }
   c.lineWidth=2;c.strokeStyle=c.fillStyle=j?'#67dfd5':'#efb75f';
   let last=false;
   line.forEach((v,i)=>{
    if(v===null){last=false;return}
    const a=left+i*step,b=y+35-34*(v-lo)/(hi-lo);
    if(last){c.beginPath();c.moveTo(...last);c.lineTo(a,b);c.stroke()}
    c.beginPath();c.arc(a,b,i===+slider.value?4.5:2.1,0,Math.PI*2);c.fill();
    last=[a,b];
   });
  }
  if(series.every(lines=>lines[k].every(v=>v===0||v===null))){
   c.fillStyle='#aac2cb';c.fillText('datum',left+6,y+20);
  }
 });
 c.fillStyle='#ffffff99';c.fillRect(left+step*slider.value,0,1.3,h);
 chart.onclick=e=>show(Math.round((e.offsetX-left)/step));
 plotLoad();
}
// Continuous 24 fps study time. Unlike the landmark rows the two
// height traces share a scale. The marker follows the selected sample.
function plotLoad(){
 const test=frame.contentWindow.loadTestData;
 if(!test)return;
 const {rows,rescue}=test;
 const titles=rescue?['Hip above deck','No deck contacts','Deck load','Pitch moment']:
   ['Body height','No air force','Wing force','Rib link'];
 const units=rescue?['m','m','BW','BW·m']:['m','m','BW','BW'];
 $('loads').hidden=false;$('loads').style.display='flex';
 $('legend').textContent='Same muscle inputs · simulated loads in body weights (BW) · one sailor = 1 BW';
 const canvas=$('force'),c=canvas.getContext('2d'),w=canvas.clientWidth;
 canvas.width=w*2;canvas.height=330;c.scale(2,2);
 const t=at(+slider.value)[1],sample=Math.round(t*24);
 const x=i=>12+(w-24)*i/(rows.length-1);
 c.font='11px system-ui';c.textAlign='center';
 for(let i=0;i<rows.length;i+=(w<470?48:24)){
  c.fillStyle='#30434a';c.fillRect(x(i),0,1,151);
  c.fillStyle='#bed6db';c.fillText(i/24+'s',x(i),163);
 }
 const ink=['#67dfd5','#efb75f','#c5a5fd','#93bafa'];
 const read=$('reading');
 read.replaceChildren(document.createTextNode(t.toFixed(2)+' s   '));
 for(let k=0;k<4;k++){
  const pair=k<2?0:2,values=rows.flatMap(row=>row.slice(pair,pair+2));
  const min=Math.min(...values,0),max=Math.max(...values,.01);
  const y=v=>10+pair*39+65*(max-v)/(max-min);
  if(k%2===0){c.fillStyle='#43545a';c.fillRect(12,y(0),w-24,1)}
  c.strokeStyle=ink[k];c.lineWidth=1.8;c.beginPath();
  rows.forEach((row,i)=>c.lineTo(x(i),y(row[k])));
  c.stroke();
  const label=document.createElement('span');label.style.color=ink[k];
  label.textContent=titles[k]+': '+rows[sample][k].toFixed(2)+' '+units[k];
  read.append(label,k===3?'':'  ·  ');
 }
 c.fillStyle='#fff9';c.fillRect(x(sample),0,1.5,151);
}
function show(i){
 if(!ready)return;
 slider.value=i;i=+slider.value;
 const [seconds,t]=at(i);
 const app=frame.contentWindow;
 const sample=app.measurePose(t,true);
 const c=$('model').getContext('2d');
 c.drawImage(app.document.querySelector('canvas'),0,0,960,540);
 dots(c,sample,0,0,960,540);
 $('rt').textContent=data.file+'.webm  /  '+seconds.toFixed(3)+' s';
 $('mt').textContent=(ref.value==='rescue'?'Crew':ref.value==='swim'?'Astra • plan':'Astra')+'  /  '+t.toFixed(3)+' s';
 const contact=data.contact?.[i]?(data.axes==='rail'?' · chest on rail':' · water contact'):'';
 $('status').textContent=(i+1)+' / '+points.length+contact;
 if(film.readyState>=1&&!film.error)film.currentTime=seconds+.002;
 if(film.error||film.readyState<1)reference();
 plot();
}
function stop(){clearInterval(clock);clock=0;$('play').textContent='Play'}
function load(){
 $('loads').style.display='none';
 stop();ready=false;model=[];data=observations[ref.value];
 points=data.rows.map(row=>data.labels.map((_,i)=>row[i*2]===null?[null,null]:[row[i*2]/320,row[i*2+1]/data.height]));
 slider.max=points.length-1;slider.value=0;
 $('status').textContent='Loading rig…';$('note').textContent=data.note;
 $('absolute').checked=false;
 film.src='../journal/reference/'+data.file+'.webm';
 frame.src='../index.html?study='+ref.value+'&measure=1';
 reference();$('model').getContext('2d').clearRect(0,0,960,540);
}
frame.onload=()=>{
 const app=frame.contentWindow;
 if(!app.measurePose)return;
 app.measurePose(at(0)[1],true);
 model=points.map((_,i)=>app.measurePose(at(i)[1],false));
 ready=true;show(0);
};
film.onloadedmetadata=()=>{film.currentTime=at(+slider.value)[0]+.002};
film.onseeked=film.onerror=reference;
$('play').onclick=()=>{
 if(clock||!ready){stop();return}
 $('play').textContent='Pause';
 clock=setInterval(()=>show((+slider.value+1)%points.length),225);
};
$('prev').onclick=()=>show(+slider.value-1);
$('next').onclick=()=>show(+slider.value+1);
slider.oninput=()=>show(+slider.value);
window.onkeydown=e=>{
 if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();stop();show(+slider.value+(e.code==='ArrowRight'?1:-1))}
};
$('absolute').onchange=plot;
window.onresize=plot;ref.onchange=load;load();
