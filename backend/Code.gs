// Sheet Guests: nama | token | link | pax | sesi | kehadiran | jumlah | ucapan | checkin
function reply(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

function lookup(token) {
  if (typeof token !== 'string' || !/^t[\w-]{24}$/.test(token)) return null;
  const props = PropertiesService.getScriptProperties();
  const sheet = SpreadsheetApp.openById(props.getProperty('SHEET_ID')).getSheetByName('Guests');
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
    if (data.action === 'checkin') {
      const key = PropertiesService.getScriptProperties().getProperty('STAFF_KEY');
      if (!key || key !== data.key) return reply({error:'Akses ditolak'});
    }
    lock.waitLock(10000);
    const match = lookup(data.token);
    if (!match) return reply({error:'Token tidak valid'});
    const {sheet,row,guest,checkin} = match;
    if (data.action === 'checkin') {
      if (checkin) return reply({ok:true,duplicate:true});
      sheet.getRange(row,9).setValue(new Date());
    } else if (data.action === 'rsvp') {
      const {attendance,count,message} = data;
      if (!Number.isInteger(count) || count > guest.pax ||
          !(attendance === 'Hadir' && count > 0 || attendance === 'Tidak Hadir' && count === 0) ||
          typeof message !== 'string' || message.length > 500) return reply({error:'RSVP tidak valid'});
      sheet.getRange(row,6,1,3).setValues([[attendance,count,message ? "'"+message : '']]);
      SpreadsheetApp.flush();
      match.rows[row-1][7] = message;
      return reply({ok:true,wishes:wishes(match.rows)});
    } else return reply({error:'Aksi tidak dikenal'});
    SpreadsheetApp.flush();
    return reply({ok:true,duplicate:false});
  } catch (_) {return reply({error:'Gagal memproses permintaan'});}
  finally {if (lock.hasLock()) lock.releaseLock();}
}
