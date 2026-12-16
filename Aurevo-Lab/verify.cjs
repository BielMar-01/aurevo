const fs=require('node:fs'),vm=require('node:vm')
const nodes={},document={body:{dataset:{start:'Hoje'},classList:{toggle(){}}},getElementById(id){return nodes[id]??={innerHTML:'',insertAdjacentHTML(a,s){this.innerHTML+=s},querySelector(){return {}},setAttribute(){},addEventListener(){},classList:{contains(){}},close(){},showModal(){}}},addEventListener(){}}
const ctx={innerWidth:1440,document,window:{addEventListener(){},scrollTo(){}},location:{hash:'',protocol:'file:'},navigator:{onLine:true},setInterval(){},localStorage:{setItem(){},getItem(){}},console}
for(let f of ['dados.js','app.js','lab.js'])vm.runInNewContext(fs.readFileSync(__dirname+'/'+f,'utf8'),ctx,{filename:f})
let list=vm.runInNewContext('routes',ctx),count=0
for(let i=0;i<3;i++){ctx.setPerson(i);for(let [n,path] of Object.entries(list)){
ctx.go(n);let s=nodes.screen.innerHTML
if(!s||ctx.location.hash!=='#'+path)throw Error(n)
for(let e of Object.values(nodes)){
for(let m of e.innerHTML.matchAll(/(?:onclick|oninput|onchange)="([^"]+)"/g))new Function(m[1])
for(let m of e.innerHTML.matchAll(/(?:src|href)="([^"]+)"/g))if(!fs.existsSync(__dirname+'/'+m[1]))throw Error(m[1])}
count++}}
console.log(count,'renderizações',new Set(Object.values(list)).size,'caminhos')
if(process.argv.includes('--map'))fs.writeFileSync(__dirname+'/rotas.json',JSON.stringify(list,null,2))

