import { pathToFileURL } from 'node:url'
import { siteFor } from '../src/world/interiors.ts'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { basePatch, validatePatch, type Patch } from '../src/world/refinement.ts'
import { applyProposal, automaticDetail, automaticRequest, nextThemes, research, review } from '../src/world/planning.ts'
import { loadWorld, readPatches, target } from './model.ts'
import { plan, plannerReady } from './planner.mjs'

/** Non-interactive authoring entry point. An agent can propose a portable region
 * and bake it, without write access to the original geography or browser state. */
async function main() {
  const {values,positionals}=parseArgs({allowPositionals:true,options:{
    request:{type:'string'},region:{type:'string'},passes:{type:'string'},'rules-only':{type:'boolean'},radius:{type:'string'},out:{type:'string'},help:{type:'boolean'}
  }})
  if(values.help||!positionals.length&&!values.region) {
    console.log('npm run refine -- <place-id, x,z or --region file.json> [--passes 1..3] [--rules-only] [--request "Build a small hamlet"] [--radius km] [--out path.json]')
    if(!values.help)process.exitCode=1
    return
  }
  const {output}=await generateRegion(positionals,values)
  const enhanced=output.patch
  const file=resolve(values.out??'exports/'+enhanced.id+'-'+Date.now()+'.json')
  await mkdir(dirname(file),{recursive:true})
  await writeFile(file,JSON.stringify(output,null,2)+'\n',{flag:'wx'})
  console.log('Saved',file)
  console.log('Architecture',output.review.style,'| Houses',output.review.buildings,'| Bridges',output.review.bridges,'| Radius',enhanced.radius,'km')
  const checks=output.review.checks
  console.log('Details',checks.localDetails,'| Edge samples',checks.edgeSamples,'| Max difference',checks.edgeDifferenceMM,'mm')
  for(const issue of output.review.warnings)console.log('Review:',issue)
}
export async function generateRegion(positionals:string[],values:{
  request?:string;region?:string;passes?:string;'rules-only'?:boolean;radius?:string
}){
  if(positionals.length>1||!values.region&&!positionals.length)throw Error('Choose one starting location or a region file.')
  const request=values.request?.trim()
  const passes=Number(values.passes??1)
  if(!Number.isInteger(passes)||passes<1||passes>3)throw Error('Choose one to three passes.')
  if(request&&passes!==1)throw Error('Multiple passes are available for automatic detail only.')
  const useModel=!values['rules-only']&&plannerReady()
  if(request&&!useModel)throw Error('Custom requests require llama-completion and the model in tools/fetch-planner.sh.')
  if(values.region&&positionals.length)throw Error('Provide a region file or a starting location.')
  const previous=values.region?readPatches(await readFile(values.region,'utf8')):[]
  if(previous.length>1)throw Error('Choose a single region to continue.')
  let enhanced=previous[0]??basePatch(target(siteFor(positionals[0])))
  if(values.radius)enhanced.radius=Number(values.radius)
  enhanced=validatePatch(enhanced)
  if(!request&&(enhanced.detail??0)+passes>3)throw Error('This would exceed three detail passes.')
  const stages:{patch:Patch;usedModel:boolean}[]=[]
  const world=await loadWorld()
  await world.focus(enhanced,2,enhanced.radius+1)
  for(let i=0;i<passes;i++) {
    if(i||previous.length)world.setPatches([enhanced])
    const {context}=research(world,enhanced)
    const description=request??automaticRequest+' Available themes are '+nextThemes(world,enhanced).join(', ')+'.'
    let proposal
    if(useModel)try{
      proposal=await plan({description,context})
    }catch(err){
      if(request)throw err
      console.warn('Local planner unavailable. Continuing with geographic rules.')
    }
    const current=enhanced
    enhanced=request&&proposal?applyProposal(current,request,proposal):automaticDetail(world,current,proposal)
    if(values.radius)enhanced.radius=current.radius
    stages.push({patch:enhanced,usedModel:!!proposal})
    if(enhanced.radius>current.radius)await world.focus(enhanced,2,enhanced.radius+1)
  }
  const output=review(world,enhanced)
  return {output,stages,original:previous}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{console.error(e.message);process.exitCode=1})
