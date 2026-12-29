import './families.css'
import { icon,escapeHTML as esc } from '../ui/icons'
import { articles, entries, lookup, type Entry } from './library'
import { commonLines, connectionLabel, familyList, houses, isGap, kin, pathsFrom, type Kin } from './kinship'
import { citationButton, portrait } from './presentation'

function chip(id:string,caption?:string){
  const a=articles.get(id)!
  return `<button data-lore="family-${id}" class="lr-leaf">${portrait(a)}<span>${caption?'<small>'+esc(caption)+'</small>':''}${esc(a.name)}</span></button>`
}
export function familyIndex(query=''){
  const people=familyList()
  if(query.trim()){
    const matches=lookup(query,people,true)
    return `<div class="lr-directory lr-houses">
      <div class="lr-overline">Genealogies · ${people.length} names</div>
      <h2 tabindex="-1">Family trees</h2>
      <div class="lr-tally" role="status">${matches.length} ${matches.length===1?'name':'names'} matching “${esc(query)}”</div>
      <div class="lr-grid">${matches.map(a=>chip(a.id,a.kind)).join('')}</div>
      <div class="lr-ages"><button class="lr-chip" data-lore="families">All families</button>
        <button class="lr-chip" data-lore="library" data-lore-query="${esc(query)}">Search all lore</button></div>
    </div>`
  }
  return `<div class="lr-directory lr-houses">
    <div class="lr-overline">Genealogies · ${people.length} names</div>
    <h2 tabindex="-1">Family trees</h2>
    <p>Choose a starting point, then follow a relative or trace a connection between two names. These branches show selected members of each family.</p>
    ${houses.map(h=>{
      const group=entries(h.ids).filter(a=>kin(a.id).length)
      return group.length?`<h3>${h.name}</h3><div class="lr-grid">${group.map(a=>chip(a.id)).join('')}</div>`:''
    }).join('')}
    <details class="lr-book"><summary>All names <small>${people.length}</small></summary>
      <div class="lr-grid">${people.map(a=>chip(a.id)).join('')}</div></details>
    </div>`
}

function refsBlock(sources:Set<string>){
  return `<details class="lr-kin-refs"><summary>Family records · ${sources.size}</summary>
    ${[...sources].map(key=>citationButton(key)).join('')}</details>`
}
export function kinPath(start:string,end:string){
  const steps=pathsFrom(start).get(end)?.steps
  if(!steps)return ''
  const description=connectionLabel(start,steps)
  const refs=new Set(steps.flatMap(e=>e.sources))
  const names=(line:string[])=>entries(line).map(e=>esc(e.name)).join(' → ')
  const shared=commonLines(start,end).map(pair=>{
    for(const side of [pair.left,pair.right]){
      for(const [index,id] of side.entries()){
        for(const e of kin(id))if(e.tie==='Parent'&&(e.id===side[index+1]||pair.shared.includes(e.id)))for(const ref of e.sources)refs.add(ref)
      }
    }
    return `<div class="lr-descent"><b>${pair.label}</b>
      <p>Common ancestor${pair.shared.length>1?'s':''} · ${entries(pair.shared).map(a=>esc(a.name)).join(' and ')}</p>
      <p>${names([...pair.left].reverse())}</p><p>${names([...pair.right].reverse())}</p></div>`
  }).join('')
  return `<button class="lr-chip lr-share-kin" data-lr="copy">${icon('Share2',15)}Copy link to this connection</button>
  <div class="lr-line">
    ${description?`<p class="lr-relationship">${esc(description)}</p>`:''}
    <div>${chip(start)}${steps.map(edge=>
      `<span class="lr-line-tie">${isGap(edge)?'Distant '+edge.tie.toLowerCase():edge.tie}${icon('ArrowRight',14)}</span>${chip(edge.id)}`).join('')}</div>
    ${shared}
    ${steps.some(isGap)?'<small>A distant ancestor or descendant link skips generations.</small>':''}
    ${refsBlock(refs)}</div>`
}

