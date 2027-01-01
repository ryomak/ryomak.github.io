export type IconName =
  | 'slip'
  | 'chef'
  | 'recipe'
  | 'tool'
  | 'cook'
  | 'taste'
  | 'rule'
  | 'plate'
  | 'judge'

/** Small flat pictures for the boards; 48x48. */
export default function Icon({ name }: { name: IconName }) {
  return (
    <svg className='kit-icon' viewBox='0 0 48 48' aria-hidden='true'>
      {name === 'slip' && (
        <>
          <path d='M10 4H38V44L31 39L24 44L17 39L10 44Z' fill='#fdfffc' />
          <path
            d='M16 14H32M16 22H32M16 30H25'
            stroke='#5d6f68'
            strokeWidth='4'
          />
        </>
      )}
      {name === 'chef' && (
        <>
          <ellipse cx='24' cy='32' rx='15' ry='14' fill='#e2ab4f' />
          <path
            d='M12 20C4 18 5 8 13 8C15 1 27 0 29 6C39 3 44 13 36 19V24Q24 20 12 24Z'
            fill='#fdfffc'
          />
          <circle cx='19' cy='31' r='2.4' fill='#20302b' />
          <circle cx='29' cy='31' r='2.4' fill='#20302b' />
          <path d='M12 40Q24 46 36 40L34 46H14Z' fill='#d8402b' />
        </>
      )}
      {name === 'cook' && (
        <>
          <ellipse cx='24' cy='31' rx='14' ry='14' fill='#e2ab4f' />
          <path
            d='M10 25Q12 11 24 11Q36 11 38 25Q24 19 10 25Z'
            fill='#1d5a4b'
          />
          <circle cx='19' cy='31' r='2.4' fill='#20302b' />
          <circle cx='29' cy='31' r='2.4' fill='#20302b' />
        </>
      )}
      {name === 'recipe' && (
        <>
          <rect x='8' y='5' width='32' height='38' rx='4' fill='#d8402b' />
          <rect x='14' y='5' width='26' height='38' rx='3' fill='#fdfffc' />
          <path
            d='M20 15H34M20 23H34M20 31H29'
            stroke='#d8402b'
            strokeWidth='4'
          />
        </>
      )}
      {name === 'tool' && (
        <>
          <path d='M7 20H37Q36 36 27 38H17Q8 36 7 20Z' fill='#33453f' />
          <path
            d='M36 22L46 15'
            stroke='#33453f'
            strokeWidth='6'
            strokeLinecap='round'
          />
          <path d='M16 15V7M23 15V4M30 15V7' stroke='#f4c44e' strokeWidth='5' />
        </>
      )}
      {name === 'taste' && (
        <>
          <path
            d='M8 42L27 21'
            stroke='#8fa0a2'
            strokeWidth='6'
            strokeLinecap='round'
          />
          <ellipse
            cx='32'
            cy='15'
            rx='9'
            ry='13'
            fill='#8fa0a2'
            transform='rotate(42 32 15)'
          />
          <ellipse
            cx='32'
            cy='15'
            rx='5.5'
            ry='9'
            fill='#d8402b'
            transform='rotate(42 32 15)'
          />
        </>
      )}
      {name === 'rule' && (
        <>
          <path d='M12 9L24 2L36 9V46H12Z' fill='#e2ab4f' />
          <path
            d='M24 15V38M17 22H31M19 31H29'
            stroke='#20302b'
            strokeWidth='4'
          />
        </>
      )}
      {name === 'plate' && (
        <>
          <ellipse cx='24' cy='36' rx='22' ry='8' fill='#8fa0a2' />
          <path d='M7 33A17 20 0 0 1 41 33Z' fill='#c8d2d2' />
          <circle cx='24' cy='11' r='4' fill='#d8402b' />
        </>
      )}
      {name === 'judge' && (
        <>
          <rect x='9' y='7' width='30' height='37' rx='4' fill='#1d5a4b' />
          <rect x='14' y='13' width='20' height='26' fill='#fdfffc' />
          <rect x='17' y='3' width='14' height='8' rx='3' fill='#8fa0a2' />
          <path
            d='M18 26L23 31L31 20'
            fill='none'
            stroke='#d8402b'
            strokeWidth='4'
          />
        </>
      )}
    </svg>
  )
}
