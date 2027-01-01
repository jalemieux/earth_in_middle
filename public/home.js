// The bare address opens the guide. Links to the atlas carry a hash, ?atlas or ?music.
// Reload and Back keep an atlas that has since cleared its hash.
// A file of its own, because the Wi-Fi server's policy blocks inline scripts here.
if (location.pathname === '/' && !location.hash && !/[?&](atlas|music)\b/.test(location.search) &&
  performance.getEntriesByType('navigation')[0]?.type === 'navigate') location.replace('/characters.html')
