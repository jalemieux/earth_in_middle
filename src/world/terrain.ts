import { sill } from './erebor'
import { metadata, SIZE } from './catalog.ts'
import { clamp, mix, noise, smooth, type Point } from './math.ts'
import { basin, lakeSurface, shoreHeight } from './lakes'
import { corridor } from "./network"
import { terrainAt, footprint } from "./landforms"
import { roadOffset } from "./orodruin"
import { buildSites, builtIns, type Patch } from './refinement.ts'

export const levels = metadata.terrain.levels
export type Loader = (path: string) => Promise<Uint8Array>
export type Tile = { col:number; row:number; level:number; values:Int16Array }
export type Environment = { tree:number; moisture:number; celsius:number; ash:boolean; marsh:boolean; biome:string }
const ENV = 2016
const levelSize = levels.map(l=>SIZE/l.tiles)
export function tileKey(level:number,col:number,row:number) { return level*1024+row*32+col }
export function tileCoord(km:number, level:number) {
  return clamp(Math.floor(km / levelSize[level]),0,levels[level].tiles-1)
}
export function decodeTile(bytes:Uint8Array,level:number) {
  const n = levels[level].cells+1
  if (bytes.byteLength !== n*n*2) throw Error('Incomplete elevation tile')
  const data = new Int16Array(bytes.buffer,bytes.byteOffset,n*n)
  for(let y=0;y<n*n;y+=n) for(let i=y+1;i<y+n;i++) data[i]+=data[i-1]
  return data
}
function sample(data:Int16Array,cells:number,tx:number,tz:number) {
  const x = clamp(tx,0,cells), z=clamp(tz,0,cells)
  const ix = Math.min(cells-1,x|0), iz=Math.min(cells-1,z|0)
  const a=iz*(cells+1)+ix, b=a+cells+1
  return mix(mix(data[a],data[a+1],x-ix),mix(data[b],data[b+1],x-ix),z-iz)
}

/** Tiled signed elevation, semantic fields and deterministic local displacement.
 * It has no dependency on a renderer, a DOM, or the filesystem. */
export class World {
  tiles = new Map<number,Tile>()
  pending = new Map<number,Promise<void>>()
  fields!:Uint8Array
  patches:Patch[] = []
  sites=buildSites([])
  version = 0
  loaded = 0
  onTile?: (tile:Tile)=>void
  constructor(private read:Loader) {}

