import { regionFragment } from '../src/world/regionFile.ts'
import { metadata, getPlace } from '../src/world/catalog.ts'

const entities={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}
const esc=v=>String(v).replace(/[&<>"']/g,c=>entities[c])
const image=bytes=>'data:image/png;base64,'+bytes.toString('base64')
const digits=n=>n.toLocaleString('en-US')

/** Fully portable comparison. The images and overlay are embedded so a local
 * file works offline. Opening a plan in the atlas never commits it. */
export function report({patch,review,passes,width,side,triangles},shots){
  const {checks}=review
  const atlas='http://127.0.0.1:4731/'
  const href=p=>esc(atlas+regionFragment(p))
  const payload={world:metadata.id,version:metadata.version,patch}
  const download='data:application/json;base64,'+Buffer.from(JSON.stringify(payload,null,2)+'\n').toString('base64')
  const sourceList=review.sources.map(s=>`<li>${esc(s.notes)} <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(getPlace(s.place).name)} ↗</a></li>`).join('')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark"><title>${esc(patch.name)} · Middle-earth</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#0b1519;color:#f7ecd5;font:16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
main{width:min(1024px,92%);margin:clamp(27px,5vw,72px) auto 80px}
header,.caption,.buttons,footer{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
small,.kicker{font:600 11px/1.4 -apple-system,BlinkMacSystemFont,sans-serif;letter-spacing:.17em;text-transform:uppercase;color:#e6c28a}
h1,h2{font:400 clamp(37px,6vw,72px)/1.11 Georgia,serif;margin:8px 0}
h2{font-size:clamp(28px,4vw,43px)}
p,li{color:#becdcc;max-width:76ch;margin:8px 0}
a{color:#efcc8a;text-underline-offset:4px}a:hover{color:white}
.action{display:inline-block;text-decoration:none;background:#f7d491;color:#1c2a2a;font-size:15px;font-weight:650;padding:13px 19px;border-radius:9px}
.action:hover{background:#fff4d4;color:#1c2a2a}
header{padding-bottom:19px;border-bottom:1px solid #435050}
.summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(124px,1fr));gap:14px;margin:22px 0 18px}
.summary b{display:block;font:28px Georgia,serif;margin:7px 0}
section{margin:48px 0}
.compare{--divider:40%;position:relative;display:block;overflow:hidden;isolation:isolate;border-radius:13px;margin:16px 0 10px;box-shadow:0 0 0 1px #fcdea22e;background:#1b262d}
.compare:focus-within{outline:3px solid #f9d490;outline-offset:4px}
img{display:block;width:100%;height:auto}
.after{position:absolute;inset:0;clip-path:inset(0 0 0 var(--divider))}
input{position:absolute;inset:0;cursor:ew-resize;opacity:0;width:100%;height:100%;margin:0;touch-action:pan-y}
.rule{position:absolute;left:var(--divider);top:0;bottom:0;width:2px;background:#fff2d4;box-shadow:0 0 6px #07151b}
.rule:after{content:"↔";display:grid;place-items:center;position:absolute;top:50%;left:1px;transform:translate(-50%,-50%);color:#101b1e;background:#fff1cd;font-size:25px;width:39px;height:39px;border-radius:100%;box-shadow:0 3px 12px #07151b44}
.tag{position:absolute;top:12px;color:white;background:#0c171eda;padding:5px 11px;border-radius:6px;font-size:13px;font-weight:500}
.left{left:13px}.right{right:13px}
button{font:inherit;font-size:14px;color:#f7ecd5;border:1px solid #566566;background:#152329;padding:8px 16px;border-radius:7px;cursor:pointer}
button:hover{background:#304444}
.caption{font-size:14px;color:#acbcbc}
aside{border-top:1px solid #435050;padding:23px 0 18px}li{margin-bottom:9px}
ul{padding-left:21px}
footer{border-top:1px solid #435050;padding-top:21px}
@media(max-width:650px){p,li{font-size:15px}.buttons{gap:6px}.summary{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px 10px;margin:14px 0}.summary b{font-size:clamp(16px,4.8vw,21px);margin:4px 0}.summary small{display:block;font-size:10px;line-height:1.3;letter-spacing:.055em}.caption{gap:8px}.tag{font-size:11px;top:9px}header{gap:7px}button{padding:7px 12px}section{margin:33px 0}}
</style></head>
<body><main>
<header><div><div class="kicker">Middle-earth &nbsp; / &nbsp; Region preview</div><h1>${esc(patch.name)}</h1>
<p>${esc(review.biome)} · ${digits(review.elevation)} m elevation · ${patch.radius} km radius</p></div>
<a class="action" href="${href(patch)}">Preview in the atlas ↗</a></header>
<div class="summary">
<div><small>Local details</small><b>${digits(checks.localDetails)}</b></div>
<div><small>Buildings</small><b>${digits(review.buildings)}</b></div>
<div><small>Elevation range</small><b>${review.low}–${review.high} m</b></div>
<div><small>Boundary checks</small><b>${checks.edgeSamples}</b></div>
<div><small>Largest seam</small><b>${checks.edgeDifferenceMM} mm</b></div>
</div>
<p>Drag the divider to compare each addition from the same viewpoint. Each pair starts with the preceding version. Opening a preview leaves your map unchanged until you choose <strong>Keep changes</strong>.</p>
${shots.map(({label,before,after},i)=>{
  const p=passes[i].patch
  return `<section>
    <small>Pass ${p.detail} &nbsp; · &nbsp; ${esc(p.themes.at(-1))}</small><h2>${esc(label)}</h2>
    <div class="compare">
      <img src="${image(before)}" alt="Before adding ${esc(label)}" width="1280" height="760">
      <img class="after" src="${image(after)}" alt="After adding ${esc(label)}" width="1280" height="760">
      <span class="rule"></span><span class="tag left">Before</span><span class="tag right">After</span>
      <input type="range" min="0" max="100" value="40" aria-label="Show previous landscape for ${esc(label)}">
    </div>
    <div class="caption"><div class="buttons"><button data-position="100">Before</button><button data-position="40">Compare</button><button data-position="0">After</button></div>
    <a href="${href(p)}">Explore pass ${p.detail} ↗</a></div>
  </section>`
}).join('')}
<aside><h2>About this region</h2>
<p>${esc(patch.name)} uses ${esc(review.style)} architecture. ${passes.some(p=>p.usedModel)?'A local language model suggested details for '+passes.filter(p=>p.usedModel).length+' of '+passes.length+' passes. ':''}Geographic rules control placement. The checks cover terrain seams, spacing and visible change. Local layouts are interpretations.</p>
<p>The terrain package covers a ${width} km square. Its ${digits(side)} × ${digits(side)} grid has ${Number((1000*width/(side-1)).toFixed(2))} m spacing. ${triangles?'The static model contains '+digits(triangles)+' validated triangles.':'This area has no exported structure mesh.'}</p>
${review.warnings.map(s=>`<p>${esc(s)}</p>`).join('')}
${sourceList?`<details><summary>References for the area</summary><ul>${sourceList}</ul></details>`:''}
</aside>
<footer><a download="${esc(patch.id)}-region.json" href="${download}">Download region file</a><a href="${href(patch)}">Preview in the atlas ↗</a></footer>
<p>Atlas links open on the Mac running Middle-earth. To use the file in another local installation, open Explore → Regions → Import.</p>
</main>
<script>
for(const section of document.querySelectorAll('section')){
  const slider=section.querySelector('input'),frame=section.querySelector('.compare')
  const show=value=>{
    slider.value=value
    frame.style.setProperty('--divider',value+'%')
    frame.querySelector('.left').hidden=value<20
    frame.querySelector('.right').hidden=value>80
    slider.setAttribute('aria-valuetext',value+'% before, '+(100-value)+'% after')
  }
  slider.addEventListener('input',()=>show(slider.value))
  for(const button of section.querySelectorAll('button'))button.addEventListener('click',()=>show(button.dataset.position))
  show(slider.value)
}
</script></body></html>`
}
