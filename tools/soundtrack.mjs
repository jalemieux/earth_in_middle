import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const root=fileURLToPath(new URL('..',import.meta.url))
const out=join(root,'.cache','soundtrack')
const list=JSON.parse(await readFile(join(root,'data/soundtrack.json'),'utf8'))
const src=process.argv[2]
if(!src){
  console.error('Usage: npm run soundtrack -- /path/to/the/seven/movies')
  process.exit(1)
}
for(const {title} of list){
  if(!existsSync(resolve(src,title+'.mov')))throw Error('Missing movie '+title+'.mov')
}
await mkdir(out,{recursive:true})
const tmp=await mkdtemp(join(out,'import-'))
const run=(binary,args)=>execFileSync(binary,args,{encoding:'utf8',stdio:['ignore','pipe','pipe']})
try{
  const files=[]
  for(const {id,title} of list){
    const source=resolve(src,title+'.mov')
    const dest=join(tmp,id+'.m4a')
    // No video, album art, location or container metadata enters the atlas.
    run('ffmpeg',['-v','error','-i',source,'-map','0:a:0','-c:a','copy','-map_metadata','-1','-map_chapters','-1',
      '-movflags','+faststart','-fflags','+bitexact',dest])
    const report=JSON.parse(run('ffprobe',['-v','error','-of','json','-show_streams',dest])).streams
    if(report.length!==1||report[0].codec_name!=='aac'||report[0].codec_type!=='audio')throw Error('Expected one AAC stream in '+title)
    const duration=Number(report[0].duration)
    const measurement=spawnSync('ffmpeg',['-hide_banner','-nostats','-i',dest,'-af','ebur128=peak=true:framelog=verbose','-f','null','-','-loglevel','info'],{encoding:'utf8'}).stderr
    const digest=createHash('sha256').update(await readFile(dest)).digest('hex').slice(0,16)
    const loudness=Number(measurement.match(/I:\s*(-?[\d.]+) LUFS/)?.[1])
    const peak=Number(measurement.match(/Peak:\s*(-?[\d.]+) dBFS/)?.[1])
    if(!Number.isFinite(duration+loudness+peak)||duration<1)throw Error('Could not analyse '+title)
    // Apply in the player. The source packets remain untouched.
    const gain=+Math.pow(10,Math.min(-18-loudness,-2-peak)/20).toFixed(5)
    files.push({id,digest,duration,loudness,peak,gain})
    console.log(title,Math.round(duration)+'s',loudness+' LUFS',peak+' dBTP')
  }
  await writeFile(join(tmp,'index.json'),JSON.stringify(files,null,2)+'\n')
  for(const {id} of files)await rename(join(tmp,id+'.m4a'),join(out,id+'.m4a'))
  await rename(join(tmp,'index.json'),join(out,'index.json'))
  console.log('Ready to play',files.length,'tracks')
}finally{
  await rm(tmp,{recursive:true,force:true})
}
