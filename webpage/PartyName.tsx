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
// All cleared, then all measured, then all marked: one layout for the lot, not one per name
// (the review alone has hundreds; read and write in turn, each read forced a new layout).
export function fitPartyNames(root: ParentNode = document) {
  const names = [...root.querySelectorAll<HTMLElement>('.party-name')]
  for (const name of names) delete name.dataset.short
  const over = names.map((name) => name.scrollWidth > name.clientWidth + 0.5)
  names.forEach((name, index) => { if (over[index]) name.dataset.short = '' })
}
