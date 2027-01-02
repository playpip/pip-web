'use client'

// A road, drawn: a switchback climbing from the bottom of the page, a place
// standing in each bend and a chip for every step (Will, 2027-01-02). The
// ladder (LadderRoad) and Webb's course (LearnRoad) are both this.
//
// **You can look ahead as far as you like.** The whole road is there to scroll,
// from the first step to whatever is at the end; the header says which place
// you are looking at, and once you are away from your own there is a button back.
//
// **Every step says what it is**, under its chip, at every size. The scenery
// is for the feeling of it: dimmer ahead of you, and never in the road's way.
//
// Where things go is lib/road/path. Everything here is in pixels measured off
// the width there is, and a bend grows with the text size, so the words under
// the chips keep their room at every setting. Only where the bars leave a road no
// height at all (a phone on its side) is the list shown in its place.

import {
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import Link from 'next/link'
import { motion, useReducedMotion } from 'framer-motion'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import type { Bend } from '@/lib/road/steps'
import {
  type RoadShape,
  bendAt,
  drawRoad,
  placesOn,
  roadAt,
  roadHeight,
  sideOf,
} from '@/lib/road/path'
import { sound } from '@/lib/sound'
import { cn } from '@/lib/utils'
import { useProfile } from '@/store/profile'
import { ROAD_ART } from './art'
import { Burst } from './Burst'
import { Stone } from './Stone'
import type { RoadFriend } from './friends'
import type { Walk } from './walk'

/** Wide enough for the big swing, the big models and scenery on both sides. */
const WIDE = 620
/** The road stops spreading here, and the page goes on either side of it. */
const WIDEST = 900

interface Box {
  width: number
  height: number
  /** How much bigger than usual the text is: 1 at 100%. */
  text: number
}

/** The room the road has, kept up with as the window and the text size change. */
function useBox(el: HTMLElement | null): Box | null {
  const last = useRef<Box | null>(null)
  const subscribe = useCallback(
    (tell: () => void) => {
      if (!el) return () => {}
      const watch = new ResizeObserver(tell)
      watch.observe(el)
      return () => watch.disconnect()
    },
    [el],
  )
  const read = () => {
    if (!el) return null
    const text = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1
    const box = { width: el.clientWidth, height: el.clientHeight, text }
    const was = last.current
    if (was && was.width === box.width && was.height === box.height && was.text === text) return was
    last.current = box
    return box
  }
  return useSyncExternalStore(subscribe, read, () => null)
}

interface Look extends RoadShape {
  wide: boolean
  /** How big the models are drawn. */
  art: number
  /** How far a model stands from the middle. */
  aside: number
  /** A step's chip. */
  chip: number
  /** The road's own width. */
  road: number
}

function lookFor(box: Box, bends: number): Look {
  const wide = box.width >= WIDE
  const width = Math.min(box.width, WIDEST)
  // Words grow with the text size and the chips do not. At 200% a label is two
  // lines of twice the size, and this is what keeps it clear of the next chip
  // and of the face standing on it.
  const room = 1 + (box.text - 1) * 0.85
  const narrow = Math.max(0.8, Math.min(1.25, width / 390))
  return {
    bends,
    width,
    wide,
    top: (wide ? 330 : 360) * room,
    // Enough under the first step for the bar at the foot to stand clear of it.
    bottom: wide ? 230 : 330 * room,
    bend: (wide ? 530 : 630) * room,
    swing: wide ? Math.min(240, width * 0.27) : width * 0.285,
    sweep: wide ? 0.075 : 0.045,
    art: wide ? Math.min(1.62, width / 520) : 0.94 * narrow,
    aside: wide ? Math.min(225, width * 0.25) : width * 0.25,
    chip: wide ? 92 : 78 * narrow,
    road: wide ? 50 : 38,
  }
}

function Model({
  name,
  x,
  y,
  size,
  ahead,
}: {
  name: string
  x: number
  y: number
  size: number
  ahead: boolean
}) {
  const art = ROAD_ART[name]
  if (!art) return null
  const [w, h, ox, oy] = art
  return (
    <img
      src={`/road/${name}.svg`}
      alt=""
      draggable={false}
      loading="lazy"
      decoding="async"
      width={w * size}
      height={h * size}
      className="pointer-events-none absolute max-w-none transition-[filter] duration-700"
      style={{
        left: x - ox * size,
        top: y - oy * size,
        filter: ahead ? 'brightness(0.72) saturate(0.85)' : undefined,
      }}
    />
  )
}

export function Road<T>({
  label,
  bends,
  standing,
  walk,
  onStep,
  onPlace,
  placeNote,
  header,
  footer,
  end,
  friends = [],
  onView,
  peek = false,
}: {
  /** What a screen reader calls it. */
  label: string
  bends: readonly Bend<T>[]
  /** The first step not done (`standingAt`): where the walk ends. */
  standing: number
  walk: Walk
  onStep: (bend: Bend<T>, step: number) => void
  onPlace: (bend: Bend<T>) => void
  /** Under a place's name: its price, its level, its marks. */
  placeNote: (bend: Bend<T>) => ReactNode
  /** Over the top of the road, standing still. */
  header?: ReactNode
  /** Over the foot of it. */
  footer?: ReactNode
  /** At the far end, past the last step. */
  end?: ReactNode
  /** Friends who show where they are, and the step each is on. */
  friends?: readonly RoadFriend[]
  /** The place level with the middle of the screen, as it changes. */
  onView: (bend: Bend<T>) => void
  /**
   * A window on to the road round you, for Home (RoadCard): it does not scroll,
   * draws only the places either side of yours, and names only your own step.
   * Whoever draws it makes it inert.
   */
  peek?: boolean
}) {
  const [scroller, setScroller] = useState<HTMLElement | null>(null)
  const box = useBox(scroller)
  const look = useMemo(
    // One label to make room for in a peek, so the text size does not stretch it.
    () => (box ? lookFor(peek ? { ...box, text: 1 } : box, bends.length) : null),
    [box, bends.length, peek],
  )
  const places = useMemo(
    () => (look ? bends.flatMap((b, i) => placesOn(look, i, b.steps.length)) : []),
    [look, bends],
  )
  const still = useReducedMotion()
  const avatar = useProfile((s) => s.avatar)

  const here = Math.min(walk.at, places.length - 1)
  const [hereX, hereY] = look && places.length ? roadAt(look, places[here]) : [0, 0]
  // Home puts you in the middle of what the bars leave, a little low, so there
  // is more road ahead on the screen than behind. The bars grow with the text.
  const over = useRef<HTMLDivElement>(null)
  const under = useRef<HTMLDivElement>(null)
  const homeTop = useCallback(() => {
    if (!box) return 0
    const head = over.current?.offsetHeight ?? 0
    const foot = under.current?.offsetHeight ?? 0
    return Math.max(0, hereY - head - (box.height - head - foot) * (peek ? 0.66 : 0.54))
  }, [box, hereY, peek])

  // Which way home is, once it is off the screen.
  const [away, setAway] = useState<'up' | 'down' | null>(null)
  const seen = useRef(-1)
  const onScroll = () => {
    if (!scroller || !look || !box) return
    const gap = scroller.scrollTop - homeTop()
    setAway(Math.abs(gap) < box.height * 0.42 ? null : gap > 0 ? 'up' : 'down')
    const bend = bendAt(look, scroller.scrollTop + box.height * 0.5)
    if (bend === seen.current) return
    seen.current = bend
    onView(bends[bend])
  }

  // Opens where you are; after that, follows your piece as it walks. A change
  // of width puts you back with it, because everything has moved.
  const opened = useRef<Look | null>(null)
  useLayoutEffect(() => {
    if (!scroller || !look) return
    const walking = opened.current === look
    opened.current = look
    scroller.scrollTo({ top: homeTop(), behavior: walking && !still ? 'smooth' : 'instant' })
  }, [scroller, look, homeTop, still])

  const goHome = () => {
    sound.play('tap')
    scroller?.scrollTo({ top: homeTop(), behavior: still ? 'instant' : 'smooth' })
  }

  const hereBend = places.length ? Math.min(bends.length - 1, Math.floor(places[here])) : 0
  const shown = (i: number) => !peek || Math.abs(i - hereBend) <= 1
  const firsts = bends.map((_, i) => bends.slice(0, i).reduce((n, b) => n + b.steps.length, 0))
  // While your piece is still walking, a step it has not reached is ahead of
  // you whatever the profile says. Once it stands still, a step done out of
  // order shows its tick.
  const stateOf = (n: number, done: boolean) => {
    if (n < walk.at) return 'done'
    if (n === walk.at) return 'here'
    return done && walk.at === standing ? 'done' : 'ahead'
  }

  return (
    <div className="absolute inset-0 overflow-hidden">
      <section
        ref={setScroller}
        onScroll={onScroll}
        // Scrolls by keyboard too, so it has to be somewhere Tab can land.
        // biome-ignore lint/a11y/noNoninteractiveTabindex: a scroll region needs focus for the arrow keys
        tabIndex={peek ? -1 : 0}
        aria-label={label}
        className={cn(
          'road-scroll absolute inset-0 outline-none',
          peek
            ? 'overflow-hidden'
            : 'overflow-x-hidden overflow-y-auto overscroll-contain focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-inset',
        )}
      >
        {look && (
          <div className="relative mx-auto" style={{ width: look.width, height: roadHeight(look) }}>
            <Ground look={look} bends={bends} />
            <div
              className="absolute inset-x-0 flex justify-center px-6"
              style={{ bottom: roadHeight(look) - look.top + look.bend * 0.12 + 44 }}
            >
              {end}
            </div>

            <svg
              aria-hidden
              width={look.width}
              height={roadHeight(look)}
              className="absolute inset-0 overflow-visible"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <Tarmac look={look} />
              {places.length > 0 && (
                <path
                  d={drawRoad(look, 0, Math.max(0.02, places[here]))}
                  stroke="var(--color-pip)"
                  strokeWidth="5"
                />
              )}
            </svg>

            {/* Back to front: the far end of the road first. */}
            {bends
              .map((bend, i) =>
                shown(i) ? (
                  <Scenery key={bend.id} look={look} bend={bend} index={i} ahead={i > hereBend} />
                ) : null,
              )
              .reverse()}

            <ol className="contents">
              {bends.map((bend, i) => {
                if (!shown(i)) return null
                const side = sideOf(i)
                return (
                  <li key={bend.id} className="contents">
                    {bend.title && !peek && (
                      <button
                        type="button"
                        onClick={() => {
                          sound.play('tap')
                          onPlace(bend)
                        }}
                        className="absolute flex -translate-x-1/2 flex-col items-center rounded-2xl px-2 pb-1 text-center outline-none focus-visible:ring-2 focus-visible:ring-foreground/60"
                        style={{
                          left: look.width / 2 - side * look.aside,
                          // Over the model as well as its name, so a tap on either opens it.
                          top: modelY(look, i) - 78 * look.art,
                          paddingTop: 156 * look.art,
                          width: look.wide ? 300 : look.width * 0.48,
                          textShadow: '0 1px 8px var(--background), 0 0 3px var(--background)',
                        }}
                      >
                        <span
                          className={cn(
                            'font-bold leading-tight tracking-tight',
                            look.wide ? 'text-xl' : 'text-[min(1rem,7vw)]',
                          )}
                        >
                          {bend.title}
                        </span>
                        {placeNote(bend)}
                      </button>
                    )}
                    <ol className="contents">
                      {bend.steps.map((step, j) => {
                        const n = firsts[i] + j
                        const [x, y] = roadAt(look, places[n])
                        // Done but not walked yet is still ahead of you.
                        const state = stateOf(n, step.done)
                        const big =
                          step.kind !== 'table' && step.kind !== 'drill' && step.kind !== 'tour'
                        const width = look.chip * (big ? 1.25 : 0.95)
                        return (
                          <li key={step.id} className="contents">
                            <button
                              type="button"
                              aria-label={`Step ${n + 1}, ${bend.title ?? bend.sub}: ${step.label}${state === 'done' ? ', done' : state === 'here' ? ', you are here' : ''}`}
                              aria-current={state === 'here' ? 'step' : undefined}
                              onClick={() => {
                                sound.play('tap')
                                onStep(bend, j)
                              }}
                              className="group absolute flex -translate-x-1/2 flex-col items-center outline-none"
                              style={{ left: x, top: y - (width * 58 * 0.45) / 80 }}
                            >
                              {walk.burst === n && (
                                <Burst
                                  accent={bend.accent}
                                  big={j === bend.steps.length - 1}
                                  width={width}
                                />
                              )}
                              <Stone
                                state={state}
                                accent={bend.accent}
                                kind={step.kind}
                                number={n + 1}
                                big={big}
                                width={width}
                              />
                              <span
                                className={cn(
                                  'mt-[-2px] w-max rounded-full px-2.5 py-0.5 text-center font-semibold leading-tight text-balance group-focus-visible:ring-2 group-focus-visible:ring-foreground/70',
                                  peek ? 'text-base' : 'text-xs',
                                  // Where the text is large, the card under it says it.
                                  peek && (state !== 'here' || (box?.text ?? 1) > 1.25) && 'hidden',
                                  state === 'here'
                                    ? 'bg-primary text-primary-foreground'
                                    : state === 'done'
                                      ? 'bg-background/75 text-foreground'
                                      : 'bg-background/75 text-muted-foreground',
                                )}
                                style={{ maxWidth: look.wide ? 220 : look.width * 0.4 }}
                              >
                                {step.label}
                              </span>
                            </button>
                          </li>
                        )
                      })}
                    </ol>
                  </li>
                )
              })}
            </ol>

            {places.length > 0 && <Friends look={look} places={places} friends={friends} />}

            {avatar && places.length > 0 && (
              <motion.div
                aria-hidden
                className="pointer-events-none absolute top-0 left-0"
                initial={false}
                animate={{ x: hereX, y: hereY - (look.wide ? 76 : 66) }}
                transition={
                  still
                    ? { duration: 0 }
                    : { type: 'spring', stiffness: 210, damping: 19, mass: 0.9 }
                }
              >
                <div className="road-bob flex -translate-x-1/2 flex-col items-center">
                  <PlayerAvatar
                    spec={avatar}
                    size={look.wide ? 58 : 48}
                    className="bg-background shadow-lg shadow-black/60 ring-4 ring-pip"
                  />
                  <span className="mt-[3px] border-x-[8px] border-t-[11px] border-x-transparent border-t-pip" />
                </div>
              </motion.div>
            )}
          </div>
        )}
      </section>

      {header && (
        <div
          ref={over}
          className="pointer-events-none absolute inset-x-0 top-0 bg-linear-to-b from-background from-75% to-transparent px-4 pt-2 pb-9 md:px-6 [&>*]:pointer-events-auto"
        >
          {header}
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col">
        {away && !peek && (
          <button
            type="button"
            onClick={goHome}
            className="pointer-events-auto mr-4 mb-1 flex min-h-11 items-center gap-2 self-end rounded-full border border-foreground/15 bg-popover px-4 text-sm font-semibold shadow-lg shadow-black/50 transition active:scale-95 last:mb-5 md:mr-6"
          >
            {away === 'up' ? <ArrowUp className="size-4" /> : <ArrowDown className="size-4" />}
            Back to you
          </button>
        )}
        {footer && (
          <div
            ref={under}
            className="@4xl:hidden bg-linear-to-t from-background from-70% to-transparent px-4 pt-8 pb-3 [&>*]:pointer-events-auto"
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  )
}

/** Most faces at one step before the rest become a number. */
const FACES = 3

/**
 * Friends, beside the chip they have got to: on the outside of the bend, where
 * there is never a model, so nobody covers a step or your own piece. A tap
 * opens their profile.
 */
function Friends({
  look,
  places,
  friends,
}: {
  look: Look
  places: readonly number[]
  friends: readonly RoadFriend[]
}) {
  const at = new Map<number, RoadFriend[]>()
  for (const friend of friends) {
    const step = Math.min(friend.step, places.length - 1)
    at.set(step, [...(at.get(step) ?? []), friend])
  }
  const size = look.wide ? 38 : 32
  return [...at].map(([step, here]) => {
    const t = places[step]
    const [x, y] = roadAt(look, t)
    const side = sideOf(Math.floor(t))
    const shown = here.slice(0, FACES)
    const edge = x + side * (look.chip * 0.54 + 2)
    return (
      <ul
        key={step}
        aria-label={`Friends at step ${step + 1}`}
        className={cn('absolute flex items-center', side === -1 && '-translate-x-full')}
        // Held on the page: the road swings close to the edge of a phone.
        style={{
          left: side === 1 ? Math.min(edge, look.width - size - 4) : Math.max(edge, size + 4),
          top: y - size * 0.72,
        }}
      >
        {shown.map((friend, i) => (
          <li
            key={friend.handle}
            className={cn('shrink-0', i > 0 && (look.wide ? '-ml-3' : 'absolute'))}
            // One above another on a phone, where there is no room to the side.
            style={look.wide || i === 0 ? undefined : { top: -i * size * 0.62 }}
          >
            <Link
              href={`/game/player?h=${encodeURIComponent(friend.handle)}`}
              onClick={() => sound.play('tap')}
              aria-label={`${friend.name}, step ${step + 1}`}
              title={friend.name}
              className="block rounded-full ring-2 ring-foreground/80 outline-none transition hover:scale-110 focus-visible:ring-4"
            >
              {friend.avatar ? (
                <PlayerAvatar spec={friend.avatar} size={size} className="bg-background" />
              ) : (
                <span
                  className="grid place-items-center rounded-full bg-popover text-sm font-semibold"
                  style={{ width: size, height: size }}
                >
                  {friend.name.slice(0, 1)}
                </span>
              )}
            </Link>
          </li>
        ))}
        {here.length > FACES && (
          <li className="ml-1 rounded-full bg-popover px-1.5 text-xs font-semibold tabular-nums">
            +{here.length - FACES}
          </li>
        )}
      </ul>
    )
  })
}

/** The height a bend's model stands at. */
const modelY = (look: Look, index: number) => look.top + (look.bends - index - 0.56) * look.bend

/** A faint tiled floor, and each place's colour lying on it. */
function Ground({ look, bends }: { look: Look; bends: readonly Bend[] }) {
  return (
    <svg
      aria-hidden
      width={look.width}
      height={roadHeight(look)}
      className="absolute inset-0 overflow-visible"
    >
      <defs>
        <pattern id="road-tiles" width="150" height="86.6" patternUnits="userSpaceOnUse">
          <path
            d="M75 0 L150 43.300 L75 86.600 L0 43.300 Z"
            fill="var(--foreground)"
            fillOpacity="0.02"
          />
        </pattern>
        {bends.map((bend) => (
          <radialGradient key={bend.id} id={`road-${bend.id}`}>
            <stop offset="0" stopColor={bend.accent} stopOpacity="0.26" />
            <stop offset="1" stopColor={bend.accent} stopOpacity="0" />
          </radialGradient>
        ))}
      </defs>
      <rect x={-800} width={look.width + 1600} height={roadHeight(look)} fill="url(#road-tiles)" />
      {bends.map((bend, i) => (
        <ellipse
          key={bend.id}
          cx={look.width / 2 - sideOf(i) * look.aside}
          cy={modelY(look, i)}
          rx={look.wide ? 520 : 330}
          ry={look.wide ? 330 : 270}
          fill={`url(#road-${bend.id})`}
        />
      ))}
    </svg>
  )
}

/** The road: its drop, its kerb, its surface and the line down the middle. */
function Tarmac({ look }: { look: Look }) {
  const d = drawRoad(look, -0.3, look.bends + 0.12)
  return (
    <>
      <path
        d={d}
        stroke="var(--color-table-shade)"
        strokeWidth={look.road + 4}
        transform="translate(0 11)"
      />
      <path
        d={d}
        stroke="color-mix(in srgb, var(--color-table-rail-edge) 70%, var(--color-chip-slate))"
        strokeWidth={look.road + 2}
      />
      <path d={d} stroke="var(--color-table-cloth)" strokeWidth={look.road - 3} />
      <path d={d} stroke="var(--color-chip-slate)" strokeWidth="2.5" strokeDasharray="10 12" />
    </>
  )
}

/** A bend's model and the small things round it. Fewer on a phone. */
function Scenery({
  look,
  bend,
  index,
  ahead,
}: {
  look: Look
  bend: Bend
  index: number
  ahead: boolean
}) {
  const side = sideOf(index)
  const middle = look.width / 2
  const x = middle - side * look.aside
  const y = modelY(look, index)
  const foot = look.top + (look.bends - index) * look.bend
  const [near, far] = bend.props
  return (
    <>
      <Model
        name={near}
        x={middle + side * (look.wide ? look.width * 0.33 : look.width * 0.37)}
        y={foot - 10}
        size={look.wide ? 1.25 : 0.85}
        ahead={ahead}
      />
      {look.wide && (
        <Model
          name={far}
          x={middle + side * look.width * 0.44}
          y={y + 30}
          size={1.25}
          ahead={ahead}
        />
      )}
      <Model
        name={bend.art}
        x={x}
        y={y}
        // A small thing standing in for a place is drawn up to fill the bend.
        size={bend.title ? look.art : look.art * 1.75}
        ahead={ahead}
      />
      {look.wide && bend.title && (
        <Model name={far} x={x - side * look.width * 0.19} y={y + 170} size={1} ahead={ahead} />
      )}
    </>
  )
}
