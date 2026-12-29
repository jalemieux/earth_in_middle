/** Full rebuild audit. Stream through the complete billion-sample elevation
 * pyramid, comparing all shared borders and every parent-height sample. */
import { strict as assert } from 'node:assert'
import { gunzipSync } from 'node:zlib'
import { readFile } from 'node:fs/promises'
import { loadWorld } from '../tools/model'
import { decodeTile, levels } from '../src/world/terrain'
import { paths } from '../src/world/paths'

async function tile(level:number,x:number,z:number){
  const buf=await readFile('generated/'+levels[level].id+'/'+x+'-'+z+'.bin.gz')
  return decodeTile(gunzipSync(buf),level)
}
let checked=0
for(const [level,spec] of levels.entries()){
  const {tiles,cells}=spec
  const n=cells+1,prev=levels[level-1]
  const scale=level?tiles/prev.tiles:1
  const stride=level?cells*scale/prev.cells:1
  const north:Int16Array[]=[],parents:Int16Array[]=[]
  console.log('Checking',spec.id,tiles*tiles,'tiles')
  for(let z=0;z<tiles;z++){
    let west:Int16Array|undefined
    for(let x=0;x<tiles;x++){
      const data=await tile(level,x,z)
      if(west)for(let j=0;j<n;j++){
        if(west[j*n+cells]!==data[j*n])assert.fail('vertical seam '+[level,x,z,j])
      }
      if(z)assert.deepEqual(north[x],data.subarray(0,n),'horizontal seam '+[level,x,z])
      north[x]=data.slice(-n)
      west=data
      if(level===0)continue
      const col=Math.floor(x/scale),row=Math.floor(z/scale)
      if(x%scale===0&&z%scale===0)parents[col]=await tile(level-1,col,row)
      const parent=parents[col]
      const px=(x%scale)*cells/stride,pz=(z%scale)*cells/stride
      for(let v=0;v<n;v+=stride){
        const offset=(pz+v/stride)*(prev.cells+1)+px
        for(let u=0;u<n;u+=stride){
          if(parent[offset+u/stride]!==data[v*n+u])assert.fail('parent mismatch '+[level,x,z,u,v])
        }
      }
    }
    checked+=tiles
  }
}
assert.equal(checked,levels.reduce((sum,l)=>sum+l.tiles*l.tiles,0))
const w=await loadWorld()
let reaches=0
for(const water of paths.filter(p=>p.category==='river')){
  for(const q of water.points){
    await w.focus(q,2,0)
    const h=Math.max(0,w.height(q.x,q.z))
    assert.ok(Math.abs(h-q.waterM!)<.16,water.name+' near '+[q.x,q.z]+' = '+h+' m, want '+q.waterM)
    w.trim(10)
    reaches++
  }
}
console.log('Verified',checked,'tiles and',reaches,'river points at full resolution.')
