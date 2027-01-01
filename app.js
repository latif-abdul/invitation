import {config} from './config.js';
import {online, validate, submit, getWishes} from './api.js';

const $ = id => document.getElementById(id);
const token = new URLSearchParams(location.search).get('id');
const events = [
  ['Akad & Acara Inti','Pihak perempuan · Surabaya','Balai Pemuda, Surabaya','2027-12-12', '08:00','11:00'],
  ['Tasyakuran','Malang, Jawa Timur','Gedung Samantha Krida, Malang','2027-12-19','10:00','13:00']
];
const start = (day,time) => new Date(day+'T'+time+':00+07:00');
const dateLabel = day => start(day,'12:00').toLocaleDateString('id-ID',{dateStyle:'full',timeZone:'Asia/Jakarta'});
let toastTimer;
function notify(message) {
  $('toast').textContent=message;
  $('toast').hidden=false;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('toast').hidden=true,3200);
}

function schedule(session) {
  events.forEach(([title,city,place,date,from,to],i)=>{
    const selected = i+1 === Number(session);
    const stamp = time => start(date,time).toISOString().replace(/[-:]/g,'').slice(0,15)+'Z';
    const params = new URLSearchParams({action:'TEMPLATE',text:title+' — Ayu & Arga',
      dates:stamp(from)+'/'+stamp(to),location:place});
    const card=document.createElement('article');
    card.classList.toggle('selected',selected);
    card.innerHTML=`<small>Sesi ${i+1}${selected?' · Sesi Anda':''}</small>
      <h3>${title}</h3><p>${city}</p><div class="divider">✦</div>
      <strong>${dateLabel(date)}</strong><p>${from} – ${to} WIB</p><p>${place}</p>
      <a class="action" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}">Buka di Google Maps</a>
      <a class="action secondary" target="_blank" rel="noopener" href="https://calendar.google.com/calendar/render?${params}">Simpan ke Kalender</a>`;
    $('event-'+(i+1)).append(card);
  });
  const [,,,date,time]=events[session-1];
  $('day').textContent=dateLabel(date);
  const digits=['Hari','Jam','Menit','Detik'].map(label=>{
    const span=document.createElement('span');
    const digit=document.createElement('b');
    span.append(digit,label);
    $('clock').append(span);
    return digit;
  });
  function tick(){
    let remaining=Math.floor((start(date,time)-Date.now())/1000);
    if(remaining<=0){$('clock').textContent='Waktu acara telah tiba';return}
    [86400,3600,60,1].forEach((unit,i)=>{
      const n=Math.floor(remaining/unit);
      remaining%=unit;
      digits[i].textContent=String(n).padStart(2,'0');
    });
    setTimeout(tick,1000);
  }
  tick();
}

function ticket(guest){
  $('holder').textContent=guest.nama;
  $('details').textContent=guest.pax+' Orang · Sesi '+guest.sesi;
  const lib=document.createElement('script');
  lib.src='https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js';
  lib.onload=()=>new QRCode($('qr'),{text:token,width:192,height:192});
  lib.onerror=()=>{$('qr').textContent='Kode manual '+token};
  document.head.append(lib);
}

function rsvp(guest){
  const form=document.querySelector('form');
  const {attendance,count,message}=form.elements;
  count.max=guest.pax;
  attendance.onchange=()=>{
    count.disabled=attendance.value!=='Hadir';
    count.value=count.disabled?0:1;
  };
  const list=$('wish-list');
  const refresh=$('refresh');
  let version=0;
  function render(items){
    const fragment=document.createDocumentFragment();
    for(const {nama,message} of items){
      const item=document.createElement('div');
      const name=document.createElement('b');
      const body=document.createElement('p');
      name.textContent=nama;
      body.textContent=message;
      item.append(name,body);
      fragment.append(item);
    }
    list.replaceChildren(items.length ? fragment : 'Belum ada ucapan. Jadilah yang pertama menulis doa.');
  }
  async function load(){
    const current=++version;
    refresh.disabled=true;
    try{
      const items=await getWishes(token);
      if(current===version) render(items);
    }catch{
      if(current===version) list.textContent='Ucapan belum bisa dimuat. Tekan Perbarui untuk mencoba lagi.';
    }finally{refresh.disabled=false}
  }
  if(online){
    $('notice').hidden=refresh.hidden=false;
    list.textContent='Memuat ucapan…';
    refresh.onclick=load;
    load();
  }
  form.onsubmit=async e=>{
    e.preventDefault();
    const data={action:'rsvp',token,attendance:attendance.value,count:Number(count.value),message:message.value.trim()};
    const text=[guest.nama,'Sesi '+guest.sesi,data.attendance+' ('+data.count+' orang)',data.message].join('\n');
    if(online){
      $('send').disabled=true;
      $('status').textContent='Menyimpan konfirmasi…';
      try{
        const result=await submit(data);
        ++version;
        if(Array.isArray(result.wishes)) render(result.wishes);
        else load();
        $('status').textContent='Konfirmasi tersimpan. Tekan Kirim di WhatsApp untuk mengirim pesan.';
      }catch{
        $('status').textContent='Penyimpanan belum terkonfirmasi. Silakan coba lagi.';
        return;
      }finally{$('send').disabled=false}
    }
    location.href='https://wa.me/'+config.whatsapp+'?text='+encodeURIComponent(text);
  };
}

