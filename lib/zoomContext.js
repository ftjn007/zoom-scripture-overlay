// Decrypts the x-zoom-app-context header Zoom sends to your Home URL.
// Format (base64): [ivLen:1][iv][aadLen:2 LE][aad][cipherLen:4 LE][cipher][tag:16]
// Key: SHA-256 of your app's Client Secret. Cipher: AES-256-GCM.
const crypto = require('crypto');

function unpack(context) {
  let buf = Buffer.from(context, 'base64');
  const ivLength = buf.readUInt8(0);
  buf = buf.subarray(1);
  const iv = buf.subarray(0, ivLength);
  buf = buf.subarray(ivLength);

  const aadLength = buf.readUInt16LE(0);
  buf = buf.subarray(2);
  const aad = buf.subarray(0, aadLength);
  buf = buf.subarray(aadLength);

  const cipherLength = buf.readInt32LE(0);
  buf = buf.subarray(4);
  const cipherText = buf.subarray(0, cipherLength);
  const tag = buf.subarray(cipherLength);
  return { iv, aad, cipherText, tag };
}

function decryptZoomAppContext(context, secret) {
  const { iv, aad, cipherText, tag } = unpack(context);
  if (tag.length !== 16) throw new Error('Bad authentication tag length');
  const key = crypto.createHash('sha256').update(secret).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
  decipher.setAAD(aad);
  decipher.setAuthTag(tag);
  const text = Buffer.concat([decipher.update(cipherText), decipher.final()]).toString('utf8');
  const ctx = JSON.parse(text);
  // exp may be in seconds or milliseconds.
  const expMs = ctx.exp && ctx.exp < 1e12 ? ctx.exp * 1000 : ctx.exp;
  if (expMs && Date.now() > expMs + 60000) throw new Error('Zoom app context expired');
  return ctx; // { typ, uid, mid, ts, exp, ... }
}

// Try each configured Client Secret (Production first, then Development).
function decryptWithAny(context, secrets) {
  let lastErr;
  for (const secret of secrets.filter(Boolean)) {
    try { return decryptZoomAppContext(context, secret); } catch (e) { lastErr = e; }
  }
  throw lastErr || new Error('no client secret configured');
}

// Used only by tests: builds a header in Zoom's format.
function encryptZoomAppContext(obj, secret) {
  const iv = crypto.randomBytes(12);
  const aad = Buffer.from('');
  const key = crypto.createHash('sha256').update(secret).digest();
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
  cipher.setAAD(aad);
  const ct = Buffer.concat([cipher.update(JSON.stringify(obj), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  const ivLen = Buffer.from([iv.length]);
  const aadLen = Buffer.alloc(2); aadLen.writeUInt16LE(aad.length);
  const ctLen = Buffer.alloc(4); ctLen.writeInt32LE(ct.length);
  return Buffer.concat([ivLen, iv, aadLen, aad, ctLen, ct, tag]).toString('base64');
}

module.exports = { decryptZoomAppContext, decryptWithAny, encryptZoomAppContext };
