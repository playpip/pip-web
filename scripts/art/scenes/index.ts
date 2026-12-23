// Every painting Pip ships, and where it lands. The accent is the venue's own
// (src/config/venues.ts) or the menu tile's (Home.tsx); a painting is always
// its room's colour and no other.

import type { SceneFn } from '../kit'
import * as backdrops from './backdrops'
import * as games from './games'
import * as high from './highstakes'
import * as ladder from './ladder'
import * as menu from './menu'
import { ring } from './rings'
import * as side from './side'

export interface Art {
  /** File name under public/<dir>/, and the id the app maps it by. */
  id: string
  dir: 'venues' | 'menu' | 'backdrops'
  accent: string
  scene: SceneFn
}

const tile = (id: string, accent: string, scene: SceneFn): Art => ({
  id,
  dir: 'menu',
  accent,
  scene,
})

const venue = (id: string, accent: string, scene: SceneFn): Art => ({
  id,
  dir: 'venues',
  accent,
  scene,
})

/** A profile background (src/config/backdrops.ts): a place, not a venue. */
const backdrop = (id: string, accent: string, scene: SceneFn): Art => ({
  id,
  dir: 'backdrops',
  accent,
  scene,
})

export const ART: Art[] = [
  venue('garage', '#7C8CF0', ladder.garage),
  venue('pub', '#5AA9E6', ladder.pub),
  venue('poolhall', '#4FB477', ladder.poolhall),
  venue('cardroom', '#E0A458', ladder.cardroom),
  venue('casino', '#D9534F', ladder.casino),
  venue('riverboat', '#17A2B8', ladder.riverboat),
  venue('penthouse', '#C049D4', high.penthouse),
  venue('montecarlo', '#E8B923', high.montecarlo),
  venue('vegas', '#FF7A45', high.vegas),
  venue('mainevent', '#F0574E', high.mainevent),
  venue('invitational', '#D8B45C', high.invitational),
  venue('redeye', '#E06D8C', side.redeye),
  venue('study', '#6E8B9E', side.study),
  venue('duel', '#9A7FD1', side.duel),
  venue('docks', '#C9873D', side.docks),
  venue('allnighter', '#8F6FE8', side.allnighter),
  venue('chopshop', '#D95F43', side.chopshop),
  venue('vault', '#93A5B8', side.vault),
  venue('bigpot', '#5B7FC7', side.bigpot),
  venue('kitchen', '#64B98C', side.kitchen),
  venue('regulars', '#E8692F', side.regulars),
  venue('deepstack', '#B5835A', side.deepstack),
  tile('daily', '#7C8CF0', menu.daily),
  tile('rail', '#4FB477', menu.rail),
  tile('venues', '#E0A458', menu.venues),
  tile('side', '#E06D8C', menu.side),
  tile('custom', '#8A8F98', menu.custom),
  tile('multiplayer', '#F0B44C', menu.multiplayer),
  venue('shortdeck', '#D95F43', games.shortdeck),
  venue('hilo', '#4FB477', games.hilo),
  venue('draw', '#8F6FE8', games.draw),
  tile('solitaire', '#4FB4A6', games.solitaire),
  tile('ten-hands', '#E0A458', games.tenHands),
  tile('mystery', '#B08BE0', games.mystery),
  // The Rail: one table, nine stakes.
  tile('ring-micro', '#7C8CF0', ring(0)),
  tile('ring-small', '#5AA9E6', ring(1)),
  tile('ring-low', '#4FB477', ring(2)),
  tile('ring-club', '#E8B923', ring(3)),
  tile('ring-mid', '#E0A458', ring(4)),
  tile('ring-big', '#FF7A45', ring(5)),
  tile('ring-high', '#D9534F', ring(6)),
  tile('ring-million', '#C049D4', ring(7)),
  tile('ring-gold', '#D9A932', ring(8)),
  // Profile backgrounds.
  backdrop('lighthouse', '#5AA9E6', backdrops.lighthouse),
  backdrop('cabin', '#E0A458', backdrops.cabin),
  backdrop('night-train', '#D9534F', backdrops.nightTrain),
  backdrop('pier', '#E06D8C', backdrops.pier),
  backdrop('aurora', '#4FB4A6', backdrops.aurora),
  backdrop('motel', '#FF7A45', backdrops.motel),
  backdrop('observatory', '#8F6FE8', backdrops.observatory),
  backdrop('harbour', '#17A2B8', backdrops.harbour),
  backdrop('bridge', '#F0B44C', backdrops.bridge),
  backdrop('rooftop', '#C049D4', backdrops.rooftop),
  backdrop('campfire', '#E8692F', backdrops.campfire),
  backdrop('glasshouse', '#64B98C', backdrops.glasshouse),
  backdrop('balloons', '#7C8CF0', backdrops.balloons),
  backdrop('picture-house', '#F0574E', backdrops.pictureHouse),
]
