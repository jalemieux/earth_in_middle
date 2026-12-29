import { metadata } from './catalog'
import { validatePatch, type Patch } from './refinement'

/** Only the validated overlay belongs in a link. References, warning text,
 * listener settings and personal simulation snapshots stay in their own files. */
export function regionFragment(input:Patch){
  const packet={world:metadata.id,version:metadata.version,patch:validatePatch(input)}
  return '#'+new URLSearchParams({preview:JSON.stringify(packet)})
}
export function readRegion(text:string){
  if(text.length>100000)throw Error('Select a single region file.')
  const payload=JSON.parse(text)
  if(payload?.world!==metadata.id||payload?.version!==metadata.version)
    throw Error('Use a region exported from this atlas.')
  return validatePatch(payload.patch)
}
