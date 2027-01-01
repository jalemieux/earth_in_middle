// The downloadable edition carries its own pictures, recordings and map.
// Normal atlas builds keep their cacheable URLs and full 3D destinations.
const bundled = import.meta.env?.MODE === 'portable'
export const wifi = import.meta.env?.MODE === 'wifi'
export const portable = bundled || wifi
export const hasFullAtlas = !bundled && (!wifi || import.meta.env?.GUIDE_HAS_3D === 'yes')
const indexed = import.meta.env?.GUIDE_INDEXED
const packed: Record<string, string> | undefined = portable
  ? indexed ? {} : JSON.parse(document.getElementById('guide-art')!.textContent!) : undefined
const urls = new Map<string, string>()

export function art(path: string) {
  if (!packed || (wifi && (path.startsWith('/guide/') || path.startsWith('/narration/')))) return path
  let url = urls.get(path)
  if (!url) {
    // The trial keeps each payload in its own inert script until first use.
    const node = indexed ? document.getElementById('asset:' + encodeURIComponent(path)) : null
    const bytes = Uint8Array.from(atob(node ? node.textContent! : packed[path]), c => c.charCodeAt(0))
    const type = path.endsWith('.m4a') ? 'audio/mp4' : path.endsWith('.svg') ? 'image/svg+xml' : path.endsWith('.png') ? 'image/png' : 'image/webp'
    url = URL.createObjectURL(new Blob([bytes], { type }))
    urls.set(path, url)
    // Blob URLs belong to this document and support revisits after removal.
    if (node) node.remove()
    else delete packed[path]
  }
  return url
}

// Story links keep their illustrated pages on the iPad. The full viewer is
// served separately, so opening a character never starts a terrain download.
export function atlasLink(target = '') {
  if (portable) return target ? '#atlas&' + target : '#atlas'
  return target ? '/#' + target : '/?atlas'
}

export function fullAtlasLink(target = '') {
  if (!hasFullAtlas) return atlasLink(target)
  return (wifi ? '/atlas/' : target ? '/' : '/?atlas') + (target ? '#' + target : '')
}
