const fs=require('node:fs'),assert=require('node:assert/strict')
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
async function get(path){
  await sleep(600)
  const res=await fetch('http://127.0.0.1:36594/api/'+path)
  assert.equal(res.status,200,path)
  return path.startsWith('race')?res.text():res.json()
}
async function main(){
const traces={}
for(const mode of ['row','version','redis']){
 const data=await get('race?buyers=50&seats=1&mode='+mode)
 const rows=data.split(/\r?\n/).filter(s=>s.startsWith('data:')).map(s=>JSON.parse(s.slice(5)))
 const result=rows.pop()
 assert.equal(rows.length,50);assert.equal(result.occupied,1)
 assert.equal(rows.filter(e=>e.Outcome==='held').length,1)
 assert.equal(rows.filter(e=>e.Outcome==='conflict').length,49)
 traces[mode]=rows
 console.log(mode,rows.length,result)
}
for(const mode of ['rollback','repeat','normal']){
 const data=await get('settle?mode='+mode)
 assert.deepEqual(data,mode==='rollback'?{held:200,buyer:0,seller:0,credits:0}:{held:0,buyer:120,seller:80,credits:1})
 console.log(mode,data)
}
const data=await get('match?prices=10100,9900,9900')
assert.equal(data.winner,2); console.log('match',data)
if(process.env.YK_RECORD==='1')fs.writeFileSync('../dist/runs.js','const recordedRuns='+JSON.stringify(traces)+';\n')
}
main().catch(e=>{console.error(e);process.exitCode=1})
