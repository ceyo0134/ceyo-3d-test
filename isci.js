// Resimden 3D: her sey bu cihazda calisir. TripoSR (MIT, int8 ONNX) + silueta (arka plan silme) + onnxruntime-web.
import * as ort from './kutuphane/ort/ort.webgpu.bundle.min.mjs';
const YER=u=>new URL(u,import.meta.url).href, DEPO='ceyo3d-model-v1', YARICAP=.87, ESIK=Math.log(25);
ort.env.wasm.wasmPaths={wasm:YER('kutuphane/ort/ort-wasm-simd-threaded.asyncify.wasm')};
const cek=navigator.hardwareConcurrency||2;
ort.env.wasm.numThreads=self.crossOriginIsolated?Math.min(4,cek):1;
ort.env.logLevel='error';
const soyle=(tip,ek)=>postMessage({tip,...ek}), adim=(yazi,yuzde)=>soyle('adim',{yazi,yuzde});

let inen=0, toplam=1, motor=null, kodla=null, coz=null, sil=null;
async function getir(yol){
  const u=YER(yol); let d=null, r=null;
  try{d=await caches.open(DEPO);r=await d.match(u)}catch{d=null}
  if(r){const b=new Uint8Array(await r.arrayBuffer());inen+=b.length;adim('Model hazırlanıyor…',inen/toplam*100);return b}
  for(let den=0;;den++){
    const once=inen;
    try{
      r=await fetch(u); if(!r.ok)throw new Error('HTTP '+r.status);
      const o=r.body.getReader(), p=[]; let n=0;
      for(;;){const{done,value}=await o.read();if(done)break;p.push(value);n+=value.length;inen+=value.length;adim('Model telefona iniyor: '+Math.round(inen/1e6)+' / '+Math.round(toplam/1e6)+' MB (yalnızca ilk seferde)',inen/toplam*100)}
      const b=new Uint8Array(n); let i=0; for(const x of p){b.set(x,i);i+=x.length}
      if(d)try{await d.put(u,new Response(b))}catch{}
      return b;
    }catch(e){inen=once; if(den>=3)throw new Error('INDIRME '+e.message); await new Promise(s=>setTimeout(s,1500*(den+1)))}
  }
}
const oturum=(b,ep,ek)=>ort.InferenceSession.create(b,{executionProviders:[ep],graphOptimizationLevel:'all',...ek});

async function kodlayici(ep){
  const L=JSON.parse(new TextDecoder().decode(await getir('model/liste.json')));
  const graf=await getir('model/triplane_q8.onnx'); let veri=new Uint8Array(L.toplam), i=0;
  for(const [ad,boy] of L.parcalar){const b=await getir('model/'+ad);if(b.length!==boy)throw new Error('INDIRME eksik parca');veri.set(b,i);i+=boy}
  adim('Model açılıyor…');
  return oturum(graf,ep,{externalData:[{path:'triplane_q8.onnx.data',data:veri}]});
}
async function gpuVar(){try{return !!(navigator.gpu&&await navigator.gpu.requestAdapter({powerPreference:'high-performance'}))}catch{return false}}