function openInvitation(guest){
  $('cover').hidden=true;
  $('inside').hidden=false;
  const audio=new Audio('assets/music.mp3');
  audio.loop=true;
  const toggle=async()=>{
    try{
      if(audio.paused) await audio.play();
      else audio.pause();
      $('music').textContent=audio.paused?'♫':'Ⅱ';
      $('music').ariaLabel=audio.paused?'Putar musik':'Jeda musik';
    }catch{$('music').hidden=true;notify('Musik belum tersedia')}
  };
  $('music').onclick=toggle;
  toggle();
  schedule(guest.sesi);
  ticket(guest);
  rsvp(guest);
  $('gift').hidden=!config.account;
  $('bank').textContent=config.bank;
  $('account').textContent=config.account;
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(config.account);notify('Berhasil disalin')}
    catch{notify('Silakan salin nomor secara manual')}
  };
  window.scrollTo(0,0);
  setupSlides();
  setupEntrances();
}

function setupEntrances(){
  if(!('IntersectionObserver' in window)) return;
  const observer=new IntersectionObserver(entries=>{
    for(const {target,intersectionRatio,isIntersecting} of entries){
      if(intersectionRatio>=0.15) target.classList.add('entered');
      else if(!isIntersecting) target.classList.remove('entered');
    }
  },{threshold:[0,0.15]});

  document.querySelectorAll('#inside > section, #inside > footer').forEach(slide=>{
    const items=slide.querySelectorAll(
      'small,h1,h2,h3,blockquote,p:not(#status),.divider,#couple > em,#clock span,strong,.action,#qr,label,button,#wish-list'
    );
    items.forEach((item,index)=>{
      item.classList.add('entrance');
      item.style.setProperty('--delay',index*65+'ms');
    });
    observer.observe(slide);
  });
}

function denied(failed){
  $('gate').innerHTML=failed?
    '<h1>Koneksi Terputus</h1><p>Undangan belum dapat diperiksa.</p><button>Coba Lagi</button>':
    '<h1>Undangan Tidak Valid</h1><div class="divider">✦</div><p>Maaf, tautan ini tidak lengkap atau tidak dikenali. Silakan buka kembali tautan pribadi yang dikirim oleh mempelai.</p><button>Periksa Kembali</button>';
  $('gate').querySelector('button').onclick=()=>location.reload();
}
async function init(){
  let guest;
  try{guest=await validate(token)}catch{return denied(true)}
  if(!guest) return denied(false);
  $('guest').textContent=guest.nama;
  $('quota').textContent=guest.pax+' Orang · Sesi '+guest.sesi;
  document.querySelector('.date').textContent=dateLabel(events[guest.sesi-1][3]);
  $('gate').hidden=true;
  $('welcome').hidden=false;
  $('open').onclick=()=>openInvitation(guest);
}
init();

function setupSlides(){
  const hero=document.querySelector('.landscape');
  const layers=hero.querySelectorAll('.layer');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  document.documentElement.classList.add('invitation');
  $('next').onclick=()=>$('couple').scrollIntoView({behavior:reduced.matches?'instant':'smooth'});
  let frame=0;
  function paint(){
    frame=0;
    const y=Math.max(0,Math.min(scrollY,hero.offsetHeight));
    layers.forEach((layer,index)=>{
      const speed=(layers.length-index)*0.1;
      layer.style.transform=reduced.matches?'none':`translate3d(0,${speed*y}px,0)`;
    });
  }
  function update(){
    if(!frame && (scrollY<=hero.offsetHeight+100 || reduced.matches)) frame=requestAnimationFrame(paint);
  }
  window.addEventListener('scroll',update,{passive:true});
  reduced.addEventListener('change',paint);
  paint();
}
