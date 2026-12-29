import { profiles } from './profiles'

// The standalone guide has an illustrated map and no 3D journey planner.
// The visible page, local narrator and recorded captions use this same copy.
export function welcomeCopy(full: boolean) {
  return {
    heading: 'Welcome to Middle-earth',
    intro: 'Meet the heroes and villains of J. R. R. Tolkien’s The Hobbit and The Lord of the Rings. ' +
      'Discover their powers, then pick two for a make-believe challenge.',
    explore: `Explore ${profiles.length} characters`,
    lore: 'Explore lore',
    examples: 'Read about Bag End, the Hobbits and the Battle of Five Armies.',
    atlas: full ? 'Open 3D Atlas' : 'Open atlas',
    journey: full ? 'Plan your own journey' : '',
    prompt: 'Where will you start?',
    stories: [
      { title: 'Meet Gandalf', text: 'Find out what this wizard can do with a staff, a sword and a few fireworks.' },
      { title: 'Who would win?', text: 'Pick any two characters for a made-up challenge. We’ll share our guess. Do you agree?' },
      { title: 'Follow Bilbo’s journey', text: 'Trace a hobbit’s path from his round green door to a mountain guarded by a dragon.' },
    ],
  }
}
