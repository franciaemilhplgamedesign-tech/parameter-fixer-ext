const assert=require('assert'),{inspectCreativeHtml}=require('../parameter-extension/inspect');
const selector=`function resolveHolidayKey() {
 const now = typeof window.__sipPreviewNow === "function" ? window.__sipPreviewNow() : new Date();
 const m = now.getMonth() + 1;
 const d = now.getDate();
 if (m === 12 && d >= 15 && d <= 25) return "dec15";
 if ((m === 12 && d >= 26) || (m === 1 && d === 1)) return "dec26";
 return "default";
}`;
const inspect=(source,year=2026)=>inspectCreativeHtml('<script>'+source+'</script>',0,year);
for(const year of [2026,2028,2030]){
 const result=inspect(selector,year);
 assert.deepEqual(result.ranges.map(range=>[range.start,range.end,range.label]),[[year+'-12-15',year+'-12-25','dec15'],[year+'-12-26',(year+1)+'-01-01','dec26']]);
 assert(result.ranges.every(range=>range.recurring));assert.equal(result.overlaps.length,0);
}
assert.deepEqual(inspect(selector.replace('const m = now.getMonth() + 1;\n const d = now.getDate();','const m = now.getMonth() + 1, d = now.getDate();')).ranges.map(range=>range.end),['2026-12-25','2027-01-01']);
assert.equal(inspect(selector.replace('now.getMonth() + 1','now.getMonth()').replace(/m === 1\b/g,'m === 0').replaceAll('m === 12','m === 11')).ranges.length,2);
assert.equal(inspect(selector.replace('d >= 15 && d <= 25','15 <= d && 25 >= d')).ranges[0].start,'2026-12-15');
const priority=selector.replace('if (m === 12 && d >= 15', 'if (m === 12 && d === 20) return "special";\n if (m === 12 && d >= 15');
assert.deepEqual(inspect(priority).ranges.map(range=>[range.start,range.end]),[['2026-12-15','2026-12-19'],['2026-12-20','2026-12-20'],['2026-12-21','2026-12-25'],['2026-12-26','2027-01-01']]);
for(const source of [selector.replace('m === 12 && d >= 15','sideEffect() && m === 12 && d >= 15'),selector.replace('const d = now.getDate();','const d = other.getDate();'),selector.replace('const d = now.getDate();','const d = now.getDate(); now.setMonth(0);'),selector.replace('const d = now.getDate();','const d = now.getDate(); let extra = fetch("https://example.test");')])assert.equal(inspect(source).ranges.length,0,'Unsupported expressions must not produce partial results');
const dedup=inspectCreativeHtml('<script>'+selector+'</script><script>'+selector+'</script>',0,2026);assert.equal(dedup.ranges.length,2);
const leap=`function promo(){const now=new Date(),m=now.getMonth()+1,d=now.getDate();if(m===12 || m===1 || (m===2 && d<=29)) return "winter";return "default";}`;
assert.deepEqual(inspect(leap,2027).ranges.map(range=>[range.start,range.end]),[['2027-12-01','2028-02-29']]);
assert.deepEqual(inspect(leap,2028).ranges.map(range=>[range.start,range.end]),[['2028-12-01','2029-02-28']]);
console.log('Passed literal-return holiday selectors: preview date hook, one/zero-based aliases, AND/OR, inclusive dates, New Year merge, priorities, duplicate scans, leap years and unsupported-code rejection.');
