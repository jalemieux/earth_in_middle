import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, openSync, closeSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import { join } from 'node:path'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const port=Number(process.env.ATLAS_PORT||4731)
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid local port.')
const origin='http://127.0.0.1:'+port+'/'
const entry=process.argv.includes('--characters')?'characters.html':process.argv.includes('--music')?'?music':'?atlas'
const [major,minor]=process.versions.node.split('.').map(Number)
if(major<22||(major===22&&minor<13))throw Error('Update Node.js to 22.13 or newer to open the atlas.')

function run(program,...args){
  const c=spawnSync(program,args,{stdio:'inherit'})
  if(c.error)throw Error('Could not run '+program+'. See README.md for setup.')
  if(c.status!==0)throw Error('Could not complete '+[program,...args].join(' ')+'.')
}
async function running(){
  let r
  try{r=await fetch(origin+'api/status',{signal:AbortSignal.timeout(2500)})}
  catch{return false}
  if(r.ok&&(await r.json().catch(()=>null))?.atlas===true)return true
  throw Error('Port '+port+' is in use by another service. Choose a different ATLAS_PORT.')
}
function stale(p,time){
  if(!existsSync(p))return false
  const entry=statSync(p)
  if(entry.isDirectory())return readdirSync(p).some(f=>stale(join(p,f),time))
  return entry.mtimeMs>time
}
function ready(){
  return ['overview.webp','atlas.webp','environment.bin.gz','overview/0-0.bin.gz',
    'regional/7-7.bin.gz','detail/31-31.bin.gz'].every(f=>existsSync('generated/'+f))&&
    readdirSync('generated/detail').filter(f=>f.endsWith('.bin.gz')).length===1024&&
    readdirSync('generated/regional').filter(f=>f.endsWith('.bin.gz')).length===64
}
async function open(){
  mkdirSync('.cache',{recursive:true})
  const npm=process.platform==='win32'?'npm.cmd':'npm'
  if(!existsSync('node_modules/vite/package.json')||!existsSync('node_modules/tsx/package.json'))run(npm,'ci')
  if(!ready()){
    if(spawnSync('uv',['--version']).status!==0)throw Error('The first terrain build needs uv and internet access. See README.md.')
    run(npm,'run','prepare:world')
    if(!ready())throw Error('Missing terrain files. Please check the terrain build log.')
  }
  const built=existsSync('dist/index.html')?statSync('dist/index.html').mtimeMs:0
  if(!built||!existsSync('dist/characters.html')||['index.html','characters.html','vite.config.ts','data','public','src','tools/narrator','package-lock.json'].some(p=>stale(p,built)))
    run(npm,'run','build')
  if(!await running()){
    const log=openSync('.cache/production.log','a')
    const child=spawn(process.execPath,['tools/serve.mjs'],{env:{...process.env,ATLAS_PORT:String(port)},detached:true,stdio:['ignore',log,log]})
    closeSync(log)
    child.unref()
    writeFileSync('.cache/production'+(port===4731?'':'-'+port)+'.pid',String(child.pid))
    for(let i=0;i<60&&!await running();i++){
      if(child.exitCode!==null)break
      await delay(100)
    }
    if(!await running())throw Error('The local atlas did not start. See .cache/production.log.')
  }
  const url=origin+entry
  console.log('Middle-earth is ready at '+url)
  if(!process.argv.includes('--no-open')){
    if(process.platform==='darwin')run('open',url)
    else if(process.platform==='linux')run('xdg-open',url)
  }
}
open().catch(e=>{console.error(e.message);process.exitCode=1})
