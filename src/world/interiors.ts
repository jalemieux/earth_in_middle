const parentSites=new Map([
  ['rath-dinen','minas-tirith'],['fen-hollen','minas-tirith'],['high-flet','caras-galadhon'],['great-chamber','erebor'],['meduseld','edoras'],['barrowfield','edoras'],['bag-end','hobbiton'],['court-of-the-fountain','minas-tirith'],['chamber-of-mazarbul','moria']
])
export const siteFor=(id:string)=>parentSites.get(id)??id

/** Local metres from a place anchor. These arrival points are also safe
 * respawn locations for other viewers consuming the same site plan. */
export interface Interior {
  title:string
  x:number
  z:number
  heading:number
  pitch:number
}
export const interiors:Record<string,Interior>={
  'edoras':{title:'Meduseld',x:0,z:-18,heading:180,pitch:-5.5},
  'meduseld':{title:'Meduseld',x:0,z:-3,heading:180,pitch:-5.5},
  'caras-galadhon':{title:'High Flet',x:-9.85,z:0,heading:15,pitch:-6},
  'high-flet':{title:'High Flet',x:0,z:.5,heading:69,pitch:-3},
  'erebor':{title:'Great Chamber of Thrór',x:0,z:-67.6,heading:0,pitch:-9.7},
  'great-chamber':{title:'Great Chamber of Thrór',x:0,z:3.2,heading:0,pitch:-7.2},
  'moria':{title:'Twenty-first Hall',x:0,z:78,heading:0,pitch:-13},
  'chamber-of-mazarbul':{title:'Chamber of Mazarbul',x:-7,z:0,heading:90,pitch:-5},
  'mount-doom':{title:'Sammath Naur',x:500.32,z:1.65,heading:-89,pitch:22},
  'rivendell':{title:'Hall of Fire',x:1.8,z:-31,heading:-8,pitch:-9},
  'hobbiton':{title:'Bag End',x:-50.25,z:-135.3,heading:6,pitch:6},
  'bag-end':{title:'Bag End',x:-.25,z:4.7,heading:6,pitch:6}
}
export const hallFloor=5.75
export const hallZ=-38
export const porchBays=7
export function hallObstacles(x:number,z:number){
  const u=Math.abs(x),v=z-hallZ
  if(Math.abs(u-33.5)<9.8&&Math.abs(v+1.5)<10.6)return true
  if(u<38.04&&(Math.abs(v+23.12)<.52||u>7.8&&Math.abs(v-23.12)<.85))return true
  if(Math.abs(u-37.55)<.57&&Math.abs(v)<23.33||Math.abs(u-8.15)<.58&&v>=23&&v<38)return true
  if(u>21.6||v>16.4||v< -13.3)return false
  if(Math.abs(v-12.3)<.72&&u>2.37)return true
  if(Math.abs(v-15.25)<.65&&Math.abs(u%(37.2/porchBays)-18.6/porchBays)<.78)return true
  if(Math.abs(u-19.14)<.86||Math.abs(v+12.31)<.84&&u<20)return true
  if((u<4.94&&v< -8.35)||(u>12.55&&u<19.25&&v< -9.45))return true
  if(Math.abs(u-11)<.87&&Math.abs(v)<10.8&&Math.abs((v+12.5)%5-2.5)<.88)return true
  if(u>4.1&&u<8.46&&v>=-6.42&&v<=7.8)return true
  return false
}