  async init() {
    const [fields] = await Promise.all([this.read('environment.bin.gz'),this.load(0,0,0)])
    if (fields.length!==ENV*ENV*4) throw Error('Invalid environment layer.')
    this.fields=fields
    return this
  }
  /** An independent snapshot of the loaded terrain. Immutable elevation
   * arrays are shared, while the overlay set, LRU order and requests are local. */
  snapshot(patches:Patch[]){
    const other=new World(this.read)
    other.fields=this.fields
    other.tiles=new Map(this.tiles)
    other.loaded=this.loaded
    other.setPatches(patches)
    return other
  }
  setPatches(patches:Patch[]) {
    this.patches=patches
    this.sites=buildSites(patches)
    this.version++
  }
  load(level:number,col:number,row:number): Promise<void> {
    const key=tileKey(level,col,row)
    const existing=this.tiles.get(key)
    if (existing) {
      this.tiles.delete(key)
      this.tiles.set(key,existing)
      return Promise.resolve()
    }
    const inFlight=this.pending.get(key)
    if (inFlight) return inFlight
    const task=this.read(levels[level].id+'/'+col+'-'+row+'.bin.gz').then(raw=>{
      const tile={level,col,row,values:decodeTile(raw,level)}
      this.tiles.set(key,tile)
      this.loaded++
      this.onTile?.(tile)
    }).finally(()=>this.pending.delete(key))
    this.pending.set(key,task)
    return task
  }
  /** Fetch intersecting grids closest to the centre first. */
  async focus(p:Point, level:number, radius:number) {
    const wanted:{x:number;z:number;d:number}[]=[]
    const size=levelSize[level]
    for (let z=tileCoord(p.z-radius,level);z<=tileCoord(p.z+radius,level);z++)
      for (let x=tileCoord(p.x-radius,level);x<=tileCoord(p.x+radius,level);x++)
        wanted.push({x,z,d:Math.hypot(p.x/size-x-.5,p.z/size-z-.5)})
    await Promise.all(wanted.sort((a,b)=>a.d-b.d).map(t=>this.load(level,t.x,t.z)))
  }
  /** A bounded resident set for continuous flight. The overview always remains ready. */
  trim(limit=60) {
    if(this.tiles.size<=limit) return
    for (const [id,t] of this.tiles) {
      if(t.level!==0) this.tiles.delete(id)
      if(this.tiles.size<=limit) break
    }
  }
  sampleLevel(x:number,z:number,level=2):number {
    const n=levels[level].cells
    const c=tileCoord(x,level),r=tileCoord(z,level)
    const tile=this.tiles.get(tileKey(level,c,r))
    if(!tile) {
      if(!level) throw Error('Load the overview first')
      return this.sampleLevel(x,z,level-1)
    }
    return sample(tile.values,n,(x/levelSize[level]-c)*n,(z/levelSize[level]-r)*n)
  }
  environment(x:number,z:number,h=this.sampleLevel(x,z)): Environment {
    const i=(clamp(Math.floor(z*ENV/SIZE),0,ENV-1)*ENV+clamp(Math.floor(x*ENV/SIZE),0,ENV-1))*4
    const tree=this.fields[i]/255, moisture=this.fields[i+1]/255
    const celsius=Math.round(this.fields[i+2]/255*90-40)
    const marsh=this.fields[i+3]>170, ash=!marsh&&this.fields[i+3]>68
    const biome = h<=0||lakeSurface(x,z,h)?'Open water':ash?'Volcanic waste':h>2700||celsius<-7?'Snow and ice':
      marsh?'Wetland':h>1800?'Alpine rock':celsius<0?'Tundra':tree>.5?(celsius<8?'Conifer forest':'Broadleaf forest'):
      moisture<.22?'Arid steppe':tree>.25?'Woodland':moisture>.57?'Meadow':'Grassland'
    return { tree,moisture,celsius,marsh,ash,biome }
  }
  /** Compile local sampling rules once for a square. The same function builds
   * the visible tiles, places structures and produces the portable elevation file. */
  sampler(x:number,z:number,span:number, spacing=.001) {
    const level = spacing > 1.75 ? 0 : spacing > .37 ? 1 : 2
    if (spacing>=.5) return (px:number,pz:number)=>basin(px,pz,this.sampleLevel(px,pz,level))
    const near=this.sites.filter(s => Math.abs(s.x-x-span/2)<=span/2+s.radius && Math.abs(s.z-z-span/2)<=span/2+s.radius)
      .map(site=>{
        const {x,z}=site
        const raw=basin(x,z,this.sampleLevel(x,z,level))
        const stream=corridor(x,z,true,.16)
        let base=Math.max(3,raw)
        // Tie the floodplains and bridge approaches to their actual water levels.
        if(stream) {
          if(site.id==='rivendell')base=stream.waterM+149
          else if(site.id==='hobbiton')base=stream.waterM+1.6
          else if(site.id!=='lake-town')base=stream.waterM+Math.max(3,stream.half*24)
        }
        if(site.id==='erebor')base=sill
        return {site,base,reach:Math.min(site.radius,footprint(site))}
      })
    const field=(px:number,pz:number)=>{
      const h=basin(px,pz,this.sampleLevel(px,pz,level))
      let gain=1,extra=0,local=0,count=0,blend=0,bed=0,cut=0
      for(const {site,base,reach} of near) {
        const dx=px-site.x,dz=pz-site.z
        if(Math.abs(dx)>site.radius||Math.abs(dz)>site.radius)continue
        const d=Math.sqrt(dx*dx+dz*dz)
        if(d>=site.radius)continue
        const t=smooth(site.radius,site.radius*.55,d)
        gain*=1+(site.relief-1)*t
        extra+=(noise(px*23,pz*23,site.seed)*1.3+noise(px*83,pz*83,site.seed+1)*.29)*t
        // Continue the road profile beyond a landmark's sculpted footprint.
        // Otherwise the blend into the natural slopes also puts every rock
        // and gully back onto the centre line at the edge of that footprint.
        const mountain=site.id==='erebor',tower=site.id==='barad-dur'
        if((mountain&&dz>.047||tower)&&d<(mountain?8.4:5.1)){
          const shoulder=mountain?.33:.116
          const way=corridor(px,pz,false,shoulder)
          if(way&&way.distance<shoulder){
            const run=Math.max(0,d-(mountain?.282:.142))
            const level=mountain?run*(-199+1.74*run)-2.2*smooth(.112,.307,d):117-155*Math.min(1,run)-42*clamp(run-1)
            const end=Math.min(site.radius,mountain?8.4:5.1)
            const w=(mountain?smooth(.047,.13,dz):1)*smooth(shoulder,.013,way.distance)*smooth(end,end*.71,d)
            if(w>cut){cut=w;bed=base+level}
          }
        }
        if(d>=reach||(!site.buildings&&site.feature==='none'&&site.kind!=='crossing'&&site.id!=='rauros'))continue
        let w=smooth(reach,Math.max(site.extent,reach*.47),d)
        if(site.id==='mount-doom'&&w<1){
          const road=smooth(68,6,roadOffset(dx*1000,dz*1000))
          w=Math.max(w,road*smooth(reach,reach*.81,d))
        }
        let surface=terrainAt(site,dx,dz,base)
        if(site.id==='black-gate'){
          const way=corridor(px,pz,false,.144)
          if(way)surface=mix(surface,base+d*d*3.5,smooth(.144,.013,way.distance))
        }
        local+=surface*w;count+=w;blend=Math.max(blend,w)
      }
      if(cut===1)return bed
      if(blend===1)return mix(local/count,bed,cut)
      if(lakeSurface(px,pz,h)&&!count)return h
      const strength=clamp(shoreHeight(px,pz,h)*.04)*(1+clamp(h*.0025,0,5))
      const coarse = noise(px*2.7,pz*2.7,3018)*8 + noise(px*11,pz*11,3019)*2.7
      const fine = noise(px*42,pz*42,3020)*.75 + noise(px*156,pz*156,3021)*.17
      const natural=h+(coarse+fine+extra)*Math.min(2.5,gain)*strength
      return mix(count?mix(natural,local/count,blend):natural,bed,cut)
    }
    return (px:number,pz:number)=>{
      const h=field(px,pz)
      const river=corridor(px,pz,true,.88,1.46)
      if(!river)return h
      const {waterM,distance,half}=river
      if(h<=0&&waterM===0)return h
      if(distance<=half)return waterM
      const reach=half*1.46+.005+Math.min(.855,Math.abs(waterM-h)*.0022)
      if(distance>=reach)return h
      return mix(h,waterM,smooth(reach,half,distance))
    }
  }
  height(x:number,z:number) { return this.sampler(x,z,0)(x,z) }
  /** Level of the best available data under the given coordinate. */
  resolution(p:Point) {
    for(let l=2;l>=0;l--) if(this.tiles.has(tileKey(l,tileCoord(p.x,l),tileCoord(p.z,l))))
      return levelSize[l]*1000/levels[l].cells
    return Infinity
  }
  get originals() { return builtIns }
}
