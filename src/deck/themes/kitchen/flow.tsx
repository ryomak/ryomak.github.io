import Flow, { type FlowProps } from '../../parts/Flow'
import Icon, { type IconName } from './Icon'

/** A dish, tilted a little by the hurry, goes from hand to hand. */
export default function KitchenFlow(props: FlowProps) {
  return (
    <Flow
      {...props}
      nodeHeight={96}
      picture={node => <Icon name={node.icon as IconName} />}
      move={(dish, from, to) =>
        dish.animate(
          [
            {
              translate: `${from.x - to.x}px ${from.y - to.y}px`,
              rotate: '0deg',
            },
            { rotate: from.x < to.x ? '7deg' : '-7deg', offset: 0.45 },
            { translate: '0 0', rotate: '0deg' },
          ],
          { duration: 680, easing: 'cubic-bezier(.5,0,.2,1)' },
        )
      }
    />
  )
}
