import {config} from './config.js';
const endpoint = config.GAS_API_URL;
export const online = Boolean(endpoint);

async function request(url, options = {}) {
  const response = await fetch(url, {...options, cache:'no-store', signal:AbortSignal.timeout(15000)});
  if (!response.ok) throw Error('Koneksi gagal');
  return response.json();
}

export async function validate(token) {
  if (typeof token !== "string" || !/^t[\w-]{24}$/.test(token)) return null;
  if (online) {
    const result = await request(endpoint+'?id='+encodeURIComponent(token));
    if (result.error) throw Error(result.error);
    return result.guest;
  }
  const guests = await request('./data/guests.json');
  return Object.hasOwn(guests,token) ? guests[token] : null;
}

export async function submit(payload) {
  const result = await request(endpoint,{method:'POST', body:JSON.stringify(payload)});
  if (!result.ok) throw Error(result.error || 'Gagal menyimpan');
  return result;
}

export async function getWishes(token) {
  const result = await request(endpoint+'?action=wishes&id='+encodeURIComponent(token));
  if (!Array.isArray(result.wishes)) throw Error('Ucapan tidak tersedia');
  return result.wishes;
}
