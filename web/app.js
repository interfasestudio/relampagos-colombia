'use strict';
{
const $=i=>document.getElementById(i),T=THREE,K=Math.cos(4.5*Math.PI/180),rad=Math.PI/180;
const LON0=-82,LON1=-66,LAT0=-5,LAT1=14,NX=256,NY=304,MX=64,MY=76;   // recuadro con datos
const X=lo=>(lo+74)*K,Z=la=>4-la,EX=1/111.2/1000*12;                  // 1 unidad = 1 grado; relieve x12
const RL={w:-90,n:21};                                                // esquina del relieve
let suave=matchMedia('(prefers-reduced-motion: reduce)').matches;
const semilla=n=>{const s=Math.sin(n*127.1+311.7)*43758.5453;return s-Math.floor(s)};
const nf=n=>n.toLocaleString('es-CO');

let F=[],E=[],t0=0,t=0,vel=20,anda=true,idx=0,dentro=0;
const inst=new Float32Array(NX*NY),huella=new Float32Array(NX*NY);let REF=1;
let nubeMin;                                    // actividad por minuto en la malla gruesa
const pulsos=[];                                // re-destellos pendientes
const cel=(la,lo)=>{const i=Math.floor((lo-LON0)/16*NX),j=Math.floor((LAT1-la)/19*NY);return i<1||j<1||i>=NX-1||j>=NY-1?-1:j*NX+i};
const fuerza=e=>.2+.8*Math.min(1,Math.log1p(e)/4.4);
function estampar(f,a,g){for(let k=f[5];k<f[5]+f[6];k++){const c=cel(E[k*3]/100,E[k*3+1]/100);if(c<0)continue;const v=a*fuerza(E[k*3+2]);
  g[c]+=v;g[c-1]+=v*.55;g[c+1]+=v*.55;g[c-NX]+=v*.55;g[c+NX]+=v*.55;g[c-NX-1]+=v*.3;g[c-NX+1]+=v*.3;g[c+NX-1]+=v*.3;g[c+NX+1]+=v*.3}}

/* ---------- escena ---------- */
let R;try{R=new T.WebGLRenderer({canvas:$('cielo'),antialias:true,powerPreference:'high-performance'})}
catch(e){$('cuenta').textContent='Este equipo o navegador no tiene activados los gráficos 3D (WebGL). Prueba con otro navegador o actualízalo.';$('vivo').parentNode.textContent='No se puede mostrar la escena 3D';throw e}
R.setClearColor(0x150a1b);let pr=Math.min(1.6,devicePixelRatio||1);R.setPixelRatio(pr);
const S=new T.Scene(),C=new T.PerspectiveCamera(34,1,.5,120);
const tex=(d,w,h)=>{const x=new T.DataTexture(d,w,h,T.RGBAFormat);x.magFilter=x.minFilter=T.LinearFilter;x.needsUpdate=true;return x};
const dA=new Uint8Array(NX*NY*4),dB=new Uint8Array(MX*MY*4),tA=tex(dA,NX,NY),tB=tex(dB,MX,MY);
const U={A:{value:tA},B:{value:tB},M:{value:null},tm:{value:0},px:{value:1},res:{value:new T.Vector2(1,1)},gan:{value:1}};
const UV=`vec2 uvd(vec3 p){return vec2((p.x/${K.toFixed(6)}-8.+${'0.'})/16.+1.,(p.z+10.)/19.);}
float caja(vec2 u){vec2 e=smoothstep(vec2(0.),vec2(.03),u)*smoothstep(vec2(0.),vec2(.03),1.-u);return e.x*e.y;}`;
const cam={az:-.16,el:.72,d:27,x:-1.1,z:2.6},meta={...cam};

function suelo(rel,geo){
  const {w,h,z}=rel,pos=new Float32Array(w*h*3),nor=new Float32Array(w*h*3),uv=new Float32Array(w*h*2),ix=new Uint32Array((w-1)*(h-1)*6);
  const H=(i,j)=>z[Math.max(0,Math.min(h-1,j))*w+Math.max(0,Math.min(w-1,i))]*20*EX,dx=K/12,dz=1/12;
  for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k++){
    pos[k*3]=X(RL.w+(i+.5)/12);pos[k*3+1]=H(i,j);pos[k*3+2]=Z(RL.n-(j+.5)/12);
    const nx=(H(i-1,j)-H(i+1,j))/(2*dx),nz=(H(i,j-1)-H(i,j+1))/(2*dz),l=Math.hypot(nx,1,nz);nor[k*3]=nx/l;nor[k*3+1]=1/l;nor[k*3+2]=nz/l;
    uv[k*2]=(i+.5)/w;uv[k*2+1]=(j+.5)/h}
  for(let j=0,q=0;j<h-1;j++)for(let i=0;i<w-1;i++){const a=j*w+i;ix[q++]=a;ix[q++]=a+w;ix[q++]=a+1;ix[q++]=a+1;ix[q++]=a+w;ix[q++]=a+w+1}
  // máscara: rojo = tierra, verde = frontera y costa, azul = Colombia
  const c=document.createElement('canvas'),W=2048,HH=2176;c.width=W;c.height=HH;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,W,HH);
  g.globalCompositeOperation='lighter';g.lineJoin='round';
  const tr=r=>{g.beginPath();for(const q of r)g.lineTo((q[0]-RL.w)/32*W,(RL.n-q[1])/34*HH);g.closePath()};
  for(const p of geo)for(const r of p.r){tr(r);g.fillStyle=p.n==='Colombia'?'#f0f':'#f00';g.fill()}
  g.globalCompositeOperation='lighten';
  for(const p of geo)for(const r of p.r){tr(r);const co=p.n==='Colombia';g.strokeStyle=co?'#0f0':'#050';g.lineWidth=co?2.4:1.6;g.stroke()}
  const m=new T.CanvasTexture(c);m.flipY=false;m.anisotropy=8;U.M.value=m;
  const G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(pos,3));G.setAttribute('normal',new T.BufferAttribute(nor,3));G.setAttribute('uv',new T.BufferAttribute(uv,2));G.setIndex(new T.BufferAttribute(ix,1));
  S.add(new T.Mesh(G,new T.ShaderMaterial({uniforms:U,vertexShader:`varying vec3 p,n;varying vec2 u;void main(){p=position;n=normal;u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D A,B,M;uniform float gan;varying vec3 p,n;varying vec2 u;${UV}
  vec3 brasa(float v){vec3 a=vec3(.40,.06,.36),b=vec3(1.,.27,.60),c=vec3(1.,.58,.34),d=vec3(1.,.93,.66);
    return v<.35?mix(vec3(0.),a,v/.35):v<.65?mix(a,b,(v-.35)/.3):v<.86?mix(b,c,(v-.65)/.21):mix(c,d,(v-.86)/.14);}
  void main(){vec3 m=texture2D(M,u).rgb;vec2 d=uvd(p);float en=caja(d);vec4 b=texture2D(B,d);vec2 a=texture2D(A,d).rg*en;
    vec3 N=normalize(n);float alt=clamp(p.y/.62,0.,1.);
    vec3 mar=vec3(.018,.085,.15),tie=mix(vec3(.115,.055,.14),vec3(.36,.22,.38),pow(alt,.8));tie*=m.b>.5?1.25:.72;
    float tierra=smoothstep(.35,.65,m.r);vec3 base=mix(mar,tie,tierra);
    float luna=.42+.75*max(0.,dot(N,normalize(vec3(-.55,.62,-.35))));
    vec2 gr=(b.gb-.5)*2.;float lz=b.r*b.r*en;vec3 L=normalize(vec3(gr.x*2.2,.55,gr.y*2.2));
    float dif=pow(max(0.,dot(N,L)),1.4);
    vec3 col=base*luna+(base*2.2+vec3(.10,.035,.10)*tierra+vec3(.012,.04,.06))*vec3(1.,.72,.95)*lz*dif*8.5*gan;
    col+=brasa(a.g)*(.30+.7*a.g);
    col+=vec3(1.,.72,.92)*a.r*a.r*.5*gan;
    col=mix(col,vec3(1.,.90,.97),smoothstep(.25,.9,m.g)*(m.b>.0||m.g>.6?.72:.25));
    col=mix(col,vec3(.42,.32,.45),smoothstep(.12,.33,m.g)*(1.-smoothstep(.34,.5,m.g))*.55);
    vec2 q=abs(vec2((p.x+0.)/15.6,(p.z)/16.6));float bo=smoothstep(.62,1.,max(q.x,q.y));
    gl_FragColor=vec4(mix(col,vec3(.082,.039,.106),bo),1.);}`})));
}

