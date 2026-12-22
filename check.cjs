const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const base=__dirname+'/dist/';
const files=fs.readdirSync(base);
for(const name of files){
 if(name.endsWith('.html')){
   const html=fs.readFileSync(base+name,'utf8')
   for(const [,ref] of html.matchAll(/(?:href|src)="([^"#]*)(?:#[^"]*)?"/g)){
     if(ref&&!ref.includes(':'))assert(files.includes(ref),name+' missing '+ref);
   }
   assert(!/tel:|\b1[3-9]\d{9}\b/.test(html));
 }
 if(name.endsWith('.js'))new vm.Script(fs.readFileSync(base+name,'utf8'),{filename:name});
}
const runs=JSON.parse(fs.readFileSync(base+'runs.js','utf8').replace(/^const recordedRuns=/,'').replace(/;\s*$/,''));
for(const k of ['row','version','redis']){
 const rows=runs[k];assert.equal(rows.length,50);assert.equal(rows.filter(e=>e.Outcome==='held').length,1);
 assert.equal(rows.filter(e=>e.Outcome==='conflict').length,49);
 assert.equal(new Set(rows.map(e=>e.Buyer)).size,50);
 assert(rows.every(e=>e.Seat===1&&Number.isFinite(e.Micros)&&e.Micros>=0));
}
console.log('Checked '+files.length+' files and 150 recorded operations.')
