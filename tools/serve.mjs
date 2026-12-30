import { spawn } from 'node:child_process'
import { narration } from './narrator/server.mjs'
import { createServer } from 'node:http'
import { createReadStream, existsSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { extname, resolve, sep } from 'node:path'
import { plannerReady, plan } from './planner.mjs'
import { sharedGuide } from './guide-paths.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const dev = process.argv.includes('--dev')
const port = Number(process.env.ATLAS_PORT ?? (dev ? 5198 : 4731))
const types = { '.wav':'audio/wav', '.jpg':'image/jpeg', '.webp':'image/webp', '.html':'text/html; charset=utf-8', '.css':'text/css', '.png':'image/png',
  '.svg':'image/svg+xml', '.woff2':'font/woff2', '.json':'application/json', '.js':'text/javascript', '.gz':'application/octet-stream' }
const musicDir=resolve(root,'.cache','soundtrack')
const allowed = new Set()
function respond(res,code,data) {
  res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'})
  res.end(JSON.stringify(data))
}
let exporting=false
async function downloadLandscape(payload,res) {
  if(exporting)return respond(res,429,{error:'Another landscape is being prepared.'})
  exporting=true
  try {
    const zip=await new Promise((ok,fail)=>{
      const child=spawn(process.execPath,['--import','tsx','tools/export.ts','--pipe'],{
        cwd:root,timeout:120000,stdio:['pipe','pipe','pipe']
      })
      const chunks=[]
      let log=''
      child.stdout.on('data',p=>chunks.push(p))
      child.stderr.on('data',p=>log=(log+p).slice(-600))
      child.on('error',fail)
      child.on('close',code=>code===0?ok(Buffer.concat(chunks)):fail(Error(log)))
      child.stdin.on('error',fail)
      child.stdin.end(payload)
    })
    res.writeHead(200,{'Content-Type':'application/zip','Content-Length':zip.length,
      'Cache-Control':'no-store','Content-Disposition':'attachment; filename="landscape.zip"'})
    res.end(zip)
  } finally { exporting=false }
}
const server = createServer(async (req,res)=>{
  try {
    if (!allowed.has(req.headers.host)) return respond(res,403,{error:'Local host only'})
    const url = new URL(req.url, 'http://localhost')
    const path = decodeURIComponent(url.pathname)
    if (path==='/api/status') return respond(res,200,{ atlas:true, ai:plannerReady(), dev,
      guide:url.searchParams.has('guide') ? await sharedGuide(root) : undefined })
    if ((path==='/api/plan'||path==='/api/export') && req.method==='POST') {
      if (req.headers.origin !== 'http://'+req.headers.host || !req.headers['content-type']?.startsWith('application/json'))
        return respond(res,403,{error:'Use the local atlas'})
      let payload=''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        payload+=chunk
        if (payload.length > 6000) return respond(res,413,{error:'Shorten the description'})
      }
      if(path==='/api/export')return await downloadLandscape(payload,res)
      if (!plannerReady()) return respond(res,503,{error:'Local planning model unavailable'})
      const result = await plan(JSON.parse(payload))
      return respond(res,200,result)
    }
    if(req.method!=='HEAD' && req.method!=='GET') return respond(res,405,{error:'Unsupported method'})
    if(path==='/narration/status.json'||path==='/api/narration'||path.startsWith('/api/narration/'))return await narration(req,res,path)
    // Only the local soundtrack importer can populate this directory. Do not
    // expose the source movies or include private recordings in web builds.
    if(path==='/api/soundtrack'){
      const list=resolve(musicDir,'index.json')
      return respond(res,200,existsSync(list)?JSON.parse(await readFile(list,'utf8')):[])
    }
    const music=path.match(/^\/soundtrack\/([a-z]+)\.m4a$/)
    const reading=path.match(/^\/narration\/([a-z0-9-]+)\.m4a$/)
    if(music||reading){
      const file=reading?resolve(root,'public/narration',reading[1]+'.m4a'):resolve(musicDir,music[1]+'.m4a')
      if(!existsSync(file))return respond(res,404,{error:'Recording unavailable'})
      const {size}=await stat(file)
      res.setHeader('Content-Type','audio/mp4')
      res.setHeader('Cache-Control','private, max-age=0, must-revalidate')
      res.setHeader('Accept-Ranges','bytes')
      const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
      const start=range?Number(range[1]):0
      const end=range?.[2]?Math.min(size-1,Number(range[2])):size-1
      if(start>end||start>=size||!Number.isSafeInteger(start)){
        res.setHeader('Content-Range','bytes */'+size)
        return respond(res,416,{error:'Invalid audio range'})
      }
      if(range){
        res.statusCode=206
        res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)
      }
      res.setHeader('Content-Length',end-start+1)
      if(req.method==='HEAD')return res.end()
      const input=createReadStream(file,{start,end})
      res.once('close',()=>input.destroy())
      input.on('error',()=>res.destroy()).pipe(res)
      return
    }
    const world=path.startsWith('/world/')
    if (dev && !world) return vite.middlewares(req,res)
    const dir = resolve(root,world?'generated':'dist')
    const file = resolve(dir,world ? path.slice(7) : path==='/'?'index.html':path.slice(1))
    if (!file.startsWith(dir+sep) || !types[extname(file)] || !existsSync(file)) return respond(res,404,{error:'Asset unavailable'})
    const info=await stat(file)
    if (!info.isFile()) return respond(res,404,{error:'Not a file'})
    const etag='"'+info.size+'-'+Math.floor(info.mtimeMs)+'"'
    if(req.headers['if-none-match']===etag) { res.writeHead(304);res.end();return }
    res.setHeader('Cache-Control', dev ? 'no-cache' : 'public, max-age=0, must-revalidate')
    res.setHeader('ETag',etag)
    res.setHeader('Content-Type', types[extname(file)])
    res.setHeader('Content-Length',info.size)
    res.setHeader('X-Content-Type-Options','nosniff')
    if (file.endsWith('.gz')) res.setHeader('Content-Encoding','gzip')
    if(req.method==='HEAD') return res.end()
    createReadStream(file).on('error',()=>res.destroy()).pipe(res)
  } catch (e) {
    console.error(e.message)
    if (!res.headersSent) respond(res,400,{error:'Could not complete this request. Try a shorter instruction or use manual controls.'})
  }
})
const vite = dev ? await (await import('vite')).createServer({
  root, server:{middlewareMode:true,hmr:{server},watch:{ignored:['**/generated/**','**/recordings/archivist/**','**/.cache/**','**/.venv/**']}},
  appType:'spa'
}) : undefined
server.listen(port,'127.0.0.1',()=>{
  const bound=server.address().port
  allowed.add('127.0.0.1:'+bound)
  allowed.add('localhost:'+bound)
  console.log('Middle-earth · http://127.0.0.1:'+bound+'/')
})
