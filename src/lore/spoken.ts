import type { Passage } from '../audio/narrator'
import { articles, entries, plain, type Entry } from './library'
import { commonLines, connectionLabel, cousinExample, isGap, kin, pathsFrom } from './kinship'
import { chapterNotes, sources } from './books'

// The local narrator resolves the same text without a document. The browser
// also associates each passage with its actual place in the page.
export function storyReading(a: Entry, root?: HTMLElement): Passage[] {
  const paragraphs=root?.querySelectorAll<HTMLElement>('.lr-story > p')
  return a.text.flatMap((p,i)=>[
    {text:p.heading??'',target:paragraphs?.[i]?.previousElementSibling as HTMLElement | undefined},
    {text:plain(p.body),target:paragraphs?.[i]},
  ])
}

export function articleReading(a: Entry, root?: HTMLElement): Passage[] {
  const facts=root?.querySelectorAll<HTMLElement>('.lr-facts > div')
  return [
    { text:a.name, target:root?.querySelector<HTMLElement>('h2')??undefined },
    ...storyReading(a, root),
    {text:plain(a.note??''),target:root?.querySelector<HTMLElement>('.lr-note')??undefined},
    ...a.facts?.map((f,i)=>({text:f.label+', '+plain(f.value),target:facts?.[i]}))??[],
  ]
}

export function chapterReading(ref: string, root?: HTMLElement): Passage[] {
  const chapter=sources.get(ref)
  if(!chapter || !chapterNotes[ref])return []
  return [
    {text:chapter.title,target:root?.querySelector<HTMLElement>('h2')??undefined},
    {text:plain(chapterNotes[ref]),target:root?.querySelector<HTMLElement>('.lr-lead')??undefined},
  ]
}

// Keep the spoken path in the same direction as the arrows on screen.
export function familyReading(start:string,end:string|undefined,root?:HTMLElement){
  const first=articles.get(start)!
  const lines:Passage[]=[{text:'The family of '+first.name+'.',target:root?.querySelector<HTMLElement>('h2')??undefined}]
  const steps=end&&pathsFrom(start).get(end)?.steps
  if(end&&steps){
    const other=articles.get(end)!
    const path=root?.querySelector<HTMLElement>('.lr-line')??undefined
    const descents=path?.querySelectorAll<HTMLElement>('.lr-descent')
    const description=connectionLabel(start,steps)
    const shared=commonLines(start,end)
    if(description)lines.push({text:description,target:path?.querySelector<HTMLElement>('.lr-relationship')??path})
    for(const [index,pair] of shared.entries()){
      const names=entries(pair.shared).map(a=>a.name).join(' and ')
      const text=pair.label==='Shared descent'
        ? `${first.name} and ${other.name} both descend from ${names}.`
        : `${first.name} and ${other.name} are ${pair.label.toLowerCase()} through ${names}.`
      const example=cousinExample(pair)
      lines.push({text:example?text+' '+example:text,target:descents?.[index]??path})
    }
    if(!description&&!shared.length){
      let from=first.name
      const leaves=path?.querySelectorAll<HTMLElement>('.lr-leaf')
      for(const [index,step] of steps.entries()){
        const to=articles.get(step.id)!.name
        const relation=(isGap(step)?'distant ':'')+step.tie.toLowerCase()
        lines.push({text:`${to} is a ${relation} of ${from}.`,target:leaves?.[index+1]??path})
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
    const target=root?.querySelector<HTMLElement>(`.lr-kindred .lr-leaf[data-lore="family-${group[0].id}"]`)??undefined
    const role=(isGap(group[0])?'distant ':'')+tie.toLowerCase()
    const text=group.length===1?`${names} is a ${role} of ${first.name}.`:
      `${first.name}’s ${tie==='Child'?'children':role+'s'} include ${names}.`
    lines.push({text,target})
  }
  return lines
}
