import type { Icon } from './icons'
import type { Profile } from './profiles'
import { duelStory } from './duel'
import { readings } from './pairings'

export const scenes = [
  {
    id: 'duel', label: 'Duel', invite: 'Try a duel', icon: 'Swords', title: 'Duel on the bridge', place: 'moria',
    question: 'One narrow bridge. No room to fly. Who can make the other take a step back?',
  },
  {
    id: 'speed', label: 'Race', invite: 'Try a race', icon: 'Wind', title: 'Race across Rohan', place: 'region-rohan',
    question: 'The finish line is on a far hill. Who gets there first on their own feet or wings?',
  },
  {
    id: 'stealth', label: 'Sneak', invite: 'Try sneaking', icon: 'EyeOff', title: 'Sneak through Mirkwood', place: 'region-mirkwood',
    question: 'Who can cross this forest without waking the spiders? The One Ring stays at home.',
  },
  {
    id: 'wits', label: 'Riddles', invite: 'Try riddles', icon: 'MessageCircleQuestion', title: 'The riddle of the door', place: 'erebor-hidden-door',
    question: 'A secret door will only open for the answer to a tricky riddle. Who solves it first?',
  },
  {
    id: 'strength', label: 'Strength', invite: 'Test strength', icon: 'BicepsFlexed', title: 'The blocked gate', place: 'helms-deep',
    question: 'A boulder blocks the gate at Helm’s Deep. Who can move it farther with muscles alone?',
  },
  {
    id: 'magic', label: 'Magic', invite: 'Try magic', icon: 'WandSparkles', title: 'Magic over the Shire', place: 'hobbiton',
    question: 'Who could put on the most amazing show at a hobbit party using magic or a special gift?',
  },
] as const satisfies readonly { id: string, label: string, invite: string, icon: Icon, title: string, place: string, question: string }[]

export type Scene = typeof scenes[number]
export type SceneId = Scene['id']
type Opinion = [rating: number, reason: string]

