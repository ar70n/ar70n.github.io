/* La parte privada va cifrada en privado.bin y montecarlo.bin. La contraseña no sale del navegador ni está en ningún archivo:
   abre la llave privada, que va cerrada con ella en llave.json, y con esa llave se abren los datos. Para cifrarlos basta la llave pública (web.py). */
const LLAVE = (() => {
  const VUELTAS = 1000000, C = globalThis.crypto?.subtle, EC = { name: 'ECDH', namedCurve: 'P-256' }, AES = { name: 'AES-GCM', length: 256 }, txt = t => new TextEncoder().encode(t);
  const a64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const de64 = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  const cerrojo = async (clave, salt, iterations) => C.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, await C.importKey('raw', txt(clave.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']), AES, false, ['wrapKey', 'unwrapKey']);
  /* el código que se le pasa a Claude: la llave pública y la privada cerrada. Sin la contraseña no abre nada */
  async function crea(clave) {
    const par = await C.generateKey(EC, true, ['deriveBits']), sal = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const cerrada = await C.wrapKey('pkcs8', par.privateKey, await cerrojo(clave, sal, VUELTAS), { name: 'AES-GCM', iv });
    return 'desk-key.' + a64(txt(JSON.stringify({ v: 1, publica: a64(await C.exportKey('raw', par.publicKey)), vueltas: VUELTAS, sal: a64(sal), iv: a64(iv), cerrada: a64(cerrada) })));
  }
  const entra = async (clave, q) => C.unwrapKey('pkcs8', de64(q.cerrada), await cerrojo(clave, de64(q.sal), q.vueltas), { name: 'AES-GCM', iv: de64(q.iv) }, EC, false, ['deriveBits']);
  /* archivo: llave pública de un solo uso (65 bytes), vector (12) y los datos comprimidos y cifrados */
  async function abre(llave, nombre) {
    const r = await fetch(nombre + '.bin', { cache: 'no-cache' }); if (!r.ok) throw Error(r.status);
    const u = new Uint8Array(await r.arrayBuffer()), e = u.slice(0, 65), comun = await C.deriveBits({ name: 'ECDH', public: await C.importKey('raw', e, EC, false, []) }, llave, 256);
    const k = await C.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: e, info: txt('strategy-desk ' + nombre) }, await C.importKey('raw', comun, 'HKDF', false, ['deriveKey']), AES, false, ['decrypt']);
    const z = await C.decrypt({ name: 'AES-GCM', iv: u.slice(65, 77) }, k, u.slice(77));
    return new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  }
  /* este navegador puede recordar la llave, que no se puede sacar de él, pero no la contraseña */
  const cajon = (modo, f) => new Promise((si, no) => { const a = indexedDB.open('desk', 1); a.onupgradeneeded = () => a.result.createObjectStore('llave'); a.onerror = () => no(a.error); a.onsuccess = () => { const t = a.result.transaction('llave', modo), q = f(t.objectStore('llave')); t.oncomplete = () => { a.result.close(); si(q.result); }; t.onerror = () => no(t.error); }; });
  return { crea, entra, abre, lee: () => cajon('readonly', s => s.get('yo')).catch(() => null), guarda: k => cajon('readwrite', s => s.put(k, 'yo')), olvida: () => cajon('readwrite', s => s.delete('yo')).catch(() => 0) };
})();
