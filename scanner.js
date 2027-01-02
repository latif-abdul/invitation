import {config} from './config.js';

const $=id=>document.getElementById(id);
const api=config.GAS_API_URL;
const prefix='desk:'+location.pathname+':'+(api||'local')+':';
let key='', roster=[], selected, camera, scanning=false, syncing=false, ready=false;
let conflict='';
const idOf=g=>g.walk?g.id:g.token;
const time=value=>new Date(value).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',second:'2-digit'})+' WIB';
const status=g=>g.checkin?'Sudah Hadir · '+time(g.checkin)+' · '+(g.pax_hadir||'?')+' orang':'Belum Hadir';
const info=g=>[g.kode,g.keterangan||'Tanpa keterangan',g.walk?'WALK-IN':'Sesi '+g.sesi+' · Kuota '+g.pax].join(' · ');
function node(tag,text){
  const el=document.createElement(tag);
  el.textContent=text;
  return el;
}
function pending(){
  return Object.keys(localStorage).filter(k=>k.startsWith(prefix)).map(k=>JSON.parse(localStorage.getItem(k))).filter(Boolean);
}
function merge(list,guest){
  const index=list.findIndex(g=>idOf(g)===idOf(guest));
  if(index<0) list.push(guest);
  else list[index]=guest;
}
function current(){
  const list=roster.slice();
  for(const entry of pending()){
    const original=list.find(g=>g.token && g.token===entry.token);
    if(entry.action==='walkin') merge(list,{...entry,walk:true,kode:'W-'+entry.id.slice(0,8).toUpperCase()});
    else if(original&&!original.checkin) merge(list,{...original,...entry});
  }
  return list;
}
function render(){
  const list=current();
  const official=list.filter(g=>!g.walk);
  const arrived=list.filter(g=>g.checkin);
  $('total').textContent=official.filter(g=>g.checkin).length+' / '+official.length;
  $('pax').textContent=arrived.reduce((n,g)=>n+Number(g.pax_hadir||0),0);
  const unknown=arrived.filter(g=>!g.pax_hadir).length;
  $('pax').title=unknown?'Ada data lama tanpa jumlah orang':'Termasuk walk-in';
  if(unknown) $('pax').textContent+=' + ?';
  search(list);
}
function report(kind,title,detail='',guest){
  selected=null;
  $('confirm').hidden=true;
  const box=$('result');
  delete box.dataset.last;
  box.hidden=false;
  box.className=kind;
  box.replaceChildren(node('b',title),node('div',detail));
  if(guest) box.append(node('div',info(guest)));
  box.scrollIntoView({block:'nearest'});
}
function invalid(){
  report('bad','Tamu tidak ditemukan','Periksa kembali token atau cari dengan nama.');
  const manual=node('button','Cari Manual');
  manual.onclick=()=>{$('query').value='';search();$('query').focus()};
  const walk=node('button','+ Input Walk-in');
  walk.onclick=()=>$('add').click();
  $('result').append(manual,walk);
}
function choose(id){
  const g=current().find(item=>idOf(item)===id);
  if(!g) return invalid();
  if(g.checkin) return report('warn',g.nama,status(g),g);
  report('good',g.nama,'Valid · Belum Hadir',g);
  selected=g.token;
  $('count').value=g.pax;
  $('confirm').hidden=false;
  $('result').scrollIntoView({block:'start'});
}
function matches(list){
  const q=$('query').value.trim().toLowerCase();
  if(!q) return [];
  return list.filter(g=>g.token===$('query').value.trim()||
    [g.nama,g.kode,g.keterangan].some(v=>v?.toLowerCase().includes(q)));
}
function search(list=current()){
  const results=$('results');
  results.replaceChildren();
  if(!$('query').value.trim()) return;
  const found=matches(list);
  if(!found.length) results.textContent='Tidak ditemukan. Periksa ejaan atau coba keterangan.';
  for(const g of found){
    const row=node('button','');
    row.className='row'+(g.checkin?' done':'');
    row.append(node('b',g.nama),node('div',info(g)),node('span',status(g)));
    row.onclick=()=>choose(idOf(g));
    results.append(row);
  }
}
$('query').oninput=()=>{
  selected=null;
  $('result').hidden=$('confirm').hidden=true;
  search();
};
$('search').onsubmit=e=>{
  e.preventDefault();
  const found=matches(current());
  if(!found.length) invalid();
  else if(found.length===1) choose(idOf(found[0]));
  else search();
};

