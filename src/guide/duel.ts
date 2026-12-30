import type { Profile } from './profiles'

// The first move puts the eventual loser on the offensive. The reply takes the bridge.
const moves: Record<string, [opening: string, reply: string]> = {
  frodo: ['raises Sting and darts in low', 'slips under the guard and brings Sting up in a flash'],
  gandalf: ['strikes the stone with his staff', 'plants his staff and fills the arch with blinding light'],
  legolas: ['draws a short knife and darts forward', 'changes direction twice and slips inside the guard'],
  aragorn: ['tests the distance with the tip of Andúril', 'waits for a shift of weight and sweeps Andúril across the path'],
  gimli: ['lowers his axe and closes in', 'ducks low and swings his axe across the whole width of the bridge'],
  smaug: ['folds his wings and breathes a stream of fire', 'lowers his head and sends flame racing across the stones'],
  sam: ['leads with his frying pan held high', 'plants both feet and pushes the flat of his pan forward like a shield'],
  eowyn: ['advances behind her round shield', 'turns her shield sideways and drives its rim forward'],
  gollum: ['springs forward with both hands out', 'dives so low that his fingers skim the stone and grabs at the nearest foot'],
  galadriel: ['holds her gaze steady and advances', 'holds her rival’s gaze and walks straight into the opening'],
  sauron: ['marches forward in heavy armour', 'braces behind his armour and drives forward like a battering ram'],
  bilbo: ['feints to the left with Sting', 'ducks out of sight and pops up with Sting right under his rival’s nose'],
  treebeard: ['stretches out a long arm', 'wedges his toes in a crack and swings a great arm across the path'],
  saruman: ['whispers a warning that echoes under the arch', 'calls out a warning so convincing that the stone ahead seems ready to fall'],
  arwen: ['turns lightly and rushes in', 'spins past the attack and takes the middle of the bridge'],
  boromir: ['charges behind his shield', 'leans his whole weight into the broad face of his shield'],
  merry: ['creeps forward with his blade held low', 'slips in under the guard and sweeps his blade at ankle height'],
  pippin: ['lifts his sword and charges', 'catches the rush on his sword and springs forward'],
  balrog: ['cracks its whip across the stone', 'sweeps a curtain of fire across the bridge with its whip'],
  'witch-king': ['lets out a shriek and raises his mace', 'brings his mace round in a low sweep that leaves no room to duck'],
  thorin: ['hurries forward with Orcrist drawn', 'bends his knees and thrusts Orcrist straight up the middle'],
  elrond: ['edges forward, watching for a feint', 'spots the feint and cuts across the real line of attack'],
  beorn: ['rises to his full height as a bear', 'drops onto all fours and swings one great paw across the path'],
  shelob: ['spreads her front legs to block the way', 'stretches sticky silk across the path and scuttles forward behind it'],
  faramir: ['tries a sudden rush', 'lunges into a gap in the guard'],
  radagast: ['sends a flicker of colour across the stones', 'makes the path ahead shimmer like deep water'],
  bard: ['fits an arrow to his bow', 'draws his bow and sends an arrow skipping off the stone just ahead'],
  gwaihir: ['hooks his talons over the stone', 'grips the stone with one foot and strikes out with the other'],
  eomer: ['charges with his sword raised', 'breaks off his first rush and lunges again before the guard comes up'],
  theoden: ['raises his sword and presses forward', 'holds his stroke until the last moment and cuts across the path'],
  shadowfax: ['rears up on the narrow span', 'strikes the stone with both front hooves and surges forward'],
  balin: ['leans into a short charge', 'spots the first twitch of movement and meets the rush shoulder first'],
  goldberry: ['steps lightly onto the middle stone', 'turns with the rush and guides it towards the edge'],
  glorfindel: ['strides into the archway', 'shines like a white flame and strides straight into the attack'],
  'great-goblin': ['bounds forward with a howl', 'roars and charges shoulder first into the gap'],
  tom: ['skips onto the bridge singing', 'changes the beat of his song and skips into the space ahead'],
}

export function duelStory(winner: Profile, loser: Profile, edge?: string) {
  const name = (p: Profile) => p.heading.startsWith('The ') ? 'The ' + p.name : p.name
  const first = name(loser), last = name(winner)
  if (winner.id === 'galadriel' && loser.id === 'witch-king')
    return 'The Witch-king shrieks and lifts his mace. Galadriel guesses where the blow will land. She steps inside his swing and holds his gaze. The mace sails past her, and the Witch-king has to step back to keep his balance.'
  if (loser.id === 'shelob' && ['sam','frodo'].includes(winner.id))
    return `Shelob stretches a strand of silk across the bridge. ${last} lifts Galadriel’s glass above the thread. Starlight strikes all those watching eyes at once. Shelob takes a step back into the dark.`
  if (winner.id === 'bard' && loser.id === 'smaug')
    return 'Smaug draws a deep breath. Bard aims the Black Arrow at the bare patch on the dragon’s chest. Smaug takes a step back to cover it with a claw, and Bard wins without firing.'
  if (winner.id === 'balrog' && loser.id === 'smaug')
    return 'Smaug breathes fire, but the Balrog walks straight through it. Its whip catches a horn. One sharp tug makes Smaug step back to steady himself.'
  const rival = first === loser.name ? first : 'the ' + loser.name
  const reply = moves[winner.id][1]
  const opening = `${first} ${moves[loser.id][0]}.`
  if (edge === 'wits')
    return `${opening} ${last} has already guessed the plan. Before ${rival} can change course, ${winner.name} ${reply}. ${first} takes a step back to escape.`
  if (edge === 'speed')
    return `${opening} Both try to take the centre, but ${rival} is a heartbeat too slow. ${last} ${reply}, forcing ${rival} to step back.`
  if (edge === 'strength')
    return `${opening} ${last} ${reply}. They push against each other until the stronger of the two, ${winner.name}, forces ${rival} a step back.`
  return `${opening} ${last} ${reply}. With no room to dodge sideways, ${rival} has to step back.`
}