let nubes,nPos,nOrd;
function crearNubes(){
  const tot=new Float32Array(MX*MY);for(let m=0;m<60;m++)for(let c=0;c<MX*MY;c++)tot[c]=Math.max(tot[c],nubeMin[m*MX*MY+c]);
  const p=[],s=[];let q=1;
  for(let j=0;j<MY;j++)for(let i=0;i<MX;i++){const v=tot[j*MX+i];if(v<.05)continue;const n=Math.ceil(1+4.5*v);
    for(let k=0;k<n;k++){q++;const h=semilla(q*1.7),ab=.13*(1+h);
      p.push(X(LON0+(i+.5+(semilla(q)-.5)*1.3+(semilla(q+9)-.5)*ab*4)/MX*16),.72+h*(.35+.75*v),Z(LAT1-(j+.5+(semilla(q*3.1)-.5)*1.3)/MY*19));
      s.push(.34+.34*semilla(q*2.3)+.14*h,semilla(q*5.9),h)}}
  nPos=new Float32Array(p);const N=p.length/3,G=new T.BufferGeometry();nOrd=new Uint32Array(N).map((_,i)=>i);
  G.setAttribute('position',new T.BufferAttribute(nPos,3));G.setAttribute('s',new T.BufferAttribute(new Float32Array(s),3));G.setIndex(new T.BufferAttribute(nOrd,1));
  // copo de nube
  const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');
  for(let k=0;k<46;k++){const a=semilla(k+.3)*6.283,r=34*Math.sqrt(semilla(k*7.7)),x=64+Math.cos(a)*r,y=64+Math.sin(a)*r*.8,z=9+17*semilla(k*3.3),d=g.createRadialGradient(x,y,0,x,y,z);
    d.addColorStop(0,'rgba(255,255,255,.17)');d.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=d;g.fillRect(0,0,128,128)}
  U.N={value:new T.CanvasTexture(c)};
  nubes=new T.Points(G,new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  vertexShader:`uniform sampler2D A,B;uniform float px,gan;attribute vec3 s;varying vec4 col;varying float g;varying float r;${UV}
  void main(){vec2 d=uvd(position);vec4 b=texture2D(B,d);float i=texture2D(A,d).r;float v=smoothstep(.02,.35,b.a);
    float nuc=1.-abs(s.z-.35)*.8;float lz=(1.-exp(-(i*i*2.6*nuc+b.r*b.r*1.7)))*gan;
    vec3 sombra=mix(vec3(.085,.055,.115),vec3(.27,.20,.32),s.z);
    vec3 luz=mix(vec3(.90,.16,.60),vec3(1.,.66,.80),smoothstep(.35,1.,lz));
    col=vec4(sombra+luz*lz*.9,v*(.30+.2*s.z));g=lz;r=s.y*6.283;
    vec4 e=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*e;gl_PointSize=v<.01?0.:s.x*px/-e.z;}`,
  fragmentShader:`uniform sampler2D N;varying vec4 col;varying float g;varying float r;void main(){vec2 q=gl_PointCoord-.5;float c=cos(r),k=sin(r);float a=texture2D(N,mat2(c,-k,k,c)*q+.5).a;
    a*=smoothstep(.5,.3,length(q));float sm=1.-.35*smoothstep(-.1,.45,q.y)*(1.-min(1.,g*2.));float o=a*col.a;gl_FragColor=vec4(col.rgb*sm*o,o);}`}));
  nubes.frustumCulled=false;nubes.renderOrder=2;S.add(nubes);
}
let ordAz=9;
function ordenar(){if(Math.abs(cam.az-ordAz)<.08)return;ordAz=cam.az;const a=Math.sin(cam.az),b=Math.cos(cam.az),d=new Float32Array(nOrd.length);
  for(let i=0;i<d.length;i++)d[i]=nPos[i*3]*a+nPos[i*3+2]*b;nOrd.sort((x,y)=>d[x]-d[y]);nubes.geometry.index.needsUpdate=true}

