import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import {spawn} from 'node:child_process';
import dotenv from 'dotenv';
import {createRequire} from 'node:module';
const here=path.resolve(import.meta.dirname,'..');dotenv.config({path:path.join(here,'.env')});
const require=createRequire(import.meta.url);const {guardTarget}=require('../config/target.js');
const url=new URL(guardTarget()),root=path.resolve(here,process.env.E2E_SOURCE_DIR||'..');
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
let server;
if(['localhost','127.0.0.1'].includes(url.hostname)&&fs.existsSync(path.join(root,'index.html'))){
 server=http.createServer((req,res)=>{
  let decoded;try{decoded=decodeURIComponent(new URL(req.url,url).pathname)}catch{res.writeHead(400).end();return}
  const relative=decoded.replace(/^\/+/,''),file=path.resolve(root,relative||'index.html');
  if(relative.split('/').some(part=>part.startsWith('.')) || /^(e2e|supabase|scripts|docs|quality|node_modules)(\/|$)/i.test(relative)){res.writeHead(404).end();return}
  if(!file.startsWith(root+path.sep)&&file!==root){res.writeHead(403).end();return}
  fs.readFile(file,(err,body)=>{if(err){res.writeHead(err.code==='ENOENT'?404:500).end();return}
    // The real index selects DEMO for '/' by design. Only in this local test server,
    // inject TEST immediately before config.js, without changing source files.
    if(relative===''||relative==='index.html'){
      const html=body.toString('utf8');
      const pattern=/<script\s+src="config\.js\?v=/g;
      if([...html.matchAll(pattern)].length!==1){res.writeHead(500).end('TEST guard: no se encontro config.js');return}
      body=Buffer.from(html.replace(pattern, '<script>window.YEBENES_ENVIRONMENT="test";</script>\n<script src="config.js?v='));
    }
    res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(body)});
 });
 await new Promise((ok,fail)=>{server.once('error',err=>fail(new Error('Puerto ocupado o inaccesible: '+err.message)));server.listen(Number(url.port||80),url.hostname,ok)});
 console.log('Servidor de desarrollo:',url.toString(),'desde',root);
}else console.log('No se inicia servidor: frontend remoto o código no localizado.');
const pw=path.join(here,'node_modules','.bin',process.platform==='win32'?'playwright.cmd':'playwright');
if(!fs.existsSync(pw)){console.error('Falta Playwright instalado: npm install y npx playwright install');if(server?.listening)server.close();process.exit(2)}
function execute(cmd,args){return new Promise(resolve=>{const c=spawn(cmd,args,{cwd:here,stdio:'inherit',shell:process.platform==='win32'});c.on('error',err=>{console.error(err.message);resolve(2)});c.on('close',code=>resolve(code??2))})}
let code=1;try{
 code=await execute(pw,['test',...process.argv.slice(2)]);
 await execute(process.execPath,['scripts/coverage.mjs']);
}finally{if(server?.listening)await new Promise(ok=>server.close(ok))}
process.exitCode=code;
