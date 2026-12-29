import { icon, button } from './icons'
import { sharedAtlas } from './shared-atlas'
import './shared-atlas.css'

function compass() {
  const ticks = Array.from({length:36},(_,i)=>`<path d="M44 12v${i%9===0?5:i%3===0?3:1.5}" opacity="${i%9===0?1:.7}" transform="rotate(${i*10} 44 44)"/>`).join('')
  return `<svg class="compass" viewBox="0 0 88 88" fill="none">
    <g stroke="currentColor" stroke-width="1">
      <circle cx="44" cy="44" r="34" fill="#0b191db3" stroke-opacity=".42"/>
      <circle cx="44" cy="44" r="27" stroke-opacity=".38" stroke-width=".65"/>
      ${ticks}
      <path d="M44 23v42M23 44h42M32 32l24 24M32 56l24-24" stroke-width=".7" stroke-opacity=".7"/>
      <path d="M44 38l22 6-22 5-22-5Z" fill="#e5d4a4" opacity=".7" stroke="none"/>
      <path d="m44 18 7 26-7 24-7-24Z" fill="#273335" stroke="#f8e3b3"/>
      <path d="m44 18 7 26-7-3-7 3Z" fill="#ebc06e" stroke="none"/>
      <path d="m44 18v23l-7 3Z" fill="#fff1c5" stroke="none"/>
      <path d="M44 42v26l7-24Z" fill="#cfcbba" stroke="none"/>
      <circle cx="44" cy="44" r="2.8" fill="#152026"/>
    </g>
    <text x="44" y="9" font-family="Cinzel,serif" font-size="12" fill="#fff3d7" text-anchor="middle">N</text>
  </svg>`
}
export const chrome = `
  <div class="shading"></div>
  <header class="top">
    ${sharedAtlas ? `<a id="brand" href="/" aria-label="Middle-earth character guide" title="Back to the character guide">
      <img src="/mountains.svg" alt="" />
      <span><strong>Middle-earth</strong><small>${icon('ChevronLeft',12)} Character guide</small></span>
    </a>` : `<a id="brand" class="guide-link" href="/characters.html">
      <img src="/mountains.svg" alt="" />
      <span><b>Explore the guide ${icon('ArrowRight',14)}</b><small>Characters · Places</small></span>
    </a>`}
    <div class="search-wrap">
      <div class="search-field glass">
        ${icon('Search',19)}
        <input id="search" type="search" aria-label="Search Middle-earth" placeholder="Search Middle-earth" autocomplete="off" spellcheck="false" role="combobox" aria-controls="results" aria-expanded="false"/>
        <kbd>⌘ K</kbd>
        <button type="button" id="open-lore" data-lore="library" aria-label="Lore library" title="Lore library (O)">${icon('BookOpen',16)}<span>Lore</span></button>
        ${button('close-search','X','Clear search')}
      </div>
      <button id="resume-reading" class="glass" hidden>${icon('BookOpen',17)} Resume reading Bag End</button>
      <div class="glass" id="results" role="listbox" hidden></div>
    </div>
    <nav class="top-actions">
      <div class="action-group glass">
        ${button('layers','Layers','Map layers','Layers')}
        <i class="divider"></i>
        ${button('directions','Route','Directions','Directions')}
      </div>
      ${button('saved','Bookmark','Saved places','','glass square',19)}
      ${button('help','CircleHelp','Help & controls','','glass square',20)}
    </nav>
  </header>
  <aside id="panel" class="glass" aria-label="Explorer panel" hidden></aside>
  <div id="planned-route" class="glass" hidden>
    <button data-action="directions" aria-label="Show planned route" title="Show planned route">
      ${icon('Route',17)}<i hidden>${icon('ArrowUp',21)}</i>
      <div><span></span><small hidden></small></div><b></b>
    </button>
    <button data-action="auto-walk" title="Auto-walk" aria-label="Auto-walk" hidden></button>
    <button data-action="walk-pace" title="Change auto-walk speed" aria-label="Change auto-walk speed" hidden></button>
    ${button('remove-journey','X','Clear route from map','','plain',17)}
  </div>
  <div id="route-point" class="glass" hidden></div>
  <div id="view-strip" class="glass" hidden>
    ${button('view-prev','ChevronLeft','Previous viewpoint')}
    <button data-action="view-place"><small></small><span></span></button>
    ${button('view-next','ChevronRight','Next viewpoint')}
    ${button('view-copy','Share2','Copy viewpoint link','','plain',17)}
    ${button('close','X','Close viewpoints','','plain',17)}
  </div>
  <div id="map-buttons">
    <button class="rose" data-action="north" title="Reset north" aria-label="Reset north">${compass()}</button>
    <div class="stack glass">
      ${button('in','Plus','Zoom in','','plain',21)}
      <i></i>
      ${button('out','Minus','Zoom out','','plain',21)}
    </div>
    <div class="stack glass map-views">
      <button class="plain" data-action="flat" title="Look straight down">2D</button>
      <i></i>
      ${button('home','LocateFixed','Reset view')}
    </div>
  </div>
  <div id="dock">
    <button class="glass destinations" data-action="discover">
      ${icon('BookOpen',20)}<span>Explore</span>${icon('ChevronUp',15)}
    </button>
    <button class="glass" id="book-toggle" data-action="books" aria-label="Book routes" title="Book routes (J)">
      ${icon('BookBookmark',19)}<span>Book routes</span><b hidden></b>
    </button>
    <nav id="modes" class="glass" aria-label="Travel mode">
      ${button('map','Map','Map mode','Map')}
      ${button('fly','Navigation','Free flight','Fly')}
      ${button('walk','Footprints','Walk on terrain','Walk')}
    </nav>
    ${button('fullscreen','Expand','Full screen','','glass square')}
  </div>
  <div id="scale-tools" class="glass" style="--earth:var(--gold)">
    ${button('earth','Earth','Compare scale (C)','Compare scale','plain',19)}
    <button type="button" data-action="earth-remove" title="Remove outline" aria-label="Remove outline" class="plain" hidden>${icon('X',16)}</button>
  </div>
  <div id="readout">
    <div class="scale"><span></span><i></i></div>
    <span id="position"></span>
    <span id="altitude"></span>
  </div>
  <div id="mode-hint" class="glass" hidden></div>
  <div id="crosshair" hidden></div>
  <div id="toast" class="glass" role="status" hidden></div>
  <input type="file" id="import" accept=".json,application/json" hidden/>
  <dialog id="dialog" class="glass"></dialog>`
