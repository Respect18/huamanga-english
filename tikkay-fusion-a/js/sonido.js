/* Tikkay · sonido ambiental opcional (Web Audio, sin archivos de audio).
   Tres ambientes: 'spa' (piano suave), 'arpa' (arpa y campanillas), 'lounge' (piano eléctrico cálido).
   Elegir: window.TIKKAY_SONIDO='arpa' antes de cargar este archivo, o ?sonido=spa en la dirección.
   API usada por la página: __A.set(on), acorde(i), campana(f,v), cuerda(i), tic(), arpegio(i), seda(v), usar(estilo). */
(function(){
const q=new URLSearchParams(location.search).get('sonido');
const ESTILOS=['spa','arpa','lounge'];
const A={on:false,ctx:null,estilo:ESTILOS.includes(q)?q:(ESTILOS.includes(window.TIKKAY_SONIDO)?window.TIKKAY_SONIDO:'arpa')};
window.__A=A;
const mtof=m=>440*Math.pow(2,(m-69)/12);
// Re mayor, acordes abiertos y suaves (MIDI)
const PROG=[[50,57,62,64,66,69],[47,54,57,62,64,66],[43,50,57,59,62,66],[45,52,57,59,61,64]];
const ESC=[62,64,66,69,71,74,76,78,81,83,86];
const pick=a=>a[Math.floor(Math.random()*a.length)];
const cerca=f=>{const m=69+12*Math.log2(f/440);let b=ESC[0];ESC.forEach(x=>{if(Math.abs(x-m)<Math.abs(b-m))b=x});return b};
let base=0,timer=null,next=0,paso=0;
const BPM={spa:58,arpa:66,lounge:82};

A.init=(ctx)=>{if(A.ctx)return;const C=window.AudioContext||window.webkitAudioContext;if(!C&&!ctx)return;const c=A.ctx=ctx||new C();
 const master=A.master=c.createGain();master.gain.value=0;
 const tono=c.createBiquadFilter();tono.type='lowpass';tono.frequency.value=6500;
 const comp=c.createDynamicsCompressor();comp.threshold.value=-22;comp.ratio.value=2.5;comp.attack.value=.01;comp.release.value=.3;
 master.connect(tono).connect(comp).connect(c.destination);
 const len=Math.floor(c.sampleRate*3.4),ir=c.createBuffer(2,len,c.sampleRate);
 for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);let lp=0;for(let i=0;i<len;i++){lp+=((Math.random()*2-1)-lp)*.3;d[i]=lp*Math.pow(1-i/len,3.2)}}
 const rev=c.createConvolver();rev.buffer=ir;const wet=c.createGain();wet.gain.value=.5;rev.connect(wet).connect(master);
 const dry=A.dry=c.createGain();dry.gain.value=.75;dry.connect(master);dry.connect(rev);
 // trémolo suave para el piano eléctrico
 const trem=A.trem=c.createGain();trem.gain.value=.85;const lfo=c.createOscillator(),lg=c.createGain();lfo.frequency.value=4.2;lg.gain.value=.12;lfo.connect(lg).connect(trem.gain);lfo.start();trem.connect(dry);
 const nb=c.createBuffer(1,Math.floor(c.sampleRate*.12),c.sampleRate),nd=nb.getChannelData(0);for(let i=0;i<nd.length;i++)nd[i]=(Math.random()*2-1)*Math.pow(1-i/nd.length,4);A.ruido=nb;
 if(!ctx)document.addEventListener('visibilitychange',()=>{if(!A.ctx)return;document.hidden?A.ctx.suspend():A.on&&A.ctx.resume()})};

const sal=(n,dest)=>{const p=A.ctx.createStereoPanner();p.pan.value=(Math.random()-.5)*.7;n.connect(p).connect(dest||A.dry)};
const env=(g,t,v,a,d)=>{g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+d)};

// piano suave: parciales armónicos con brillo que se apaga
const piano=(m,v,t)=>{const c=A.ctx,f=mtof(m),dur=Math.max(1.4,4.4-(m-48)*.07),out=c.createGain(),lp=c.createBiquadFilter();
 lp.type='lowpass';lp.frequency.setValueAtTime(Math.min(8000,f*7),t);lp.frequency.exponentialRampToValueAtTime(Math.max(380,f*1.6),t+1.8);
 env(out,t,v,.008,dur);
 [[1,1],[2,.38],[3,.14],[4,.07],[6,.02]].forEach(([h,a])=>{const o=c.createOscillator();o.frequency.value=f*h*(1+.0003*h*h);const g=c.createGain();g.gain.value=a;o.connect(g).connect(lp);o.start(t);o.stop(t+dur+.2)});
 lp.connect(out);sal(out)};
