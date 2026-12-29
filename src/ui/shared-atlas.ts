// Both servers use the same compiled viewer. Only the Wi-Fi route sits under
// /atlas/ and has a guide home page at the root of the same origin.
export const sharedAtlas = typeof location !== 'undefined' && /^\/atlas\/?$/.test(location.pathname)

// Mobile browsers can omit the Clipboard API on a local HTTP connection.
// Replacing the address preserves the open panel and the current position.
export async function copyAtlasLink(url: URL, message: string, toast: (text: string) => void) {
  try {
    await navigator.clipboard.writeText(url.href)
    toast(message)
  } catch {
    history.replaceState(history.state, '', url.href)
    toast('Copy the link from the address bar.')
  }
}
