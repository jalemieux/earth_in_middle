import { access, mkdir, mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import validator from 'gltf-validator'
import { bounds } from '../src/world/bake.ts'
import { exportFiles } from './export.ts'
import { generateRegion } from './refine.ts'
import { preview } from './preview.mjs'
import { report } from './region-report.mjs'

// A publishing unit for a local author or automation. A failed review never
// overlays the live map or overwrites an existing package.
async function main(){
  const {positionals,values}=parseArgs({allowPositionals:true,options:{
    region:{type:'string'},passes:{type:'string'},radius:{type:'string'},width:{type:'string'},
    side:{type:'string'},out:{type:'string'},'rules-only':{type:'boolean'},help:{type:'boolean'}
  }})
  if(values.help||!positionals.length&&!values.region){
    console.log('npm run develop:region -- <place-id, x,z or --region file.json> [--passes 1..3] [--radius km] [--width km] [--side 1009] [--rules-only] [--out new-directory]')
    if(!values.help)process.exitCode=1
    return
  }
  const {output,stages,original}=await generateRegion(positionals,values)
  const {patch,review}=output
  const side=Number(values.side??1009),width=Number(values.width??2.016)
  bounds(patch,width,side)
  const dest=resolve(values.out??join('exports',patch.id+'-developed-'+Date.now()))
  if(await exists(dest))throw Error('Choose a new directory for the reviewed region.')
  const {checks}=review
  if(checks.edgeDifferenceMM>5||checks.conflicts.length)
    throw Error('Review the region boundary or crowded features before publishing.')
  console.log(patch.name,'·',stages.length,'passes ·',checks.edgeSamples,'boundary samples')
  const shots=await preview(stages,original)
  for(const {label,stats} of shots)console.log(label,'·',(stats.changed*100).toFixed(2)+'% of the image changed')
  const files=await exportFiles(patch,[patch],width,side)
  if(files['height.r16'].length!==side*side*2)throw Error('Incomplete heightfield.')
  for(const k of ['roads','rivers','trees','crops'])if(files[k+'.r8'].length!==side*side)throw Error('Incomplete '+k+' layer.')
  const geometry=files['structures.glb']
  let triangles=0
  if(geometry){
    const g=await validator.validateBytes(geometry,{maxIssues:12})
    if(g.issues.numErrors||g.issues.numWarnings)throw Error('Mesh validation failed. '+JSON.stringify(g.issues.messages))
    triangles=g.info.totalTriangleCount
  }else if(review.buildings)throw Error('The building model is missing.')
  const checksRun={...output,triangles,width,side,passes:shots.map(({label,stats},i)=>({
    ...stages[i],label,stats
  }))}
  files['review.json']=JSON.stringify(checksRun,null,2)+'\n'
  files['review.html']=report(checksRun,shots)
  await mkdir(dirname(dest),{recursive:true})
  const work=await mkdtemp(join(dirname(dest),'.atlas-review-'))
  try{
    for(const [name,data] of Object.entries(files))await writeFile(join(work,name),data,{flag:'wx'})
    if(await exists(dest))throw Error('A package appeared at this destination. Choose a different one.')
    await rename(work,dest)
  }finally{await rm(work,{recursive:true,force:true})}
  console.log('Verified',triangles.toLocaleString('en-US'),'triangles and',side+' × '+side,'terrain samples.')
  console.log('Open',join(dest,'review.html'))
}

async function exists(path){
  try{await access(path);return true}catch(e){if(e.code==='ENOENT')return false;throw e}
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
