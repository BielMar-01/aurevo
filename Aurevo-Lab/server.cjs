const fs=require('node:fs'),http=require('node:http'),path=require('node:path')
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json'}
http.createServer((req,res)=>{let f=req.url.split('?')[0].slice(1)||'index.html',mime=types[path.extname(f)]
if(!mime||!/^[a-zA-Z0-9_./-]+$/.test(f)||f.includes('..')||f.startsWith('/')){res.writeHead(404);return res.end()}
fs.readFile(path.join(__dirname,f),(e,body)=>{res.writeHead(e?404:200,{'Content-Type':mime,'Cache-Control':'no-cache'});res.end(body)})}).listen(Number(process.argv[2]||43178),'127.0.0.1',()=>console.log('http://127.0.0.1:'+(process.argv[2]||43178)+'/'))

