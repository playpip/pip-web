// The mark after a name (config/flairs). A free flair is its emoji; the rest
// are drawn here, on a 24-unit square, so a bought or earned one never looks
// like a free one. Fixed colours rather than theme tokens, for the reason a
// card back's are: the picture is the item, and it does not change with the
// screen it is on.

import { flairById } from '@/config/flairs'
import { cn } from '@/lib/utils'

const GOLD = '#E9B949'
const GOLD_DEEP = '#B7791F'
const GOLD_LIGHT = '#FBE7A1'

/** The drawings, by flair id. Each fills a 24×24 box. */
const ART: Record<string, React.ReactNode> = {
  'flair-spade': (
    <>
      <path
        d="M12 2C8 6.5 3.5 9.2 3.5 13.4c0 2.7 2 4.6 4.4 4.6 1.3 0 2.4-.5 3.2-1.4L10 21.5h4l-1.1-4.9c.8.9 1.9 1.4 3.2 1.4 2.4 0 4.4-1.9 4.4-4.6C20.500 9.200 16 6.500 12 2z"
        fill={GOLD}
      />
      <path
        d="M12 2c-1.500 1.700-3 3.100-4.300 4.400C9.300 5.700 10.700 4.200 12 2z"
        fill={GOLD_LIGHT}
      />
      <path
        d="M12 2c4 4.500 8.500 7.200 8.500 11.400 0 2.700-2 4.600-4.400 4.600-1.300 0-2.400-.500-3.200-1.400L14 21.500h-2V2z"
        fill={GOLD_DEEP}
        opacity=".45"
      />
    </>
  ),
  'flair-cherries': (
    <>
      <path
        d="M15.500 2.500c-4 1.500-6.500 5-7.500 9.500M15.500 2.500c.500 3.500.800 6.500 1 9.500"
        fill="none"
        stroke="#5B8C3A"
        strokeWidth="1.600"
        strokeLinecap="round"
      />
      <path d="M15.500 2.500c2.200-.300 4 .500 5 2-2 .800-3.800.300-5-2z" fill="#6FAE46" />
      <circle cx="7.500" cy="16.500" r="5" fill="#D8334A" />
      <circle cx="17" cy="16" r="4.500" fill="#B81F3A" />
      <circle cx="5.900" cy="14.800" r="1.300" fill="#FFB3BF" />
      <circle cx="15.600" cy="14.500" r="1.100" fill="#F28C9D" />
    </>
  ),
  'flair-bolt': (
    <>
      <path d="M14 1.500 4.500 13.500h6L9 22.500l10.500-13h-6.300L14 1.500z" fill="#FFD23F" />
      <path
        d="M14 1.500 12.800 9.500h6.700L9 22.500l2.200-9h-1.700L14 1.500z"
        fill="#F59E0B"
        opacity=".55"
      />
    </>
  ),
  'flair-horseshoe': (
    <>
      <path
        d="M5 3.500v8.200a7 7 0 0 0 14 0V3.500h-4v8.200a3 3 0 0 1-6 0V3.500H5z"
        fill="#B8C4D0"
      />
      <path
        d="M15 3.500h4v8.200a7 7 0 0 1-7 7v-4a3 3 0 0 0 3-3V3.500z"
        fill="#7C8A99"
        opacity=".7"
      />
      <rect x="4" y="2.500" width="6" height="2.600" rx=".8" fill="#5E6B78" />
      <rect x="14" y="2.500" width="6" height="2.600" rx=".8" fill="#5E6B78" />
      {[
        [7, 8],
        [7, 12],
        [17, 8],
        [17, 12],
        [12, 16.7],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r=".9" fill="#3D4852" />
      ))}
    </>
  ),
  'flair-bullseye': (
    <>
      <circle cx="12" cy="12" r="10" fill="#E5484D" />
      <circle cx="12" cy="12" r="7" fill="#F4EDE1" />
      <circle cx="12" cy="12" r="4.200" fill="#E5484D" />
      <circle cx="12" cy="12" r="1.600" fill="#F4EDE1" />
      <path d="M12 12 21 3" stroke="#2B2B33" strokeWidth="1.500" strokeLinecap="round" />
      <path d="m18.500 2.500 3 3-2.200.500-.800-2.300z" fill="#FFD23F" />
    </>
  ),
  'flair-chips': (
    <>
      {[
        [17.5, '#3B82C4', '#1F5C94'],
        [12.5, '#E5484D', '#A32A2E'],
        [7.5, '#4FB477', '#2E7D4F'],
      ].map(([y, top, side]) => (
        <g key={y as number}>
          <path d={`M3 ${y}v3c0 1.900 4 3.400 9 3.400s9-1.500 9-3.400v-3z`} fill={side as string} />
          <ellipse cx="12" cy={y as number} rx="9" ry="3.400" fill={top as string} />
          <ellipse
            cx="12"
            cy={y as number}
            rx="5.500"
            ry="1.900"
            fill="none"
            stroke="#F4EDE1"
            strokeWidth=".9"
            strokeDasharray="2 1.600"
          />
        </g>
      ))}
    </>
  ),
  'flair-rocket': (
    <>
      <path
        d="M9 17.500c-1.500 1-2.300 2.800-2.300 4.700 1.900 0 3.600-.9 4.600-2.400z"
        fill="#FF8A3D"
      />
      <path
        d="M15 17.500c1.500 1 2.300 2.800 2.300 4.700-1.900 0-3.600-.9-4.600-2.400z"
        fill="#FF8A3D"
      />
      <path
        d="M12 1.500c4.500 3 6 8 5 13.500l-2 2.500H9l-2-2.500C6 9.500 7.500 4.500 12 1.500z"
        fill="#E8EDF2"
      />
      <path d="M12 1.500c4.500 3 6 8 5 13.500l-2 2.500h-3V1.500z" fill="#B8C4D0" />
      <path
        d="M12 1.500c1.700 1.100 2.900 2.500 3.800 4H8.200c.9-1.500 2.100-2.900 3.800-4z"
        fill="#E5484D"
      />
      <circle cx="12" cy="9.500" r="2.300" fill="#3B82C4" />
      <circle cx="12" cy="9.500" r="2.300" fill="none" stroke="#5E6B78" strokeWidth=".8" />
      <path d="M7 13 3.500 17.500 7.500 17zM17 13l3.500 4.500-4-.500z" fill="#E5484D" />
      <path d="M10 17.500h4l-2 5z" fill="#FFD23F" />
    </>
  ),
  'flair-star': (
    <>
      <path
        d="m12 1.800 3.100 6.500 7.100.900-5.200 4.900 1.400 7-6.400-3.500-6.400 3.500 1.400-7L1.800 9.200l7.100-.900z"
        fill={GOLD}
      />
      <path
        d="m12 1.800 3.100 6.500 7.100.900-5.200 4.900 1.400 7L12 17.600z"
        fill={GOLD_DEEP}
        opacity=".5"
      />
      <path d="m12 5.500 1.300 2.900-2.600 0z" fill={GOLD_LIGHT} />
    </>
  ),
  'flair-gem': (
    <>
      <path d="M6.500 3h11L22 9 12 21.500 2 9z" fill="#5CC8E8" />
      <path d="M6.500 3 2 9h6zM17.500 3 22 9h-6z" fill="#8EDDF2" />
      <path d="M6.500 3h11L16 9H8z" fill="#C5F0FA" />
      <path d="M2 9h6l4 12.500zM22 9h-6l-4 12.500z" fill="#2E9CC4" />
      <path d="M8 9h8l-4 12.500z" fill="#44B4D9" />
    </>
  ),
  'flair-trophy': (
    <>
      <path
        d="M6 5H2.500c0 4 1.500 6.500 4.500 7M18 5h3.500c0 4-1.500 6.500-4.500 7"
        fill="none"
        stroke={GOLD_DEEP}
        strokeWidth="1.700"
        strokeLinecap="round"
      />
      <path d="M6 2.500h12v6.500a6 6 0 0 1-12 0z" fill={GOLD} />
      <path d="M12 2.500h6v6.500a6 6 0 0 1-6 6z" fill={GOLD_DEEP} opacity=".45" />
      <rect x="10.700" y="14.500" width="2.600" height="3.500" fill={GOLD_DEEP} />
      <rect x="7" y="18" width="10" height="3.500" rx="1" fill="#6B4A2B" />
      <path
        d="M8 4.500c0 2.500.500 4.500 1.500 5.500"
        fill="none"
        stroke={GOLD_LIGHT}
        strokeWidth="1.100"
        strokeLinecap="round"
      />
    </>
  ),
  'flair-crown': (
    <>
      <path d="M2.500 7.500 6.500 16h11l4-8.500-5 3.500L12 4l-4.500 7z" fill={GOLD} />
      <path d="M12 4v12h5.500l4-8.500-5 3.500z" fill={GOLD_DEEP} opacity=".45" />
      <rect x="6" y="16.500" width="12" height="3.500" rx="1" fill={GOLD_DEEP} />
      <circle cx="2.500" cy="7" r="1.500" fill={GOLD_LIGHT} />
      <circle cx="21.500" cy="7" r="1.500" fill={GOLD_LIGHT} />
      <circle cx="12" cy="3.500" r="1.700" fill={GOLD_LIGHT} />
      <circle cx="12" cy="18.250" r="1.100" fill="#E5484D" />
      <circle cx="8.300" cy="18.250" r=".9" fill="#5CC8E8" />
      <circle cx="15.700" cy="18.250" r=".9" fill="#5CC8E8" />
    </>
  ),
  'flair-ingot': (
    <>
      <path d="M6.500 8h11l4.500 10.500H2z" fill={GOLD} />
      <path d="M6.500 8h11l-1.700-3H8.200z" fill={GOLD_LIGHT} />
      <path d="M17.500 8 22 18.500h-6L14 8z" fill={GOLD_DEEP} opacity=".55" />
      <path d="M7.800 10.500h8.400l2 5.500H5.800z" fill="none" stroke={GOLD_DEEP} strokeWidth="1" />
      <path
        d="m19.500 1.500.700 1.800 1.800.700-1.800.700-.700 1.800-.700-1.800L17 4l1.800-.700z"
        fill="#FFFFFF"
      />
    </>
  ),
  'flair-egg': (
    <>
      <path
        d="M11 2.500c3.500-.8 5.500 1.500 7 3.500s4 3 3.800 6.500-2.800 4-4.300 6-4 3.500-7 2.800-3.500-2.300-5.500-4S1.800 13.500 2.500 10 5 7 6.500 5.200 8.700 3 11 2.500z"
        fill="#F7F3EA"
      />
      <path
        d="M21.800 12.500c-.2 3.500-2.800 4-4.300 6s-4 3.500-7 2.800-3.500-2.300-5.500-4c-1.200-1-2.200-2-2.500-3.500 2 2.500 4.500 4.700 8.500 5.200 5 .5 8.500-3 10.800-6.500z"
        fill="#D5CCBB"
      />
      <circle cx="12" cy="11.500" r="4.900" fill="#F5A524" />
      <circle cx="11.700" cy="11" r="4.100" fill="#FFC93C" />
      <ellipse
        cx="10"
        cy="9.300"
        rx="1.400"
        ry="1"
        fill="#FFF0B8"
        transform="rotate(-30 10 9.300)"
      />
    </>
  ),
  'flair-cactus': (
    <>
      <path
        d="M4.800 7.500v2.300a3 3 0 0 0 3 3H12M19.200 5.500v2.800a3 3 0 0 1-3 3H12"
        fill="none"
        stroke="#4E9E5B"
        strokeWidth="3.400"
        strokeLinecap="round"
      />
      <rect x="8.800" y="1.500" width="6.400" height="16" rx="3.200" fill="#5FB36C" />
      <path d="M12 1.500a3.200 3.200 0 0 1 3.200 3.200V17H12z" fill="#3F8A4D" opacity=".6" />
      <path
        d="M10.800 5v1.500M10.800 9v1.500M13.300 7v1.500M13.300 11.500V13"
        stroke="#DDF2D5"
        strokeWidth=".9"
        strokeLinecap="round"
      />
      <path d="M6.500 17.500h11l-1.300 5H7.800z" fill="#C8693F" />
      <rect x="5.800" y="15.800" width="12.400" height="2.700" rx=".8" fill="#E08A5B" />
    </>
  ),
  'flair-bee': (
    <>
      <ellipse cx="9" cy="6.500" rx="3" ry="5" fill="#CFE6F5" transform="rotate(-25 9 6.500)" />
      <ellipse
        cx="14.500"
        cy="6.500"
        rx="2.800"
        ry="4.800"
        fill="#A9CDE4"
        transform="rotate(15 14.500 6.500)"
      />
      <path d="M1 14.500 4.500 12.500v4z" fill="#8A7A66" />
      <rect x="3" y="9" width="18.500" height="11" rx="5.500" fill="#FFC93C" />
      <path d="M7.200 9.100h3v10.800h-3zM12.700 9h3v11h-3z" fill="#4A3526" />
      <path
        d="M3.500 16.500c1 2 2.800 3.500 5 3.500H16c2.500 0 4.500-1.500 5.200-3.500z"
        fill="#B7791F"
        opacity=".4"
      />
      <circle cx="18.600" cy="13.500" r="1.200" fill="#2B2B33" />
      <path
        d="M18 9.200c.2-1.700 1-2.700 2.500-3.200"
        fill="none"
        stroke="#8A7A66"
        strokeWidth="1.200"
        strokeLinecap="round"
      />
    </>
  ),
  'flair-ghost': (
    <>
      <path
        d="M12 1.800c-4.800 0-8 3.500-8 8.200v12l2.700-2.200L9.300 22l2.700-2.200 2.700 2.200 2.600-2.200L20 22V10c0-4.700-3.200-8.200-8-8.200z"
        fill="#E6E9F5"
      />
      <path
        d="M14 2c3.700.8 6 4 6 8v12l-2.700-2.200-2.600 2.200-1-.8c2.300-5 3-13 .3-19.200z"
        fill="#9AA3C7"
        opacity=".6"
      />
      <ellipse cx="9" cy="10" rx="1.500" ry="2.100" fill="#2B2B3F" />
      <ellipse cx="14.800" cy="10" rx="1.500" ry="2.100" fill="#2B2B3F" />
    </>
  ),
  'flair-cat': (
    <>
      <path d="M3 2.500 10 6.500l-6 7zM21 2.500 14 6.500l6 7z" fill="#6E7691" />
      <path d="M4.800 5.500 8 7.500l-3 3zM19.200 5.500 16 7.500l3 3z" fill="#D99AA5" />
      <ellipse cx="12" cy="13.500" rx="9.500" ry="8" fill="#6E7691" />
      <path
        d="M12 5.500c5.200 0 9.500 3.600 9.500 8s-4.300 8-9.500 8z"
        fill="#4D546D"
        opacity=".5"
      />
      <ellipse cx="8" cy="13" rx="2.300" ry="2" fill="#FFD23F" />
      <ellipse cx="16" cy="13" rx="2.300" ry="2" fill="#FFD23F" />
      <path
        d="M5.500 12.700c1-1.700 4-1.700 5 0zM13.500 12.700c1-1.700 4-1.700 5 0z"
        fill="#4D546D"
      />
      <ellipse cx="8" cy="13.500" rx=".7" ry="1.400" fill="#22222B" />
      <ellipse cx="16" cy="13.500" rx=".7" ry="1.400" fill="#22222B" />
      <path d="M10.700 16.500h2.600L12 18z" fill="#F0B3BD" />
    </>
  ),
  'flair-fox': (
    <>
      <path d="M2.500 2 10 7l-7 6.500zM21.500 2 14 7l7 6.500z" fill="#D9622B" />
      <path d="M4.300 5 7.500 7.500l-3 3zM19.700 5 16.500 7.500l3 3z" fill="#4A2A20" />
      <path
        d="M12 5.500c4.500 0 8 2 9.500 7L12 22 2.500 12.500c1.500-5 5-7 9.500-7z"
        fill="#F07F3C"
      />
      <path
        d="M2.500 12.500c3.500-.5 7 1.500 9.500 9.500zM21.500 12.500c-3.500-.5-7 1.500-9.500 9.500z"
        fill="#F8EFE2"
      />
      <path
        d="m6.800 11.300 3 1.500M17.200 11.300l-3 1.500"
        stroke="#2B2B33"
        strokeWidth="1.700"
        strokeLinecap="round"
      />
      <ellipse cx="12" cy="20.300" rx="1.900" ry="1.600" fill="#2B2B33" />
    </>
  ),
  'flair-owl': (
    <>
      <path
        d="M4 2.500 9.500 5h5L20 2.500c.8 3 .8 5.500.5 8V14a8.500 8.500 0 0 1-17 0v-3.500c-.3-2.500-.3-5 .5-8z"
        fill="#9A6B43"
      />
      <path
        d="M3.500 11.500C6.500 13 7.500 17 7 21a8.500 8.500 0 0 1-3.500-7zM20.500 11.500c-3 1.500-4 5.500-3.500 9.500a8.500 8.500 0 0 0 3.500-7z"
        fill="#6F4828"
      />
      <path
        d="M12 13c3 0 4.500 2.500 4 7.500-2.500 1.700-5.500 1.700-8 0-.5-5 1-7.500 4-7.500z"
        fill="#E3C79E"
      />
      <circle cx="7.900" cy="9.500" r="4" fill="#F8EFE2" />
      <circle cx="16.100" cy="9.500" r="4" fill="#F8EFE2" />
      <circle cx="8.300" cy="9.500" r="2.400" fill="#F5A524" />
      <circle cx="15.700" cy="9.500" r="2.400" fill="#F5A524" />
      <circle cx="8.300" cy="9.500" r="1.300" fill="#22222B" />
      <circle cx="15.700" cy="9.500" r="1.300" fill="#22222B" />
      <path d="M10.600 11.500h2.800L12 15z" fill="#F5A524" />
    </>
  ),
  'flair-penguin': (
    <>
      <path
        d="M5.500 10.500 2 16.500c1.500.5 3 0 4-1zM18.500 10.500l3.500 6c-1.500.5-3 0-4-1z"
        fill="#3F5378"
      />
      <path
        d="M12 1.500c4.500 0 7 3.500 7 9.500 0 6.500-2.500 10.500-7 10.500S5 17.500 5 11c0-6 2.500-9.500 7-9.500z"
        fill="#55709E"
      />
      <path
        d="M12 9c-1-2.500-5-2-5 1.500 0 1 .3 1.700.3 3 0 4.500 1.700 7 4.700 7s4.700-2.500 4.700-7c0-1.300.3-2 .3-3C17 7 13 6.500 12 9z"
        fill="#F4F1EA"
      />
      <circle cx="9.300" cy="9.300" r="1.100" fill="#22222B" />
      <circle cx="14.700" cy="9.300" r="1.100" fill="#22222B" />
      <path d="M10.300 10.300h3.400L12 12.800z" fill="#F5A524" />
      <path d="m12 15-3.200-1.600v3.200zM12 15l3.200-1.600v3.200z" fill="#D8334A" />
      <ellipse cx="8.800" cy="21.500" rx="2.600" ry="1.200" fill="#F5A524" />
      <ellipse cx="15.200" cy="21.500" rx="2.600" ry="1.200" fill="#F5A524" />
    </>
  ),
  'flair-octopus': (
    <>
      <path
        d="M7 13c0 3-1 4.500-4.500 4.500M9 14c0 4-1 6.500-4 7M11 14.500c0 3.500-.2 5.500-1.500 7.500M13 14.500c0 3.500.2 5.500 1.500 7.500M15 14c0 4 1 6.500 4 7M17 13c0 3 1 4.500 4.500 4.500"
        fill="none"
        stroke="#9C5BB5"
        strokeWidth="2.100"
        strokeLinecap="round"
      />
      <path
        d="M12 1.500c4.800 0 8 3.300 8 7.500 0 3.500-2 6.500-4 6.500H8C6 15.500 4 12.500 4 9c0-4.200 3.200-7.500 8-7.500z"
        fill="#B974D1"
      />
      <path
        d="M13 1.500c4.300.4 7 3.500 7 7.500 0 3.500-2 6.500-4 6.500h-3c3.500-4 3.500-10 0-14z"
        fill="#7E4496"
        opacity=".5"
      />
      <circle cx="9" cy="10" r="1.900" fill="#F8EFE2" />
      <circle cx="15" cy="10" r="1.900" fill="#F8EFE2" />
      <rect x="7.300" y="9.400" width="3.400" height="1.300" rx=".6" fill="#22222B" />
      <rect x="13.300" y="9.400" width="3.400" height="1.300" rx=".6" fill="#22222B" />
      <ellipse
        cx="8.500"
        cy="4.800"
        rx="1.600"
        ry="1"
        fill="#E0B3EE"
        transform="rotate(-30 8.500 4.800)"
      />
    </>
  ),
  'flair-ember': (
    <>
      <path
        d="M12 1.500c1 4 5.500 6 5.500 11.500a5.500 5.500 0 0 1-11 0c0-2.200 1-3.800 2.200-5 .2 1.500.8 2.500 1.800 3 0-3.500.5-6.500 1.500-9.500z"
        fill="#FF8A3D"
      />
      <path
        d="M12 9.500c.6 2 2.800 3 2.800 5.700a2.800 2.800 0 0 1-5.600 0c0-1.700 1.200-2.700 2-3.500.2-.7.500-1.400.8-2.200z"
        fill="#FFD23F"
      />
      <path
        d="M12 14c.3.800 1.100 1.200 1.100 2.200a1.100 1.100 0 0 1-2.200 0c0-.9.700-1.400 1.100-2.200z"
        fill="#FFF3C4"
      />
      <rect x="6" y="20" width="12" height="2.200" rx="1.100" fill="#6B4A2B" />
    </>
  ),
  'flair-comet': (
    <>
      <path d="M2 2.500 15 11.500 11.500 15z" fill="#8FB8FF" opacity=".55" />
      <path d="M5.500 1.500 16.500 10 14 12.500z" fill="#C7DBFF" opacity=".8" />
      <path d="M1.500 6.500 12 13.500 10 16z" fill="#C7DBFF" opacity=".5" />
      <circle cx="16" cy="16" r="6" fill="#E8F0FF" />
      <circle cx="16" cy="16" r="6" fill="#5B8DEF" opacity=".35" />
      <circle cx="14" cy="14" r="2" fill="#FFFFFF" />
    </>
  ),
  'flair-pip': (
    <>
      <rect x="2" y="2" width="20" height="20" rx="6" fill="#7C8CF0" />
      <rect x="2" y="2" width="20" height="20" rx="6" fill="#4C58B8" opacity=".35" />
      <circle cx="8.500" cy="8.500" r="2.300" fill="#F4EDE1" />
      <circle cx="15.500" cy="15.500" r="2.300" fill="#F4EDE1" />
      <path
        d="M4 8a6 6 0 0 1 6-5.500"
        fill="none"
        stroke="#C5CCFF"
        strokeWidth="1.100"
        strokeLinecap="round"
      />
    </>
  ),
  'flair-laurel': (
    <>
      {[-1, 1].map((d) => (
        <g key={d} transform={`translate(12 12) scale(${d} 1)`}>
          <path
            d="M-1.500 9.500C-7 8-9.500 3.500-8.500-3"
            fill="none"
            stroke="#3F7A4B"
            strokeWidth="1.300"
            strokeLinecap="round"
          />
          {[
            [-8.3, -3, -20],
            [-8.6, 0.5, -5],
            [-7.8, 3.8, 15],
            [-5.8, 6.6, 40],
            [-3, 8.6, 65],
          ].map(([x, y, r]) => (
            <ellipse
              key={`${x}`}
              cx={x}
              cy={y}
              rx="1.500"
              ry="3"
              fill="#5FAE6C"
              transform={`rotate(${r} ${x} ${y})`}
            />
          ))}
        </g>
      ))}
      <path
        d="m12 6.500 1.300 2.700 3 .400-2.200 2 .600 2.900-2.700-1.500-2.700 1.500.600-2.900-2.200-2 3-.400z"
        fill={GOLD}
      />
    </>
  ),
}

/**
 * A flair at `size` pixels. Renders nothing for no flair, or an id Pip no
 * longer has, so a caller can put it after any name unconditionally.
 */
export function Flair({
  id,
  size = 16,
  className,
}: {
  id: string | null | undefined
  size?: number
  className?: string
}) {
  const flair = flairById(id)
  if (!flair) return null
  if (flair.emoji) {
    return (
      <span
        role="img"
        aria-label={flair.name}
        title={flair.name}
        className={cn('inline-block shrink-0 leading-none select-none', className)}
        style={{ fontSize: size * 0.95, width: size, textAlign: 'center' }}
      >
        {flair.emoji}
      </span>
    )
  }
  return (
    <svg
      role="img"
      aria-label={flair.name}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={cn('inline-block shrink-0', className)}
    >
      <title>{flair.name}</title>
      {ART[flair.id]}
    </svg>
  )
}

/** Every drawn flair has a drawing: for the test that keeps the two in step. */
export const DRAWN_FLAIRS: readonly string[] = Object.keys(ART)
