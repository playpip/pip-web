// Flairs — the small mark after your name (Will, 2026-12-06: "flairs like
// chess.com have"). One at a time, or none. It shows wherever your name does:
// the sidebar, your profile, your friends' lists, your seat.
//
// Three ways to have one, the same three as every other cosmetic
// (config/cosmetics.ts):
//
// - **Free.** The emoji. Everybody has all of them from the start.
// - **Bought with chips** at Pearl's counter. These are drawn for Pip
//   (components/Flair.tsx), not emoji, so a bought one never looks like a free
//   one.
// - **Earned** by a streak, or **with the membership**.
// - **Given** by something that came and went (`gift`), and shown only to
//   whoever has it. These are emoji too: they are a keepsake, not stock.
//
// Style and story, never edge (docs/shop.md): a flair is a picture.

import type { Cosmetic } from './cosmetics'

export interface Flair extends Cosmetic {
  /** A free flair: the emoji itself. Absent for one drawn in components/Flair.tsx. */
  emoji?: string
}

export const FLAIRS: readonly Flair[] = [
  // --- free ---
  { id: 'flair-joker', name: 'Joker', blurb: 'Wild, in theory.', price: 0, emoji: '🃏' },
  { id: 'flair-dice', name: 'Dice', blurb: 'Wrong game. Right attitude.', price: 0, emoji: '🎲' },
  { id: 'flair-clover', name: 'Clover', blurb: 'It is not luck. Mostly.', price: 0, emoji: '🍀' },
  { id: 'flair-shark', name: 'Shark', blurb: 'A statement of intent.', price: 0, emoji: '🦈' },
  { id: 'flair-fish', name: 'Fish', blurb: 'Honest, at least.', price: 0, emoji: '🐟' },
  { id: 'flair-rock', name: 'Rock', blurb: 'Folds a lot. Proud of it.', price: 0, emoji: '🪨' },
  { id: 'flair-coffee', name: 'Coffee', blurb: 'One more orbit.', price: 0, emoji: '☕' },
  { id: 'flair-moon', name: 'Moon', blurb: 'Plays late.', price: 0, emoji: '🌙' },
  { id: 'flair-duck', name: 'Duck', blurb: 'Calm on top. Paddling.', price: 0, emoji: '🦆' },
  { id: 'flair-snail', name: 'Snail', blurb: 'Will act when it is ready.', price: 0, emoji: '🐌' },
  {
    id: 'flair-frog',
    name: 'Frog',
    blurb: 'Sits very still. Then does not.',
    price: 0,
    emoji: '🐸',
  },
  // --- bought with chips, cheapest first ---
  { id: 'flair-spade', name: 'Spade', blurb: 'The suit, in brass.', price: 500 },
  { id: 'flair-egg', name: 'Fried Egg', blurb: 'Sunny side up. So far.', price: 750 },
  { id: 'flair-cherries', name: 'Cherries', blurb: 'Two of a kind.', price: 1_000 },
  {
    id: 'flair-cactus',
    name: 'Cactus',
    blurb: 'Needs very little. Best not called.',
    price: 1_500,
  },
  { id: 'flair-bolt', name: 'Bolt', blurb: 'Acts fast.', price: 2_000 },
  { id: 'flair-bee', name: 'Bee', blurb: 'Busy. Has a point.', price: 3_000 },
  { id: 'flair-horseshoe', name: 'Horseshoe', blurb: 'Hung the right way up.', price: 3_500 },
  { id: 'flair-bullseye', name: 'Bullseye', blurb: 'Hits the draw. Sometimes.', price: 5_000 },
  { id: 'flair-ghost', name: 'Ghost', blurb: 'Was never in the hand.', price: 6_000 },
  { id: 'flair-chips', name: 'Stack', blurb: 'Three chips, neatly.', price: 8_000 },
  { id: 'flair-cat', name: 'Cat', blurb: 'Will sit on the cards.', price: 10_000 },
  { id: 'flair-rocket', name: 'Rocket', blurb: 'Pocket ones.', price: 12_000 },
  { id: 'flair-fox', name: 'Fox', blurb: 'Knows. Is not saying.', price: 15_000 },
  { id: 'flair-star', name: 'Star', blurb: 'Five points, all of them yours.', price: 20_000 },
  { id: 'flair-owl', name: 'Owl', blurb: 'Up late. Watching.', price: 30_000 },
  { id: 'flair-gem', name: 'Gem', blurb: 'Cut, not found.', price: 40_000 },
  { id: 'flair-penguin', name: 'Penguin', blurb: 'Overdressed for the Garage.', price: 60_000 },
  {
    id: 'flair-trophy',
    name: 'Trophy',
    blurb: 'For the mantelpiece you do not have.',
    price: 75_000,
  },
  {
    id: 'flair-octopus',
    name: 'Octopus',
    blurb: 'Eight arms. Still only two cards.',
    price: 100_000,
  },
  { id: 'flair-crown', name: 'Crown', blurb: 'Heavy. Worth it.', price: 150_000 },
  { id: 'flair-ingot', name: 'Ingot', blurb: 'Four nines fine.', price: 10_000_000 },
  // --- earned by a streak ---
  {
    id: 'flair-ember',
    name: 'Ember',
    blurb: 'Forty-five days running. Still lit.',
    price: 0,
    streakDay: 45,
  },
  {
    id: 'flair-comet',
    name: 'Comet',
    blurb: 'Two hundred and twenty days. It keeps coming round.',
    price: 0,
    streakDay: 220,
  },
  // --- given by the 12 Days of Chip-mas (lib/chipmas) ---
  {
    id: 'flair-tree',
    name: 'Tree',
    blurb: 'Up since the eleventh day of Chip-mas.',
    price: 0,
    gift: 'chipmas',
    emoji: '🎄',
  },
  {
    id: 'flair-santa',
    name: 'Santa',
    blurb: 'All twelve days of Chip-mas. He checked twice.',
    price: 0,
    gift: 'chipmas',
    emoji: '🎅',
  },
  // --- the membership ---
  {
    id: 'flair-pip',
    name: 'The Pip',
    blurb: 'The mark itself. Comes with the membership.',
    price: 0,
    membersOnly: true,
  },
  {
    id: 'flair-laurel',
    name: 'Laurel',
    blurb: 'A wreath, for wearing lightly.',
    price: 100_000,
    membersOnly: true,
  },
]

/** The flair a player is wearing, or undefined for none, or one Pip no longer has. */
export function flairById(id: string | null | undefined): Flair | undefined {
  return id ? FLAIRS.find((f) => f.id === id) : undefined
}
