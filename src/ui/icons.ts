import {
  type IconNode, createElement, ArrowDownUp, Search, Layers, Ruler, CircleHelp, Bookmark, BookBookmark, BookOpen, Compass, Map, Navigation,
  Footprints, Plus, Minus, X, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, ArrowRight,
  House, MountainSnow, Mouse, MapPin, MousePointer2, Route, Undo2, Trash2, RotateCcw, Check,
  Play, Pause, VolumeX, Music2, Volume2, SkipBack, SkipForward, ListMusic, Clock, Trees, Waves, Castle, Landmark, Building, Sparkles, WandSparkles,
  Share2, Download, Upload, Sun, Moon, Sunrise, LocateFixed, Settings2, Globe, PanelLeftClose, Tent,
  Expand, Shrink, Info, Wind, Timer, Cloud, ArrowUp, ArrowDown, SlidersHorizontal, Scan, Flag, Network,
  Earth, Binoculars, ArrowUpRight, PersonStanding, Clipboard, Move, Eye, EyeOff, Crosshair, LoaderCircle,
  ZoomIn, Copy, Folder, Mountain, Droplets, TreePine, Flame, TrainTrack, Save, Redo2, ExternalLink,
} from 'lucide'
const icons = {ArrowDownUp,Search,Layers,Ruler,CircleHelp,Bookmark,BookBookmark,BookOpen,Compass,Map,Navigation,Footprints,Plus,Minus,
  X,ChevronUp,ChevronDown,ChevronLeft,ChevronRight,ArrowRight,House,MountainSnow,Mouse,MapPin,MousePointer2,
  Route,Undo2,Trash2,RotateCcw,Check,Play,Pause,VolumeX,Music2,Volume2,SkipBack,SkipForward,ListMusic,Clock,Trees,Waves,Castle,Landmark,Building,Sparkles,
  WandSparkles,Share2,Download,Upload,Sun,Moon,Sunrise,LocateFixed,Settings2,Globe,PanelLeftClose,Tent,
  Expand,Shrink,Info,Wind,Timer,Cloud,ArrowUp,ArrowDown,SlidersHorizontal,Scan,Flag,Earth,Binoculars,
  ArrowUpRight,PersonStanding,Clipboard,Move,Eye,EyeOff,Crosshair,LoaderCircle,ZoomIn,Copy,Folder,Mountain,
  Droplets,TreePine,Flame,TrainTrack,Save,Redo2,ExternalLink,Network}
export type Icon = keyof typeof icons
export function icon(name:Icon | IconNode,size=18) {
  return createElement(typeof name === 'string' ? icons[name] : name, {width:size,height:size, 'stroke-width':1.7, 'aria-hidden':'true'}).outerHTML
}
export function kindIcon(kind:string):Icon {
  return ({village:'House',town:'House',refuge:'House',city:'Castle',fort:'Castle',tower:'Castle',peak:'MountainSnow',
    forest:'Trees',ruin:'Landmark',river:'Waves',lake:'Waves',sea:'Waves',crossing:'Waves',harbour:'Waves',volcano:'Flame',
    range:'MountainSnow',region:'Map',road:'Route',pass:'Mountain',cavern:'Landmark',gate:'Landmark'} as Record<string,Icon>)[kind]??'MapPin'
}
export function escapeHTML(x:string) {
  return x.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
}
export function button(action:string, graphic:Icon, label:string, caption='',type='plain',size=18) {
  return `<button type="button" data-action="${action}" aria-label="${escapeHTML(label)}" title="${escapeHTML(label)}" class="${type}">${icon(graphic,size)}${caption?`<span>${caption}</span>`:''}</button>`
}
