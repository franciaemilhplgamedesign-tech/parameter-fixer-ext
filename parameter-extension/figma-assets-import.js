// Read Figma's native exports locally. No plugin, token or server required.
const ASSET_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp',
  gif: 'image/gif', svg: 'image/svg+xml', avif: 'image/avif', mp4: 'video/mp4', webm: 'video/webm', pdf: 'application/pdf' };
const ASSET_BATCH_LIMIT = 1024 * 1024 * 1024;
function assetFile(name, bytes) {
  const extension = String(name).split('.').pop().toLowerCase(), mime = ASSET_TYPES[extension];
  return mime ? { name: String(name).replace(/\\/g, '/'), extension, mime, bytes, selected: true } : null;
}
const ASSET_CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let i = 0; i < 8; i++) n = (n >>> 1) ^ (0xedb88320 & -(n & 1)); return n >>> 0; });
function assetCrc(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = (crc >>> 8) ^ ASSET_CRC_TABLE[(crc ^ byte) & 255];
  return (crc ^ 0xffffffff) >>> 0;
}
async function readAssetExport(name, bytes) {
  if (bytes.length > ASSET_BATCH_LIMIT) throw new Error('Select less than 1 GB of exports at a time.');
  if (!/\.zip$/i.test(name)) {
    const file = assetFile(name, bytes);
    if (!file) throw new Error('Choose PNG, JPG, WebP, GIF, SVG, AVIF, MP4, WebM, PDF or a Figma export ZIP.');
    return [file];
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  function within(offset, size) { if (offset < 0 || size < 0 || offset + size > bytes.length) throw new Error('Incomplete ZIP export. Export it again from Figma.'); }
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (view.getUint32(i, true) === 0x06054b50 && i + 22 + view.getUint16(i + 20, true) === bytes.length) { end = i; break; }
  }
  if (end < 0) throw new Error('Not a supported ZIP file.');
  if (view.getUint16(end + 4, true) || view.getUint16(end + 6, true) || view.getUint16(end + 8, true) !== view.getUint16(end + 10, true)) throw new Error('Split ZIP archives are unsupported.');
  const count = view.getUint16(end + 10, true), directorySize = view.getUint32(end + 12, true);
  let offset = view.getUint32(end + 16, true), total = 0;
  if (count > 2000 || count === 65535 || offset === 0xffffffff || directorySize === 0xffffffff) throw new Error('Select at most 2,000 assets in a standard ZIP. ZIP64 archives are unsupported.');
  within(offset, directorySize);
  if (offset + directorySize > end) throw new Error('Invalid ZIP directory.');
  const rows = [], decoder = new TextDecoder();
  for (let i = 0; i < count; i++) {
    within(offset, 46);
    if (view.getUint32(offset, true) !== 0x02014b50) throw new Error('Invalid ZIP directory.');
    const flags = view.getUint16(offset + 8, true), method = view.getUint16(offset + 10, true), crc = view.getUint32(offset + 16, true);
    const compressed = view.getUint32(offset + 20, true), size = view.getUint32(offset + 24, true), length = view.getUint16(offset + 28, true);
    const extra = view.getUint16(offset + 30, true), comment = view.getUint16(offset + 32, true), local = view.getUint32(offset + 42, true);
    within(offset + 46, length + extra + comment);
    const filename = decoder.decode(bytes.subarray(offset + 46, offset + 46 + length));
    offset += 46 + length + extra + comment;
    if (filename.endsWith('/') || filename.startsWith('__MACOSX/') || !assetFile(filename, new Uint8Array())) continue;
    if ((flags & 1) || ![0, 8].includes(method)) throw new Error('Encrypted or unsupported ZIP compression. Use a standard Figma export ZIP.');
    total += size;
    if (size > 512 * 1024 * 1024 || total > ASSET_BATCH_LIMIT) throw new Error('Exports exceed the limit: 512 MB per asset or 1 GB per batch.');
    within(local, 30);
    if (view.getUint32(local, true) !== 0x04034b50) throw new Error('Invalid ZIP entry.');
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
    within(start, compressed);
    rows.push({ filename, start, compressed, size, method, crc });
  }
  const result = [];
  for (const row of rows) {
    const compressed = bytes.subarray(row.start, row.start + row.compressed);
    let data;
    if (row.method === 0) data = compressed.slice();
    else {
      const reader = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      const parts = []; let length = 0;
      try {
        while (true) { const { value, done } = await reader.read(); if (done) break;
          length += value.length; if (length > row.size) throw new Error('ZIP entry exceeds its declared size.'); parts.push(value); }
      } catch (error) { await reader.cancel().catch(() => {}); throw error; }
      data = new Uint8Array(length); let cursor = 0; for (const part of parts) { data.set(part, cursor); cursor += part.length; }
    }
    if (data.length !== row.size || assetCrc(data) !== row.crc) throw new Error('Damaged ZIP asset: ' + row.filename);
    result.push(assetFile(row.filename, data));
  }
  if (!result.length) throw new Error('No supported assets found in this ZIP.');
  return result;
}
if (typeof module !== 'undefined') module.exports = { readAssetExport, assetFile, assetCrc };