/* ramas: árbol mínimo que une los cuadros encendidos de cada relámpago */
const NS=5000,rP=new Float32Array(NS*12),rQ=new Float32Array(NS*12),rI=new Float32Array(NS*16).fill(-99);let rn=0,rMesh,sucio0=1e9,sucio1=-1;
function crearRamas(){const G=new T.BufferGeometry(),ix=new Uint32Array(NS*6);for(let i=0;i<NS;i++)ix.set([i*4,i*4+1,i*4+2,i*4+2,i*4+1,i*4+3],i*6);
  G.setAttribute('position',new T.BufferAttribute(rP,3));G.setAttribute('q',new T.BufferAttribute(rQ,3));G.setAttribute('i',new T.BufferAttribute(rI,4));G.setIndex(new T.BufferAttribute(ix,1));
  for(const k of['position','q','i'])G.attributes[k].setUsage(T.DynamicDrawUsage);
  rMesh=new T.Mesh(G,new T.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,depthTest:false,side:T.DoubleSide,blending:T.AdditiveBlending,
  vertexShader:`uniform vec2 res;uniform float tm,gan;attribute vec3 q;attribute vec4 i;varying float a,l;
  void main(){float e=tm-i.x;float f=e<0.?0.:exp(-e/i.y)*(e<.03?e/.03:1.);a=f*gan;l=sign(i.w);vec4 P=projectionMatrix*modelViewMatrix*vec4(position,1.),Q=projectionMatrix*modelViewMatrix*vec4(q,1.);
    vec2 d=(Q.xy/Q.w-P.xy/P.w)*res;d=length(d)<.001?vec2(1.,0.):normalize(d);vec2 n=vec2(-d.y,d.x)*i.z*(abs(i.w)>1.5?-1.:1.);P.xy+=n*l*2.*P.w/res;
    if(a<.01)P=vec4(2.,2.,2.,1.);gl_Position=P;}`,
  fragmentShader:`varying float a,l;void main(){float d=abs(l);float n=smoothstep(.34,.0,d),h=pow(1.-d,2.2);gl_FragColor=vec4((vec3(1.,.97,1.)*n*1.3+vec3(1.,.36,.72)*h*.55)*a,1.);}`}));
  rMesh.frustumCulled=false;rMesh.renderOrder=3;S.add(rMesh)}
function tramo(a,b,nac,vida,gr){const n=rn;rn=(rn+1)%NS;
  // extremos: 0 y 1 en a, 2 y 3 en b (el sentido se invierte en b)
  for(let v=0;v<4;v++){const p=v<2?a:b,q=v<2?b:a,l=[1,-1,2,-2][v];rP.set(p,(n*4+v)*3);rQ.set(q,(n*4+v)*3);rI.set([nac,vida,gr,l],(n*4+v)*4)}
  sucio0=Math.min(sucio0,n);sucio1=Math.max(sucio1,n)}
function rama(f,i,ahora,fuerte){
  let ev=[];for(let k=f[5];k<f[5]+f[6];k++)ev.push([E[k*3]/100,E[k*3+1]/100,E[k*3+2],k]);
  if(ev.length<3)return;ev.sort((a,b)=>b[2]-a[2]);ev=ev.slice(0,fuerte?90:26);
  const n=ev.length,P=ev.map(e=>[X(e[1]+(semilla(e[3])-.5)*.09),1.02+semilla(i+.5)*.16+(semilla(e[3]*1.3)-.5)*.13,Z(e[0]+(semilla(e[3]*2.1)-.5)*.09)]);
  const de=new Float32Array(n).fill(1e9),pa=new Int16Array(n),ll=new Float32Array(n),ya=new Uint8Array(n);let u=0;ya[0]=1;
  const largo=f[4]>=100,gr=fuerte?11:largo?8:4+Math.min(3,f[4]/30),vida=fuerte?.75:.16+Math.min(.25,f[3]/3500);
  for(let s=1;s<n;s++){for(let k=0;k<n;k++)if(!ya[k]){const d=(P[k][0]-P[u][0])**2+(P[k][2]-P[u][2])**2;if(d<de[k]){de[k]=d;pa[k]=u}}
    let m=-1;for(let k=0;k<n;k++)if(!ya[k]&&(m<0||de[k]<de[m]))m=k;ya[m]=1;u=m;const a=P[pa[m]],b=P[m],L=Math.sqrt(de[m]);ll[m]=ll[pa[m]]+L;let pr0=a;
    for(let c=1;c<=3;c++){const w=c/3,j=c<3?L*.3:0,q=[a[0]+(b[0]-a[0])*w+(semilla(m*3+c+i)-.5)*j,a[1]+(b[1]-a[1])*w+(semilla(m*5+c+i)-.5)*j,a[2]+(b[2]-a[2])*w+(semilla(m*7+c+i)-.5)*j];
      tramo(pr0,q,ahora+(ll[pa[m]]+L*w)*(fuerte?.42:.07),vida,gr*(s<n*.3?1:.62));pr0=q}}
}
function encender(i,ahora,fuerte){const f=F[i],n=1+Math.min(3,f[3]/350|0);for(let k=0;k<n;k++)pulsos.push([ahora+k*(fuerte?.3:.085),i,(fuerte?.75:1.15)*(1-.2*k)]);rama(f,i,ahora,fuerte);if(son)trueno(f)}