// arpa: cuerda pulsada (Karplus-Strong), calculada una vez por nota
const ks={};
const cuerdaBuf=f=>{const k=Math.round(f*10);if(ks[k])return ks[k];const c=A.ctx,sr=c.sampleRate,N=Math.max(2,Math.round(sr/f)),len=Math.floor(sr*3.2),b=c.createBuffer(1,len,sr),d=b.getChannelData(0),buf=new Float32Array(N);
 for(let i=0;i<N;i++)buf[i]=Math.random()*2-1;for(let r=0;r<3;r++)for(let i=1;i<N;i++)buf[i]=(buf[i]+buf[i-1])*.5;
 const dec=.9965-Math.min(.004,f/250000);let p=0,mx=0;
 for(let i=0;i<len;i++){const nx=(p+1)%N,v=buf[p];d[i]=v;buf[p]=dec*.5*(v+buf[nx]);p=nx;mx=Math.max(mx,Math.abs(v))}
 for(let i=0;i<len;i++)d[i]/=mx||1;return ks[k]=b};
const arpa=(m,v,t)=>{const c=A.ctx,s=c.createBufferSource();s.buffer=cuerdaBuf(mtof(m));const lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=2800;const g=c.createGain();g.gain.value=v;s.connect(lp).connect(g);sal(g);s.start(t)};
// campanilla: parciales de campana pequeña, muy suave
const campanilla=(m,v,t)=>{const c=A.ctx,f=mtof(m),out=c.createGain();env(out,t,v,.003,3.2);
 [[1,.7],[2.76,.22],[5.4,.08]].forEach(([h,a])=>{const o=c.createOscillator();o.frequency.value=f*h;const g=c.createGain();g.gain.value=a;o.connect(g).connect(out);o.start(t);o.stop(t+3.4)});sal(out)};
// piano eléctrico cálido (FM)
const rhodes=(m,v,t)=>{const c=A.ctx,f=mtof(m),car=c.createOscillator(),mod=c.createOscillator(),mg=c.createGain(),out=c.createGain(),dur=3.2;
 car.frequency.value=f;mod.frequency.value=f;mg.gain.setValueAtTime(f*1.6,t);mg.gain.exponentialRampToValueAtTime(f*.15,t+.9);mod.connect(mg).connect(car.frequency);
 env(out,t,v,.01,dur);car.connect(out);sal(out,A.trem);car.start(t);mod.start(t);car.stop(t+dur+.2);mod.stop(t+dur+.2)};
const bajo=(m,v,t)=>{const c=A.ctx,o=c.createOscillator(),g=c.createGain(),lp=c.createBiquadFilter();o.type='triangle';o.frequency.value=mtof(m);lp.type='lowpass';lp.frequency.value=320;env(g,t,v,.02,1.3);o.connect(lp).connect(g).connect(A.dry);o.start(t);o.stop(t+1.5)};
const maraca=(v,t)=>{const c=A.ctx,s=c.createBufferSource();s.buffer=A.ruido;const hp=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=7000;const g=c.createGain();g.gain.value=v;s.connect(hp).connect(g);sal(g);s.start(t)};
const pad=(ch,t,dur)=>{const c=A.ctx,lp=c.createBiquadFilter(),g=c.createGain();lp.type='lowpass';lp.frequency.value=650;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.035,t+2.5);g.gain.linearRampToValueAtTime(0,t+dur);lp.connect(g);sal(g);
 [ch[0],ch[2],ch[3]].forEach(m=>{const o=c.createOscillator();o.frequency.value=mtof(m);o.connect(lp);o.start(t);o.stop(t+dur+.1)})};
const voz=(m,v,t)=>A.estilo==='spa'?piano(m,v,t):A.estilo==='lounge'?rhodes(m,v*.9,t):campanilla(m,v*.8,t);

