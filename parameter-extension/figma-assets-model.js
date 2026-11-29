function figmaAssetFilename(name, extension, used) {
  const clean = String(name || 'asset').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .replace(/[. ]+$/g, '').slice(0, 140) || 'asset';
  const base = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(clean) ? '_' + clean : clean;
  let filename = base + '.' + extension;
  let suffix = 2;
  while (used.has(filename.toLowerCase())) filename = base + '-' + suffix++ + '.' + extension;
  used.add(filename.toLowerCase());
  return 'assets/' + filename;
}

function figmaAssetZipEntries(files) {
  if (!files.length) throw new Error('Prepare at least one asset first.');
  const used = new Set();
  return files.map(file => ({
    name: figmaAssetFilename(file.extension ? file.name.replace(/\.[^.]+$/, '') : file.name,
      file.extension || (file.mime === 'video/mp4' ? 'mp4' : 'png'), used),
    data: file.bytes
  }));
}
if (typeof module !== 'undefined') module.exports = { figmaAssetFilename, figmaAssetZipEntries };