/* ---------- luz y huella ---------- */
const lumA=new Float32Array(MX*MY),tmp=new Float32Array(MX*MY);
function luces(dt){
  const k=Math.exp(-dt/(suave?.5:.13)),sx=NX/MX,sy=NY/MY,LR=Math.log1p(REF*4);lumA.fill(0);
  for(let j=0,c=0;j<NY;j++)for(let i=0;i<NX;i++,c++){let v=inst[c];if(v>.002){v*=k;inst[c]=v;lumA[(j/sy|0)*MX+(i/sx|0)]+=v}else inst[c]=0;
    const q=c*4;dA[q]=Math.min(255,Math.sqrt(v/2.4)*255);const h=huella[c];dA[q+1]=h<.01?0:Math.min(255,Math.pow(Math.log1p(h*4)/LR,1.5)*255)}
  for(let r=0;r<4;r++){ // desenfoque amplio
    for(let j=0;j<MY;j++)for(let i=0;i<MX;i++){const a=j*MX;tmp[a+i]=(lumA[a+Math.max(0,i-2)]+lumA[a+Math.max(0,i-1)]+lumA[a+i]+lumA[a+Math.min(MX-1,i+1)]+lumA[a+Math.min(MX-1,i+2)])/5}
    for(let j=0;j<MY;j++)for(let i=0;i<MX;i++){const y=d=>tmp[Math.max(0,Math.min(MY-1,j+d))*MX+i];lumA[j*MX+i]=(y(-2)+y(-1)+y(0)+y(1)+y(2))/5}}
  const mm=Math.min(58.999,Math.max(0,t/600-.5)),m0=mm|0,w=mm-m0,Q=MX*MY;
  for(let j=0,c=0;j<MY;j++)for(let i=0;i<MX;i++,c++){const gx=lumA[c+(i<MX-1?1:0)]-lumA[c-(i?1:0)],gz=lumA[c+(j<MY-1?MX:0)]-lumA[c-(j?MX:0)],l=Math.hypot(gx,gz)+lumA[c]*.25+1e-5,q=c*4;
    dB[q]=Math.min(255,Math.sqrt(lumA[c]/5)*255);dB[q+1]=127.5+gx/l*127;dB[q+2]=127.5+gz/l*127;dB[q+3]=255*Math.min(1,nubeMin[m0*Q+c]*(1-w)+nubeMin[(m0+1)*Q+c]*w)}
  tA.needsUpdate=tB.needsUpdate=true}
function saltar(v){t=Math.max(0,Math.min(35999,v));huella.fill(0);idx=0;dentro=0;while(idx<F.length&&F[idx][0]<=t){estampar(F[idx],1,huella);dentro+=F[idx][7];contar(F[idx],idx);idx++}}

/* ---------- rótulos ---------- */
let TOR=[],LUG=[],GEO=[];
const CIU=[['Bogotá',4.65,-74.1,2550],['Medellín',6.25,-75.57,1500],['Cali',3.43,-76.52,1000],['Barranquilla',10.97,-74.8,0],['Quito',-.18,-78.47,2850],['Maracaibo',10.65,-71.64,0]].map(a=>({n:a[0],la:a[1],lo:a[2],h:a[3]*EX+.02}));
const km=(a,b,c,d)=>Math.hypot(a-c,(b-d)*Math.cos((a+c)/2*rad))*111.2;
function rotulo(o,k){o.e=document.createElement('div');o.e.className=k;if(k==='torm'){o.s=document.createElement('span');o.s.className='num';o.e.append(o.s,o.n)}else o.e.textContent=o.n;$('rotulos').append(o.e);o.k=k}
const enTierra=(la,lo)=>{for(const p of GEO)for(const r of p.r){let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>la)!==(b[1]>la)&&lo<(b[0]-a[0])*(la-a[1])/(b[1]-a[1])+a[0])c=!c}if(c)return true}return false};
function cerca(la,lo){let m=1e9,q=null;for(const l of LUG){const d=km(la,lo,l[2],l[3]);if(d<m){m=d;q=l}}return[q,m]}
const nom=l=>l[1]?l[0]+', '+l[1]:l[0];
function lugar(la,lo){const[q,m]=cerca(la,lo);return !q?'':enTierra(la,lo)||m<8?nom(q):'Mar, frente a '+q[0]}
function nombrar(){ // agrupa la hora en tormentas de 100 km de radio
  for(const o of TOR)o.e.remove();TOR=[];const b=new Map();for(const f of F){const k=Math.round(f[1]/20)+','+Math.round(f[2]/20);const c=b.get(k)||b.set(k,[0,0,0,0]).get(k);c[0]++;c[3]+=f[7];c[1]+=f[1]/100;c[2]+=f[2]/100}
  let P=[...b.values()].map(c=>[c[1]/c[0],c[2]/c[0],c[0]+2*c[3]]);
  while(TOR.length<11&&P.length){let m=0,q=null;for(const p of P){let s=0;for(const o of P){const d=km(p[0],p[1],o[0],o[1]);if(d<100)s+=o[2]*(1-d/140)}if(s>m){m=s;q=p}}if(m<9)break;
    const o={la:q[0],lo:q[1],c:0,h:.05,n:lugar(q[0],q[1])};
    // si buena parte de la tormenta está en Colombia, se centra y se nombra desde el lado colombiano
    let nt=0,nc=0,sa=0,so=0;for(const f of F)if(km(f[1]/100,f[2]/100,q[0],q[1])<=100){nt++;if(f[7]){nc++;sa+=f[1]/100;so+=f[2]/100}}
    if(nc>=nt*.3&&nc>0){o.la=sa/nc;o.lo=so/nc;let m=1e9;for(const l of LUG)if(l[4]){const d=km(o.la,o.lo,l[2],l[3]);if(d<m){m=d;o.n=nom(l)}}}
    rotulo(o,'torm');TOR.push(o);P=P.filter(p=>km(p[0],p[1],q[0],q[1])>135)}}
function contar(f,i){if(!i)for(const o of TOR)o.c=0;for(const o of TOR)if(km(f[1]/100,f[2]/100,o.la,o.lo)<=100)o.c++}
const v3=new T.Vector3();let W=1,H=1,cajas=[];
function medirCajas(){cajas=['titulo','guia','pie','punto','norma','legal'].map(i=>$(i).getBoundingClientRect()).filter(r=>r.width).map(r=>[r.left,r.top+(r.bottom>H-5?24:0),r.right,r.bottom])}
function ponerRotulos(){const oc=cajas.slice();for(const o of [...TOR].sort((a,b)=>b.c-a.c).concat(CIU)){v3.set(X(o.lo),o.h,Z(o.la)).project(C);const x=(v3.x+1)/2*W,y=(1-v3.y)/2*H,g=o.k==='torm',b=[x,y-(g?58:9),x+(g?Math.max(110,o.n.length*7.6+12):o.n.length*7+14),y+(g?0:9)];
    const ok=v3.z<1&&b[0]>4&&b[2]<W-4&&b[1]>4&&(!g||o.c>9)&&!oc.some(c=>b[0]<c[2]&&b[2]>c[0]&&b[1]<c[3]&&b[3]>c[1]);
    if(ok){oc.push(b);o.e.style.transform=`translate(${b[0].toFixed(1)}px,${b[1].toFixed(1)}px)`;if(g&&o.v!==o.c){o.v=o.c;o.s.textContent=nf(o.c)}}
    if(o.vis!==ok){o.vis=ok;o.e.style.visibility=ok?'visible':'hidden'}}}

