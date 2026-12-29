/** The shared map plane. One unit is a kilometre, +x east, +z south. */
export interface Point { x: number; z: number }
export const TAU = Math.PI * 2
export const DEG = Math.PI / 180
export function clamp(x: number, lo = 0, hi = 1) { return Math.max(lo, Math.min(hi, x)) }
export function mix(a: number, b: number, t: number) { return a + (b - a) * t }
export function smooth(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export function distance(a: Point, b: Point) { return Math.hypot(a.x - b.x, a.z - b.z) }
export function length(points: Point[]) {
  let d = 0
  for (let i = 1; i < points.length; i++) d += distance(points[i-1], points[i])
  return d
}
export function between(a: Point, b: Point, t: number): Point {
  return { x: mix(a.x,b.x,t), z: mix(a.z,b.z,t) }
}
export function samplePath(points: Point[], distanceKm: number) {
  for (let i = 1; i < points.length; i++) {
    const l = distance(points[i - 1], points[i])
    if (distanceKm <= l) return between(points[i - 1], points[i], distanceKm / (l || 1))
    distanceKm -= l
  }
  return points.at(-1)!
}
export function hash2(x: number, y: number, seed: number) {
  let h = Math.imul(x, 0x1f1f1f1f) ^ Math.imul(y, 0x5f356495) ^ seed
  h = Math.imul(h ^ h >>> 16, 0x7feb352d)
  h = Math.imul(h ^ h >>> 15, 0x846ca68b)
  return ((h ^ h >>> 16) >>> 0) / 4294967296
}
export function random(seed: number) {
  let index = 0
  return () => hash2(index++, seed, 3018)
}
export function noise(x: number, y: number, seed: number) {
  const i = Math.floor(x), j = Math.floor(y)
  let a = x - i, b = y - j
  a = a * a * (3 - 2 * a)
  b = b * b * (3 - 2 * b)
  return mix(mix(hash2(i,j,seed), hash2(i+1,j,seed), a),
    mix(hash2(i,j+1,seed), hash2(i+1,j+1,seed), a), b) - 0.5
}
export function bearing(a: Point, b: Point) { return Math.atan2(b.x - a.x, a.z - b.z) }
export function normalizeAngle(n: number) { return ((n + Math.PI) % TAU + TAU) % TAU - Math.PI }
