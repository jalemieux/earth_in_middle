import { articles } from '../lore/library'
import { storyReading } from '../lore/spoken'
import { getPlace } from '../world/catalog'
import { profiles, type Profile } from './profiles'

// The directory uses the same full profile script as the recording author.
export function profileReading(p: Profile) {
  return [
    p.heading + '. ' + p.kind + '.', p.story, 'Powers and skills.',
    ...p.powers.flatMap(([, title, detail]) => [title, detail]),
    'The full story', ...storyReading(articles.get(p.id)!), 'Open in Lore',
    'A weak spot', p.snag, 'Did you know?', p.secret,
    getPlace(p.place).name, p.landmark, 'Friends and foes.',
    ...p.links.flatMap(([who, note]) => [profiles.find(q => q.id === who)!.name, note]),
  ]
}
