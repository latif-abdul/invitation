// Sheet Guests: nama | token | link | pax | sesi | kehadiran | jumlah | ucapan | checkin | kode | keterangan | pax_hadir | kategori | request_id
function reply(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

function guestSheet() {
  const props = PropertiesService.getScriptProperties();
  return SpreadsheetApp.openById(props.getProperty('SHEET_ID')).getSheetByName('Guests');
}

function lookup(token) {
  if (typeof token !== 'string' || !/^t[\w-]{24}$/.test(token)) return null;
  const sheet = guestSheet();
  const rows = sheet.getDataRange().getValues();
  const i = rows.findIndex((row,index) => index > 0 && row[1] === token);
  if (i < 1) return null;
  const [nama,,,pax,sesi,,,,checkin] = rows[i];
  if (!nama || !Number.isSafeInteger(+pax) || +pax < 1 || ![1,2].includes(+sesi)) throw Error();
  return {sheet, rows, row:i+1, guest:{nama:String(nama), pax:+pax, sesi:String(sesi)}, checkin};
}

function wishes(rows) {
  return rows.slice(1)
    .filter(row => row[0] && String(row[7] || '').trim())
    .map(row => ({nama:String(row[0]), message:String(row[7])}));
}

function doGet(e) {
  try {
    const match = lookup(e.parameter.id);
    if (e.parameter.action === 'wishes') {
      return reply(match ? {wishes:wishes(match.rows)} : {error:'Token tidak valid'});
    }
    return reply({guest:match ? match.guest : null});
  } catch (_) {return reply({error:'Periksa konfigurasi Sheets'});}
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    const data = JSON.parse(e.postData.contents);
    if (['desk','walkin','checkin'].includes(data.action)) {
      const key = PropertiesService.getScriptProperties().getProperty('STAFF_KEY');
      if (!key || key !== data.key) return reply({error:'Akses ditolak'});
    }
    lock.waitLock(10000);
    if (data.action !== 'rsvp') return desk(data);
    const match = lookup(data.token);
    if (!match) return reply({error:'Token tidak valid'});
    const {sheet,row,guest} = match;
    const {attendance,count,message} = data;
    if (!Number.isInteger(count) || count > guest.pax ||
        !(attendance === 'Hadir' && count > 0 || attendance === 'Tidak Hadir' && count === 0) ||
        typeof message !== 'string' || message.length > 500) return reply({error:'RSVP tidak valid'});
    sheet.getRange(row,6,1,3).setValues([[attendance,count,message ? "'"+message : '']]);
    SpreadsheetApp.flush();
    match.rows[row-1][7] = message;
    return reply({ok:true,wishes:wishes(match.rows)});
  } catch (_) {return reply({error:'Gagal memproses permintaan'});}
  finally {if (lock.hasLock()) lock.releaseLock();}
}

function desk(data) {
  if (!['desk','checkin','walkin'].includes(data.action)) return reply({error:'Aksi tidak dikenal'});
  const sheet=guestSheet();
  const rows=sheet.getDataRange().getValues();
  const headers=['kode','keterangan','pax_hadir','kategori','request_id'];
  if (headers.some((h,i)=>rows[0][9+i] && rows[0][9+i]!==h))
    return reply({error:'Periksa kolom J–N pada Guests'});
  if (headers.some((h,i)=>!rows[0][9+i])) sheet.getRange(1,10,1,5).setValues([headers]);
  const guests=rows.slice(1).map((r,i)=>({
    nama:String(r[0]),token:String(r[1]||''),pax:Number(r[3]),sesi:String(r[4]),
    checkin:r[8]||null,kode:String(r[9]||'M-'+String(i+1).padStart(3,'0')),
    keterangan:String(r[10]||''),pax_hadir:Number(r[11])||0,
    walk:r[12]==='WALK-IN',id:r[13]||''
  }));
  if(data.action==='desk') return reply({ok:true,guests:guests.filter(g=>g.walk||g.token)});
  const {id,pax_hadir}=data;
  if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id)||!Number.isSafeInteger(pax_hadir)||pax_hadir<1)
    return reply({error:'Jumlah atau ID transaksi tidak valid'});
  const existing=guests.find(g=>g.id===id);
  if(existing) return reply({ok:true,guest:existing});
  const recorded=new Date(data.checkin);
  const now=Number.isFinite(recorded.getTime()) ? recorded : new Date();
  let guest;
  if(data.action==='walkin'){
    const {nama,keterangan,acc}=data;
    if(acc!==true||[nama,keterangan].some(v=>typeof v!=='string'||!v.trim()||v.length>120))
      return reply({error:'Lengkapi data dan ACC keluarga'});
    const kode='W-'+id.slice(0,8).toUpperCase();
    sheet.appendRow(["'"+nama,'','','','','','','',now,kode,"'"+keterangan,pax_hadir,'WALK-IN',id]);
    guest={nama,keterangan,kode,pax_hadir,checkin:now,walk:true,id};
  }else{
    const i=guests.findIndex(g=>!g.walk&&g.token&&g.token===data.token);
    if(i<0) return reply({error:'Token tidak ditemukan'});
    guest=guests[i];
    if(guest.checkin) return reply({ok:true,duplicate:true,guest});
    sheet.getRange(i+2,9,1,6).setValues([[now,"'"+guest.kode,"'"+guest.keterangan,pax_hadir,'UNDANGAN',id]]);
    Object.assign(guest,{checkin:now,pax_hadir,id});
  }
  SpreadsheetApp.flush();
  return reply({ok:true,guest});
}
