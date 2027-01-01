import { useState } from 'react'

interface Rule {
  name: string
  ja: string
  text: string
}
interface Group {
  name: string
  rules: Rule[]
}

/** The 24 principles as wooden tags on the wall. Press one to read it. */
export default function Rules({ groups }: { groups: Group[] }) {
  const all = groups.flatMap(g => g.rules)
  const [name, setName] = useState('Prove It Works')
  const now = all.find(r => r.name === name) ?? all[0]
  return (
    <div className='kit-rules' data-interactive>
      {groups.map(g => (
        <div key={g.name} className='kit-rules-row'>
          <b>{g.name}</b>
          <div>
            {g.rules.map(r => (
              <button
                key={r.name}
                type='button'
                aria-pressed={r.name === now.name}
                onClick={() => setName(r.name)}
              >
                {r.ja}
              </button>
            ))}
          </div>
        </div>
      ))}
      <p key={now.name} aria-live='polite'>
        <b>{now.name}</b>
        <span>{now.text}</span>
      </p>
    </div>
  )
}
