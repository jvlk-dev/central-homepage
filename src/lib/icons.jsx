import { useState } from 'react'
import {
  Activity, Bookmark, BookOpen, Bot, Box, Boxes, Bug, Calendar, Camera, Cast, Clapperboard, Cloud, Code, Container, Cpu, Database, Download,
  Dumbbell, FileText, Film, FlaskConical, Folder, Gamepad2, Gauge, GitBranch, Globe, HardDrive, Heart, House, Image, KeyRound, Layers, Library,
  Link, Lock, Mail, Map, MessageSquare, MonitorPlay, Music, Network, Newspaper, Package, Play, Podcast, Radio, Rocket, Router, Rss, Search,
  Server, Settings, Shield, ShoppingCart, Sparkles, Star, Terminal, Tv, Wallet, Wifi, Wrench, Zap,
} from 'lucide-react'

/** Icon identifiers a user can pick for a QuickLaunch app. Stored as the string key (or as an uploaded image URL, see isIconUrl). */
export const ICONS = {
  cloud: Cloud,
  sparkles: Sparkles,
  bot: Bot,
  film: Film,
  tv: Tv,
  clapperboard: Clapperboard,
  'monitor-play': MonitorPlay,
  cast: Cast,
  music: Music,
  radio: Radio,
  podcast: Podcast,
  'git-branch': GitBranch,
  code: Code,
  terminal: Terminal,
  bug: Bug,
  flask: FlaskConical,
  zap: Zap,
  server: Server,
  container: Container,
  boxes: Boxes,
  box: Box,
  package: Package,
  layers: Layers,
  database: Database,
  'hard-drive': HardDrive,
  cpu: Cpu,
  network: Network,
  router: Router,
  wifi: Wifi,
  activity: Activity,
  gauge: Gauge,
  shield: Shield,
  lock: Lock,
  key: KeyRound,
  folder: Folder,
  'file-text': FileText,
  image: Image,
  camera: Camera,
  mail: Mail,
  calendar: Calendar,
  message: MessageSquare,
  newspaper: Newspaper,
  rss: Rss,
  book: BookOpen,
  library: Library,
  bookmark: Bookmark,
  gamepad: Gamepad2,
  dumbbell: Dumbbell,
  wallet: Wallet,
  cart: ShoppingCart,
  map: Map,
  heart: Heart,
  star: Star,
  rocket: Rocket,
  download: Download,
  play: Play,
  search: Search,
  wrench: Wrench,
  settings: Settings,
  home: House,
  globe: Globe,
  link: Link,
}

export const ICON_IDS = Object.keys(ICONS)

/** An app's `icon` is either a Lucide key from ICONS or the URL of an uploaded image (/uploads/icons/...). */
export const isIconUrl = (icon) => typeof icon === 'string' && (icon.startsWith('/') || icon.startsWith('http://') || icon.startsWith('https://'))

/**
 * Renders a registry icon by identifier, or an uploaded image when `name` is a URL. Unknown identifiers and images that fail to load
 * fall back to a generic link icon. Uploaded images are drawn in full colour, sized a little larger than line icons.
 */
export function AppIcon({ name, size = 20, strokeWidth, ...props }) {
  const [broken, setBroken] = useState(null)
  if (isIconUrl(name) && broken !== name) {
    const px = Math.round(size * 1.15)
    return <img src={name} alt="" width={px} height={px} draggable={false} onError={() => setBroken(name)} className="object-contain" style={{ width: px, height: px }} />
  }
  const Icon = ICONS[name] ?? Link
  return <Icon size={size} strokeWidth={strokeWidth} {...props} />
}
