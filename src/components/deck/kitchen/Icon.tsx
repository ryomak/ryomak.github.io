export type IconName =
  | 'prompt'
  | 'parent'
  | 'playbook'
  | 'skill'
  | 'agent'
  | 'check'
  | 'rule'
  | 'pr'

/** Small flat pictures for the boards; 48x48. */
export default function Icon({ name }: { name: IconName }) {
  return (
    <svg className='kit-icon' viewBox='0 0 48 48' aria-hidden='true'>
      {name === 'prompt' && (
        <>
          <rect x='3' y='8' width='42' height='33' rx='5' fill='#20302b' />
          <path
            d='M11 18L18 24L11 30M22 31H34'
            fill='none'
            stroke='#f4c44e'
            strokeWidth='4'
          />
        </>
      )}
      {name === 'parent' && (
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
      {name === 'agent' && (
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
      {name === 'playbook' && (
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
      {name === 'skill' && (
        <>
          <path d='M8 4H30L40 14V44H8Z' fill='#1d5a4b' />
          <path
            d='M20 20L14 27L20 34M28 20L34 27L28 34'
            fill='none'
            stroke='#fdfffc'
            strokeWidth='4'
          />
        </>
      )}
      {name === 'check' && (
        <>
          <circle cx='24' cy='24' r='20' fill='#23785f' />
          <path
            d='M14 25L21 32L34 17'
            fill='none'
            stroke='#fdfffc'
            strokeWidth='5'
          />
        </>
      )}
      {name === 'rule' && (
        <>
          <path d='M11 4H37V45L24 36L11 45Z' fill='#b5301e' />
          <path d='M18 14H30M18 23H30' stroke='#fdfffc' strokeWidth='4' />
        </>
      )}
      {name === 'pr' && (
        <>
          <path
            d='M13 14V34M35 34V24Q35 14 24 14'
            fill='none'
            stroke='#20302b'
            strokeWidth='5'
          />
          <circle cx='13' cy='10' r='6' fill='#d8402b' />
          <circle cx='13' cy='38' r='6' fill='#d8402b' />
          <circle cx='35' cy='38' r='6' fill='#23785f' />
        </>
      )}
    </svg>
  )
}