/** Each rating belongs to one specific what-if, never to a character overall. */
export const takes: Record<string, Record<SceneId, Opinion>> = {
  frodo: {
    duel: [3, 'Frodo can block with Sting, but a hard push could send his small feet sliding.'],
    speed: [4, 'Frodo can walk for days. He has to take two quick steps for every long Ranger stride.'],
    stealth: [9, 'Frodo wraps himself in his Elven cloak. Even his bare feet make hardly a sound.'],
    wits: [8, 'Frodo remembers a similar puzzle from Bilbo. He tries saying the words in Elvish.'],
    strength: [2, 'Frodo plants both feet and leans in. A few pebbles roll away.'],
    magic: [7, 'Frodo holds up his little glass of starlight. Suddenly everyone has a sparkling shadow.'],
  },
  gandalf: {
    duel: [10, 'Gandalf can plant his staff on the stone and flash a light so bright that even a giant might flinch.'],
    speed: [5, 'Gandalf hikes fast for an old fellow, but his fastest journeys are on horseback.'],
    stealth: [5, 'Gandalf draws his grey cloak around him. The tip of his hat still catches on the webs.'],
    wits: [9, 'Gandalf knows old languages and secret doors. Sometimes he thinks too hard and misses the easy answer.'],
    strength: [6, 'Gandalf is stronger than his grey beard suggests. The big jobs usually take a spell, though.'],
    magic: [10, 'Gandalf sends up a firework dragon. It swoops over the party and bursts into golden sparks.'],
  },
  legolas: {
    duel: [7, 'Legolas can dodge faster than most. On this narrow bridge he has very little room to use his bow.'],
    speed: [9, 'Legolas skims over the grass with light Elven steps. He hardly seems to get tired.'],
    stealth: [10, 'Legolas sees the finest thread in the moonlight. His light steps hardly bend the leaves.'],
    wits: [7, 'Legolas remembers old woodland songs. One line sounds just like the clue on the door.'],
    strength: [6, 'Drawing a bow gives Legolas strong arms. Shoving a rock calls for a bit more weight.'],
    magic: [5, 'Legolas sings an Elven song so clearly the crowd can almost hear the sea.'],
  },
  aragorn: {
    duel: [9, 'Aragorn watches for a change of balance. One sweep of his sword can make a rival give ground.'],
    speed: [8, 'Aragorn settles into the long, steady stride that carries him across whole kingdoms.'],
    stealth: [8, 'Aragorn spots tiny spider tracks. He slips around the nest under cover of his dark cloak.'],
    wits: [8, 'Aragorn learned old stories in Rivendell. He reads every mark on the door like a track in the mud.'],
    strength: [8, 'Aragorn digs his boots into the dirt. Those long legs push like two strong levers.'],
    magic: [6, 'Aragorn crushes kingsfoil in warm water. A fresh, sweet smell lifts every tired heart.'],
  },
  gimli: {
    duel: [8, 'Gimli stands low and steady. In close quarters his axe can hook a shield and pull it aside.'],
    speed: [5, 'Gimli keeps running long after most people stop. His short legs and heavy mail slow him down.'],
    stealth: [4, 'Gimli can tiptoe, but one loose link in his armor could make a tiny clink.'],
    wits: [8, 'Gimli recognizes a Dwarf mark cut into the stone. He knows which words have a second meaning.'],
    strength: [8, 'Gimli gets his broad shoulder under the rock. His strong legs do the rest.'],
    magic: [4, 'Gimli turns a sparkling piece of crystal in the firelight. Little rainbows dance across the tent.'],
  },
  smaug: {
    duel: [9, 'Smaug fills the bridge with a mighty roar and a puff of flame. The low roof keeps his wings folded.'],
    speed: [9, 'Smaug needs a few heavy steps to lift off. Once in the air, he sails over every hill.'],
    stealth: [1, 'Smaug folds in his wings, but one long tail could brush a hundred webs at once.'],
    wits: [8, 'Smaug loves twisting words and spotting tricks. A little praise could distract him.'],
    strength: [10, 'Smaug can sweep the boulder away with one swing of a tail as thick as a tree.'],
    magic: [9, 'Smaug breathes a ribbon of golden fire high into the air. The guests move their cakes back a bit.'],
  },
  sam: {
    duel: [5, 'Sam grips his frying pan like a shield. He stands especially firm when a friend needs help.'],
    speed: [4, 'Sam keeps a steady pace, even with his pans. Every hill makes that pack feel heavier.'],
    stealth: [8, 'Sam knows where the soft moss grows. He wraps his pans in a blanket to keep them quiet.'],
    wits: [7, 'Sam tries the names of all the things that grow in the garden. He has a very long list.'],
    strength: [5, 'All that digging has given Sam strong shoulders. He gets a small wobble out of the rock.'],
    magic: [7, 'Sam plants a silver nut in magic soil. His show takes time, but the tree lasts for generations.'],
  },
  eowyn: {
    duel: [8, 'Éowyn steps behind her round shield. She can wait out a scary roar and push back at just the right moment.'],
    speed: [6, 'Éowyn knows the hills of Rohan. She misses the speed of her horse on the long straight stretches.'],
    stealth: [6, 'Éowyn tucks her bright hair inside her cloak. She knows a thing or two about going unnoticed.'],
    wits: [7, 'Éowyn knows that a name can hide a secret. She looks for a second meaning in the words.'],
    strength: [7, 'Years of lifting a heavy shield have given Éowyn the strength for a good shove.'],
    magic: [3, 'Éowyn swaps cloaks and helmets in a flash. Everyone wonders where the mysterious rider came from.'],
  },
  gollum: {
    duel: [5, 'Gollum crouches below a high swing and darts toward a pair of ankles. He is surprisingly strong.'],
    speed: [6, 'Gollum bounds along on all fours. The bright sun makes him long for a shady cave.'],
    stealth: [10, 'Gollum can crawl on a branch without shaking a leaf. He sees the webs even in the dark.'],
    wits: [9, 'Gollum has had centuries to remember riddles. He mutters every possible answer to himself.'],
    strength: [4, 'Gollum grips a crack with long, strong fingers. His skinny frame makes it hard to push.'],
    magic: [2, 'Gollum makes two bright eyes appear in the dark. His trick has more mystery than sparkle.'],
  },
  galadriel: {
    duel: [9, 'Galadriel can sense a plan before a rival moves. One powerful look might stop a charge.'],
    speed: [7, 'Galadriel moves with long, graceful steps. She is used to forest paths with little space to sprint.'],
    stealth: [8, 'Galadriel knows how to pass between trees, though moonlight shines on her golden hair.'],
    wits: [10, 'Galadriel remembers tales from before the Sun rose. She may have heard the very first version of the riddle.'],
    strength: [7, 'Galadriel is a tall, strong Elf. She braces both arms against the rock and makes it turn.'],
    magic: [10, 'In a bowl of water Galadriel shows the whole party a sky full of stars from another age.'],
  },
  sauron: {
    duel: [10, 'Sauron can make a rival feel tiny before they even meet. His heavy armor holds firm.'],
    speed: [6, 'Sauron moves with huge strides. All that heavy metal is a lot to carry uphill.'],
    stealth: [5, 'Sauron can hide in a shadow, but the heavy tread of his boots could shake the branches.'],
    wits: [9, 'Sauron knows every trick a maker could build into a door. A simple, silly answer could fool him.'],
    strength: [9, 'Sauron drives both iron gloves against the rock. The ground shudders as the boulder rolls.'],
    magic: [9, 'Sauron shapes a huge glowing eye out of smoke. The hobbits wish he had picked a butterfly.'],
  },
  bilbo: {
    duel: [4, 'Bilbo can sidestep a lunge and poke at a boot with Sting. A sturdy shield could stop him.'],
    speed: [5, 'Bilbo can make a quick dash to catch up with his friends. A long run calls for a snack.'],
    stealth: [9, 'Bilbo learned quiet feet long before he found the Ring. He has already sneaked past spiders once.'],
    wits: [10, 'Bilbo grew up telling riddles. He hears the trick in the question and turns it into a joke.'],
    strength: [3, 'Bilbo plants his hairy feet and gives a mighty hobbit shove. This rock is bigger than his front door.'],
    magic: [8, 'Bilbo puts on his Ring in the middle of a speech. The audience is left staring at an empty chair.'],
  },
  treebeard: {
    duel: [9, 'Treebeard can dig his toes into cracks in the bridge. Getting an Ent to move is like pushing over an oak.'],
    speed: [7, 'Treebeard takes his time starting. Then those enormous strides eat up a whole hillside.'],
    stealth: [7, 'Treebeard looks just like the other trees when he stops. Walking without snapping a twig is harder.'],
    wits: [6, 'Treebeard knows very old words. He likes to think for a long time before he answers.'],
    strength: [10, 'Treebeard fits his branch-like fingers under the rock. To an Ent, a boulder is a big apple.'],
    magic: [8, 'Treebeard calls to the trees around the party. The leaves begin to whisper back in time.'],
  },
  saruman: {
    duel: [8, 'Saruman has a sneaky plan. He can make stepping back sound like the best idea in the world.'],
    speed: [4, 'Saruman has spent many years reading in his tower. Long uphill runs are a different sort of work.'],
    stealth: [4, 'Saruman can soften his voice to a whisper. His bright white robe still gleams between the trees.'],
    wits: [9, 'Saruman has a tower full of books about secrets. He might be too proud to try a simple answer.'],
    strength: [4, 'Saruman knows how to build a machine for this. Without it he has to lean very hard.'],
    magic: [9, 'Saruman makes the crowd hear a whole choir in one voice. His robes shimmer in a hundred colors.'],
  },
  arwen: {
    duel: [5, 'Arwen is light on her feet. Quick turns help her dodge, though she has little practice pushing back.'],
    speed: [7, 'Arwen glides down a grassy slope without stumbling. She saves a little speed for the last hill.'],
    stealth: [8, 'Arwen moves as quietly as a shadow under the trees. She covers the shining gems on her brow.'],
    wits: [8, 'Arwen spots a pattern in the carving. It looks like a design she once wove into cloth.'],
    strength: [5, 'Arwen sets her feet and pushes steadily. The rock is much heavier than a loom.'],
    magic: [6, 'Arwen unfolds her banner in the wind. Its silver threads make seven stars seem to rise over the Shire.'],
  },
  boromir: {
    duel: [9, 'Boromir knows how to hold a narrow crossing. He braces his big shield and steps forward behind it.'],
    speed: [7, 'Boromir can march all day carrying a heavy pack. His shield catches the wind on the climb.'],
    stealth: [4, 'Boromir leaves his horn quiet. A spider might still hear his heavy shield scrape a tree.'],
    wits: [6, 'Boromir remembers the riddle from his dream. He would rather ask an expert than sit with a puzzle.'],
    strength: [9, 'Boromir once cleared a path through deep snow. He puts all that shoulder power behind one shove.'],
    magic: [4, 'Boromir blows his horn. The sound comes rolling back from hill after hill like a giant answering call.'],
  },
  merry: {
    duel: [5, 'Merry ducks low with his little sword. Even a very tall opponent has to watch their feet.'],
    speed: [5, 'Merry plans a straight path from the start. Longer legs could catch up with him on the hill.'],
    stealth: [8, 'Merry checks the safest route first. Then he slips from one patch of moss to the next.'],
    wits: [8, 'Merry loves making secret plans. He tries reading the first letter of every line.'],
    strength: [4, 'Merry uses his extra height from the Ent drinks to get a better grip. He is still a hobbit.'],
    magic: [3, 'Merry stands next to the other hobbits and shows how tall the Ent drinks made him.'],
  },
  pippin: {
    duel: [4, 'Pippin learned to guard a tower. He can hold his spot until something surprising grabs his attention.'],
    speed: [5, 'Pippin dashes ahead with a burst of energy. Then he spots something interesting in the grass.'],
    stealth: [6, 'Pippin has quiet hobbit feet. Can he resist plucking a web to hear the sound it makes?'],
    wits: [7, 'Pippin asks a dozen questions. One of his wild guesses could be exactly right.'],
    strength: [4, 'Pippin has grown taller and stronger since meeting Treebeard. He gets the rock to wiggle.'],
    magic: [3, 'Pippin tells how he looked into a seeing-stone. Every hobbit leans closer to hear what he saw.'],
  },
  balrog: {
    duel: [10, 'The Balrog cracks a whip over the bridge. A wall of heat follows it all the way across.'],
    speed: [6, 'The Balrog can bound up stone stairs. The open, sunny hills are a long way from home.'],
    stealth: [2, 'The Balrog brings a cloud of shadow, but sparks give it away every time it moves.'],
    wits: [5, 'The Balrog knows ancient spells. A little word puzzle made by Dwarves might leave it stumped.'],
    strength: [10, 'The Balrog gives the stone a single enormous shove. Smaller rocks bounce out of the way.'],
    magic: [9, 'The Balrog swirls fire and shadow into a giant crown of sparks. Even the back row feels warm.'],
  },
  'witch-king': {
    duel: [9, 'The Witch-king lets out a chilling cry. A single step away from that sound is all he needs.'],
    speed: [5, 'The Witch-king is used to riding a horse or a winged beast. On his own he has a heavy cloak to carry.'],
    stealth: [7, 'The Witch-king draws his black hood down. A sudden chill is the only clue that he is near.'],
    wits: [7, 'The Witch-king knows forgotten spells. He looks for a word that will command the door to open.'],
    strength: [7, 'The Witch-king is strong enough to swing a huge mace. Moving stone is harder without a spell.'],
    magic: [8, 'The Witch-king makes his sword blaze in the darkness. The party suddenly gets very quiet.'],
  },
  thorin: {
    duel: [8, 'Thorin keeps his sword close. His low stance makes him hard to budge even without a shield.'],
    speed: [5, 'Thorin marches straight over rocky ground. His short stride costs him time in the open.'],
    stealth: [4, 'Thorin can pick his way through a tunnel. In a wood his heavy boots crunch the dry leaves.'],
    wits: [9, 'Thorin knows his family’s secret signs. He looks at the door from just the right angle.'],
    strength: [8, 'Thorin has worked at a forge for years. He drives his powerful arms against the rock.'],
    magic: [5, 'Thorin holds up his map in the moonlight. Hidden letters appear where there was empty space.'],
  },
  elrond: {
    duel: [8, 'Elrond has stood in battles since ancient times. He can spot where the next move is coming from.'],
    speed: [7, 'Elrond sets a smooth Elven pace and keeps it even on the last steep climb.'],
    stealth: [8, 'Elrond knows how to move quietly between trees. He stops whenever a spider stirs.'],
    wits: [10, 'Elrond checks the stone for moon letters. He can read clues that everyone else walks past.'],
    strength: [7, 'Elrond puts centuries of practice into a steady push. He moves the rock a little at a time.'],
    magic: [9, 'Elrond makes a stream leap into the air. The drops glitter like gems above the party lights.'],
  },
  beorn: {
    duel: [9, 'Beorn changes into a huge bear. One swat of his paw could turn a shield sideways.'],
    speed: [8, 'Beorn drops onto four great paws and gallops across the fields in bear shape.'],
    stealth: [6, 'Beorn follows quiet animal paths. His bear paws are soft but rather large for gaps in the webs.'],
    wits: [6, 'Beorn knows a lot about the wild. If the clue is about a bird or a bee, he is in luck.'],
    strength: [10, 'In bear shape Beorn can wrap both paws around the stone and roll it like a honey pot.'],
    magic: [9, 'Beorn bows as a man and stands up as a gigantic bear. Someone quickly hides the honey cakes.'],
  },
  shelob: {
    duel: [8, 'Shelob plants eight legs on the stone. She can throw sticky silk across the path of a charge.'],
    speed: [7, 'Eight legs give Shelob a fast start. She slows down in the open, looking for shade.'],
    stealth: [10, 'Shelob feels every tiny tug on a web. She knows exactly where to put each of her eight feet.'],
    wits: [3, 'Shelob is good at setting traps. Waiting for a door to ask a question is much less interesting.'],
    strength: [9, 'Shelob sets four legs against the ground and four against the boulder. The stone rolls.'],
    magic: [6, 'Shelob spins a huge lace star between two trees. Dew turns the web into a necklace of tiny lights.'],
  },
  faramir: {
    duel: [8, 'Faramir reads his rival’s face. He can tell a real charge from a trick and hold his ground.'],
    speed: [7, 'Faramir picks a gentle slope and runs with the steady pace of a woodland Ranger.'],
    stealth: [9, 'Faramir has spent years hiding in green and brown. He moves only when the leaves rustle.'],
    wits: [9, 'Faramir loves old stories. He listens for two words that sound alike but mean different things.'],
    strength: [7, 'Faramir is a trained soldier. He can push for a long time, even when the boulder barely moves.'],
    magic: [4, 'Faramir seems to read minds by guessing a secret. His real trick is listening very carefully.'],
  },
  radagast: {
    duel: [6, 'Radagast can make shapes and colors shift. Confusing a rival is easier for him than moving one.'],
    speed: [5, 'Radagast knows where to find an easy path. Stopping to check on small animals slows him down.'],
    stealth: [9, 'Radagast can blend into the bark. He even knows which little sounds mean a spider is waking up.'],
    wits: [7, 'Radagast checks whether the puzzle is a bird call written in words. He knows nearly every one.'],
    strength: [4, 'Radagast takes a good grip. This calls for bigger muscles than he needs to climb a tree.'],
    magic: [9, 'Radagast makes a swirl of brown leaves look like a flock of bright blue birds.'],
  },
  bard: {
    duel: [7, 'Bard never loses his cool. On a short bridge he has little time to aim before a rival gets close.'],
    speed: [7, 'Bard is quick on narrow walkways. He takes short cuts along the stony ridges.'],
    stealth: [7, 'Bard can stand still for ages waiting for a shot. Moving past the webs takes extra care.'],
    wits: [8, 'Bard hears a thrush tapping above the doorway. He wonders if the rhythm hides a clue.'],
    strength: [7, 'Bard can draw a heavy bow. He braces those strong shoulders against the stone.'],
    magic: [5, 'Bard asks a thrush a question and tells the party what it says. Nobody else speaks thrush!'],
  },
  gwaihir: {
    duel: [6, 'Gwaihir can hold the stone in sharp talons. Without room to spread his wings, he loses his best move.'],
    speed: [10, 'Gwaihir catches a rising wind. He flies straight over the long, winding path below.'],
    stealth: [4, 'Gwaihir sees the webs from far away. Getting those huge wings between the trees is the hard part.'],
    wits: [6, 'Gwaihir studies the marks from above. Some clues are easier to see from the sky.'],
    strength: [8, 'Gwaihir hooks strong talons over the stone. He can lift a wizard, but this is one heavy passenger.'],
    magic: [6, 'Gwaihir dives through the party lights and soars away carrying a trail of golden ribbons.'],
  },
  eomer: {
    duel: [8, 'Éomer knows when to press forward with his sword. He has plenty of practice guarding narrow gates.'],
    speed: [7, 'Éomer knows every fold in the grassland. His own legs cannot match the long strides of his horse.'],
    stealth: [5, 'Éomer carefully avoids the webs. A breeze catches the long horsehair plume on his helmet.'],
    wits: [6, 'Éomer thinks of old riddles told around campfires. He likes a clear question with a clear answer.'],
    strength: [8, 'Éomer grips the boulder as firmly as a runaway horse. He pushes with his whole body.'],
    magic: [3, 'Éomer gives one whistle. A horse trots out of the darkness and bows as if he understood every word.'],
  },
  theoden: {
    duel: [7, 'Théoden has years of sword practice. Wise timing helps him save his strength.'],
    speed: [4, 'Théoden knows his way across the hills. The old king misses Snowmane on the steepest slopes.'],
    stealth: [4, 'Théoden moves carefully, but a flash of moonlight on a golden helmet is hard to hide.'],
    wits: [7, 'Théoden remembers songs from many generations. He hums the question to find the missing word.'],
    strength: [6, 'Théoden gives a mighty first push. He needs to rest before the next one.'],
    magic: [4, 'Théoden tells a tale so stirring that every hobbit feels as tall as a rider of Rohan.'],
  },
  shadowfax: {
    duel: [6, 'Shadowfax rears up high. On a narrow bridge he has no space to build up speed for a charge.'],
    speed: [10, 'Shadowfax races like a silver streak of wind. He keeps his speed even when the hill gets steep.'],
    stealth: [3, 'Shadowfax steps carefully, but four hard hooves on dry twigs make it tricky to stay quiet.'],
    wits: [4, 'Shadowfax understands the question. Tapping out an answer with a hoof could take a while.'],
    strength: [8, 'Shadowfax turns around and pushes with his powerful back legs. The rock lurches forward.'],
    magic: [5, 'Shadowfax gallops from sunlight to shadow. The silver horse seems to vanish before the guests’ eyes.'],
  },
  balin: {
    duel: [7, 'Balin has a good eye for the first twitch of a shoulder. He braces before the shove comes.'],
    speed: [4, 'Balin knows how to save energy on a long march. Those short legs have to work hard on the last hill.'],
    stealth: [6, 'Balin spots every web ahead of him. His bright red hood is easier to see than he thinks.'],
    wits: [8, 'Balin notices tiny marks worn into the stone. He has seen clues like these in the old Dwarf halls.'],
    strength: [7, 'Balin knows where a rock will turn. With both arms under one corner he can tilt it onto a new side.'],
    magic: [4, 'Balin plays his viol so softly that a robin comes to sit on the end of the bow.'],
  },
  goldberry: {
    duel: [4, 'Goldberry can calm an angry voice. On the stone bridge she has little to stop a heavy shove.'],
    speed: [7, 'Goldberry runs as lightly as a brook over stones. She knows where to step on slippery grass.'],
    stealth: [8, 'Goldberry slips through the green leaves. Even her footsteps sound like soft drops of rain.'],
    wits: [7, 'Goldberry tries the words in the rhythm of a song. The right answer might rhyme with the last line.'],
    strength: [3, 'Goldberry gives the boulder a steady push. She could use the strength of a river right about now.'],
    magic: [8, 'Goldberry sings. A hush falls as the guests hear a whole waterfall splash into a little bowl.'],
  },
  glorfindel: {
    duel: [9, 'Glorfindel stands tall and fearless. Even a terrible roar could have trouble making this Elf flinch.'],
    speed: [8, 'Glorfindel races over the grass with long Elven strides. His white horse stays behind at the start.'],
    stealth: [7, 'Glorfindel makes no sound. A gleam from his golden hair might still catch a spider’s eye.'],
    wits: [9, 'Glorfindel remembers the old meanings of words. He tries reading the clue as it sounded ages ago.'],
    strength: [8, 'Glorfindel finds a solid foothold. Strong arms and a great deal of practice do the rest.'],
    magic: [9, 'Glorfindel blazes with light for a moment. The little lanterns all seem to wink out and come back.'],
  },
  'great-goblin': {
    duel: [7, 'The Great Goblin charges with an enormous howl. A quick turn could send him right past his rival.'],
    speed: [4, 'The Great Goblin starts with a rush. Halfway up the hill he wishes somebody had dug a tunnel.'],
    stealth: [3, 'The Great Goblin hides his crown under his cloak. He forgets how loud his whisper is.'],
    wits: [5, 'The Great Goblin knows a lot about hidden doors. He gets impatient when this one asks him a question.'],
    strength: [8, 'The Great Goblin heaves the rock forward with both arms. He wants his throne to be even bigger.'],
    magic: [3, 'The Great Goblin makes an echo sound like a dozen goblins answering him. A few hobbits drop their cake.'],
  },
  tom: {
    duel: [7, 'Tom could start singing and skip around a rival. He might also step back just to finish his dance.'],
    speed: [6, 'Tom bounds along in yellow boots. He cannot resist stopping for a patch of flowers.'],
    stealth: [3, 'Tom knows how to tread gently. Keeping quiet for a whole forest is hard for someone who loves to sing.'],
    wits: [9, 'Tom remembers a time before the door was built. He sings the answer in a rather long rhyme.'],
    strength: [6, 'Tom gives the rock a cheerful push. Moving it without the help of a song takes some doing.'],
    magic: [10, 'Tom puts on the Ring and stays in plain sight. Then he makes the Ring itself disappear!'],
  },
}