async function request(data){
  const response=await fetch(api,{method:'POST',body:JSON.stringify({...data,key}),signal:AbortSignal.timeout(18000)});
  const body=await response.json();
  if(!body.ok) throw new Error(body.error||'Periksa versi GAS');
  return body;
}
function activate(){
  ready=true;
  $('auth').hidden=true;
  $('key').value='';
  $('desk').hidden=$('add').disabled=false;
  render();
}
async function sync(){
  if(syncing||!api) return;
  syncing=true;
  $('sync').disabled=true;
  $('mode').textContent='Menyinkronkan Google Sheets…';
  try{
    if(!ready||!pending().length){
      const result=await request({action:'desk'});
      if(!Array.isArray(result.guests)) throw Error('Perbarui deployment GAS');
      roster=result.guests;
      activate();
    }
    for(const entry of pending()){
      const result=await request(entry);
      if(!result.guest) throw Error('Perbarui deployment GAS');
      const g=result.guest;
      merge(roster,g);
      localStorage.removeItem(prefix+entry.id);
      if(result.duplicate){
        conflict='Duplikat tidak dihitung: '+g.nama+' · '+time(g.checkin);
        if(!selected) report('warn',g.nama,status(g),g);
      }else if($('result').dataset.last===entry.id&&!selected){
        report('good','Berhasil check-in · '+g.nama,status(g),g);
      }
    }
    if(pending().length) {setTimeout(sync,0);return}
    $('mode').textContent='Google Sheets · '+time(Date.now())+' '+conflict;
  }catch(error){
    $('mode').textContent=(error.name==='Error'?error.message:'Koneksi ke Sheets terganggu')+
      (ready?' · '+pending().length+' menunggu sinkronisasi.':' · Periksa kode dan koneksi.');
  }finally{
    syncing=false;
    $('sync').disabled=false;
    if(ready) render();
  }
}
function record(data){
  const entry={...data,id:crypto.randomUUID(),checkin:new Date().toISOString()};
  const g=data.token?current().find(item=>item.token===data.token):data;
  if(g.checkin) return choose(data.token);
  try{localStorage.setItem(prefix+entry.id,JSON.stringify(entry))}
  catch{return report('bad','Gagal menyimpan','Periksa penyimpanan browser.')}
  $('modal').close();
  $('query').value='';
  report(api?'warn':'good',api?'Tersimpan lokal · Menunggu Sheets':'Berhasil check-in',g.nama+' · '+data.pax_hadir+' orang');
  $('result').dataset.last=entry.id;
  render();
  sync();
}
$('confirm').onsubmit=e=>{
  e.preventDefault();
  if(selected) record({action:'checkin',token:selected,pax_hadir:Number($('count').value)});
};
$('add').onclick=()=>{
  stop();
  $('walk').reset();
  $('modal').showModal();
};
$('cancel').onclick=()=>$('modal').close();
$('walk').onsubmit=e=>{
  e.preventDefault();
  const f=e.target.elements;
  record({action:'walkin',nama:f.nama.value.trim(),keterangan:f.keterangan.value.trim(),
    acc:f.acc.checked,pax_hadir:Number(f.pax_hadir.value)});
};

async function stop(){
  scanning=false;
  $('preview').hidden=true;
  $('camera').hidden=false;
  if(camera?.isScanning) await camera.stop();
}
$('close').onclick=stop;
$('camera').onclick=async()=>{
  if(scanning) return;
  scanning=true;
  $('result').hidden=$('confirm').hidden=$('camera').hidden=true;
  $('preview').hidden=false;
  try{
    camera??=new Html5Qrcode('reader');
    await camera.start({facingMode:'environment'},{fps:8},text=>{
      if(!scanning) return;
      stop();
      navigator.vibrate?.(80);
      $('query').value='';
      search();
      choose(text.trim());
    });
    if(!scanning) await stop();
  }catch{
    await stop();
    report('bad','Kamera tidak tersedia','Izinkan kamera melalui HTTPS atau gunakan pencarian manual.');
  }
};
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) stop();
  else if(ready) sync();
});
window.addEventListener('pagehide',stop);
window.addEventListener('storage',()=>{if(ready)render()});
$('sync').onclick=sync;
$('auth').onsubmit=e=>{
  e.preventDefault();
  if(syncing) return;
  key=$('key').value;
  sync();
};
if(api){
  $('auth').hidden=false;
  $('mode').textContent='Masuk saat terhubung untuk memuat daftar tamu.';
  window.addEventListener('online',()=>{if(ready)sync()});
  setInterval(()=>{if(ready&&!document.hidden)sync()},15000);
}else{
  $('sync').hidden=true;
  try{
    const guests=await (await fetch('./data/guests.json')).json();
    roster=Object.entries(guests).map(([token,g],i)=>({
      kode:'M-'+String(i+1).padStart(3,'0'),...g,token,checkin:localStorage.getItem('checkin:'+token)
    }));
    activate();
    $('mode').textContent='Lokal · Riwayat hanya di browser ini.';
  }catch{$('mode').textContent='Gagal membaca guests.json atau penyimpanan lokal.'}
}
