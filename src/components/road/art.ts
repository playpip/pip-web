// Written by `pnpm art:road` (scripts/art/road.ts). Do not edit by hand.

type Size = readonly [width: number, height: number, x: number, y: number]

/** Each model's width and height, and where the middle of its floor is in it. */
export const ROAD_ART: Readonly<Record<string, Size>> = {
  garage: [222, 173, 111, 96],
  pub: [222, 191, 111, 114],
  poolhall: [230, 205, 115, 128],
  cardroom: [230, 205, 115, 128],
  casino: [222, 197, 111, 120],
  riverboat: [236, 200, 118, 119],
  penthouse: [222, 223, 111, 146],
  montecarlo: [222, 195, 111, 118],
  vegas: [226, 241, 115, 164],
  mainevent: [228, 206, 114, 127],
  invitational: [244, 229, 122, 148],
  'learn-1': [216, 201, 108, 128],
  'learn-2': [214, 157, 107, 82],
  'learn-3': [214, 160, 107, 85],
  'learn-4': [214, 162, 107, 87],
  'learn-5': [230, 197, 115, 120],
  pine: [46, 54, 23, 39],
  lamp: [56, 86, 28, 68],
  palm: [65, 74, 30, 59],
  chips: [72, 62, 31, 37],
  dice: [66, 57, 33, 35],
  cards: [68, 63, 33, 43],
  bench: [60, 57, 30, 38],
  books: [66, 54, 33, 34],
  trees: [80, 84, 40, 59],
  barrel: [56, 50, 28, 32],
}
