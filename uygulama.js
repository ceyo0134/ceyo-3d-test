{
const $=id=>document.getElementById(id), DEPO='ceyo0134/ceyo-3d-test', API='https://api.github.com/repos/'+DEPO, TUR=600000;
let token=null, resim=null, bekleme=0, uGlb=null, uOn=null;
const oku=(d,k)=>{try{return d.getItem('ceyo3d_'+k)}catch{return null}};
const yaz=(d,k,v)=>{try{v==null?d.removeItem('ceyo3d_'+k):d.setItem('ceyo3d_'+k,v)}catch{}};
const durum=(t,h)=>{$('durum').textContent=t;$('durum').className=h?'hata':''};
const b64=b=>{let s='';b=new Uint8Array(b);for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(s)};
const coz64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const rastgele=n=>crypto.getRandomValues(new Uint8Array(n));
const goster=id=>{for(const x of ['giris','kurulum','ana'])$(x).hidden=x!==id};
const gh=(yol,ek={})=>fetch(API+yol,{cache:'no-store',...ek,headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...ek.headers}});

async function sifreAnahtari(sifre,tuz,tur){
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(sifre),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt:tuz,iterations:tur,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
let kasa=null;
async function basla(){
  if(new URLSearchParams(location.search).has('kurulum')){
    // kasa.json zaten varsa yeni dosya acilamaz; duzenleme sayfasina gonder.
    try{if((await fetch('kasa.json?t='+Date.now(),{cache:'no-store'})).ok){$('kasaBag').href='https://github.com/'+DEPO+'/edit/main/kasa.json';$('kasaBag').textContent="GitHub'da kasa.json'u değiştir (eskisini silip yapıştır)"}}catch{}
    goster('kurulum');durum('');return;
  }
  try{
    const r=await fetch('kasa.json?t='+Date.now(),{cache:'no-store'});
    if(r.status===404){goster('kurulum');durum('');return}
    if(!r.ok)throw new Error();
    kasa=await r.json();
  }catch{durum('Kasa dosyası okunamadı. kasa.json içine yalnızca kilitli metni yapıştırdığından emin ol, sonra sayfayı yenile.',true);return}
  token=oku(sessionStorage,'t');
  token?ac():(goster('giris'),durum(''));
}
$('giris').onsubmit=async e=>{
  e.preventDefault(); durum('Kontrol ediliyor…');
  try{
    const k=await sifreAnahtari($('sifre').value,coz64(kasa.tuz),kasa.tur);
    token=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:coz64(kasa.iv)},k,coz64(kasa.veri)));
  }catch{durum('Şifre yanlış.',true);return}
  yaz(sessionStorage,'t',token); $('sifre').value=''; ac();
};
$('kurulum').onsubmit=async e=>{
  e.preventDefault();
  if($('s1').value!==$('s2').value)return durum('İki şifre aynı değil.',true);
  token=$('anahtar').value.trim(); durum('Anahtar deneniyor…');
  try{const r=await gh('/actions/workflows/uret.yml');if(!r.ok)throw new Error()}catch{return durum('Anahtar çalışmadı. ceyo-3d-test reposunu seçip Actions iznini verdiğinden emin ol.',true)}
  const tuz=rastgele(16), iv=rastgele(12), k=await sifreAnahtari($('s1').value,tuz,TUR);
  const veri=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,new TextEncoder().encode(token));
  $('kilitli').value=JSON.stringify({tur:TUR,tuz:b64(tuz),iv:b64(iv),veri:b64(veri)});
  $('anahtar').value=$('s1').value=$('s2').value=''; token=null; $('son').hidden=false;
  durum('Kilitlendi. Şimdi alttaki adımları yap.'); $('son').scrollIntoView({behavior:'smooth'});
};
$('kopyala').onclick=async()=>{
  try{await navigator.clipboard.writeText($('kilitli').value);durum('Kopyalandı.')}
  catch{$('kilitli').select();durum('Kopyalanamadı, metni elle seçip kopyala.',true)}
};

function ac(){
  goster('ana');
  const is=oku(localStorage,'is');
  if(is){try{bekle(JSON.parse(is))}catch{yaz(localStorage,'is',null);durum('Resim seç.')}}
  else durum('Resim seç.');
}
const hazir=()=>{$('yap').disabled=!!bekleme||!resim;$('dur').hidden=!bekleme;$('dosya').disabled=!!bekleme;$('cubuk').hidden=!bekleme};
const modelGizle=()=>{document.querySelector('model-viewer')?.remove();if(uGlb)URL.revokeObjectURL(uGlb);uGlb=null;$('indir').hidden=true};

