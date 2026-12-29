import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { pathToFileURL } from 'node:url'
import { zipSync, strToU8 } from 'fflate'
import { review } from '../src/world/planning.ts'
import { bake } from '../src/world/bake.ts'
import { metadata } from '../src/world/catalog.ts'
import { type Point } from '../src/world/math.ts'
import { validatePatch, type Patch } from '../src/world/refinement.ts'
import { loadWorld, readPatches, target } from './model.ts'
import { buildingsGLB } from './glb.ts'

export async function exportFiles(centre:Point,patches:Patch[],width=2.016,side=1009,meshes=true) {
  const world=await loadWorld(patches)
  const data=await bake(world,centre,width,side)
  const {manifest,plans,elevations,roads,rivers,trees,vectors}=data
  const json=(source:unknown)=>strToU8(JSON.stringify(source,null,2))
  const glb=meshes?await buildingsGLB(data,world):undefined
  const result:Record<string,Uint8Array>={
    'height.r16':elevations,'crops.r8':data.crops,'farms.json':json(data.agriculture),'roads.r8':roads,'rivers.r8':rivers,'trees.r8':trees,
    'sites.json':json(plans),'vectors.json':json(vectors),
    'manifest.json':json({...manifest,...(glb?{meshFile:'structures.glb'}:{})}),
    'README.txt':strToU8([
      'Middle-earth  •  Late Third Age  •  Regional landscape',
      '',
      'Each layer covers a '+width+' km square sampled on a '+side+' x '+side+' grid.',
      'For Unreal Landscape choose Import from File and use height.r16.',
      'Set X and Y scale to '+manifest.unreal.scaleXY+' and Z scale to '+manifest.unreal.scaleZ+'.',
      'Leave the terrain at Z = 0 to work relative to the local datum ('+manifest.heights.datumMetres+' m).',
      'Column order runs west to east. Row order runs north to south.',
      'The .r8 files are byte masks for optional material layers or foliage.',
      glb?'Import structures.glb into the level as a scene. Its origin is the horizontal centre of the crop.':'This package contains terrain and data only.',
      'In glTF metres +X is east, +Y is up, +Z is south. Align the imported scene with the grid axes.',
      'The model includes static structures. Atmosphere, foliage, residents, water animation and lighting are runtime effects.',
      'The sites file contains the original settlement plans and residents. See manifest.json for coordinates and units.',
      '',
      manifest.source,manifest.sourceURL,manifest.license,manifest.changes,
      'Material imagery from Poly Haven under CC0. https://polyhaven.com/license',
      'This is a fan interpretation of J. R. R. Tolkien’s geography. Underlying rights remain with their owners.'
    ].join('\n'))
  }
  if(glb)result['structures.glb']=glb
  if(patches.length===1){
    const patch=patches[0]
    await world.focus(patch,2,patch.radius+1)
    result['region.json']=json(review(world,patch))
  }
  if(patches.length>1)result['regions.json']=json({world:metadata.id,version:metadata.version,patches})
  return result
}
async function main() {
  const {values,positionals}=parseArgs({allowPositionals:true,options:{
    region:{type:'string',multiple:true},width:{type:'string'},side:{type:'string'},out:{type:'string'},
    pipe:{type:'boolean'},'terrain-only':{type:'boolean'},help:{type:'boolean'},
  }})
  if(values.help) {
    console.log('npm run export -- [place-id or x,z] [--region file.json] [--width km] [--side 1009] [--out new-directory] [--terrain-only]')
    return
  }
  if(values.pipe) {
    let text=''
    for await(const chunk of process.stdin)text+=chunk
    const patch=validatePatch(JSON.parse(text))
    const files=await exportFiles(patch,[patch])
    process.stdout.write(zipSync(files,{level:3}))
    return
  }
  const overlays=(await Promise.all((values.region??[]).map(async file=>readPatches(await readFile(file,'utf8'))))).flat()
  if(new Set(overlays.map(p=>p.id)).size!==overlays.length)throw Error('Multiple revisions for a single site. Resolve the conflicting region IDs first.')
  const p=positionals[0]?target(positionals[0]):overlays[0]??target('hobbiton')
  const files=await exportFiles(p,overlays,Number(values.width??2.016),Number(values.side??1009),!values['terrain-only'])
  const dest=resolve(values.out??join('exports',p.id+'-'+Date.now()))
  await mkdir(dirname(dest),{recursive:true})
  await mkdir(dest)
  for(const [name,file] of Object.entries(files))await writeFile(join(dest,name),file)
  console.log('Exported',Object.keys(files).length,'files to',dest)
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(e=>{
  console.error(e.message)
  process.exitCode=1
})
