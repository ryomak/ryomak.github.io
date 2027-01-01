type Hold = 'pan' | 'recipe' | 'spoon' | 'lamp'
interface Props {
  hold?: Hold
  className?: string
}

// fries above the pan: x, start angle, delay
const FRIES = [
  [318, 20, 0],
  [338, -32, 0.08],
  [356, 48, 0.03],
  [374, -8, 0.12],
  [392, 28, 0.05],
]

/** The head chef is a potato. What the free hand holds tells the chapter. */
export default function Chef({ hold = 'pan', className = '' }: Props) {
  return (
    <svg
      className={`kit-chef ${className}`}
      viewBox='0 0 460 420'
      aria-hidden='true'
    >
      <g className='kit-chef-body'>
        <path
          d='M92 330Q60 350 58 390'
          fill='none'
          stroke='#c98f3a'
          strokeWidth='26'
          strokeLinecap='round'
        />
        <path
          d='M160 128C228 118 276 168 282 246C290 340 254 412 168 414C84 416 44 350 54 262C62 184 96 138 160 128Z'
          fill='#e2ab4f'
        />
        <path
          d='M160 128C228 118 276 168 282 246C290 340 254 412 168 414C214 388 244 330 238 252C234 190 206 146 160 128Z'
          fill='#cf9540'
        />
        <g fill='#b87f31'>
          <ellipse cx='88' cy='246' rx='6' ry='4' />
          <ellipse cx='222' cy='204' rx='7' ry='4' />
          <ellipse cx='104' cy='376' rx='7' ry='4' />
          <ellipse cx='232' cy='352' rx='6' ry='4' />
        </g>
        <path
          d='M88 150C52 138 50 84 92 78C98 36 160 26 180 58C214 34 262 62 246 104C268 128 246 156 222 152L216 176Q156 158 96 182Z'
          fill='#fdfffc'
        />
        <path
          d='M94 150Q154 130 220 148L216 180Q156 160 97 186Z'
          fill='#dfe7e4'
        />
        <g className='kit-eyes' fill='#20302b'>
          <ellipse cx='130' cy='234' rx='9' ry='12' />
          <ellipse cx='194' cy='230' rx='9' ry='12' />
        </g>
        <ellipse cx='106' cy='264' rx='15' ry='9' fill='#e8825a' />
        <ellipse cx='220' cy='258' rx='15' ry='9' fill='#e8825a' />
        <path
          d='M146 262Q164 282 182 260'
          fill='none'
          stroke='#20302b'
          strokeWidth='7'
          strokeLinecap='round'
        />
        <path
          d='M62 304Q168 342 278 296L280 326Q170 372 62 334Z'
          fill='#d8402b'
        />
        <path d='M150 334L124 376L166 360L196 382L184 332Z' fill='#b5301e' />
      </g>

      {hold === 'pan' && (
        <g className='kit-pan'>
          <path
            d='M262 318L330 300'
            stroke='#20302b'
            strokeWidth='15'
            strokeLinecap='round'
          />
          <path
            d='M316 282H442Q438 328 396 330H352Q322 326 316 282Z'
            fill='#33453f'
          />
          <path d='M316 282H442V291H317Z' fill='#5b716a' />
          <circle cx='266' cy='318' r='21' fill='#e2ab4f' />
        </g>
      )}
      {hold === 'pan' &&
        FRIES.map(([x, angle, delay]) => (
          <g key={x} transform={`translate(${x} 268)`}>
            <g className='kit-fry' style={{ animationDelay: `${delay}s` }}>
              <rect
                x='-6'
                y='-24'
                width='12'
                height='46'
                rx='3'
                fill='#f4c44e'
                transform={`rotate(${angle})`}
              />
            </g>
          </g>
        ))}
      {hold === 'recipe' && (
        <g className='kit-sway'>
          <rect
            x='276'
            y='196'
            width='136'
            height='168'
            rx='8'
            fill='#fdfffc'
          />
          <rect x='276' y='196' width='136' height='34' rx='8' fill='#d8402b' />
          <g stroke='#9fb0aa' strokeWidth='7' strokeLinecap='round'>
            <path d='M326 254H390M326 284H376M326 314H390M326 344H364' />
          </g>
          <g fill='#1d5a4b'>
            <circle cx='302' cy='254' r='8' />
            <circle cx='302' cy='284' r='8' />
            <circle cx='302' cy='314' r='8' />
            <circle cx='302' cy='344' r='8' />
          </g>
          <circle cx='276' cy='322' r='21' fill='#e2ab4f' />
        </g>
      )}
      {hold === 'spoon' && (
        <g className='kit-sway'>
          <path
            d='M284 330L364 218'
            stroke='#8fa0a2'
            strokeWidth='12'
            strokeLinecap='round'
          />
          <ellipse
            cx='378'
            cy='198'
            rx='25'
            ry='35'
            fill='#c8d2d2'
            transform='rotate(35 378 198)'
          />
          <ellipse
            cx='380'
            cy='196'
            rx='16'
            ry='24'
            fill='#d8402b'
            transform='rotate(35 380 196)'
          />
          <circle cx='284' cy='328' r='21' fill='#e2ab4f' />
        </g>
      )}
      {hold === 'lamp' && (
        <g className='kit-sway'>
          <circle cx='338' cy='300' r='92' fill='#f4c44e' opacity='.22' />
          <path
            d='M312 250Q338 214 364 250'
            fill='none'
            stroke='#20302b'
            strokeWidth='8'
          />
          <rect x='304' y='250' width='68' height='14' rx='5' fill='#20302b' />
          <rect x='310' y='264' width='56' height='66' rx='8' fill='#ffe79a' />
          <rect x='304' y='330' width='68' height='14' rx='5' fill='#20302b' />
          <path d='M338 274Q354 298 338 322Q322 298 338 274Z' fill='#d8402b' />
          <circle cx='300' cy='250' r='20' fill='#e2ab4f' />
        </g>
      )}
    </svg>
  )
}