function programa(t,s){const bar=Math.floor(s/8),pos=s%8,ch=PROG[(base+Math.floor(bar/2))%PROG.length],b=60/BPM[A.estilo];
 if(A.estilo==='spa'){
  if(pos===0&&bar%2===0){piano(ch[0],.15,t);piano(ch[2],.09,t+.05);piano(ch[3],.08,t+.1);piano(ch[4],.07,t+.16);pad(ch,t,b*8)}
  if(pos%2===0&&pos&&Math.random()<.4)piano(pick(ESC)+(Math.random()<.25?12:0),.05+Math.random()*.035,t);
 }else if(A.estilo==='arpa'){
  const pat=[0,2,3,4,5,4,3,2];arpa(ch[pat[pos]]+12,pos?.16:.2,t);
  if(pos===0)arpa(ch[0],.2,t);
  if(pos===4&&bar%4===3)campanilla(pick(ESC)+12,.035,t);
 }else{
  if(pos===0)bajo(ch[0]-12,.22,t);if(pos===5)bajo(ch[1]-12,.14,t);
  if(pos===0)[ch[2],ch[3],ch[4]].forEach((m,i)=>rhodes(m,.07,t+i*.012));
  if(pos===3)[ch[2],ch[4]].forEach(m=>rhodes(m,.045,t));
  maraca(pos%2?.006:.011,t);
  if(pos%2===0&&Math.random()<.14)rhodes(pick(ESC)+12,.04,t);
 }}
const tick=()=>{const c=A.ctx;if(!c||!A.on)return;const b=60/BPM[A.estilo]/2;while(next<c.currentTime+.35){programa(next,paso);paso++;next+=b}};

A.set=on=>{A.on=on;try{localStorage.setItem('tikkay-son',on?'1':'0')}catch(e){}
 const btn=document.getElementById('son');if(btn){btn.setAttribute('aria-pressed',on);btn.setAttribute('aria-label',on?'Silenciar':'Activar sonido')}
 if(on){A.init();if(!A.ctx)return;A.ctx.resume();const t=A.ctx.currentTime;A.master.gain.cancelScheduledValues(t);A.master.gain.setTargetAtTime(.95,t,.6);next=t+.15;paso=0;clearInterval(timer);timer=setInterval(tick,90)}
 else if(A.ctx){const t=A.ctx.currentTime;A.master.gain.cancelScheduledValues(t);A.master.gain.setTargetAtTime(0,t,.3);clearInterval(timer);timer=null}};
A.usar=e=>{if(!ESTILOS.includes(e))return;A.estilo=e;if(A.ctx){next=A.ctx.currentTime+.1;paso=0}};
A.acorde=i=>{base=i||0};
A.campana=(f,v=.1)=>{if(!A.on||!A.ctx)return;voz(cerca(f),Math.min(.12,v*.7),A.ctx.currentTime+.01)};
A.cuerda=i=>{if(!A.on||!A.ctx)return;const m=ESC[i%ESC.length];A.estilo==='lounge'?rhodes(m,.09,A.ctx.currentTime):arpa(m,.22,A.ctx.currentTime)};
A.tic=()=>{if(!A.on||!A.ctx)return;campanilla(86,.012,A.ctx.currentTime)};
A.arpegio=i=>{if(!A.on||!A.ctx)return;const t=A.ctx.currentTime+.02,o=(i||0)%4;[0,2,4,6].forEach((k,j)=>voz(ESC[(k+o)%ESC.length],.07,t+j*.13))};
A.seda=()=>{};
// muestra grabada (sin sonar): devuelve un AudioBuffer con 'secs' segundos del ambiente
A.grabar=async(e,secs=24)=>{const sr=44100,c=new OfflineAudioContext(2,sr*secs,sr),prev=A.ctx,pe=A.estilo,guard=['master','dry','trem','ruido'].map(k=>A[k]);A.ctx=null;A.init(c);A.estilo=e;A.master.gain.value=.6;
 const b=60/BPM[e]/2;let t=.1,s=0;while(t<secs-3.5){programa(t,s);s++;t+=b}A.master.gain.setValueAtTime(.6,secs-3.5);A.master.gain.linearRampToValueAtTime(0,secs-.2);
 const buf=await c.startRendering();A.ctx=prev;A.estilo=pe;['master','dry','trem','ruido'].forEach((k,i)=>A[k]=guard[i]);return buf};
})();