// Keep the spoken path in the same direction as the arrows on screen.
export function familyReading(start:string,end:string|undefined,root:HTMLElement){
  const first=articles.get(start)!
  const lines=[{text:'The family of '+first.name+'.',target:root.querySelector<HTMLElement>('h2')!}]
  const steps=end&&pathsFrom(start).get(end)?.steps
  if(end&&steps){
    const other=articles.get(end)!
    const target=root.querySelector<HTMLElement>('.lr-line')!
    const description=connectionLabel(start,steps)
    const shared=commonLines(start,end)
    if(description)lines.push({text:description,target})
    for(const pair of shared){
      const names=entries(pair.shared).map(a=>a.name).join(' and ')
      const text=pair.label==='Shared descent'
        ? `${first.name} and ${other.name} both descend from ${names}.`
        : `${first.name} and ${other.name} are ${pair.label.toLowerCase()} through ${names}.`
      lines.push({text,target})
    }
    if(!description&&!shared.length){
      let from=first.name
      for(const step of steps){
        const to=articles.get(step.id)!.name
        const relation=(isGap(step)?'distant ':'')+step.tie.toLowerCase()
        lines.push({text:`${to} is a ${relation} of ${from}.`,target})
        from=to
      }
    }
    return lines
  }
  const relatives=kin(start)
  const list=new Intl.ListFormat('en-GB')
  for(const tie of new Set(relatives.map(e=>e.tie))){
    const group=relatives.filter(e=>e.tie===tie)
    const names=list.format(entries(group.map(e=>e.id)).map(a=>a.name))
    const target=root.querySelector<HTMLElement>(`.lr-kindred .lr-leaf[data-lore="family-${group[0].id}"]`)!
    const role=(isGap(group[0])?'distant ':'')+tie.toLowerCase()
    const text=group.length===1?`${names} is a ${role} of ${first.name}.`:
      `${first.name}’s ${tie==='Child'?'children':role+'s'} include ${names}.`
    lines.push({text,target})
  }
  return lines
}
export function familyTree(a:Entry,end=''){
  const id=a.id,relatives=kin(id)
  const references=new Set(relatives.flatMap(r=>r.sources))
  const parents=relatives.filter(r=>r.tie==='Parent')
  const spouses=relatives.filter(r=>r.tie==='Spouse')
  const children=relatives.filter(r=>r.tie==='Child')
  const siblings=relatives.filter(r=>r.tie==='Sibling'||r.tie==='Half-sibling')
  const distant=relatives.filter(isGap)
  const paths=pathsFrom(id)
  const target=familyList().filter(r=>paths.has(r.id))
  function side(edge:Kin){
    const grandparents=kin(edge.id).filter(r=>r.tie==='Parent')
    for(const g of grandparents)for(const ref of g.sources)references.add(ref)
    return `<div class="lr-parent">
      ${grandparents.length?`<div class="lr-twigs">${grandparents.map(r=>chip(r.id,'Grandparent')).join('')}</div>`:''}
      ${chip(edge.id,'Parent')}</div>`
  }
  const row=(label:string,items:Kin[])=>items.length?
    `<section class="lr-relatives"><h3>${label}</h3><div>${items.map(r=>chip(r.id,r.tie)).join('')}</div></section>`:''
  return `<div class="lr-directory lr-kindred">
    <div class="lr-directory-title">
      <button class="lr-chip" data-lore="families">${icon('Network',16)}Family trees</button>
      <button class="lr-chip" data-lr="listen" title="Read with the Grey Wizard" aria-pressed="false">${icon('Volume2',16)}Read to me</button>
      <button class="lr-chip" data-lore="${id}">${icon('BookOpen',16)}Read biography</button>
    </div>
    <h2 tabindex="-1">${esc(a.name)}</h2>
    <p>Choose a relative to follow their branch. Only family members in the library appear here.</p>
    <div class="lr-tree" aria-label="Selected family of ${esc(a.name)}">
      ${parents.length?`<div class="lr-parents">${parents.map(side).join('')}</div>`:''}
      <div class="lr-trunk"><button class="lr-leaf" data-lore="${id}">${portrait(a)}<span><small>Read biography</small>${esc(a.name)}</span></button>
      ${spouses.map(r=>chip(r.id,'Spouse')).join('')}</div>
      ${children.length?`<div class="lr-children">${children.map(r=>{
        const other=spouses.length>1?kin(r.id).find(k=>k.tie==='Parent'&&k.id!==a.id):null
        return chip(r.id,other?'Child with '+articles.get(other.id)!.name:'Child')
      }).join('')}</div>`:''}
    </div>
    ${row('Siblings',siblings)}
    ${distant.length?row('Across generations',distant)+'<p>These links skip generations.</p>':''}
    ${refsBlock(references)}
    <section class="lr-connection">
      <h3>How are they connected?</h3>
      <label><span>Trace a line from ${esc(a.name)} to</span><select data-lr-destination>
        <option value="">Choose a relative</option>
        ${target.map(t=>`<option value="${t.id}"${end===t.id?' selected':''}>${esc(t.name)}</option>`).join('')}
      </select></label>
      <div class="lr-kin-result" aria-live="polite">${end?kinPath(id,end):''}</div>
    </section>
    </div>`
}