/* ---------- línea de tiempo: una raya por relámpago ---------- */
const O=$('onda'),og=O.getContext('2d');let ob;
function dibOnda(){const w=O.clientWidth,h=O.clientHeight,d=Math.min(2,devicePixelRatio||1);O.width=w*d;O.height=h*d;ob=[0,1].map(si=>{const c=document.createElement('canvas');c.width=O.width;c.height=O.height;const g=c.getContext('2d');g.scale(d,d);
    for(const f of F){const a=Math.min(1,.06+f[4]/185),x=f[0]/36000*w,y=h*.5;g.globalAlpha=si?.35+.6*a:.2+.25*a;g.fillStyle=!si?'#cdb4cf':f[4]>=100?'#ffe38a':a>.45?'#ff9b62':'#ff5fb7';g.fillRect(x,y-a*y*.96,f[4]>=100?1.6:.7,a*h*.96)}return c})}
function pintarOnda(){if(!ob)return;const w=O.width,h=O.height,x=t/36000*w;og.clearRect(0,0,w,h);og.drawImage(ob[0],0,0);if(x>=1)og.drawImage(ob[1],0,0,x,h,0,0,x,h);og.fillStyle='#fff3fb';og.fillRect(x-1,0,2,h)}
const irA=e=>saltar((e.clientX-O.getBoundingClientRect().left)/O.clientWidth*36000);
O.onpointerdown=e=>{O.setPointerCapture(e.pointerId);irA(e)};O.onpointermove=e=>{if(e.buttons)irA(e)};
O.onkeydown=e=>{const d={ArrowRight:600,ArrowLeft:-600}[e.key];if(d){saltar(t+d);e.preventDefault()}};

/* ---------- trueno sintetizado ---------- */
let son=null,ultT=0;
function trueno(f){const n=son.currentTime;if(n-ultT<.22&&f[4]<100)return;if(n-ultT<.08)return;ultT=n;
  const s=son.createBufferSource(),b=son.createBiquadFilter(),g=son.createGain(),p=son.createStereoPanner(),v=Math.min(1,.12+f[4]/160),dur=.8+3.2*v;s.buffer=son.ruido;s.playbackRate.value=.45+.4*Math.random();b.type='lowpass';b.frequency.setValueAtTime(260+900*v,n);b.frequency.exponentialRampToValueAtTime(55,n+dur);
  g.gain.setValueAtTime(0,n);g.gain.linearRampToValueAtTime(.55*v,n+.03);g.gain.exponentialRampToValueAtTime(.0008,n+dur);v3.set(X(f[2]/100),1,Z(f[1]/100)).project(C);p.pan.value=Math.max(-1,Math.min(1,v3.x));s.connect(b).connect(g).connect(p).connect(son.sal);s.start(n,Math.random()*2,dur)}
$('b-son').onclick=()=>{try{if(son){son.close();son=null}else{son=new(window.AudioContext||webkitAudioContext)();const b=son.createBuffer(1,son.sampleRate*6,son.sampleRate),d=b.getChannelData(0);let l=0;for(let i=0;i<d.length;i++){l=(l+.06*(Math.random()*2-1))/1.015;d[i]=l*4.5}son.ruido=b;son.sal=son.createDynamicsCompressor();son.sal.connect(son.destination)}}catch(e){son=null}
  $('b-son').setAttribute('aria-pressed',!!son);$('b-son').textContent=son?'Silenciar truenos':'Oír los truenos'};

/* ---------- cámara ---------- */
const reen=()=>Math.max(1,1.02*Math.pow(1.45/Math.min(1.45,W/H),.78));
function camara(k){for(const c in cam)cam[c]+=(meta[c]-cam[c])*k;const d=cam.d*(cam.d>20?reen():1),r=Math.cos(cam.el)*d;C.position.set(cam.x+Math.sin(cam.az)*r,Math.sin(cam.el)*d,cam.z+Math.cos(cam.az)*r);C.lookAt(cam.x,.3,cam.z);C.updateMatrixWorld()}
const cv=$('cielo'),ded=new Map();let mov=0,sep=0;
const lim=()=>{meta.d=Math.max(6,Math.min(40,meta.d));meta.el=Math.max(.28,Math.min(1.54,meta.el));meta.x=Math.max(-8,Math.min(8,meta.x));meta.z=Math.max(-10,Math.min(9,meta.z))};
function correr(dx,dy){const s=meta.d*.00125,a=cam.az;meta.x-=(dx*Math.cos(a)+dy*Math.sin(a))*s;meta.z-=(dy*Math.cos(a)-dx*Math.sin(a))*s;lim()}
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);ded.set(e.pointerId,[e.clientX,e.clientY]);if(ded.size===1)mov=0;sep=0};
cv.onpointermove=e=>{const p=ded.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];ded.set(e.pointerId,[e.clientX,e.clientY]);mov+=Math.abs(dx)+Math.abs(dy);
  if(ded.size===2){const[a,b]=[...ded.values()],s=Math.hypot(a[0]-b[0],a[1]-b[1]);if(sep)meta.d*=sep/s;sep=s;correr(dx/2,dy/2)}
  else if(e.shiftKey||e.buttons===2)correr(dx,dy);else{meta.az-=dx*.005;meta.el+=dy*.004}lim()};
cv.onpointerup=cv.onpointercancel=e=>{const un=ded.size===1;ded.delete(e.pointerId);sep=0;if(un&&mov<6&&e.type==='pointerup')consultar(e)};
cv.oncontextmenu=e=>e.preventDefault();cv.addEventListener('wheel',e=>{e.preventDefault();meta.d*=Math.exp(e.deltaY*.0011);lim()},{passive:false});
cv.onkeydown=e=>{const m={ArrowLeft:['az',.12],ArrowRight:['az',-.12],ArrowUp:['el',.08],ArrowDown:['el',-.08],'+':['d',-2],'-':['d',2]}[e.key];if(m){meta[m[0]]+=m[1];lim();e.preventDefault()}if(e.key===' '){$('play').click();e.preventDefault()}};

