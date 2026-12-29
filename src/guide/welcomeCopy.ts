import { profiles } from './profiles'

// The offline file has its own introduction and map link. Keep both versions
// in sync for the illustrated page, the local reader and the saved audio.
export function welcomeCopy(full: boolean) {
  return {
    heading: 'Welcome to Middle-earth',
    intro: 'Meet the heroes and villains of J. R. R. Tolkien’s The Hobbit and The Lord of the Rings. ' +
      (full ? 'Discover their powers, imagine a duel or step inside Bag End in 3D.'
        : 'Discover their powers, then pick two for a make-believe challenge.'),
    explore: `Explore ${profiles.length} characters`,
    atlas: full ? 'Open 3D Atlas' : 'Open atlas',
    prompt: 'Where will you start?',
    stories: [
      { title: 'Meet Gandalf', text: 'Find out what this wizard can do with a staff, a sword and a few fireworks.' },
      { title: 'Who would win?', text: 'Pick any two characters for a made-up challenge. We’ll share our guess. Do you agree?' },
      { title: 'Follow Bilbo’s journey', text: 'Trace a hobbit’s path from his round green door to a mountain guarded by a dragon.' },
    ],
  }
}
