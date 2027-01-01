import {online,validate,submit} from './api.js';
const $=id=>document.getElementById(id);
$('auth').hidden=!online;
$('mode').textContent=online?'Google Sheets · Masukkan kode sebelum mencatat kehadiran.':'Mode lokal · Riwayat hanya berlaku di browser ini.';
let camera, busy=false;
function lock(value){
  busy=value;
  document.querySelectorAll('button,input').forEach(el=>el.disabled=value);
}
function report(text){$('result').textContent=text}
async function inspect(token){
  if(busy)return;
  lock(true);
  $('confirm').hidden=true;
  report('Memeriksa…');
  try{
    if(camera?.isScanning) await camera.stop();
    $('token').value=token;
    const guest=await validate(token);
    if(!guest)return report('Tiket tidak valid');
    const label=guest.nama+' · '+guest.pax+' orang · Sesi '+guest.sesi;
    const id='checkin:'+token;
    if(!online && localStorage.getItem(id))return report('Sudah hadir · '+label);
    report(label);
    $('confirm').hidden=false;
    $('confirm').onclick=async()=>{
      lock(true);
      try{
        let duplicate;
        if(online) {
          duplicate=(await submit({action:'checkin',token,key:$('key').value})).duplicate;
        }else{
          duplicate=localStorage.getItem(id);
          if(!duplicate)localStorage.setItem(id,new Date().toISOString());
        }
        report((duplicate?'Sudah hadir · ':'Berhasil dicatat · ')+label);
        $('confirm').hidden=true;
      }catch{report('Gagal mencatat. Periksa kode panitia dan koneksi.')}
      finally{lock(false)}
    };
  }catch{report('Gagal memeriksa tiket atau penyimpanan browser.')}
  finally{lock(false)}
}
$('token').oninput=()=>{$('confirm').hidden=true;report('')};
document.querySelector('form').onsubmit=e=>{e.preventDefault();inspect($('token').value.trim())};
$('camera').onclick=async()=>{
  if(camera?.isScanning)return;
  $('confirm').hidden=true;
  report('');
  try{
    camera??=new Html5Qrcode('reader');
    await camera.start({facingMode:'environment'},{fps:8},inspect);
  }catch{report('Kamera tidak tersedia. Gunakan HTTPS dan izinkan kamera, atau masukkan token.')}
};
