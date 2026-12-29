/** Shared anchors for geometry, listeners and walking clearance. Local
 * metres, with the tower gate facing down the approach from the southwest. */
export const towerBearing=Math.atan2(-94,105)
export const towerRows=[92,108,127]
export const gateRows=[-5.2,22.4]
export const towerFires=towerRows.flatMap(at=>[-10,10].map(cross=>({
  x:Math.cos(towerBearing)*cross+Math.sin(towerBearing)*at,
  z:Math.cos(towerBearing)*at-Math.sin(towerBearing)*cross,y:6.21
})))
export const gateFires=gateRows.flatMap(z=>[-11.36,11.36].map(x=>({x,z,y:5.25})))