// Resmi sunucuya gidebilecek boyuta (en fazla ~60 bin karakter) kucult.
async function kucult(dosya){
  const b=await createImageBitmap(dosya);
  try{
    for(const boy of [768,640,512,384])for(const q of [.92,.8,.65]){
      const k=Math.min(1,boy/Math.max(b.width,b.height)), c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(b.width*k)); c.height=Math.max(1,Math.round(b.height*k)); c.getContext('2d').drawImage(b,0,0,c.width,c.height);
      let u=c.toDataURL('image/webp',q); if(!u.startsWith('data:image/webp'))u=c.toDataURL('image/png');
      if(u.length>58000&&u.startsWith('data:image/png')){ // webp yoksa: beyaz zemine JPEG
        const g=c.getContext('2d'); g.globalCompositeOperation='destination-over'; g.fillStyle='#fff'; g.fillRect(0,0,c.width,c.height); u=c.toDataURL('image/jpeg',q);
      }
      if(u.length<=58000)return u;
    }
    throw new Error('buyuk');
  }finally{b.close?.()}
}
$('dosya').onchange=async e=>{
  const f=e.target.files[0]; if(!f)return;
  try{
    resim=await kucult(f); modelGizle();
    $('onizle').src=resim; $('onizle').hidden=false; $('kup').style.display='none'; $('dosyaYazi').textContent='Resmi değiştir';
    durum('Hazır. 3D yap düğmesine bas.');
  }catch{resim=null;durum('Bu resim açılamadı. PNG veya JPG dene.',true)}
  hazir();
};
$('yap').onclick=async()=>{
  const is={is:[...rastgele(12)].map(x=>x.toString(16).padStart(2,'0')).join(''),anahtar:b64(rastgele(32)),an:Date.now()};
  modelGizle(); $('yap').disabled=true; durum('Resim sunucuya gönderiliyor…');
  try{
    const r=await gh('/actions/workflows/uret.yml/dispatches',{method:'POST',body:JSON.stringify({ref:'main',inputs:{is:is.is,anahtar:is.anahtar,resim:resim.split(',')[1],kalite:$('kalite').value}})});
    if(r.status===401||r.status===403)throw new Error('GitHub anahtarı kabul etmedi; süresi dolmuş olabilir. kasa.json dosyasını silip yeniden kur.');
    if(!r.ok)throw new Error('GitHub isteği kabul etmedi (HTTP '+r.status+').');
  }catch(e){durum(e.message,true);hazir();return}
  yaz(localStorage,'is',JSON.stringify(is)); bekle(is);
};
const uyu=ms=>new Promise(o=>setTimeout(o,ms));
async function bekle(is){
  const ben=bekleme=Math.random(); hazir();
  const bitir=(t,h)=>{yaz(localStorage,'is',null);bekleme=0;hazir();durum(t,h)};
  while(bekleme===ben){
    try{
      const r=await gh('/contents/'+is.is+'.bin?ref=sonuc',{headers:{Accept:'application/vnd.github.raw+json'}});
      if(r.ok){
        const d=new Uint8Array(await r.arrayBuffer()), k=await crypto.subtle.importKey('raw',coz64(is.anahtar),'AES-GCM',false,['decrypt']);
        const a=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:d.slice(0,12)},k,d.slice(12)));
        if(bekleme!==ben)return;
        if(new TextDecoder().decode(a.slice(0,4))!=='glTF')return bitir(new TextDecoder().decode(a),true);
        bitir('Bitti! '+(a.length/1e6).toFixed(1).replace('.',',')+' MB, '+Math.round((Date.now()-is.an)/1000)+' sn sürdü.');
        return await ucBoyut(new Blob([a],{type:'model/gltf-binary'}));
      }
      const l=await (await gh('/actions/workflows/uret.yml/runs?per_page=20')).json();
      const is_=l.workflow_runs?.find(x=>x.display_title==='3D '+is.is);
      if(bekleme!==ben)return;
      if(is_?.status==='completed'&&is_.conclusion!=='success')return bitir(is_.conclusion==='cancelled'?'İş iptal edildi (aynı anda tek resim sıraya girebilir). Tekrar dene.':'Sunucuda iş yarıda kaldı. Tekrar dene.',true);
      if(Date.now()-is.an>25*60000)return bitir('Sonuç gelmedi. Tekrar dene.',true);
      durum((is_?.status==='in_progress'?'Sunucu 3D yapıyor…':'Sunucuda sıra bekleniyor…')+' ('+Math.round((Date.now()-is.an)/1000)+' sn)');
    }catch(e){console.warn(e);if(bekleme===ben)durum('Bağlantı koptu, tekrar deneniyor…')}
    await uyu(5000);
  }
}
async function ucBoyut(blob){
  modelGizle(); uGlb=URL.createObjectURL(blob); $('indir').href=uGlb; $('indir').hidden=false;
  try{
    await import('./kutuphane/model-viewer.min.js');
    const g=document.createElement('model-viewer'); for(const [k,v] of Object.entries({'camera-controls':'','auto-rotate':'','shadow-intensity':'1','touch-action':'pan-y',alt:'Üretilen 3D model'}))g.setAttribute(k,v);
    g.src=uGlb; $('onizle').hidden=true; $('kup').style.display='none'; $('sahne').append(g); scrollTo({top:0,behavior:'smooth'});
  }catch{durum('Bitti! Önizleme açılamadı ama dosyayı indirebilirsin.')}
}
$('dur').onclick=()=>{bekleme=0;yaz(localStorage,'is',null);hazir();durum('Beklemeyi bıraktın.')};
$('cikis').onclick=()=>{bekleme=0;yaz(sessionStorage,'t',null);location.reload()};

// Eski surumun servis calisani telefonda kaldiysa kaldir, eski inen model dosyalarini sil.
navigator.serviceWorker?.getRegistration().then(r=>r?.unregister()).catch(()=>{});
globalThis.caches?.delete('ceyo3d-model-v1').catch(()=>{});
basla();
}
