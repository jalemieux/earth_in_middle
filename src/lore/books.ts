/** Book and chapter references survive changes in page number, edition and format.
 * Roman prefixes always refer to the six internal books of The Lord of the Rings. */
import reading from '../../data/lore-reading.json'
import { fold } from '../world/catalog'
export const chapterNotes:Readonly<Record<string,string>>=reading
export interface Citation {
  key:string
  book:string
  part:string
  title:string
}
export const sources=new Map<string,Citation>()
const hobbit='The Hobbit',fellowship='The Fellowship of the Ring',towers='The Two Towers',king='The Return of the King'
const lotr='The Lord of the Rings',sil='The Silmarillion',ut='Unfinished Tales'

function cite(key:string,book:string,part:string,title:string){
  sources.set(key,{key,book,part,title})
}
function series(key:string,book:string,titles:string,part?:string){
  titles.split('|').forEach((title,i)=>cite(key+(i+1),book,(part?part+' · ':'')+'Ch. '+(i+1),title))
}
series('H',hobbit,'An Unexpected Party|Roast Mutton|A Short Rest|Over Hill and Under Hill|Riddles in the Dark|Out of the Frying-Pan into the Fire|Queer Lodgings|Flies and Spiders|Barrels Out of Bond|A Warm Welcome|On the Doorstep|Inside Information|Not at Home|Fire and Water|The Gathering of the Clouds|A Thief in the Night|The Clouds Burst|The Return Journey|The Last Stage')
cite('Pro',fellowship,'Prologue','Concerning Hobbits and other matters')
series('I',fellowship,'A Long-expected Party|The Shadow of the Past|Three is Company|A Short Cut to Mushrooms|A Conspiracy Unmasked|The Old Forest|In the House of Tom Bombadil|Fog on the Barrow-downs|At the Sign of The Prancing Pony|Strider|A Knife in the Dark|Flight to the Ford','Book I')
series('II',fellowship,'Many Meetings|The Council of Elrond|The Ring Goes South|A Journey in the Dark|The Bridge of Khazad-dûm|Lothlórien|The Mirror of Galadriel|Farewell to Lórien|The Great River|The Breaking of the Fellowship','Book II')
series('III',towers,'The Departure of Boromir|The Riders of Rohan|The Uruk-hai|Treebeard|The White Rider|The King of the Golden Hall|Helm’s Deep|The Road to Isengard|Flotsam and Jetsam|The Voice of Saruman|The Palantír','Book III')
series('IV',towers,'The Taming of Sméagol|The Passage of the Marshes|The Black Gate is Closed|Of Herbs and Stewed Rabbit|The Window on the West|The Forbidden Pool|Journey to the Cross-roads|The Stairs of Cirith Ungol|Shelob’s Lair|The Choices of Master Samwise','Book IV')
series('V',king,'Minas Tirith|The Passing of the Grey Company|The Muster of Rohan|The Siege of Gondor|The Ride of the Rohirrim|The Battle of the Pelennor Fields|The Pyre of Denethor|The Houses of Healing|The Last Debate|The Black Gate Opens','Book V')
series('VI',king,'The Tower of Cirith Ungol|The Land of Shadow|Mount Doom|The Field of Cormallen|The Steward and the King|Many Partings|Homeward Bound|The Scouring of the Shire|The Grey Havens','Book VI')
for(const [key,part,title] of [
  ['A1','A · I (i)','Númenor'],['A2','A · I (ii)','The Realms in Exile'],['A3','A · I (iii)','Eriador, Arnor, and the Heirs of Isildur'],
  ['A4','A · I (iv)','Gondor and the Heirs of Anárion'],['A5','A · I (v)','The Tale of Aragorn and Arwen'],
  ['AR','A · II','The House of Eorl'],['AD','A · III','Durin’s Folk'],
  ['B2','B','The Tale of Years · Second Age'],['B3','B','The Tale of Years · Third Age'],
  ['B2980','B','The Tale of Years · Third Age 2980'],
  ['BW','B','The Great Years'],
  ['BC','B','Chief Days from the Fall of Barad-dûr to the End of the Third Age'],
  ['BA','B','Later events concerning the members of the Fellowship of the Ring'],
  ['C','C','Family Trees'],['D','D','Calendars'],['E','E','Writing and Spelling'],['F','F','The Languages and Peoples of the Third Age']
])cite(key,lotr,'Appendix '+part,title)
cite('Ain',sil,'Ainulindalë','The Music of the Ainur')
cite('Vala',sil,'Valaquenta','The Valar and Maiar')
series('S',sil,'Of the Beginning of Days|Of Aulë and Yavanna|Of the Coming of the Elves and the Captivity of Melkor|Of Thingol and Melian|Of Eldamar and the Princes of the Eldalië|Of Fëanor and the Unchaining of Melkor|Of the Silmarils and the Unrest of the Noldor|Of the Darkening of Valinor|Of the Flight of the Noldor|Of the Sindar|Of the Sun and Moon and the Hiding of Valinor|Of Men|Of the Return of the Noldor|Of Beleriand and Its Realms|Of the Noldor in Beleriand|Of Maeglin|Of the Coming of Men into the West|Of the Ruin of Beleriand and the Fall of Fingolfin|Of Beren and Lúthien|Of the Fifth Battle|Of Túrin Turambar|Of the Ruin of Doriath|Of Tuor and the Fall of Gondolin|Of the Voyage of Eärendil and the War of Wrath','Quenta Silmarillion')
cite('Ak',sil,'Akallabêth','The Downfall of Númenor')
cite('Rings',sil,'Closing account','Of the Rings of Power and the Third Age')
cite('Index',sil,'Index','Index of Names and elements in names')
cite('Tree',sil,'Tables','Genealogies of the Elves and Men')
for(const [key,part,title] of [
  ['UTuor','I · 1','Of Tuor and His Coming to Gondolin'],['UNarn','I · 2','Narn i Hîn Húrin'],
  ['UNum','II · 1','A Description of the Island of Númenor'],['UAld','II · 2','Aldarion and Erendis'],['UKings','II · 3','The Line of Elros'],
  ['UGal','II · 4','The History of Galadriel and Celeborn'],['UGlad','III · 1','The Disaster of the Gladden Fields'],
  ['UCir','III · 2','Cirion and Eorl and the Friendship of Gondor and Rohan'],['UEr','III · 3','The Quest of Erebor'],
  ['UHunt','III · 4','The Hunt for the Ring'],['UIsen','III · 5','The Battles of the Fords of Isen'],
  ['UDru','IV · 1','The Drúedain'],['UIst','IV · 2','The Istari'],['UPal','IV · 3','The Palantíri']
])cite(key,ut,'Part '+part,title)
cite('Map',lotr,'Map','The West of Middle-earth at the end of the Third Age')
cite('Shire',fellowship,'Map','A Part of the Shire')
cite('South',king,'Map','Gondor, Rohan and Mordor')
cite('Wild',hobbit,'Maps','Wilderland and Thrór’s Map')
cite('Beleriand',sil,'Map','Beleriand and the Lands to the North')
cite('West',ut,'Map','The West of Middle-earth')
cite('Names','The Peoples of Middle-earth','Part I · II','The Appendix on Languages')
cite('Dol','The Peoples of Middle-earth','Part I · VII','The Heirs of Elendil · The Line of Dol Amroth')
cite('Banks','The Peoples of Middle-earth','Part II · X','Of Dwarves and Men')
cite('Glo','The Peoples of Middle-earth','Part II · XIII','Last Writings · Glorfindel')
cite('Shib','The Peoples of Middle-earth','Part II · XI','The Shibboleth of Fëanor')
cite('Ship','The Peoples of Middle-earth','Part II · XIII','Last Writings · Círdan')
cite('Five','The Peoples of Middle-earth','Part II · XIII','Last Writings · The Five Wizards')
cite('LQ','Morgoth’s Ring','Part III','The Later Quenta Silmarillion')
cite('Athra','Morgoth’s Ring','Part IV','Athrabeth Finrod ah Andreth')
cite('Bomb','The Adventures of Tom Bombadil','Poems 1–2','The Adventures of Tom Bombadil and Bombadil Goes Boating')
cite('Letters25','The Letters of J. R. R. Tolkien','Letter 25','To the editor of The Observer')
cite('Letters131','The Letters of J. R. R. Tolkien','Letter 131','To Milton Waldman')
cite('Letters144','The Letters of J. R. R. Tolkien','Letter 144','To Naomi Mitchison')
cite('Letters153','The Letters of J. R. R. Tolkien','Letter 153','To Peter Hastings, draft')
cite('Letters214','The Letters of J. R. R. Tolkien','Letter 214','To A. C. Nunn, draft')
cite('Letters246','The Letters of J. R. R. Tolkien','Letter 246','To Eileen Elgar, draft')
cite('Letters268','The Letters of J. R. R. Tolkien','Letter 268','To Miss A. P. Northey')
cite('Nomen','Nomenclature of The Lord of the Rings','Names','Guide for translators')
cite('Hills','The Nature of Middle-earth','Part III · XXII','The Rivers and Beacon-hills of Gondor')
cite('Road','The Nature of Middle-earth','Part III · XX','Note on the Dwarf Road')
cite('Distances','The History of The Hobbit','The Fifth Phase · Timelines and Itinerary','Distances and Itinerary')
cite('UnIndex','The Lord of the Rings · A Reader’s Companion','Notes to Book IV · Ch. 3','Tolkien’s unfinished index · Narchost and Carchost')

const sections=[...sources.values()]
export function chaptersMatching(query:string){
  const q=fold(query).replace(/\bchapter\b/g,'ch').replace(/\bbook ([1-6])\b/g,(_,n)=>'book '+['','i','ii','iii','iv','v','vi'][Number(n)])
  if(!q)return []
  const key=q.replaceAll(' ','')
  const shortcut=sections.find(s=>s.key.toLowerCase()===key)
  if(shortcut&&/\d/.test(key))return [shortcut]
  const tokens=q.split(' ')
  return sections.filter(s=>{
    const title=fold(s.title+' '+s.book+' '+s.part)
    const words=title.split(' ')
    return tokens.every(t=>/^([ivx]+|\d+)$/.test(t)?words.includes(t):title.includes(t))
  })
}
