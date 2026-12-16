const fs=require('node:fs'),crypto=require('node:crypto')
process.chdir(__dirname)
const files=fs.readdirSync('.',{recursive:true}).map(x=>x.replaceAll('\\','/')).filter(x=>!x.startsWith('android/')&&/\.(html|css|js|svg|png|webmanifest)$/.test(x)&&x!=='sw.js')
const version=crypto.createHash('sha256');files.forEach(f=>version.update(fs.readFileSync(f)))
fs.writeFileSync('sw.js',"const CACHE='aurevo-lab-"+version.digest('hex').slice(0,12)+"',files="+JSON.stringify(['./',...files])+"\n"+fs.readFileSync('offline.txt','utf8'))
console.log(files.length)

