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
const U={A:{value:tA},B:{value:tB},M:{value:null},tm:{value:0},px:{value:1},res:{value:new T.Vector2(1,1)},gan:{value:1},cz:{value:99},ez:{value:1}};
const UV=`vec2 uvd(vec3 p){return vec2((p.x/${K.toFixed(6)}-8.+${'0.'})/16.+1.,(p.z+10.)/19.);}
float caja(vec2 u){vec2 e=smoothstep(vec2(0.),vec2(.03),u)*smoothstep(vec2(0.),vec2(.03),1.-u);return e.x*e.y;}`;
const cam={az:-.16,el:.72,d:27,x:-1.1,z:2.6,y:.3},meta={...cam};

let TIE=null,ALT=null;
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
  // lo mismo en pequeño, para saber si cada punto del corte es tierra o agua
  const mc=document.createElement('canvas');mc.width=768;mc.height=816;const mg=mc.getContext('2d');mg.drawImage(c,0,0,768,816);const md=mg.getImageData(0,0,768,816).data;TIE=new Uint8Array(768*816);for(let i=0;i<TIE.length;i++)TIE[i]=md[i*4]>128?1:0;ALT=rel;
  const m=new T.CanvasTexture(c);m.flipY=false;m.anisotropy=8;U.M.value=m;
  const G=new T.BufferGeometry();G.setAttribute('position',new T.BufferAttribute(pos,3));G.setAttribute('normal',new T.BufferAttribute(nor,3));G.setAttribute('uv',new T.BufferAttribute(uv,2));G.setIndex(new T.BufferAttribute(ix,1));
  S.add(new T.Mesh(G,new T.ShaderMaterial({uniforms:U,vertexShader:`uniform float ez;varying vec3 p,n;varying vec2 u;void main(){p=position;n=vec3(normal.x*ez,normal.y,normal.z*ez);u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,position.y*ez,position.z,1.);}`,
  fragmentShader:`uniform sampler2D A,B,M;uniform float gan,cz;varying vec3 p,n;varying vec2 u;${UV}
  vec3 brasa(float v){vec3 a=vec3(.40,.06,.36),b=vec3(1.,.27,.60),c=vec3(1.,.58,.34),d=vec3(1.,.93,.66);
    return v<.35?mix(vec3(0.),a,v/.35):v<.65?mix(a,b,(v-.35)/.3):v<.86?mix(b,c,(v-.65)/.21):mix(c,d,(v-.86)/.14);}
  void main(){if(p.z>cz)discard;vec3 m=texture2D(M,u).rgb;vec2 d=uvd(p);float en=caja(d);vec4 b=texture2D(B,d);vec2 a=texture2D(A,d).rg*en;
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
  vertexShader:`uniform sampler2D A,B;uniform float px,gan,cz,ez;attribute vec3 s;varying vec4 col;varying float g;varying float r;${UV}
  void main(){vec2 d=uvd(position);vec4 b=texture2D(B,d);float i=texture2D(A,d).r;float v=smoothstep(.02,.35,b.a);
    float nuc=1.-abs(s.z-.35)*.8;float lz=(1.-exp(-(i*i*2.6*nuc+b.r*b.r*1.7)))*gan;
    vec3 sombra=mix(vec3(.085,.055,.115),vec3(.27,.20,.32),s.z);
    vec3 luz=mix(vec3(.90,.16,.60),vec3(1.,.66,.80),smoothstep(.35,1.,lz));
    col=vec4(sombra+luz*lz*.9,v*(.30+.2*s.z));g=lz;r=s.y*6.283;
    vec4 e=modelViewMatrix*vec4(position.x,(position.y-.42*(ez-1.))*ez,position.z,1.);gl_Position=projectionMatrix*e;gl_PointSize=v<.01||position.z>cz+.45?0.:s.x*(1.+(ez-1.)*.6)*px/-e.z;if(position.z>cz+.45)gl_Position=vec4(2.,2.,2.,1.);}`,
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
  vertexShader:`uniform vec2 res;uniform float tm,gan,cz,ez;attribute vec3 q;attribute vec4 i;varying float a,l;
  void main(){float e=tm-i.x;float f=e<0.?0.:exp(-e/i.y)*(e<.03?e/.03:1.);a=f*gan;l=sign(i.w);vec4 P=projectionMatrix*modelViewMatrix*vec4(position.x,(position.y-.42*(ez-1.))*ez,position.z,1.),Q=projectionMatrix*modelViewMatrix*vec4(q.x,(q.y-.42*(ez-1.))*ez,q.z,1.);
    vec2 d=(Q.xy/Q.w-P.xy/P.w)*res;d=length(d)<.001?vec2(1.,0.):normalize(d);vec2 n=vec2(-d.y,d.x)*i.z*(abs(i.w)>1.5?-1.:1.);P.xy+=n*l*2.*P.w/res;
    if(a<.01||position.z>cz+.45||q.z>cz+.45)P=vec4(2.,2.,2.,1.);gl_Position=P;}`,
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
function subirRamas(){if(sucio1>=0){for(const[k,n]of[['position',12],['q',12],['i',16]]){const a=rMesh.geometry.attributes[k];a.updateRange.offset=sucio0*n;a.updateRange.count=(sucio1-sucio0+1)*n;a.needsUpdate=true}sucio0=1e9;sucio1=-1}}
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
function medirCajas(){cajas=['titulo','guia','pie','punto','norma','legal','panel','b-mapa','opc','diario'].map(i=>$(i).getBoundingClientRect()).filter(r=>r.width).map(r=>[r.left,r.top+(r.bottom>H-5?24:0),r.right,r.bottom])}
function ponerRotulos(){const oc=cajas.slice();if(corte)rotulosCorte(oc);for(const o of [...TOR].sort((a,b)=>b.c-a.c).concat(CIU)){v3.set(X(o.lo),o.h*U.ez.value,Z(o.la)).project(C);const x=(v3.x+1)/2*W,y=(1-v3.y)/2*H,g=o.k==='torm',b=[x,y-(g?58:9),x+(g?Math.max(110,o.n.length*7.6+12):o.n.length*7+14),y+(g?0:9)];
    const ok=!corte&&v3.z<1&&b[0]>4&&b[2]<W-4&&b[1]>4&&(!g||o.c>9)&&!oc.some(c=>b[0]<c[2]&&b[2]>c[0]&&b[1]<c[3]&&b[3]>c[1]);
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
function camara(k){for(const c in cam)cam[c]+=(meta[c]-cam[c])*k;const d=cam.d*(cam.d>20?reen():1),r=Math.cos(cam.el)*d;C.position.set(cam.x+Math.sin(cam.az)*r,Math.sin(cam.el)*d+cam.y-.3,cam.z+Math.cos(cam.az)*r);C.lookAt(cam.x,cam.y,cam.z);C.updateMatrixWorld()}
const cv=$('cielo'),ded=new Map();let mov=0,sep=0;
const lim=()=>{meta.d=Math.max(6,Math.min(40,meta.d));meta.el=Math.max(corte?.03:.28,Math.min(corte?.7:1.54,meta.el));if(corte)meta.az=Math.max(-.6,Math.min(.6,meta.az));meta.x=Math.max(-8,Math.min(8,meta.x));meta.z=Math.max(-10,Math.min(9,meta.z))};
function correr(dx,dy){const s=meta.d*.00125,a=cam.az;meta.x-=(dx*Math.cos(a)+dy*Math.sin(a))*s;meta.z-=(dy*Math.cos(a)-dx*Math.sin(a))*s;lim()}
cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);ded.set(e.pointerId,[e.clientX,e.clientY]);if(ded.size===1)mov=0;sep=0};
cv.onpointermove=e=>{const p=ded.get(e.pointerId);if(!p)return;const dx=e.clientX-p[0],dy=e.clientY-p[1];ded.set(e.pointerId,[e.clientX,e.clientY]);mov+=Math.abs(dx)+Math.abs(dy);
  if(ded.size===2){const[a,b]=[...ded.values()],s=Math.hypot(a[0]-b[0],a[1]-b[1]);if(sep)meta.d*=sep/s;sep=s;correr(dx/2,dy/2)}
  else if(corte){meta.x-=dx*meta.d*.00095;meta.el+=dy*.0028}else if(e.shiftKey||e.buttons===2)correr(dx,dy);else{meta.az-=dx*.005;meta.el+=dy*.004}lim()};
cv.onpointerup=cv.onpointercancel=e=>{const un=ded.size===1;ded.delete(e.pointerId);sep=0;if(un&&mov<6&&e.type==='pointerup'&&!corte)consultar(e)};
cv.oncontextmenu=e=>e.preventDefault();cv.addEventListener('wheel',e=>{e.preventDefault();meta.d*=Math.exp(e.deltaY*.0011);lim()},{passive:false});
cv.onkeydown=e=>{const m={ArrowLeft:['az',.12],ArrowRight:['az',-.12],ArrowUp:['el',.08],ArrowDown:['el',-.08],'+':['d',-2],'-':['d',2]}[e.key];if(m){meta[m[0]]+=m[1];lim();e.preventDefault()}if(e.key===' '){$('play').click();e.preventDefault()}};

/* tocar un lugar */
let lug=null;const aro=new T.Mesh(new T.RingGeometry(50/111.2-.025,50/111.2,72),new T.MeshBasicMaterial({color:0xffe38a,transparent:true,depthTest:false}));aro.rotation.x=-Math.PI/2;aro.renderOrder=4;aro.visible=false;S.add(aro);
function consultar(e){const r=new T.Raycaster();r.setFromCamera(new T.Vector2(e.clientX/W*2-1,1-e.clientY/H*2),C);const p=new T.Vector3();if(!r.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-.05),p))return;
  const la=4-p.z,lo=p.x/K-74;if(la<LAT0||la>LAT1||lo<LON0||lo>LON1)return cerrar();fijar(la,lo,lugar(la,lo).replace(/^(?!Mar)/,'Cerca de '))}
let elegido=null,sitio=null;const cerrar=()=>{lug=null;elegido=null;aro.visible=false;$('punto').style.display='none';document.body.classList.remove('ficha');medirCajas()};$('p-x').onclick=cerrar;
function reloj(ms){const d=new Date(ms-18e6),h=d.getUTCHours();return(h%12||12)+':'+String(d.getUTCMinutes()).padStart(2,'0')+(h>11?' p. m.':' a. m.')}
let prox=-1;
function fijar(la,lo,n){elegido=null;lug=[la,lo,n];aro.position.set(X(lo),.05,Z(la));aro.visible=true;ficha()}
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
function elegir(l){$('mun').value=l[0];ops=[];pintarLista();$('mun').blur();if(comp){$('mun').value='';if(corte)irCorte(l[2],l);else irMapa(l);return dibAfiche()}if(corte){$('mun').value='';return irCorte(l[2],l)}irMapa(l)}
function irMapa(l){fijar(l[2],l[3],nom(l));elegido=l;repite=0;Object.assign(meta,{az:-.1,el:.9,d:13,x:X(l[3]),z:Z(l[2])});lim();botones()}
$('mun').oninput=listar;$('mun').onfocus=e=>{e.target.select()};$('mun').onblur=()=>{ops=[];pintarLista()};
$('mun').onkeydown=e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){sel=(sel+(e.key==='ArrowDown'?1:ops.length-1))%Math.max(1,ops.length);pintarLista();e.preventDefault()}else if(e.key==='Enter'&&ops[sel])elegir(ops[sel]);else if(e.key==='Escape')e.target.blur()};
const verNorma=v=>{document.body.classList.toggle('norma',v);medirCajas()};$('b-norma').onclick=()=>{verNorma(true);$('n-x').focus()};$('n-x').onclick=()=>{verNorma(false);$('b-norma').focus()};
const verLegal=v=>{document.body.classList.toggle('legal',v);medirCajas()};$('b-legal').onclick=()=>{verNorma(false);verLegal(true);$('l-x').focus()};$('l-x').onclick=()=>{verLegal(false);$('b-legal').focus()};
addEventListener('keydown',e=>{if(e.key==='Escape'){verComp(false);verOpc(false);verNorma(false);verLegal(false)}});

/* ---------- corte del territorio ---------- */
let corte=false,cLat=4.65,cVis=-13,cara=null,cDib=1e9;const NC=768,ESC=2.3,FR=50;
const altura=(la,lo)=>{const x=(lo-RL.w)*12-.5,y=(RL.n-la)*12-.5,i=Math.max(0,Math.min(ALT.w-2,x|0)),j=Math.max(0,Math.min(ALT.h-2,y|0)),a=x-i,b=y-j,z=ALT.z,w=ALT.w,k=j*w+i;return((z[k]*(1-a)+z[k+1]*a)*(1-b)+(z[k+w]*(1-a)+z[k+w+1]*a)*b)*20};
const tierra=(la,lo)=>TIE[Math.max(0,Math.min(815,(RL.n-la)*24|0))*768+Math.max(0,Math.min(767,(lo-RL.w)*24|0))];
function crearCara(){const G=new T.BufferGeometry(),p=new Float32Array(NC*6),v=new Float32Array(NC*6),ix=[];for(let i=0;i<NC-1;i++)ix.push(i*2,i*2+1,i*2+2,i*2+2,i*2+1,i*2+3);
  G.setAttribute('position',new T.BufferAttribute(p,3));G.setAttribute('v',new T.BufferAttribute(v,3));G.setIndex(ix);
  cara=new T.Mesh(G,new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,
  vertexShader:`uniform float ez;attribute vec3 v;varying vec3 w,p;void main(){w=v;p=vec3(position.x,position.y*ez,position.z);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  // v: x = profundidad bajo la superficie, y = tierra (1) o agua (0), z = altura
  fragmentShader:`uniform sampler2D A,B;uniform float gan,ez;varying vec3 w,p;${UV}
  vec3 brasa(float v){vec3 a=vec3(.62,.14,.50),b=vec3(1.,.27,.60),c=vec3(1.,.58,.34),d=vec3(1.,.93,.66);return v<.4?mix(a,b,v/.4):v<.75?mix(b,c,(v-.4)/.35):mix(c,d,(v-.75)/.25);}
  void main(){vec2 d=uvd(p);float en=caja(d),h=0.;for(int i=-6;i<=6;i++)h=max(h,texture2D(A,d+vec2(0.,float(i)*.0039)).g);h*=en;float lz=texture2D(B,d).r;lz*=lz*en;
    float pr=w.x*ez,px=fwidth(pr);float t=step(.5,w.y);
    vec3 roca=mix(vec3(.23,.11,.27),vec3(.075,.035,.095),smoothstep(.1,-2.2,p.y));
    // rayado de corte, en diagonal, como en un plano
    float r=abs(fract((p.x+p.y)*3.2)-.5);roca+=vec3(.10,.055,.11)*(1.-smoothstep(.0,.055+fwidth((p.x+p.y)*3.2),r))*smoothstep(-2.,.2,p.y);
    vec3 agua=mix(vec3(.05,.24,.38),vec3(.02,.06,.10),smoothstep(0.,-1.9,p.y));
    vec3 col=mix(agua,roca,t);col+=vec3(.95,.35,.75)*lz*exp(-pr*2.4)*1.1*gan;
    col+=brasa(h)*h*exp(-pr*4.5)*.75;
    vec3 li=mix(vec3(1.,.95,.98),brasa(h),smoothstep(.12,.35,h));if(t<.5)li=mix(vec3(.45,.75,.92),brasa(h),smoothstep(.12,.35,h));
    col=mix(li,col,smoothstep(px*1.6,px*2.9,pr));
    float bo=smoothstep(.55,.95,abs(p.x)/15.6);gl_FragColor=vec4(mix(col,vec3(.082,.039,.106),bo),1.);}`,extensions:{derivatives:true}}));
  cara.frustumCulled=false;cara.renderOrder=1;cara.visible=false;S.add(cara)}
function dibCara(la){const p=cara.geometry.attributes.position.array,v=cara.geometry.attributes.v.array,z=Z(la);
  for(let i=0;i<NC;i++){const lo=RL.w+.05+i/(NC-1)*31.9,ti=tierra(la,lo),y=ti?altura(la,lo)*EX:0,k=i*6;p[k]=p[k+3]=X(lo);p[k+1]=y;p[k+4]=-1.4;p[k+2]=p[k+5]=z;v[k]=0;v[k+3]=y+1.4;v[k+1]=v[k+4]=ti}
  cara.geometry.attributes.position.needsUpdate=cara.geometry.attributes.v.needsUpdate=true}
// nombres del relieve: longitud aproximada por latitud; luego se ajustan a la cima o al fondo real del perfil
const GEOG=[['Cordillera Occidental',1,[[1.9,-77.4],[2.5,-76.95],[3.4,-76.7],[4.5,-76.4],[5.5,-76.05],[7,-76.15]]],['Valle del Cauca',-1,[[2.9,-76.45],[3.5,-76.35],[4.5,-76]]],['Cañón del Cauca',-1,[[5.2,-75.65],[6.5,-75.8],[7.2,-75.45]]],
 ['Cordillera Central',1,[[2,-76.5],[2.95,-76],[4,-75.6],[4.85,-75.35],[5.8,-75.3],[7,-75.3]]],['Valle del Magdalena',-1,[[2.4,-75.55],[3,-75.25],[4.2,-74.8],[5.2,-74.7],[6.5,-74.35],[7.4,-73.9],[8.6,-73.8]]],['Cordillera Oriental',1,[[2.6,-74.95],[3.6,-74.4],[4.6,-73.9],[5.7,-73],[6.4,-72.35],[7.2,-72.8],[8.2,-73.1]]],
 ['Andes',1,[[-4.6,-79.2],[-2,-78.7],[0,-78.2],[1.2,-77.6],[1.85,-77]]],['Sierra Nevada',1,[[10.3,-73.6],[11.05,-73.75]]],['Llanos',0,[[3.2,-71],[6.9,-70.8]]],['Amazonia',0,[[-4.6,-72.5],[2.4,-71.5]]],['Océano Pacífico',0,[[-4.6,-82.6],[1.4,-80.6],[7,-79.6]]],['Mar Caribe',0,[[9.6,-77.5],[14,-76]]],['Lago de Maracaibo',0,[[9.3,-71.6],[10.6,-71.5]]]];
const interp=(P,la)=>{if(la<P[0][0]||la>P[P.length-1][0])return null;for(let i=1;i<P.length;i++)if(la<=P[i][0]){const a=P[i-1],b=P[i];return a[1]+(b[1]-a[1])*(la-a[0])/(b[0]-a[0])}};
const CCOR=[['Pasto','Nariño'],['Cali','Valle del Cauca'],['Neiva','Huila'],['Bogotá',''],['Villavicencio','Meta'],['Ibagué','Tolima'],['Manizales','Caldas'],['Medellín','Antioquia'],['Quibdó','Chocó'],['Tunja','Boyacá'],['Yopal','Casanare'],['Bucaramanga','Santander'],['Cúcuta','Norte de Santander'],['Montería','Córdoba'],['Popayán','Cauca'],['Florencia','Caquetá'],['Mocoa','Putumayo'],['Leticia','Amazonas'],['Tumaco','Nariño'],['Santa Marta','Magdalena'],['Barranquilla','Atlántico'],['Valledupar','Cesar'],['Buenaventura','Valle del Cauca'],['Puerto Carreño','Vichada'],['Mitú','Vaupés'],['Sincelejo','Sucre']];
let marcas=[];const pool=[];
function prepararMarcas(){marcas=[];if(!LUG.length)return;const la=cLat;
  for(const m of W<700?[]:[0,4000])marcas.push({t:m?nf(m)+' m':'Nivel del mar',c:'esc',lo:-81.6,h:m,p:3});
  const ciudad=(t,lo,c,p)=>{const a=x=>tierra(la,x)?altura(la,x):0,m={t,c,lo,h:a(lo),p};m.hh=m.h;for(let d=0;d<1.5;d+=.1)m.hh=Math.max(m.hh,a(lo+d));marcas.push(m)};
  if(sitio)ciudad(sitio[0],sitio[3],'pro mio',5);else for(const[n,s]of CCOR){const l=LUG.find(x=>x[0]===n&&x[1]===s);if(l&&Math.abs(l[2]-la)<=.15)ciudad(n,l[3],'pro',2-Math.abs(l[2]-la))}
  for(const[n,s,P]of GEOG){let lo=interp(P,la);if(lo==null||sitio&&s<0)continue;if(s){let b=lo,m=-1e9;for(let d=-.42;d<=.42;d+=.04){const a=altura(la,lo+d)*s-Math.abs(d)*300;if(a>m){m=a;b=lo+d}}lo=b}marcas.push({s,t:n,c:n.match(/^(Océano|Mar|Lago)/)?'geo agua':'geo',lo,h:tierra(la,lo)?altura(la,lo):0,p:1})}
  marcas.sort((a,b)=>b.p-a.p);while(pool.length<marcas.length){const e=document.createElement('div');$('rotulos').append(e);pool.push(e)}
  pool.forEach((e,i)=>{const m=marcas[i];e.style.visibility='hidden';if(m){e.className=m.c;e.style.height='';e.textContent=m.t;m.w=e.offsetWidth}})}
function rotulosCorte(oc){const z=Z(cVis),quieto=Math.abs(cVis-cLat)<.12;marcas.forEach((m,i)=>{const e=pool[i];v3.set(X(m.lo),m.h*EX*U.ez.value,z).project(C);let x=(v3.x+1)/2*W,y=(1-v3.y)/2*H;
    if(m.c==='esc'){x=Math.max(W<700?8:24,x);y-=20}else if(m.c[0]==='p'){const b=y;v3.set(X(m.lo),m.hh*EX*U.ez.value,z).project(C);y=(1-v3.y)/2*H-(m.p===5?42:28);e.style.height=(b-y).toFixed(0)+'px'}else{x-=m.w/2;y+=m.s>0?-27:12}
    const b=[x-2,y,x+m.w+4,y+20],ok=m.p===5?quieto:quieto&&b[0]>2&&b[2]<W-2&&b[1]>4&&!oc.some(c=>b[0]<c[2]&&b[2]>c[0]&&b[1]<c[3]&&b[3]>c[1]);if(ok){oc.push(b);e.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`}e.style.visibility=ok?'visible':'hidden'})}
// planta de localización: contorno, relámpagos de la hora y línea de corte
let movio=false,asomo=0;const calma=matchMedia('(prefers-reduced-motion:reduce)').matches;const PL=$('planta'),pg=PL.getContext('2d');let fondoP=null;const PW=150,PH=178,pxl=lo=>(lo+82)/16*PW,pyl=la=>(14-la)/19*PH;
function dibPlanta(){const d=Math.min(2,devicePixelRatio||1);if(!fondoP){fondoP=document.createElement('canvas');fondoP.width=PL.width=PW*d;fondoP.height=PL.height=PH*d;const g=fondoP.getContext('2d');g.scale(d,d);
    for(const p of GEO){const co=p.n==='Colombia';g.beginPath();for(const r of p.r){r.forEach((q,i)=>i?g.lineTo(pxl(q[0]),pyl(q[1])):g.moveTo(pxl(q[0]),pyl(q[1])));g.closePath()}g.fillStyle=co?'#5a2f66':'#33193d';g.fill();if(co){g.strokeStyle='#fff3fb';g.lineWidth=1;g.stroke()}}
    g.fillStyle='rgba(255,155,98,.55)';for(const f of F)g.fillRect(pxl(f[2]/100)-.5,pyl(f[1]/100)-.5,1.2,1.2)}
  pg.setTransform(1,0,0,1,0,0);pg.clearRect(0,0,PL.width,PL.height);pg.drawImage(fondoP,0,0);pg.scale(d,d);const y=pyl(cVis),b=FR/111.2/19*PH;pg.fillStyle='rgba(255,227,138,.16)';pg.fillRect(0,y-b,PW,b*2);pg.fillStyle='#ffe38a';pg.fillRect(0,y-1,PW,2);
  // manija: dice que la línea se agarra; late hasta que alguien la mueve
  const mx=PW-17,my=Math.min(PH-14,Math.max(14,y));if(!movio&&!calma){const f=U.tm.value%1.6/1.6;pg.globalAlpha=1-f;pg.strokeStyle='#ffe38a';pg.lineWidth=2;pg.beginPath();pg.arc(mx,my,13+f*13,0,7);pg.stroke();pg.globalAlpha=1}
  pg.fillStyle='#ffe38a';pg.beginPath();pg.arc(mx,my,13,0,7);pg.fill();pg.strokeStyle='#2a0f2f';pg.lineWidth=2.4;pg.lineCap=pg.lineJoin='round';for(const s of[-1,1]){pg.beginPath();pg.moveTo(mx-4.5,my+s*3.5);pg.lineTo(mx,my+s*8);pg.lineTo(mx+4.5,my+s*3.5);pg.stroke()}}
function textosCorte(){const la=cLat,B=CCOR.map(([n,s])=>LUG.find(x=>x[0]===n&&x[1]===s)).filter(Boolean).sort((a,b)=>Math.abs(a[2]-la)-Math.abs(b[2]-la))[0];
  $('c-t').textContent=sitio?'Corte por '+sitio[0]:B&&Math.abs(B[2]-la)<.4?(Math.abs(B[2]-la)<=.15?'Corte por ':'Corte cerca de ')+B[0]:'Corte a '+Math.abs(la).toFixed(1).replace('.',',')+'° '+(la<0?'sur':'norte');
  let n=0,c=0;for(const f of F){const a=f[1]/100;if(Math.abs(a-la)*111.2>FR)continue;n++;if(sitio&&km(a,f[2]/100,sitio[2],sitio[3])<=FR)c++}
  $('c-p').textContent=(n?nf(n)+(n===1?' relámpago':' relámpagos'):'Ningún relámpago')+' junto a este corte en esta hora. '+(!sitio?(movio?'':'Arrastra la línea amarilla para moverlo.'):n?(c?nf(c):'Ninguno')+' a menos de '+FR+' km de '+sitio[0]+'.':'');
  PL.setAttribute('aria-valuenow',la.toFixed(1));PL.setAttribute('aria-valuetext',$('c-t').textContent);medirCajas()}
function ponerCorte(la,rapido){cLat=Math.max(-4.4,Math.min(13.4,la));if(rapido)cVis=cLat;meta.z=Z(cLat);if(W/H<.9){const a=interp(GEOG[3][2],cLat)??interp(GEOG[6][2],cLat);meta.x=X(a==null?-73.6:a+(cLat<2?1.2:.5))}else meta.x=X(-73.9);if(sitio){const m=W/H<.9?1.2:6.2;meta.x=W/H<.9?X(sitio[3]):Math.max(X(sitio[3]-m),Math.min(X(sitio[3]+m),meta.x))}dibPlanta();prepararMarcas();textosCorte()}
function irCorte(la,s,rapido){sitio=s||null;if(!s)$('mun').value='';ponerCorte(la,rapido)}
function masRayos(a,b){let m=-1,q=4.65;for(let la=a;la<=b;la+=.1){let n=0;for(const f of F)if(Math.abs(f[1]/100-la)*111.2<=FR)n++;if(n>m){m=n;q=la}}return q}
function verCorte(v){if(v===corte)return;corte=v;document.body.classList.toggle('corte',v);
  ponerBusca();const l=v?elegido:null;
  if(v){cerrar();verNorma(false);verLegal(false);movio=false;cVis=calma?99:-5;asomo=calma?0:2.6;cara.visible=true;Object.assign(meta,{az:0,el:.13,d:W/H<.9?16.5:15.2,x:X(W/H<.9?-75.1:-73.9),y:W/H<.9?-.1:1.75});if(F.length)irCorte(l?l[2]:masRayos(1,8),l)}
  else{sitio=null;$('mun').value='';Object.assign(meta,{az:-.16,el:.72,d:27,x:-1.1,z:2.6,y:.3});pool.forEach(e=>e.style.visibility='hidden')}botones();medirCajas()}
function moverCorte(dt){const k=1-Math.exp(-dt*2.4);U.ez.value+=((corte?ESC:1)-U.ez.value)*k;
  if(corte){const v=cVis;if(cVis===99)cVis=cLat;cVis+=(cLat+asomo-cVis)*(1-Math.exp(-dt*(asomo?2.2:3.2)));if(asomo&&cLat+asomo-cVis<.3)asomo=0;if(!movio&&!calma||Math.abs(v-cVis)>.001)dibPlanta()}else if(cara.visible){cVis-=dt*14;if(cVis<-13){cara.visible=false;U.cz.value=99}}
  if(cara.visible){U.cz.value=Z(cVis);if(Math.abs(cVis-cDib)>.002){dibCara(cVis);cDib=cVis}}}
$('b-corte').onclick=()=>{verCorte(true);$('b-mapa').focus({preventScroll:true})};$('b-mapa').onclick=()=>{verCorte(false);$('b-corte').focus({preventScroll:true})};
const deP=e=>{movio=true;asomo=0;irCorte(14-(e.clientY-PL.getBoundingClientRect().top)/PL.clientHeight*19,null,true)};
PL.onpointerdown=e=>{PL.setPointerCapture(e.pointerId);deP(e)};PL.onpointermove=e=>{if(e.buttons)deP(e)};
PL.onkeydown=e=>{const d={ArrowUp:.2,ArrowRight:.2,ArrowDown:-.2,ArrowLeft:-.2}[e.key];if(d){movio=true;asomo=0;irCorte(cLat+d,null,true);e.preventDefault()}};
document.querySelectorAll('[data-la]').forEach(b=>b.onclick=()=>irCorte(b.dataset.la==='max'?masRayos(-4.2,12.3):+b.dataset.la));

/* ---------- compartir ---------- */
let comp=false,afBlob=null,afNom='';const SITIO=document.querySelector('link[rel=canonical]').href;
function ponerBusca(){$(comp?'s-b':corte?'c-b':'t-b').append($('busca'));$('mun').placeholder=comp?'Elige un municipio':corte?'Busca un municipio':'¿Y en tu municipio?'}
const ficho=l=>pl(l[0]+' '+l[1]).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),elMun=()=>corte?sitio:elegido;
const enlace=()=>{const l=elMun();return SITIO+(l?'#'+ficho(l)+(corte?'/corte':''):corte?'#corte':'')};
function verComp(v){if(v===comp)return;comp=v;document.body.classList.toggle('comp',v);ponerBusca();if(v){verOpc(false);$('s-e').textContent='';$('mun').value='';dibAfiche();$('s-c').focus({preventScroll:true})}else $('b-comp').focus({preventScroll:true})}
// la imagen reúne la hora completa, como una fotografía de larga exposición
function dibAfiche(){const AW=1080,AH=1350,l=elMun(),L=l?[l[2],l[3]]:null,c0={...cam},t1=t,in0=inst.slice(),g0=U.gan.value,ar=aro.visible,v0=cVis,z0=U.cz.value,e0=U.ez.value,cv0=cara.visible;
  let n=0,m=1e9,q=null;const dis=F.map(f=>{if(!L)return f[7]?0:1e3;const d=km(f[1]/100,f[2]/100,L[0],L[1]);if(d<=FR)n++;return d});
  if(L)for(const f of F)for(let k=f[5];k<f[5]+f[6];k++){const d=km(E[k*3]/100,E[k*3+1]/100,L[0],L[1]);if(d<m){m=d;q=f}}
  const tot=F.reduce((a,f)=>a+f[7],0);let nc=0;if(corte)for(const f of F)if(Math.abs(f[1]/100-cLat)*111.2<=FR)nc++;
  W=AW;H=AH;R.setPixelRatio(1);R.setSize(AW,AH,false);C.aspect=AW/AH;U.res.value.set(AW,AH);U.px.value=AH/(2*Math.tan(17*rad));U.gan.value=.75;C.setViewOffset(AW,AH,0,corte?-AH*.02:-AH*.05,AW,AH);
  if(corte){cVis=cLat;U.cz.value=Z(cLat);U.ez.value=ESC;dibCara(cLat);cDib=cLat;cara.visible=true;Object.assign(cam,{az:0,el:.13,d:15,x:l?Math.max(X(-77.5),Math.min(X(-71),X(l[3]))):meta.x,y:.9,z:Z(cLat)})}
  else{U.cz.value=99;U.ez.value=1;cara.visible=false;Object.assign(cam,L?{az:-.1,el:.92,d:n?12:Math.max(12,Math.min(20,m/111*3.4+7)),x:X(L[1]),z:Z(L[0]),y:.1}:{az:-.1,el:1,d:20.4,x:X(-73.3),z:Z(4.3),y:0})}
  C.updateProjectionMatrix();camara(0);saltar(35999);rI.fill(-99);rn=0;inst.fill(0);
  const cerc=F.map((f,i)=>i).filter(i=>corte?Math.abs(F[i][1]/100-cLat)*111.2<=FR:dis[i]<(L?320:1)).sort((a,b)=>F[b][4]-F[a][4]).reduce((o,i)=>{if(o.length<16&&!o.some(j=>km(F[i][1]/100,F[i][2]/100,F[j][1]/100,F[j][2]/100)<(corte?70:L?38:75)))o.push(i);return o},[]);
  for(const i of cerc){estampar(F[i],.22,inst);rama(F[i],i,0,false)}
  for(let k=0;k<rI.length;k+=4)if(rI[k]>-99){rI[k]=U.tm.value-.03;rI[k+1]=9;rI[k+2]*=.75}
  sucio0=0;sucio1=NS-1;subirRamas();luces(0);
  for(let c=0;c<MX*MY;c++){let v=0;for(let k=0;k<60;k++)v=Math.max(v,nubeMin[k*MX*MY+c]);dB[c*4+3]=(corte?200:105)*Math.min(1,v)}
  aro.visible=!!L&&!corte;ordAz=9;ordenar();R.render(S,C);
  const g=$('afiche').getContext('2d');g.drawImage(R.domElement,0,0,AW,AH);
  let px=null;if(L){v3.set(X(L[1]),corte?(tierra(cLat,L[1])?altura(cLat,L[1]):0)*EX*ESC:.05,Z(corte?cLat:L[0])).project(C);px=[(v3.x+1)/2*AW,(1-v3.y)/2*AH]}
  // la escena vuelve a como estaba antes de mostrarse
  Object.assign(cam,c0);cVis=v0;cDib=1e9;U.cz.value=z0;U.ez.value=e0;U.gan.value=g0;cara.visible=cv0;aro.visible=ar;rI.fill(-99);rn=0;sucio0=0;sucio1=NS-1;subirRamas();saltar(t1);inst.set(in0);medir();if(corte&&cVis>-12)dibCara(cVis);camara(0);luces(0);ordAz=9;ordenar();R.render(S,C);
  // textos
  const sc=(y0,y1,a,b)=>{const s=g.createLinearGradient(0,y0,0,y1);s.addColorStop(0,`rgba(21,10,27,${a})`);s.addColorStop(1,`rgba(21,10,27,${b})`);g.fillStyle=s;g.fillRect(0,Math.min(y0,y1),AW,Math.abs(y1-y0))};sc(0,520,.96,0);sc(AH,AH-330,.97,0);
  const T1=(s,x,y,z,p,c)=>{g.font=p+' '+z+'px Overpass,sans-serif';g.fillStyle=c;g.fillText(s,x,y);return g.measureText(s).width},parte=(s,z,p,an)=>{g.font=p+' '+z+'px Overpass,sans-serif';const o=[''];for(const w of s.split(' ')){const u=o[o.length-1];if(u&&g.measureText(u+' '+w).width>an)o.push(w);else o[o.length-1]=u?u+' '+w:w}return o};
  let cab,fr;if(corte){cab=nf(nc);fr=(nc===1?'relámpago':'relámpagos')+' en una hora, junto al corte de Colombia '+(l?'por '+l[0]:$('c-t').textContent.replace(/^Corte /,''))}
  else if(!l){cab=nf(tot);fr=(tot===1?'relámpago':'relámpagos')+' en Colombia en una hora'}
  else if(n){cab=nf(n);fr=(n===1?'relámpago':'relámpagos')+' en una hora a menos de 50 km de '+l[0]}
  else if(q){cab=nf(Math.round(m))+' km';fr='de '+l[0]+' al relámpago más cercano, en una hora'}
  else{cab='0';fr='relámpagos en una hora cerca de '+l[0]}
  g.textBaseline='alphabetic';g.shadowColor='#150a1b';g.shadowBlur=18;T1(cab,58,218,190,600,'#fff3fb');let y=292;for(const s of parte(fr,46,600,AW-130)){T1(s,64,y,46,600,'#ffe38a');y+=56}
  if(px&&px[0]>20&&px[0]<AW-20){const s=l[0],al=corte?80:54;g.font='600 38px Overpass,sans-serif';const w=g.measureText(s).width,iz=px[0]+w+40>AW;g.strokeStyle='#ffe38a';g.lineWidth=3;g.beginPath();g.moveTo(px[0],px[1]);g.lineTo(px[0],px[1]-al);g.stroke();g.fillStyle='#ffe38a';g.beginPath();g.arc(px[0],px[1],7,0,7);g.fill();T1(s,iz?px[0]-w-14:px[0]+14,px[1]-al+28,38,600,'#ffe38a')}
  const d0=new Date(t0-18e6).toLocaleDateString('es-CO',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'}),mi=x=>Math.round(x/6e4)*6e4;
  T1('De '+reloj(mi(t0))+' a '+reloj(mi(t0+36e5))+', '+d0,64,AH-142,32,500,'#fff3fb');T1(SITIO.replace(/^https:\/\/|\/$/g,''),64,AH-92,32,600,'#ffe38a');T1('Interfase Studio. Datos: NOAA, satélite GOES-19',64,AH-48,26,400,'#cdb4cf');g.shadowBlur=0;
  $('afiche').setAttribute('aria-label',cab+' '+fr);afNom='relampagos-'+(l?ficho(l):'colombia')+'.jpg';afBlob=null;$('afiche').toBlob(b=>{afBlob=b;const f=b&&new File([b],afNom,{type:'image/jpeg'});$('s-c').style.display=f&&navigator.canShare&&navigator.canShare({files:[f]})?'':'none'},'image/jpeg',.93)}
const avisar=s=>$('s-e').textContent=s;
$('b-comp').onclick=()=>verComp(true);$('p-s').onclick=()=>verComp(true);$('s-x').onclick=()=>verComp(false);$('comp').onclick=e=>{if(e.target===$('comp'))verComp(false)};
const bajar=()=>{if(!afBlob)return;const a=document.createElement('a');a.href=URL.createObjectURL(afBlob);a.download=afNom;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2e4);avisar('Imagen descargada.')};$('s-d').onclick=bajar;
$('s-l').onclick=async()=>{const u=enlace();try{await navigator.clipboard.writeText(u);avisar('Enlace copiado.')}catch(e){avisar(u)}};
$('s-c').onclick=async()=>{if(!afBlob)return;const l=elMun();try{await navigator.share({files:[new File([afBlob],afNom,{type:'image/jpeg'})],text:'Relámpagos '+(l?'cerca de '+l[0]:'en Colombia')+', en vivo: '+enlace()})}catch(e){if(e.name!=='AbortError')bajar()}};
// enlace compartido: #municipio-departamento o #municipio-departamento/corte
function abrirEnlace(){const[a,b]=decodeURIComponent(location.hash.slice(1)).split('/'),l=a&&LUG.find(x=>x[4]&&ficho(x)===a);verComp(false);if(l){verCorte(false);irMapa(l)}if(b==='corte'||a==='corte')verCorte(true)}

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
$('b-guia').onclick=()=>{verOpc(false);if(HERO>=0){verCorte(false);irPaso(0)}};$('g-sig').onclick=()=>irPaso(paso+1);$('g-fin').onclick=()=>irPaso(-1);
function botones(){for(const b of document.querySelectorAll('[data-v]'))b.setAttribute('aria-pressed',+b.dataset.v===vel);$('ico').setAttribute('d',anda?'M2 1h4v14H2zM10 1h4v14h-4z':'M3 1l11 7-11 7z');$('play').setAttribute('aria-label',anda?'Pausar':'Reproducir');$('b-suave').setAttribute('aria-pressed',suave);const a=meta.el>1.45;$('b-vista').setAttribute('aria-pressed',a);U.gan.value=suave?.45:1}
$('play').onclick=()=>{anda=!anda;repite=0;botones()};
document.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{vel=+b.dataset.v;anda=true;repite=0;botones()});
$('b-suave').onclick=()=>{suave=!suave;botones()};
$('b-vista').onclick=()=>{verCorte(false);Object.assign(meta,meta.el>1.45?{az:-.16,el:.72,d:27,x:-1.1,z:2.6}:{az:0,el:1.54,d:36,x:0,z:1.5});botones()};
const verOpc=v=>{document.body.style.setProperty('--pie',$('pie').offsetHeight+'px');document.body.classList.toggle('opc',v);$('b-opc').setAttribute('aria-expanded',v);medirCajas()};$('b-opc').onclick=()=>verOpc(!document.body.classList.contains('opc'));
addEventListener('pointerdown',e=>{if(!e.target.closest('#opc,#b-opc'))verOpc(false)});document.querySelector('#opc details').ontoggle=()=>medirCajas();

/* ---------- reloj ---------- */
const hora=()=>reloj(t0+t*100);
let ant=0,txt=0,lentos=0,vv=-1;
function paso1(ahora,dt){ // un cuadro; ahora y dt en segundos
  U.tm.value=ahora;
  if(anda){t+=dt*10*vel;if(t>=36000){if(nuevo){const d=nuevo;nuevo=null;montar(d);saltar(0)}else saltar(0)}while(idx<F.length&&F[idx][0]<=t){const f=F[idx];estampar(f,1,huella);dentro+=f[7];contar(f,idx);encender(idx,ahora+Math.random()*.02,false);idx++}}
  if(repite&&ahora>repite){encender(foco,ahora+.05,true);repite=ahora+2.6}
  for(let k=pulsos.length;k--;)if(pulsos[k][0]<=ahora){estampar(F[pulsos[k][1]],pulsos[k][2],inst);pulsos[k]=pulsos[pulsos.length-1];pulsos.pop()}
  luces(dt);moverCorte(dt);camara(1-Math.exp(-dt*2.6));ordenar();
  subirRamas();
  R.render(S,C);ponerRotulos();pintarOnda();
  if(ahora-txt>.2){txt=ahora;$('hora').textContent=hora();$('cuenta').textContent=nf(idx)+' con mar y países vecinos'+estado();O.setAttribute('aria-valuenow',t/600|0);O.setAttribute('aria-valuetext',hora())}
  if(vv!==idx){vv=idx;$('vivo').textContent=nf(dentro)}
}
function bucle(ms){const dt=Math.min(.1,(ms-ant)/1000||.016);ant=ms;paso1(ms/1000,dt);if(dt>.034)lentos++;else lentos=Math.max(0,lentos-.5);if(lentos>40&&pr>.75){pr*=.8;lentos=0;medir()}requestAnimationFrame(bucle)}
function medir(){W=innerWidth;H=innerHeight;R.setPixelRatio(pr);R.setSize(W,H,false);C.aspect=W/H;
  // deja la escena por encima de los controles
  C.setViewOffset(W,H,W>900?-W*.05:0,W>900?H*.02:H*-.06,W,H);C.updateProjectionMatrix();U.res.value.set(W,H);U.px.value=H*pr/(2*Math.tan(17*rad))*1.0;medirCajas();if(F.length)dibOnda()}

const baj={};async function traer(u){const r=await fetch(u);if(!r.ok)throw Error(u);const l=r.body.getReader(),p=[];for(;;){const{done,value}=await l.read();if(done)break;p.push(value);baj[u]=(baj[u]||0)+value.length;$('cuenta').textContent='Cargando la tormenta… '+(Object.values(baj).reduce((a,b)=>a+b)/1e6).toFixed(1).replace('.',',')+' MB'}return JSON.parse(await new Blob(p).text())}
// el periódico de ayer se asoma solo si ya hay una edición
fetch(document.querySelector('meta[name=diario]').content).then(r=>r.ok?r.json():0).then(d=>{if(!Array.isArray(d)||!d[0]||typeof d[0][1]!=='string')return;$('d-t').textContent=d[0][1].slice(0,60);$('diario').setAttribute('aria-label','El relámpago de ayer: '+d[0][1]);document.body.classList.add('hay-diario');medirCajas()}).catch(()=>{});
$('diario').addEventListener('click',()=>document.body.classList.add('visto'));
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
  nombrar();textoLargo();dibOnda();if(lug)ficha();fondoP=null;if(corte)ponerCorte(cLat);
  const ini=new Date(t0-18e6),dia=ini.toLocaleDateString('es-CO',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'});
  $('vivo').nextSibling.textContent='relámpagos en Colombia desde las '+reloj(Math.round(t0/6e4)*6e4).replace(/ /g,'\u00a0');
  $('lema').textContent='Datos reales del satélite GOES-19'+(vivo?'.':', '+dia+'.')+' No todos tocan el suelo.';
  if(vivo)$('d-vivo').textContent='Se actualiza solo: el visor repite la última hora disponible y la cambia cuando llega una más nueva. El retraso se ve junto al reloj.'+(d.fallos?' '+d.fallos+' de los '+d.archivos+' archivos de esta hora no se pudieron leer.':'')}
Promise.all([...['relieve.json','geo.json','lugares.json'].map(traer),VIVO?traerVivo().then(d=>{vivo=true;return d}).catch(()=>traer('datos.json')):traer('datos.json')]).then(([rel,geo,lu,d])=>{
  GEO=geo;LUG=lu;hecho=d.t0;suelo(rel,geo);crearRamas();crearCara();for(const o of CIU)rotulo(o,'ciu');medir();montar(d);saltar(8400);botones();try{abrirEnlace()}catch(e){}addEventListener('hashchange',()=>{try{abrirEnlace()}catch(e){}});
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
