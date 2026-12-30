import { storyText } from '../lore/presentation'
import { sources } from '../lore/books'
import { articles } from '../lore/library'
import { art, atlasLink } from './art'
import { getPlace } from '../world/catalog'
import { comparisonLink, moreQuestions, openingPair, person, placeArt, suggestedPair, type Pair } from './catalog'
import { heart, portrait } from './gallery'
import { icon } from './icons'
import type { Profile } from './profiles'
import { compare, scenes, type Scene } from './comparisons'

export function listenButton() {
  return `<button class="listen" data-action="listen" title="Read with the Grey Wizard" aria-pressed="false">${icon('Volume2', 19)} Read to me</button>`
}

function intro(p: Profile) {
  return `<div class="intro">
    <div class="identity">
      <div class="kicker">${p.kind}${p.fellowship ? ' · The Fellowship' : ''}<i></i></div>
      <h1 data-read="${p.heading}. ${p.kind}.">${p.heading}</h1>
    </div>
    <div class="lr-brief"><p data-read>${p.story}</p></div>
  </div>`
}

export function characterPage(p: Profile, favorites: Set<string>, back: { href: string, label: string }) {
  const article = articles.get(p.id)!
  const place = getPlace(p.place)
  const compare = comparisonLink(suggestedPair(p))
  return `<section class="wrap profile">
    <div class="page-nav">
      <a href="${back.href}" class="back">${icon('ArrowLeft', 18)} ${back.label}</a>
      ${listenButton()}
    </div>
    <div class="bio">
      <div class="book-portrait">${portrait(p, true)}${heart(p, favorites)}</div>
      ${intro(p)}
      <div class="talents">
        <h2 data-read="Powers and skills.">Powers &amp; skills</h2>
        ${p.powers.map(([symbol, name, explanation, refs]) => `<div class="skill">
          <i>${icon(symbol, 21)}</i><div><h3 data-read>${name}</h3><p data-read>${explanation}</p>
          ${refs?.map(({ key, label }) => `<button class="skill-source" data-lore="chapter-${key}">${icon('BookOpenText', 15)} ${label ? label + ' · ' : ''}${sources.get(key)!.title}</button>`).join('') ?? ''}</div>
        </div>`).join('')}
      </div>
      <section class="profile-story">
        <h2>The full story</h2>
        ${storyText(article)}
        <button type="button" class="lr-bio-link" data-lore="${p.id}">${icon('BookOpenText',18)} Open in Lore ${icon('ArrowRight',16)}</button>
      </section>
      <div class="actions">
        <a class="gold" href="${compare}">${icon('Swords', 21)} Try 1 vs 1 ${icon('ArrowRight')}</a>
        <a class="outline" href="${atlasLink('place=' + p.place)}">${icon('Map', 18)} See on atlas</a>
      </div>
    </div>
    <div class="fact-pair">
      <section><h2 data-read>${icon('Shield', 21)} A weak spot</h2><p data-read>${p.snag}</p></section>
      <section><h2 data-read>${icon('BookOpenText', 22)} Did you know?</h2><p data-read>${p.secret}</p><small>${p.book}</small></section>
    </div>
    <div class="trail">
      <section>
        <h2>Explore the atlas</h2>
        <a class="place" href="${atlasLink('place=' + p.place)}">
          <img src="${art(placeArt(p.place))}" width="760" height="331" loading="lazy" alt="">
          <div><h3 data-read>${icon('MapPin', 19)} ${place.name}</h3>
          <p data-read>${p.landmark}</p></div>${icon('ArrowUpRight', 19)}
        </a>
        ${p.route ? `<a class="route" href="${atlasLink('route=' + p.route)}">${icon('Route')} Follow the journey on the atlas ${icon('ArrowRight', 17)}</a>` : ''}
      </section>
      <section>
        <h2 data-read="Friends and foes.">Friends &amp; foes</h2>
        ${p.links.map(([id, note]) => {
          const friend = person(id)
          const versus = comparisonLink(openingPair(p, friend))
          return `<div class="connection">
              <a class="friend" href="#character=${id}">${portrait(friend)}<span data-read="${friend.name}">${friend.name}<small data-read>${note}</small></span>${icon('ChevronRight', 18)}</a>
            <a class="versus-link" href="${versus}" aria-label="1 vs 1, compare ${p.name} and ${friend.name}">${icon('Swords', 18)} 1 vs 1</a>
          </div>`
        }).join('')}
      </section>
    </div>
  </section>`
}

const traitChapters: Record<string, [string, string]> = {
  balrog: ['II5', 'Flaming sword, whip and leap'],
  boromir: ['II3', 'Shield and strength in deep snow'],
  legolas: ['II3', 'Bow and light feet'],
  gimli: ['II3', 'Axe and armour'],
  smaug: ['H12', 'Fire and sense of smell'],
  bilbo: ['H12', 'Hiding and talking to Smaug'],
}

