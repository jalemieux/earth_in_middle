import {
  ArrowLeft, ArrowLeftRight, Axe, Bird, BookOpenText, BowArrow, BicepsFlexed, Brain, Bug,
  CircleStop, Crown, Feather, Flower2, Gem, Ghost, HandHeart, Heart, KeyRound,
  Leaf, MessageCircleQuestion, MoonStar, PawPrint, ScrollText, Shield, Shuffle, Sparkle,
  Star, Sword, Swords, Target, UsersRound, Volume2, Zap,
} from 'lucide'
import { icon as sharedIcon, type Icon as SharedIcon } from '../ui/icons'

const symbols = {
  ArrowLeft, ArrowLeftRight, Axe, Bird, BookOpenText, BowArrow, BicepsFlexed, Brain, Bug,
  CircleStop, Crown, Feather, Flower2, Gem, Ghost, HandHeart, Heart, KeyRound,
  Leaf, MessageCircleQuestion, MoonStar, PawPrint, ScrollText, Shield, Shuffle, Sparkle,
  Star, Sword, Swords, Target, UsersRound, Volume2, Zap,
}
export type Icon = SharedIcon | keyof typeof symbols
export function icon(name: Icon, size?: number) {
  return sharedIcon(Object.hasOwn(symbols, name) ? symbols[name as keyof typeof symbols] : name as SharedIcon, size)
}
