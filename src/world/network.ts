import { clamp, mix, smooth } from './math'
import { paths, type Vertex } from './paths'
import { channel, channelWidth, channels, type Site } from './refinement'

/** Widths are in kilometres. Indexing the centre lines keeps local queries independent
 * of how many rivers or roads are mapped elsewhere. */
export type Segment={a:Vertex;b:Vertex;w0:number;w1:number;river:boolean;id:string}
const size=2
function cell(x:number){return Math.floor(x/size)}
const key=(x:number,z:number)=>x+z*4096
const buckets=new Map<number,Segment[]>()
for(const path of paths) {
  for(let i=1;i<path.points.length;i++){
    const a=path.points[i-1], b=path.points[i], river=path.category==='river'
    const seg:Segment={a,b,id:path.id,river,w0:a.half??path.width*.5,w1:b.half??path.width*.5}
    const margin=Math.max(seg.w0,seg.w1)*2.4+(river?.92:.34) // includes the flared mountain road shoulders
    for(let z=cell(Math.min(a.z,b.z)-margin);z<=cell(Math.max(a.z,b.z)+margin);z++){
      for(let x=cell(Math.min(a.x,b.x)-margin);x<=cell(Math.max(a.x,b.x)+margin);x++){
        const id=key(x,z)
        if(!buckets.has(id))buckets.set(id,[])
        buckets.get(id)!.push(seg)
      }
    }
  }
}
export function network(x:number,z:number,radius:number) {
  const out=new Set<Segment>()
  for(let j=cell(z-radius);j<=cell(z+radius);j++)for(let i=cell(x-radius);i<=cell(x+radius);i++) {
    const here=buckets.get(key(i,j))
    if(here)for(const s of here)out.add(s)
  }
  return out
}
export function spring(site:Site) {
  if(channels[site.id]||site.feature!=='waterfall')return []
  const out:Segment[]=[]
  const point=(x:number)=>({x:x+site.x,z:channel(site,x)+site.z})
  const width=(x:number)=>channelWidth(site)*smooth(.56,.27,Math.abs(x))
  for(let i=-70;i<70;i++){
    const x=i*.008
    out.push({a:point(x),b:point(x+.008),w0:width(x),w1:width(x+.008),river:true,id:site.id})
  }
  return out
}
/** Each square usually contains just one or two segments. Near detailed bridges
 * it may contain hundreds. In those squares a small bounding tree lets a query
 * skip entire reaches farther away than its current closest bank. */
interface Branch {
  x0:number
  x1:number
  z0:number
  z1:number
  half:number
  children?:[Branch,Branch]
  segments?:Segment[]
}
function subdivide(items:Segment[]):Branch {
  const b:Branch={x0:Infinity,x1:-Infinity,z0:Infinity,z1:-Infinity,half:0}
  for(const s of items) {
    b.x0=Math.min(b.x0,s.a.x,s.b.x);b.z0=Math.min(b.z0,s.a.z,s.b.z)
    b.x1=Math.max(b.x1,s.a.x,s.b.x);b.z1=Math.max(b.z1,s.a.z,s.b.z)
    b.half=Math.max(b.half,s.w0,s.w1)
  }
  if(items.length<=7)b.segments=items
  else {
    const axis=b.x1-b.x0>b.z1-b.z0?'x':'z'
    items.sort((a,b)=>a.a[axis]+a.b[axis]-b.a[axis]-b.b[axis])
    const n=items.length>>1
    b.children=[subdivide(items.slice(0,n)),subdivide(items.slice(n))]
  }
  return b
}
const water=new Map<number,Branch>()
const land=new Map<number,Branch>()
for(const [k,items] of buckets) {
  const r=items.filter(i=>i.river),l=items.filter(i=>!i.river)
  if(r.length)water.set(k,subdivide(r))
  if(l.length)land.set(k,subdivide(l))
}
interface Query {
  x:number;z:number;padding:number;scale:number;best:number
  segment?:Segment;u:number
}
function lowerBound(b:Branch,q:Query) {
  const dx=Math.max(b.x0-q.x,q.x-b.x1,0),dz=Math.max(b.z0-q.z,q.z-b.z1,0)
  const r=q.padding+q.scale*b.half
  const d=dx*dx+dz*dz
  return d>r*r?Infinity:d/(b.half*b.half)
}
function visit(b:Branch,q:Query) {
  if(b.children){
    const [a,c]=b.children
    const da=lowerBound(a,q),dc=lowerBound(c,q)
    if(da<=dc){
      if(da<q.best)visit(a,q)
      if(dc<q.best)visit(c,q)
    } else {
      if(dc<q.best)visit(c,q)
      if(da<q.best)visit(a,q)
    }
    return
  }
  for(const s of b.segments!) {
    const {a,b,w0,w1}=s
    const dx=b.x-a.x,dz=b.z-a.z,px=q.x-a.x,pz=q.z-a.z
    const u=clamp((px*dx+pz*dz)/(dx*dx+dz*dz||1))
    const ex=px-u*dx,ez=pz-u*dz
    const d=ex*ex+ez*ez,half=mix(w0,w1,u)
    const limit=half*q.scale+q.padding
    if(d>limit*limit||d>=q.best*half*half)continue
    q.best=d/(half*half)
    q.u=u
    q.segment=s
  }
}
/** Nearest affected segment. The returned offset and half width share the map's units. */
export function corridor(x:number,z:number,river:boolean,padding=0,scale=1) {
  const root=(river?water:land).get(key(cell(x),cell(z)))
  if(!root)return
  const q:Query={x,z,padding,scale,best:Infinity,u:0}
  if(lowerBound(root,q)===Infinity)return
  visit(root,q)
  if(!q.segment)return
  const {a,b,w0,w1}=q.segment
  const half=mix(w0,w1,q.u)
  return {x:mix(a.x,b.x,q.u),z:mix(a.z,b.z,q.u),distance:Math.sqrt(q.best)*half,half,
    waterM:river?mix(a.waterM!,b.waterM!,q.u):0}
}