/* tocar un lugar */
let lug=null;const aro=new T.Mesh(new T.RingGeometry(50/111.2-.025,50/111.2,72),new T.MeshBasicMaterial({color:0xffe38a,transparent:true,depthTest:false}));aro.rotation.x=-Math.PI/2;aro.renderOrder=4;aro.visible=false;S.add(aro);
function consultar(e){const r=new T.Raycaster();r.setFromCamera(new T.Vector2(e.clientX/W*2-1,1-e.clientY/H*2),C);const p=new T.Vector3();if(!r.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-.05),p))return;
  const la=4-p.z,lo=p.x/K-74;if(la<LAT0||la>LAT1||lo<LON0||lo>LON1)return cerrar();fijar(la,lo,lugar(la,lo).replace(/^(?!Mar)/,'Cerca de '))}
const cerrar=()=>{lug=null;aro.visible=false;$('punto').style.display='none';document.body.classList.remove('ficha');medirCajas()};$('p-x').onclick=cerrar;
function reloj(ms){const d=new Date(ms-18e6),h=d.getUTCHours();return(h%12||12)+':'+String(d.getUTCMinutes()).padStart(2,'0')+(h>11?' p. m.':' a. m.')}
let prox=-1;
function fijar(la,lo,n){lug=[la,lo,n];aro.position.set(X(lo),.05,Z(la));aro.visible=true;ficha()}
function ficha(){const[la,lo,n]=lug;let c=0,m=1e9;prox=-1;
  F.forEach((f,i)=>{if(km(f[1]/100,f[2]/100,la,lo)<=50)c++;for(let k=f[5];k<f[5]+f[6];k++){const d=km(E[k*3]/100,E[k*3+1]/100,la,lo);if(d<m){m=d;prox=i}}});
  $('p-l').textContent=n;$('p-v').style.display=prox<0?'none':'';
  if(prox<0){$('p-n').textContent='0';$('p-t').textContent='relámpagos en esta hora.';$('p-c').textContent=''}
  else{const s=Math.round(m/.343);$('p-n').textContent=m<8?'< 8 km':nf(Math.round(m))+' km';
    $('p-t').textContent='A esa distancia brilló el relámpago más cercano, a las '+reloj(t0+F[prox][0]*100)+' '+(m<=16?(m<8?'El trueno se habría oído en menos de 25 segundos.':'El trueno habría tardado unos '+s+' segundos en llegar.'):'Muy lejos para oír el trueno.');
    $('p-c').textContent=c?nf(c)+(c===1?' relámpago':' relámpagos')+' a menos de 50 km en esta hora.':'Ninguno a menos de 50 km en esta hora.'}
  $('punto').style.display='block';document.body.classList.add('ficha');document.body.style.setProperty('--pie',$('pie').offsetHeight+'px');medirCajas()}
$('p-v').onclick=()=>{const f=F[prox],d=km(f[1]/100,f[2]/100,lug[0],lug[1])/111;anda=false;saltar(f[0]-5);foco=prox;repite=1;Object.assign(meta,{az:0,el:1.05,d:Math.max(7,Math.min(30,d*2.6+5)),x:(X(f[2]/100)+X(lug[1]))/2,z:(Z(f[1]/100)+Z(lug[0]))/2});lim();botones()};

/* buscar municipio */
const pl=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();let ops=[],sel=0;
function listar(){const q=pl($('mun').value.trim());ops=!q?[]:LUG.filter(l=>l[4]).map(l=>[l,pl(l[0]).indexOf(q)]).filter(a=>a[1]>=0).sort((a,b)=>(a[1]>0)-(b[1]>0)||a[0][0].length-b[0][0].length||a[0][0].localeCompare(b[0][0])).slice(0,6).map(a=>a[0]);sel=0;pintarLista();
  if(q&&!ops.length){const li=document.createElement('li');li.textContent='No aparece ese municipio';$('lista').append(li)}}
function pintarLista(){$('lista').replaceChildren(...ops.map((l,i)=>{const li=document.createElement('li'),s=document.createElement('span');li.setAttribute('role','option');li.setAttribute('aria-selected',i===sel);s.textContent=l[1]?'  '+l[1]:'';li.append(l[0],s);li.onpointerdown=e=>{e.preventDefault();elegir(l)};return li}));$('mun').setAttribute('aria-expanded',!!ops.length)}
function elegir(l){$('mun').value=l[0];ops=[];pintarLista();$('mun').blur();fijar(l[2],l[3],nom(l));repite=0;Object.assign(meta,{az:-.1,el:.9,d:13,x:X(l[3]),z:Z(l[2])});lim();botones()}
$('mun').oninput=listar;$('mun').onfocus=e=>{e.target.select()};$('mun').onblur=()=>{ops=[];pintarLista()};
$('mun').onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){sel=(sel+(e.key==='ArrowDown'?1:ops.length-1))%Math.max(1,ops.length);pintarLista();e.preventDefault()}else if(e.key==='Enter'&&ops[sel])elegir(ops[sel]);else if(e.key==='Escape')e.target.blur()};
const verNorma=v=>{document.body.classList.toggle('norma',v);medirCajas()};$('b-norma').onclick=()=>{verNorma(true);$('n-x').focus()};$('n-x').onclick=()=>{verNorma(false);$('b-norma').focus()};
const verLegal=v=>{document.body.classList.toggle('legal',v);medirCajas()};$('b-legal').onclick=()=>{verNorma(false);verLegal(true);$('l-x').focus()};$('l-x').onclick=()=>{verLegal(false);$('b-legal').focus()};
addEventListener('keydown',e=>{if(e.key==='Escape'){verNorma(false);verLegal(false)}});

/* ---------- recorrido ---------- */
let paso=-1,repite=0,HERO=-1,foco=-1;
const PASOS=[
 ['Miras la noche desde el espacio','A 36.000 km de altura, el satélite GOES-19 vigila las nubes sin parar. No ve la lluvia: ve la luz que se escapa de cada nube cuando hay un relámpago.',()=>{vel=20;saltar(9000);Object.assign(meta,{az:-.1,el:1.05,d:27,x:-.8,z:.9})}],
 ['Nube que se enciende, relámpago','Aparece donde ocurrió y en el segundo en que ocurrió. Aquí va acelerado 20 veces: la luz de cada nube alcanza a iluminar el relieve.',()=>{const f=F[HERO];vel=20;saltar(18000);Object.assign(meta,{az:-.45,el:.62,d:11,x:X(f[2]/100),z:Z(f[1]/100)-.3})}],
 ['','',()=>{anda=false;saltar(F[HERO][0]-5);foco=HERO;repite=1;Object.assign(meta,{az:.1,el:.95,d:8.5,x:X(F[HERO][2]/100),z:Z(F[HERO][1]/100)})}],
 ['El suelo guarda la memoria','Donde más relampagueó, el color sube de magenta a naranja y a amarillo. Toca cualquier lugar, o busca tu municipio, para saber qué tan cerca estuvo.',()=>{anda=true;vel=20;saltar(33500);Object.assign(meta,{az:-.16,el:1.0,d:26,x:-1.1,z:2})}]];
