export interface Layers {
  style:number
  names:boolean
  regions:boolean
  roads:boolean
  rivers:boolean
  contours:boolean
  clouds:boolean
  relief:boolean
  trees:boolean
  structures:boolean
  people:boolean
  hours:number
  miles:boolean
  motion:boolean
  quality:number
}
export const defaults:Layers={
  style:0,names:true,regions:true,roads:true,rivers:true,contours:false,clouds:true,
  relief:true,trees:true,structures:true,people:true,hours:15,miles:false,motion:true,quality:1
}
