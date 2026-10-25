// A party as everyone knows it, by its initials (PP, PSOE…), always; its full name after
// them, quieter, where there is room for it in harmony (fitPartyNames hides it where it
// would not fit; some places never show it, landing.css). No repeat when both are one
// (Vox, Sumar).
export function PartyName({ party }: { party: { name: string, shortName: string } }) {
  return (
    <span className="party-name">
      <span className="party-short">{party.shortName}</span>
      {party.name !== party.shortName && <span className="party-long">{party.name}</span>}
    </span>
  )
}

// Each name whose full form would overflow its line keeps only the initials (data-short).
export function fitPartyNames(root: ParentNode = document) {
  for (const name of root.querySelectorAll<HTMLElement>('.party-name')) {
    delete name.dataset.short
    if (name.scrollWidth > name.clientWidth + 0.5) name.dataset.short = ''
  }
}
