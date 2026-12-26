'use strict';{
const $=i=>document.getElementById(i),nf=n=>Math.round(n).toLocaleString('es-CO').replace(/^(\d)(\d{3})$/,'$1.$2'),CO=5*36e5;
const fecha=(t,o)=>new Date(t-CO).toLocaleDateString('es-CO',{timeZone:'UTC',...o});
const hora=(t,m)=>{const d=new Date(Math.round(t/6e4)*6e4-CO),h=d.getUTCHours(),q=d.getUTCMinutes();return(h%12||12)+(m||q?':'+String(q).padStart(2,'0'):'')+(h<12?' a. m.':' p. m.')};
const plural=(n,a,b)=>nf(n)+' '+(n===1?a:b);
let E=null,D=null;
// el país en tinta negra; los relámpagos son el papel que queda sin tinta
function mapa(){const c=$('mapa'),p=Math.min(2,devicePixelRatio||1),W=c.clientWidth,H=c.clientHeight;if(!W||!E)return;c.width=W*p;c.height=H*p;const g=c.getContext('2d');g.scale(p,p);
  const k=Math.cos(4.5*Math.PI/180),A=[-79.2,-66.7],B=[-4.35,12.6],s=Math.min(W/((A[1]-A[0])*k),(H-14)/(B[1]-B[0])),ox=(W-(A[1]-A[0])*k*s)/2,X=o=>ox+(o-A[0])*k*s,Y=a=>7+(B[1]-a)*s;
  const traza=()=>{g.beginPath();for(const d of D)for(const r of d.r)r.forEach((q,i)=>i?g.lineTo(X(q[0]),Y(q[1])):g.moveTo(X(q[0]),Y(q[1])))};
  g.fillStyle='#45205a';g.strokeStyle='#45205a';g.lineWidth=2;g.lineJoin='round';traza();g.fill();g.stroke();
  const z=E.celda,R=z*s*.5;g.fillStyle='#5d3372';
  g.save();traza();g.clip();for(let a=-18;a<51;a++)for(let o=-318;o<-266;o++){g.beginPath();g.arc(X((o+.5)*z),Y((a+.5)*z),R*.26,0,7);g.fill()}g.restore();
  const lleno=E.celdas.length>220,mx=Math.max(...E.celdas.map(q=>q[2]),1);for(const[a,o,n]of E.celdas){const r=R*(lleno?.3+.62*Math.sqrt(n/mx):.42+1.5*Math.sqrt(n/mx)),x=X((o+.5)*z),y=Y((a+.5)*z);const q=Math.sqrt(n/mx);g.fillStyle=q<.3?'#ff5fa8':q<.55?'#ff8f7a':'#ffe38a';g.beginPath();g.arc(x,y,r,0,7);g.fill()}
  g.strokeStyle='rgba(255,243,251,.3)';g.lineWidth=1;traza();g.stroke();
  // nombres de los tres departamentos con más relámpagos
  const z0=Math.max(15,W*.031);g.font='600 '+z0+'px Overpass,sans-serif';g.textBaseline='middle';
  for(const[n,c0]of E.deptos.slice(0,3)){if(!c0)continue;const r=D.find(q=>q.n===n).r.reduce((a,b)=>a.length>b.length?a:b);let sx=0,sy=0,S=0;r.forEach((q,i)=>{const b=r[(i+1)%r.length],v=q[0]*b[1]-b[0]*q[1];S+=v;sx+=(q[0]+b[0])*v;sy+=(q[1]+b[1])*v});
    const w=g.measureText(n).width+16;let x=Math.max(4,Math.min(W-w-4,X(sx/(3*S))-w/2)),y=Y(sy/(3*S))-z0*1.9;g.fillStyle='#fff3fb';g.fillRect(x,y-z0*.78,w,z0*1.5);g.fillStyle='#1d0d26';g.fillText(n,x+8,y+1)}
  c.setAttribute('aria-label','Mapa de Colombia con los relámpagos en puntos. Más en '+E.deptos.slice(0,3).filter(q=>q[1]).map(q=>q[0]).join(', ')+'.')}
function pintar(){const N=E.franjas.length,paso=(E.hasta-E.desde)/N,t=i=>E.desde+i*paso;
  $('fecha').textContent=fecha(E.desde,{weekday:'long',day:'numeric',month:'long',year:'numeric'});$('titular').textContent=E.titular;$('total').textContent=nf(E.total);
  $('aviso').hidden=!E.muestra;if(E.muestra){$('aviso').textContent='Edición de muestra: solo trae una hora, de '+hora(E.desde)+' a '+hora(E.hasta)+' La diaria traerá las 24.'}
  $('h-t').textContent=E.total?'Lo más fuerte: '+hora(t(E.pico))+' a '+hora(t(E.pico+1)):'Sin relámpagos en todo el día';
  const M=Math.max(...E.franjas,1),b=$('barras');b.className=N===24?'d':'';b.replaceChildren(...E.franjas.map((n,i)=>{const d=document.createElement('div'),k=document.createElement('i'),s=document.createElement('span');k.style.height='calc('+n/M+' * (100% - 22px))';s.textContent=N===24?(i%24===0?'12 a. m.':i===12?'12 m.':i<12?i:i-12):hora(t(i),1).replace(/ .*/,'');if(i===E.pico&&n)d.className='p';d.title=hora(t(i),1)+': '+plural(n,'relámpago','relámpagos');d.append(k,s);return d}));
  if(E.largo){$('l-g').textContent=nf(E.largo.km)+' km';$('l-p').textContent='Se extendió de lado a lado de la tormenta cerca de '+E.largo.lugar.join(', ')+', a las '+hora(E.largo.t,1);$('m-g').textContent=nf(E.municipio[2]);$('m-p').textContent='relámpagos cerca de '+E.municipio[0]+', '+E.municipio[1]+'.'}
  const c=E.deptos.filter(q=>!q[1]).map(q=>q[0]).sort((a,b)=>a.localeCompare(b,'es')),u=E.deptos[E.deptos.length-1];
  $('q-g').textContent=c.length?c.length:u[0];$('q-p').textContent=c.length?(c.length===1?'lugar no tuvo':'departamentos'+(c.includes('Bogotá')?', contando Bogotá,':'')+' no tuvieron')+' ni un relámpago'+(E.muestra?' en esa hora.':'.'):'Fue el que menos tuvo: '+plural(u[1],'relámpago','relámpagos')+'.';
  const T=E.deptos.filter(q=>q[1]).slice(0,10),mx=T[0]?T[0][1]:1;$('deptos').replaceChildren(...T.map(([n,v])=>{const l=document.createElement('li'),s=document.createElement('span'),d=document.createElement('div'),k=document.createElement('i'),w=document.createElement('span');s.textContent=n;k.style.width=78*v/mx+'%';w.textContent=nf(v);d.append(k,w);l.append(s,d);return l}));
  $('ceros').textContent=c.length?'Sin relámpagos: '+c.join(', ')+'.':'';mapa()}
const traer=u=>fetch(u).then(r=>{if(!r.ok)throw r.status;return r.json()});
const BASE=document.querySelector('meta[name=diario]').content;
// la dirección puede traer un día: #2026-12-25. Sin día, la edición más reciente; sin ediciones, la muestra
async function edicion(){let ind=[];try{ind=(await traer(BASE+'indice.json')).filter(q=>/^\d{4}-\d\d-\d\d$/.test(q[0]))}catch(e){}
  const h=location.hash.slice(1),dia=/^\d{4}-\d\d-\d\d$/.test(h)?h:ind[0]&&ind[0][0];let e;try{if(!dia)throw 0;e=await traer(BASE+'ediciones/'+dia+'.json')}catch(x){e=await traer('muestra.json')}
  $('ant').hidden=ind.length<2;$('lista').replaceChildren(...ind.filter(q=>q[0]!==dia).slice(0,14).map(([d,t,n])=>{const l=document.createElement('li'),a=document.createElement('a'),b=document.createElement('b'),s=document.createElement('span');a.href='#'+d;b.textContent=t;s.textContent=fecha(Date.parse(d+'T05:00:00Z'),{weekday:'long',day:'numeric',month:'long'})+', '+plural(n,'relámpago','relámpagos');a.append(b,s);l.append(a);return l}));return e}
// la X: si venía del visor, vuelve justo a donde estaba
let dias=0;const casa=u=>{try{return u&&new URL(u).origin===location.origin&&!/\/ayer\//.test(new URL(u).pathname)}catch(e){return false}};
$('x').onclick=e=>{if(casa(document.referrer)&&history.length>1){e.preventDefault();history.go(-1-dias)}};addEventListener('keydown',e=>{if(e.key==='Escape')$('x').click()});
addEventListener('hashchange',()=>{dias++});
addEventListener('hashchange',async()=>{E=await edicion();pintar();scrollTo(0,0)});
$('comp').onclick=async()=>{const u=document.querySelector('link[rel=canonical]').href+(E&&!E.muestra?'#'+new Date(E.desde-CO).toISOString().slice(0,10):''),x=E?E.titular+'. '+plural(E.total,'relámpago','relámpagos')+' en Colombia':'El relámpago de ayer';try{if(navigator.share)await navigator.share({title:'El relámpago de ayer',text:x,url:u});else{await navigator.clipboard.writeText(u);$('comp').textContent='Enlace copiado'}}catch(e){if(e.name!=='AbortError')$('comp').textContent=u}};
Promise.all([edicion(),traer('deptos.json')]).then(async([e,d])=>{E=e;D=d;pintar();try{await document.fonts.load('600 20px Overpass')}catch(x){}mapa();const ro=new ResizeObserver(()=>mapa());ro.observe($('mapa'));document.documentElement.dataset.listo='1'}).catch(()=>{$('fecha').textContent='No se pudo cargar la edición. Vuelve a intentar en un rato.'});
}
