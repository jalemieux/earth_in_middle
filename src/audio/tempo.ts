// Change the tempo of a mono speech clip without shifting the narrator's
// register. Overlap short pieces of the original waveform, choosing the
// closest matching wave at each join (waveform similarity overlap-add).
export function speechTempo(input: Float32Array, hz: number, speed: number) {
  if (speed === 1) return input
  const out = new Float32Array(Math.round(input.length / speed))
  const hop = Math.round(hz * .025)
  const fade = Math.round(hz * .016)
  const reach = Math.round(hz * .009)
  const step = Math.max(1, Math.round(hz / 8000))
  out.set(input.subarray(0, Math.min(fade, out.length)))

  for (let i = 0; i < out.length; i += hop) {
    const count = Math.min(hop + fade, out.length - i, input.length)
    const overlap = Math.min(fade, count)
    const centre = Math.min(input.length - count, Math.round(i * speed))
    const low = Math.max(0, centre - reach)
    const high = Math.min(centre + reach, input.length - count)
    let at = centre
    let best = 0
    // Coarse search at 8 kHz, then refine to the nearest sample. The output
    // energy is constant across candidates and cancels in the comparison.
    function match(from: number, to: number, stride: number) {
      for (let p = from; p <= to; p += stride) {
        let dot = 0, energy = 1e-9
        for (let j = 0; j < overlap; j += step) {
          const x = input[p + j]
          dot += x * out[i + j]
          energy += x * x
        }
        const score = dot / Math.sqrt(energy) * (1 - .03 * Math.abs(p - centre) / reach)
        if (score > best) { at = p; best = score }
      }
    }
    if (i) {
      match(low, high, step)
      match(Math.max(low, at - step), Math.min(high, at + step), 1)
    }
    for (let j = 0; j < overlap; j++) {
      out[i + j] += (input[at + j] - out[i + j]) * (j / overlap)
    }
    out.set(input.subarray(at + overlap, at + count), i + overlap)
  }
  return out
}