const exceptions = new Map<string, [Opinion, Opinion, string?]>()
for (const [a, b, id, noteA, noteB, ratings, turningPoint] of readings) {
  const left: Opinion = [ratings?.[0] ?? takes[a][id][0], noteA]
  const right: Opinion = [ratings?.[1] ?? takes[b][id][0], noteB]
  exceptions.set([a, b, id].join(','), [left, right, turningPoint])
  exceptions.set([b, a, id].join(','), [right, left, turningPoint])
}

export function compare(left: Profile, right: Profile, scene: Scene) {
  // The chart, explanation and next suggestion all use the same pair of readings.
  const rows = scenes.map(s => {
    const [a, b, turningPoint] = exceptions.get([left.id, right.id, s.id].join(',')) ?? [takes[left.id][s.id], takes[right.id][s.id]]
    return { scene: s, turningPoint, ratings: [a[0], b[0]], reasons: [a[1], b[1]], margin: a[0] - b[0] }
  })
  const selected = rows.find(r => r.scene.id === scene.id)!
  const { reasons, ratings } = selected
  // With equal bridge scores, first look for a read of the attack, then speed, then force.
  const edge = scene.id === 'duel' && !selected.margin
    ? ['wits', 'speed', 'strength'].map(id => rows.find(r => r.scene.id === id)!).find(r => r.margin)
    : undefined
  const margin = edge ? Math.sign(edge.margin) : selected.margin
  const winner = margin === 0 ? undefined : margin > 0 ? left : right
  const turningPoint = scene.id === 'duel' && winner
    ? selected.turningPoint ?? duelStory(winner, winner === left ? right : left, edge?.scene.id)
    : selected.turningPoint
  const bestForOther = (n: number) => margin ? -Math.sign(margin) * n : Math.abs(n)
  const alternative = rows.filter(r => r.scene.id !== scene.id)
    .sort((x, y) => bestForOther(y.margin) - bestForOther(x.margin))[0].scene
  const name = winner?.heading.startsWith('The ') ? 'The ' + winner.name : winner?.name
  const gap = Math.abs(margin)
  const verdict = gap === 1 || (scene.id === 'duel' && gap === 2) ? ' wins narrowly!' : gap === 2 ? ' has the edge!' : ' wins decisively!'
  return {
    winner, alternative, rows, reasons, ratings, turningPoint,
    title: !winner ? 'Too close to call!' : name + verdict,
  }
}

export const twists = {
  duel: 'What if they had to stand their ground?',
  speed: 'What if they had a whole hillside to race across?',
  stealth: 'What if the quietest one wins?',
  wits: 'What if the answer takes brains instead of brawn?',
  strength: 'What if they had to use muscles alone?',
  magic: 'What if the hobbits picked their favorite trick?',
}