function subject(p: Profile, side: 'left' | 'right') {
  return `<div class="subject ${side}">
    <button class="change" data-action="change:${side}" aria-label="Change ${p.name}" aria-haspopup="dialog">
      ${portrait(p, true)}
      <span>${icon('ArrowLeftRight', 15)} Change</span>
    </button>
    <a href="#character=${p.id}" aria-label="Meet ${p.name}">${p.name} ${icon('ChevronRight', 16)}</a>
  </div>`
}

function scenarioControl(pair: Pair, s: Scene, classes: string, content: string) {
  return `<a class="${classes}" data-scene="${s.id}" href="${comparisonLink({ ...pair, scene: s })}"${pair.scene === s ? ' aria-current="true"' : ''}>${content}</a>`
}

function comparisonChart(pair: Pair, rows: ReturnType<typeof compare>['rows']) {
  const { left, right } = pair
  const bar = (p: Profile, value: number) => {
    return `<span class="bar" style="--value:${value * 10}%"><span class="sr-only">${p.name} </span><b>${value}</b><i></i></span>`
  }
  return `<section class="chart">
    <h2>Compare powers</h2>
    <p>We made up these challenges and rated each one out of 10. Pick a row to see why.</p>
    <div class="sides" aria-hidden="true"><b>${left.name}</b><b>${right.name}</b></div>
    ${rows.map(({ scene: s, ratings }) => scenarioControl(pair, s, 'skill-row', `${bar(left, ratings[0])}<span>${icon(s.icon, 17)}${s.label}</span>${bar(right, ratings[1])}`)).join('')}
  </section>`
}

function relatedStories(pair: Pair) {
  return `<section class="ideas">
    <h2>More matchups</h2>
    <div>${moreQuestions(pair).map(idea => `<a href="${comparisonLink(idea)}">
      <span class="duo">${portrait(idea.left)}${portrait(idea.right)}</span>
      <span><small>${idea.left.name} vs ${idea.right.name}</small>
        <strong>${idea.question}</strong></span>
      ${icon('ChevronRight', 18)}
    </a>`).join('')}</div>
  </section>`
}

const twists = {
  duel: 'What if they had to stand their ground?',
  speed: 'What if they had a whole hillside to race across?',
  stealth: 'What if the quietest one wins?',
  wits: 'What if the answer takes brains instead of brawn?',
  strength: 'What if they had to use muscles alone?',
  magic: 'What if the hobbits picked their favorite trick?',
}

export function comparisonPage(pair: Pair) {
  const { left, right, scene } = pair
  const { title, reasons, ratings, turningPoint, alternative, rows } = compare(left, right, scene)
  return `<section class="wrap match">
    <div class="match-title">
      <h1 data-read="${left.name} versus ${right.name}.">Who would win?</h1>
      ${listenButton()}
      <button data-action="shuffle" class="outline">${icon('Shuffle', 19)} Surprise me</button>
    </div>
    <div class="topics" role="group" aria-label="Choose a challenge">
      ${scenes.map(s => scenarioControl(pair, s, 'topic', `${icon(s.icon, 19)}${s.label}`)).join('')}
    </div>
    <div class="scene" style="--place:url('${art(placeArt(scene.place))}')">
      ${subject(left, 'left')}
      <div class="question">
        <div class="versus" aria-hidden="true"><i></i>vs<i></i></div>
        <h2 data-read>${scene.title}</h2>
        <p data-read>${scene.question}</p>
        <a href="${atlasLink('place=' + scene.place)}">${icon('MapPin', 15)}${getPlace(scene.place).name} ${icon('ArrowUpRight', 14)}</a>
      </div>
      ${subject(right, 'right')}
    </div>
    <div class="answer" aria-live="polite" aria-atomic="true">
      <div class="kicker" data-read>Our guess</div>
      <h2 data-read>${title}</h2>
      ${turningPoint ? `<p class="turning-point" data-read>${turningPoint}</p>` : ''}
      <div class="reasons">
        ${[left, right].map((p, i) => `<a href="#character=${p.id}">${portrait(p)}<p><strong>${p.name} · ${ratings[i]}/10</strong><span data-read>${reasons[i]}</span></p></a>`).join('')}
      </div>
      ${turningPoint && (traitChapters[left.id] || traitChapters[right.id]) ? `<div class="trait-books">In the books
        ${[left, right].map(p => {
          const citation = traitChapters[p.id]
          if (!citation) return ''
          const [key, trait] = citation
          return `<button class="skill-source" data-lore="chapter-${key}">${p.name} · ${trait} · ${sources.get(key)!.title}</button>`
        }).join('')}
      </div>` : ''}
    </div>
    <div class="pair-tools">
      <p data-read>${twists[alternative.id]}</p>
      ${scenarioControl(pair, alternative, 'outline next-idea', `${alternative.invite} ${icon('ArrowRight', 17)}`)}
    </div>
    ${comparisonChart(pair, rows)}
    ${relatedStories(pair)}
  </section>`
}

