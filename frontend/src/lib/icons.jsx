// Curated icon set selectable in the CMS for programs.
import {
  Heart, HeartPulse, HeartHandshake, GraduationCap, BookOpen, Briefcase, ShieldCheck, Users, UserRound,
  Baby, Sprout, Leaf, Droplets, HandCoins, PiggyBank, Megaphone, Scale, Stethoscope, Laptop, Sparkles,
  Home, Utensils, Smile, Sun, Waves, Award, Lightbulb, Handshake, Brain, Ribbon, Landmark,
  TreePine, Trees, Recycle, Fish, Bird, Flower2, CloudSun, Mountain, Globe2, Shell,
} from 'lucide-react'

export const ICONS = {
  Heart, HeartPulse, HeartHandshake, GraduationCap, BookOpen, Briefcase, ShieldCheck, Users, UserRound,
  Baby, Sprout, Leaf, Droplets, HandCoins, PiggyBank, Megaphone, Scale, Stethoscope, Laptop, Sparkles,
  Home, Utensils, Smile, Sun, Waves, Award, Lightbulb, Handshake, Brain, Ribbon, Landmark,
  TreePine, Trees, Recycle, Fish, Bird, Flower2, CloudSun, Mountain, Globe2, Shell,
}

export function Icon({ name, ...props }) {
  const C = ICONS[name] || Leaf
  return <C {...props} />
}