const tuval=(w,h)=>new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true});
async function arkaPlan(bmp){
  const w=bmp.width,h=bmp.height,c=tuval(w,h); c.drawImage(bmp,0,0); const r=c.getImageData(0,0,w,h); let bos=0;
  for(let i=3;i<r.data.length;i+=4)if(r.data[i]<128)bos++;
  if(bos>w*h*.02)return r;
  adim('Arka plan siliniyor…');
  sil??=await oturum(await getir('model/silueta.onnx'),'wasm');
  const S=320,k=tuval(S,S); k.imageSmoothingQuality='high'; k.drawImage(bmp,0,0,S,S); const p=k.getImageData(0,0,S,S).data, x=new Float32Array(3*S*S);
  let en=1; for(let i=0;i<p.length;i++)if(i%4<3&&p[i]>en)en=p[i];
  const O=[.485,.456,.406],Q=[.229,.224,.225]; for(let i=0;i<S*S;i++)for(let j=0;j<3;j++)x[j*S*S+i]=(p[i*4+j]/en-O[j])/Q[j];
  const c1=await sil.run({[sil.inputNames[0]]:new ort.Tensor('float32',x,[1,3,S,S])}), m=c1[sil.outputNames[0]].data;
  let a=1e9,b=-1e9; for(let i=0;i<S*S;i++){a=Math.min(a,m[i]);b=Math.max(b,m[i])}
  const md=new ImageData(S,S); for(let i=0;i<S*S;i++){md.data[i*4+3]=255*(m[i]-a)/(b-a||1)}
  k.putImageData(md,0,0); const g=tuval(w,h); g.imageSmoothingQuality='high'; g.drawImage(k.canvas,0,0,w,h); const f=g.getImageData(0,0,w,h).data;
  for(let i=3;i<f.length;i+=4)r.data[i]=f[i];
  return r;
}
function cercevele(r){
  const w=r.width,h=r.height,d=r.data; let x0=w,y0=h,x1=-1,y1=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(d[(y*w+x)*4+3]>127){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  if(x1-x0<4||y1-y0<4)throw new Error('NESNEYOK');
  const S=512,c=tuval(w,h); c.putImageData(r,0,0); const bw=x1-x0+1,bh=y1-y0+1,o=S*.85/Math.max(bw,bh),k=tuval(S,S); k.imageSmoothingQuality='high';
  k.drawImage(c.canvas,x0,y0,bw,bh,(S-bw*o)/2,(S-bh*o)/2,bw*o,bh*o);
  const g=k.getImageData(0,0,S,S), q=g.data, t=new Float32Array(3*S*S);
  for(let i=0;i<S*S;i++){const a=q[i*4+3]/255;for(let j=0;j<3;j++)t[j*S*S+i]=q[i*4+j]/255*a+(1-a)*.5}
  return {t,onizle:k.canvas};
}

// Uc duzlemden 120 ozellik oku (iki yonlu dogrusal, kenar disi sifir), kucuk agla yogunluk/renk bul.
const K=40,D=64,PARCA=32768;
function ornekle(T,P,bas,n,F){
  const al=(pl,u,v,o)=>{ // u: genislik, v: yukseklik, -1..1
    const fx=((u+1)*D-1)/2,fy=((v+1)*D-1)/2,ix=Math.floor(fx),iy=Math.floor(fy),ax=fx-ix,ay=fy-iy;
    const w=[(1-ax)*(1-ay),ax*(1-ay),(1-ax)*ay,ax*ay];
    for(let q=0;q<4;q++){const x=ix+(q&1),y=iy+(q>>1);if(x<0||y<0||x>=D||y>=D||!w[q])continue;let i=(pl*K*D+y)*D+x;for(let k=0;k<K;k++,i+=D*D)F[o+k]+=w[q]*T[i]}
  };
  F.fill(0,0,n*120);
  for(let i=0;i<n;i++){const x=P[(bas+i)*3]/YARICAP,y=P[(bas+i)*3+1]/YARICAP,z=P[(bas+i)*3+2]/YARICAP;al(0,x,y,i*120);al(1,x,z,i*120+40);al(2,y,z,i*120+80)}
}
async function sor(T,P,n,ne,ilerle){
  const c=new Float32Array(n*(ne==='color'?3:1)), F=new Float32Array(PARCA*120), kat=ne==='color'?3:1;
  for(let b=0;b<n;b+=PARCA){
    const m=Math.min(PARCA,n-b); ornekle(T,P,b,m,F);
    const s=await coz.run({features:new ort.Tensor('float32',F.slice(0,m*120),[m,120])}); c.set(s[ne].data.subarray(0,m*kat),b*kat); ilerle?.((b+m)/n);
  }
  return c;
}
async function izgara(T,kat){
  const C=64,c1=C+1,N=C*kat,n1=N+1,yer=i=>-YARICAP+2*YARICAP*i; let P=new Float32Array(c1**3*3),j=0;
  for(let x=0;x<c1;x++)for(let y=0;y<c1;y++)for(let z=0;z<c1;z++){P[j++]=yer(x/C);P[j++]=yer(y/C);P[j++]=yer(z/C)}
  const k=await sor(T,P,c1**3,'density',v=>adim('Şekil çıkarılıyor…',v*30));
  for(let i=0;i<k.length;i++)k[i]=Math.log(k[i]+1e-9)-ESIK;
  const ci=(x,y,z)=>(x*c1+y)*c1+z, isr=new Uint8Array(C**3);
  for(let x=0;x<C;x++)for(let y=0;y<C;y++)for(let z=0;z<C;z++){let a=0;for(let q=0;q<8;q++)if(k[ci(x+(q&1),y+(q>>1&1),z+(q>>2))]>0)a++;
    if(a&&a<8)for(let u=-1;u<2;u++)for(let v=-1;v<2;v++)for(let w=-1;w<2;w++){const X=x+u,Y=y+v,Z=z+w;if(X>=0&&Y>=0&&Z>=0&&X<C&&Y<C&&Z<C)isr[(X*C+Y)*C+Z]=1}}
  const G=new Float32Array(n1**3), gor=new Uint8Array(n1**3), li=[];
  for(let x=0;x<=N;x++)for(let y=0;y<=N;y++)for(let z=0;z<=N;z++)G[(x*n1+y)*n1+z]=k[ci(Math.round(x/kat),Math.round(y/kat),Math.round(z/kat))]>0?1:-1;
  for(let x=0;x<C;x++)for(let y=0;y<C;y++)for(let z=0;z<C;z++)if(isr[(x*C+y)*C+z])for(let u=0;u<=kat;u++)for(let v=0;v<=kat;v++)for(let w=0;w<=kat;w++){const i=((x*kat+u)*n1+y*kat+v)*n1+z*kat+w;if(!gor[i]){gor[i]=1;li.push(i)}}
  if(!li.length)throw new Error('BOSMODEL');
  P=new Float32Array(li.length*3); li.forEach((i,q)=>{P[q*3]=yer((i/n1/n1|0)/N);P[q*3+1]=yer((i/n1|0)%n1/N);P[q*3+2]=yer(i%n1/N)});
  const f=await sor(T,P,li.length,'density',v=>adim('Şekil çıkarılıyor…',30+v*50));
  for(let q=0;q<li.length;q++)G[li[q]]=Math.log(f[q]+1e-9)-ESIK;
  // Dis kenari kapat ki model delik kalmasin.
  for(let a=0;a<n1;a++)for(let b=0;b<n1;b++)for(const s of [0,N])for(const i of [(s*n1+a)*n1+b,(a*n1+s)*n1+b,(a*n1+b)*n1+s])if(G[i]>0)G[i]=-1e-3;
  return {G,n1,N};
}
// Surface nets: yuzeyin gectigi her kucuk kupe bir nokta, komsu dort kupten bir dortgen.
function yuzey({G,n1,N}){
  const kose=new Int32Array(N**3).fill(-1), V=[], I=[], g=(x,y,z)=>G[(x*n1+y)*n1+z], h=(x,y,z)=>(x*N+y)*N+z;
  const E=[]; for(let a=0;a<8;a++)for(const b of [1,2,4])if(!(a&b))E.push([a,a|b]);
  const d=new Float32Array(8);
  for(let x=0;x<N;x++)for(let y=0;y<N;y++)for(let z=0;z<N;z++){
    let m=0; for(let q=0;q<8;q++){d[q]=g(x+(q&1),y+(q>>1&1),z+(q>>2));if(d[q]>0)m|=1<<q}
    if(!m||m===255)continue; let sx=0,sy=0,sz=0,s=0;
    for(const [a,b] of E)if((d[a]>0)!==(d[b]>0)){const t=d[a]/(d[a]-d[b]);sx+=(a&1)+t*((b&1)-(a&1));sy+=(a>>1&1)+t*((b>>1&1)-(a>>1&1));sz+=(a>>2)+t*((b>>2)-(a>>2));s++}
    kose[h(x,y,z)]=V.length/3; V.push((x+sx/s)/N,(y+sy/s)/N,(z+sz/s)/N);
  }
  const dort=(a,b,c,e,ters)=>ters?I.push(a,c,b,a,e,c):I.push(a,b,c,a,c,e);
  for(let x=0;x<N;x++)for(let y=0;y<N;y++)for(let z=0;z<N;z++){
    const s=g(x,y,z)>0;
    if(y&&z&&s!==g(x+1,y,z)>0)dort(kose[h(x,y-1,z-1)],kose[h(x,y,z-1)],kose[h(x,y,z)],kose[h(x,y-1,z)],!s);
    if(x&&z&&s!==g(x,y+1,z)>0)dort(kose[h(x-1,y,z-1)],kose[h(x-1,y,z)],kose[h(x,y,z)],kose[h(x,y,z-1)],!s);
    if(x&&y&&s!==g(x,y,z+1)>0)dort(kose[h(x-1,y-1,z)],kose[h(x,y-1,z)],kose[h(x,y,z)],kose[h(x-1,y,z)],!s);
  }
  // Havada kalan kucuk parcalari at.
  const n=V.length/3, u=Int32Array.from({length:n},(_,i)=>i), kok=i=>{while(u[i]!==i)i=u[i]=u[u[i]];return i};
  for(let i=0;i<I.length;i+=3){const a=kok(I[i]);u[kok(I[i+1])]=a;u[kok(I[i+2])]=kok(a)}
  const say=new Int32Array(n); let en=0; for(let i=0;i<n;i++)en=Math.max(en,++say[kok(i)]);
  const yeni=new Int32Array(n).fill(-1), P=[]; for(let i=0;i<n;i++)if(say[kok(i)]>=en*.03){yeni[i]=P.length/3;P.push(...[0,1,2].map(k=>-YARICAP+2*YARICAP*V[i*3+k]))}
  return {P:Float32Array.from(P),I:Uint32Array.from(I.filter((_,i)=>yeni[I[i-i%3]]>=0).map(i=>yeni[i]))};
}
function duzelt(P,I){ // hafif puruz giderme (Taubin, hacmi korur)
  const n=P.length/3; for(const l of [.5,-.53,.5,-.53]){const s=new Float32Array(P.length),a=new Uint16Array(n);
    for(let i=0;i<I.length;i+=3)for(let q=0;q<3;q++){const x=I[i+q],y=I[i+(q+1)%3];for(let k=0;k<3;k++)s[x*3+k]+=P[y*3+k];a[x]++}
    for(let i=0;i<n;i++)if(a[i])for(let k=0;k<3;k++)P[i*3+k]+=l*(s[i*3+k]/a[i]-P[i*3+k])}
}
function glb(P,I,R){
  const n=P.length/3, V=new Float32Array(n*3), N=new Float32Array(n*3), C=new Uint16Array(n*4);
  for(let i=0;i<n;i++){V[i*3]=P[i*3+1];V[i*3+1]=P[i*3+2];V[i*3+2]=P[i*3]; // z yukari -> y yukari, on yuz +z
    for(let k=0;k<3;k++){const s=Math.min(1,Math.max(0,R[i*3+k]));C[i*4+k]=65535*(s<=.04045?s/12.92:((s+.055)/1.055)**2.4)}C[i*4+3]=65535}
  for(let i=0;i<I.length;i+=3){const [a,b,c]=[I[i]*3,I[i+1]*3,I[i+2]*3],e=[0,1,2].map(k=>V[b+k]-V[a+k]),f=[0,1,2].map(k=>V[c+k]-V[a+k]),m=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];for(const j of [a,b,c])for(let k=0;k<3;k++)N[j+k]+=m[k]}
  const mn=[9,9,9],mx=[-9,-9,-9]; for(let i=0;i<n;i++){const l=Math.hypot(N[i*3],N[i*3+1],N[i*3+2]);if(l)for(let k=0;k<3;k++)N[i*3+k]/=l;else N[i*3+1]=1;for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],V[i*3+k]);mx[k]=Math.max(mx[k],V[i*3+k])}}
  const B=[V,N,C,I]; let o=0; const bv=B.map((b,i)=>{const r={buffer:0,byteOffset:o,byteLength:b.byteLength,target:i<3?34962:34963};o+=b.byteLength;return r});
  const j={asset:{version:'2.0',generator:'Ceyo 3D atolye (TripoSR)'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:'model'}],materials:[{pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.8}}],
    meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,COLOR_0:2},indices:3,material:0}]}],buffers:[{byteLength:o}],bufferViews:bv,
    accessors:[{bufferView:0,componentType:5126,count:n,type:'VEC3',min:mn,max:mx},{bufferView:1,componentType:5126,count:n,type:'VEC3'},{bufferView:2,componentType:5123,normalized:true,count:n,type:'VEC4'},{bufferView:3,componentType:5125,count:I.length,type:'SCALAR'}]};
  let js=new TextEncoder().encode(JSON.stringify(j)); const p=new Uint8Array(Math.ceil(js.length/4)*4).fill(32); p.set(js);
  const u=(...a)=>Uint32Array.from(a);
  return new Blob([u(0x46546C67,2,28+p.length+o,p.length,0x4E4F534A),p,u(o,0x004E4942),...B],{type:'model/gltf-binary'});
}