function textoLargo(){if(HERO<0)return;const f=F[HERO],e=Math.round(f[4]/10)*10,B=LUG.find(l=>l[0]==='Bogotá'),me=F.filter(x=>x[4]>=100).length;let c=null;
  for(const n of['Zipaquirá','Fusagasugá','Girardot','Tunja','Ibagué','Manizales','Pereira','Neiva','Medellín','Bucaramanga','Cali']){const l=LUG.find(x=>x[0]===n&&x[4]);if(!l||!B)continue;const d=km(B[2],B[3],l[2],l[3]);if(d<f[4]*.98&&(!c||d>c[1]))c=[n,d]}
  const s=f[3]/1000;PASOS[2][0]='Este midió unos '+e+' km';PASOS[2][1]='Brilló cerca de '+lugar(f[1]/100,f[2]/100).replace(/^Mar, frente a /,'la costa de ')+'.'+(c?' De punta a punta, más que la línea recta entre Bogotá y '+c[0]+'.':'')+' Duró '+(s<1?'menos de un segundo':s.toFixed(1).replace('.',',')+' segundos')+'.'+(me?' En esa hora, '+(me===1?'uno pasó':me+' pasaron')+' de 100 km.':'')}
$('avance').innerHTML=PASOS.map(()=>'<i></i>').join('');
function irPaso(n){repite=0;anda=true;if(n>=PASOS.length||n<0){paso=-1;document.body.classList.remove('guia');vel=20;Object.assign(meta,{az:-.16,el:.72,d:27,x:-1.1,z:2.6})}
  else{paso=n;cerrar();document.body.classList.add('guia');const p=PASOS[n];$('g-t').textContent=p[0];$('g-p').textContent=p[1];$('g-sig').textContent=n===PASOS.length-1?'Explorar':'Siguiente';[...$('avance').children].forEach((e,i)=>e.className=i<=n?'si':'');p[2]()}
  botones();medirCajas()}
$('b-guia').onclick=()=>{if(HERO>=0)irPaso(0)};$('g-sig').onclick=()=>irPaso(paso+1);$('g-fin').onclick=()=>irPaso(-1);
function botones(){for(const b of document.querySelectorAll('[data-v]'))b.setAttribute('aria-pressed',+b.dataset.v===vel);$('ico').setAttribute('d',anda?'M2 1h4v14H2zM10 1h4v14h-4z':'M3 1l11 7-11 7z');$('play').setAttribute('aria-label',anda?'Pausar':'Reproducir');$('b-suave').setAttribute('aria-pressed',suave);const a=meta.el>1.45;$('b-vista').setAttribute('aria-pressed',a);U.gan.value=suave?.45:1}
$('play').onclick=()=>{anda=!anda;repite=0;botones()};
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{vel=+b.dataset.v;anda=true;repite=0;botones()});
$('b-suave').onclick=()=>{suave=!suave;botones()};
$('b-vista').onclick=()=>{Object.assign(meta,meta.el>1.45?{az:-.16,el:.72,d:27,x:-1.1,z:2.6}:{az:0,el:1.54,d:36,x:0,z:1.5});botones()};
document.querySelector('#pie details').ontoggle=()=>medirCajas();

/* ---------- reloj ---------- */
const hora=()=>reloj(t0+t*100);
let ant=0,txt=0,lentos=0,vv=-1;
function paso1(ahora,dt){ // un cuadro; ahora y dt en segundos
  U.tm.value=ahora;
  if(anda){t+=dt*10*vel;if(t>=36000){if(nuevo){const d=nuevo;nuevo=null;montar(d);saltar(0)}else saltar(0)}while(idx<F.length&&F[idx][0]<=t){const f=F[idx];estampar(f,1,huella);dentro+=f[7];contar(f,idx);encender(idx,ahora+Math.random()*.02,false);idx++}}
  if(repite&&ahora>repite){encender(foco,ahora+.05,true);repite=ahora+2.6}
  for(let k=pulsos.length;k--;)if(pulsos[k][0]<=ahora){estampar(F[pulsos[k][1]],pulsos[k][2],inst);pulsos[k]=pulsos[pulsos.length-1];pulsos.pop()}
  luces(dt);camara(1-Math.exp(-dt*2.6));ordenar();
  if(sucio1>=0){for(const[k,n]of[['position',12],['q',12],['i',16]]){const a=rMesh.geometry.attributes[k];a.updateRange.offset=sucio0*n;a.updateRange.count=(sucio1-sucio0+1)*n;a.needsUpdate=true}sucio0=1e9;sucio1=-1}
  R.render(S,C);ponerRotulos();pintarOnda();
  if(ahora-txt>.2){txt=ahora;$('hora').textContent=hora();$('cuenta').textContent=nf(dentro)+' dentro de Colombia'+estado();O.setAttribute('aria-valuenow',t/600|0);O.setAttribute('aria-valuetext',hora())}
  if(vv!==idx){vv=idx;$('vivo').textContent=nf(idx)}
}
function bucle(ms){const dt=Math.min(.1,(ms-ant)/1000||.016);ant=ms;paso1(ms/1000,dt);if(dt>.034)lentos++;else lentos=Math.max(0,lentos-.5);if(lentos>40&&pr>.75){pr*=.8;lentos=0;medir()}requestAnimationFrame(bucle)}
function medir(){W=innerWidth;H=innerHeight;R.setPixelRatio(pr);R.setSize(W,H,false);C.aspect=W/H;
  // deja la escena por encima de los controles
  C.setViewOffset(W,H,W>900?-W*.05:0,W>900?H*.02:H*-.06,W,H);C.updateProjectionMatrix();U.res.value.set(W,H);U.px.value=H*pr/(2*Math.tan(17*rad))*1.0;medirCajas();if(F.length)dibOnda()}

