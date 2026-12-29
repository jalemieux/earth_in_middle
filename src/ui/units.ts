export function numeric(n:number,digits=0) {
  return n.toLocaleString('en-US',{maximumFractionDigits:digits})
}
export function formatDistance(km:number,miles=false,exact=false) {
  const d=miles?km/1.609344:km
  const small=d<1 && d>0
  const precision=small ? 0 : exact ? (d<100?2:1) : d<10?1:0
  return numeric(small?d*(miles?5280:1000):d,precision)+' '+(small?miles?'ft':'m':miles?'mi':'km')
}
export function elevation(m:number,miles=false) {
  return numeric(m*(miles?3.28084:1))+(miles?' ft':' m')
}
export function coordinates(x:number,z:number) {
  return numeric(x,2)+' E · '+numeric(z,2)+' S'
}