onmessage=async({data:{resim,kat,islemci}})=>{
  try{
    toplam=560e6; inen=0; const t0=performance.now();
    const {t,onizle}=cercevele(await arkaPlan(resim)); soyle('onizle',{bmp:await createImageBitmap(onizle)});
    const girdi=()=>({image:new ort.Tensor('float32',t,[1,3,512,512])}); let T=null;
    const dene=async ep=>{
      if(motor!==ep){await kodla?.release?.();kodla=null;kodla=await kodlayici(ep);motor=ep}
      soyle('motor',{ep,cekirdek:ort.env.wasm.numThreads}); adim(ep==='webgpu'?'Telefonun ekran kartı 3D\'yi düşünüyor…':'Telefonun işlemcisi 3D\'yi düşünüyor. Birkaç dakika sürebilir, sayfadan çıkma.');
      const c=await kodla.run(girdi()), d=c.triplane; const v=d.location==='cpu'||!d.getData?d.data:await d.getData(); for(let i=0;i<v.length;i+=997)if(!Number.isFinite(v[i]))throw new Error('bozuk sonuc'); return v.slice();
    };
    if(!islemci&&motor!=='wasm'&&await gpuVar()){try{T=await dene('webgpu')}catch(e){if(/^INDIRME/.test(e.message))throw e;console.warn('webgpu olmadi',e);motor=null;inen=0}}
    T??=await dene('wasm');
    coz??=await oturum(await getir('model/decoder.onnx'),'wasm');
    const {P,I}=yuzey(await izgara(T,kat)); duzelt(P,I);
    const R=await sor(T,P,P.length/3,'color',v=>adim('Renkler ekleniyor…',80+v*20));
    soyle('bitti',{blob:glb(P,I,R),ucgen:I.length/3,sure:(performance.now()-t0)/1000,ep:motor});
  }catch(e){console.error(e);soyle('hata',{mesaj:String(e?.message||e)})}
};