const baj={};async function traer(u){const r=await fetch(u);if(!r.ok)throw Error(u);const l=r.body.getReader(),p=[];for(;;){const{done,value}=await l.read();if(done)break;p.push(value);baj[u]=(baj[u]||0)+value.length;$('cuenta').textContent='Cargando la tormenta… '+(Object.values(baj).reduce((a,b)=>a+b)/1e6).toFixed(1).replace('.',',')+' MB'}return JSON.parse(await new Blob(p).text())}
const VIVO=document.querySelector('meta[name=datos-vivos]').content;let nuevo=null,vivo=false,hecho=0;
const estado=()=>{if(!vivo)return', hora grabada';const m=Math.max(0,Math.round((Date.now()-(t0+36e5))/6e4));return m<90?', hasta hace '+m+' min':', datos de hace '+Math.round(m/60)+' h'};
// los datos en vivo solo se aceptan si son números con la forma y el tamaño esperados
function revisar(d){const n=Number.isFinite,mal=()=>{throw Error('formato')};
  if(!d||!n(d.t0)||!Array.isArray(d.f)||!Array.isArray(d.e)||d.f.length>120000||d.e.length>6e6||d.e.length%3||!d.e.every(n))mal();
  let a=-1;for(const f of d.f){if(!Array.isArray(f)||f.length!==8||!f.every(n)||f[0]<a||f[0]>=36000||f[5]<0||f[6]<1||(f[5]+f[6])*3>d.e.length)mal();a=f[0]}
  return{t0:d.t0,f:d.f,e:d.e,fallos:n(d.fallos)?d.fallos:0,archivos:n(d.archivos)?d.archivos:180}}
async function traerVivo(){const r=await fetch(VIVO+'?v='+Math.floor(Date.now()/3e5));if(!r.ok)throw Error(r.status);return revisar(await r.json())}
function montar(d){
  F=d.f;E=d.e;t0=d.t0;HERO=-1;foco=-1;pulsos.length=0;inst.fill(0);
  F.forEach((f,i)=>{if(f[7]&&(HERO<0||f[4]>F[HERO][4]))HERO=i});if(HERO<0)F.forEach((f,i)=>{if(HERO<0||f[4]>F[HERO][4])HERO=i});
  const tot=new Float32Array(NX*NY);for(const f of F)estampar(f,1,tot);const o=tot.filter(v=>v>.01).sort();REF=Math.max(3,o.length?o[Math.floor(o.length*.997)]:3);
  // nubes: actividad suavizada unos 6 minutos y unos 25 km
  const Q=MX*MY,cr=new Float32Array(60*Q);for(const f of F){const m=Math.max(0,Math.min(59,f[0]/600|0));for(let k=f[5];k<f[5]+f[6];k++){const i=(E[k*3+1]/100-LON0)/16*MX|0,j=(LAT1-E[k*3]/100)/19*MY|0;if(i>=0&&j>=0&&i<MX&&j<MY)cr[m*Q+j*MX+i]++}}
  nubeMin=new Float32Array(60*Q);for(let m=0;m<60;m++)for(let j=1;j<MY-1;j++)for(let i=1;i<MX-1;i++){let s=0;for(let k=-6;k<=6;k++){const n=m+k;if(n<0||n>59)continue;const c=n*Q+j*MX+i;s+=(cr[c]+.5*(cr[c-1]+cr[c+1]+cr[c-MX]+cr[c+MX])+.25*(cr[c-MX-1]+cr[c-MX+1]+cr[c+MX-1]+cr[c+MX+1]))*Math.exp(-k*k/14)}nubeMin[m*Q+j*MX+i]=Math.min(1,Math.log1p(s)/6.2)}
  if(nubes){S.remove(nubes);nubes.geometry.dispose();nubes.material.dispose();U.N.value.dispose()}crearNubes();ordAz=9;
  nombrar();textoLargo();dibOnda();if(lug)ficha();
  const ini=new Date(t0-18e6),dia=ini.toLocaleDateString('es-CO',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'});
  $('vivo').nextSibling.textContent='relámpagos desde las '+reloj(Math.round(t0/6e4)*6e4);
  $('lema').textContent='Cada nube que se enciende es un relámpago real. Un satélite contó '+nf(F.length)+(vivo?' en la última hora disponible.':' en una hora, el '+dia+'.');
  if(vivo)$('d-vivo').textContent='Se actualiza solo: el visor repite la última hora disponible y la cambia cuando llega una más nueva. El retraso se ve junto al reloj.'+(d.fallos?' '+d.fallos+' de los '+d.archivos+' archivos de esta hora no se pudieron leer.':'')}
Promise.all([...['relieve.json','geo.json','lugares.json'].map(traer),VIVO?traerVivo().then(d=>{vivo=true;return d}).catch(()=>traer('datos.json')):traer('datos.json')]).then(([rel,geo,lu,d])=>{
  GEO=geo;LUG=lu;hecho=d.t0;suelo(rel,geo);crearRamas();for(const o of CIU)rotulo(o,'ciu');medir();montar(d);saltar(8400);botones();
  if(VIVO)setInterval(()=>traerVivo().then(d=>{if(d.t0>hecho){hecho=d.t0;vivo=true;nuevo=d}}).catch(()=>{}),3e5);
  addEventListener('resize',medir);document.fonts&&document.fonts.ready.then(medirCajas);
  // aviso de entrada: la escena no parpadea hasta que la persona elige
  let ya=null;try{ya=localStorage.getItem('aviso-v1')}catch(e){}
  if(ya){if(ya==='suave'){suave=true;botones()}}else{anda=false;botones();document.body.classList.add('aviso');$('a-si').focus();
    const entrar=m=>{if(m==='suave')suave=true;anda=true;document.body.classList.remove('aviso');botones();try{localStorage.setItem('aviso-v1',m)}catch(e){}$('cielo').focus({preventScroll:true})};
    $('a-si').onclick=()=>entrar('normal');$('a-su').onclick=()=>entrar('suave')}
  if(location.hostname==='localhost')window.prueba=(n,dt)=>{let a=window._a||10;for(let i=0;i<n;i++){a+=dt;paso1(a,dt)}window._a=a};
  if(!window.QUIETO)requestAnimationFrame(bucle);window.listo=1;
}).catch(e=>{$('cuenta').textContent='No se pudo abrir la escena. Recarga la página ('+e.message+').'});
}
