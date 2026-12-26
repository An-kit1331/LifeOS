// Calm background music, made live in the browser, so it never repeats exactly and needs no audio file.
// Want a different mood? Change CHORDS, NOTES or BAR. Numbers are MIDI notes: 60 is middle C.
const BGM=(()=>{
 const BAR=8; // seconds per chord
 const CHORDS=[[50,57,61,64,66],[47,54,57,62,66],[43,50,59,62,66],[45,52,59,62,64]]; // Dmaj9, Bm7, Gmaj7, Asus
 const NOTES=[74,76,78,81,83,86,88]; // D major pentatonic: every note sounds good over every chord
 const hz=m=>440*2**((m-69)/12);
 let ctx,bus,timer,next=0,bar=0,spot=3,on=false,vol=.6,hushed=false;

 function build(c){ // instruments -> dry + echo of a large room -> limiter -> speaker
  const master=c.createGain(),lim=c.createDynamicsCompressor(),room=c.createConvolver(),wet=c.createGain(),input=c.createGain();
  const n=c.sampleRate*4,buf=c.createBuffer(2,n,c.sampleRate);
  for(let ch=0;ch<2;ch++){const d=buf.getChannelData(ch);let last=0;for(let i=0;i<n;i++){last+=.35*((Math.random()*2-1)-last);d[i]=last*(1-i/n)**3}}
  room.buffer=buf;wet.gain.value=.55;master.gain.value=0;
  input.connect(master);input.connect(room);room.connect(wet);wet.connect(master);master.connect(lim);lim.connect(c.destination);
  return{input,master}}

 function pad(c,to,m,t,v){ // slow swell
  const g=c.createGain(),f=c.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(500,t);f.frequency.linearRampToValueAtTime(1100,t+BAR*.5);f.frequency.linearRampToValueAtTime(500,t+BAR+3);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+3);g.gain.setValueAtTime(v,t+BAR-.5);g.gain.linearRampToValueAtTime(0,t+BAR+3);
  for(const cents of[-5,5]){const o=c.createOscillator();o.type='triangle';o.frequency.value=hz(m);o.detune.value=cents;o.connect(f);o.start(t);o.stop(t+BAR+3.1)}
  f.connect(g);g.connect(to)}

 function bell(c,to,m,t,v){ // soft kalimba
  const p=c.createStereoPanner();p.pan.value=Math.random()*.8-.4;p.connect(to);
  for(const[k,a,d]of[[1,1,2.6],[2,.22,1.2],[4.02,.06,.35]]){const o=c.createOscillator(),g=c.createGain();o.frequency.value=hz(m)*k;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*a,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g);g.connect(p);o.start(t);o.stop(t+d+.05)}}

 function playBar(c,to,i,t){
  const ch=CHORDS[i%4];ch.forEach((m,k)=>pad(c,to,m,t,k?.03:.05));
  const quiet=i%8===7; // leave some silence to breathe
  for(let b=0;b<8;b++){if(quiet&&b>1)break;if(Math.random()>(b%4===0?.85:b%2?.3:.55))continue;
   spot=Math.max(0,Math.min(NOTES.length-1,spot+[-2,-1,-1,1,1,2][Math.random()*6|0])); // wander to a nearby note
   bell(c,to,NOTES[spot],t+b*BAR/8+.02+Math.random()*.04,.09+Math.random()*.05)}}

 const level=(s=1.5)=>{if(!ctx)return;const g=bus.master.gain,t=ctx.currentTime;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(on&&!hushed?vol:0,t+s)};
 function pump(){if(ctx.state!=='running')return;if(next<ctx.currentTime)next=ctx.currentTime+.1;while(next<ctx.currentTime+3){playBar(ctx,bus.input,bar++,next);next+=BAR}}
 return{
  build,playBar,BAR,
  // Browsers only allow sound after a tap, so call wake() from a tap.
  wake(){if(!on||document.hidden)return;try{if(!ctx){if(navigator.audioSession)navigator.audioSession.type='ambient';ctx=new(window.AudioContext||window.webkitAudioContext)();bus=build(ctx);level(4)}
   if(ctx.state!=='running')ctx.resume().then(pump,()=>{});if(!timer){pump();timer=setInterval(pump,1000)}}catch{}},
  set(o,v){on=o;vol=v;if(o)this.wake();level();if(!o){clearInterval(timer);timer=null;setTimeout(()=>{if(!on)ctx?.suspend()},1700)}},
  hush(h){hushed=h;level()},
  rest(){ctx?.suspend()},
  get state(){return{on,vol,hushed,ctx:ctx?.state,gain:bus?.master.gain.value,bar}}}
})();
