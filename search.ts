// These fixtures contain the title and stack shown on the two US postings.
export interface Role {
  readonly id: string
  readonly title: string
  readonly skills: readonly string[]
}

export const roles: readonly Role[] = [
  {
    id: '/careers/remote-new-grad-software-engineer-us',
    title: 'New Grad Software Engineer',
    skills: ['TypeScript', 'React', 'Tailwind CSS', 'Node', 'Hono', 'Postgres'],
  },
  {
    id: '/careers/remote-new-grad-ai-engineer-us',
    title: 'New Grad AI Engineer',
    skills: ['TypeScript', 'Node', 'LLM APIs', 'Evals', 'Playwright', 'Postgres'],
  },
]

// Proposed change: expand the skill index once. Never rewrite the query or label.
export function skillTerms(label: string): string[] {
  const key = label.trim().toLowerCase()
  return key === 'postgres' ? [key, 'postgresql'] : [key]
}

// Illustrative prefix matcher for this local demo. Rezifi can keep its own matcher.
export function createSearch(items: readonly Role[], expand = skillTerms) {
  const index = items.map((role) => {
    const words = [role.title.toLowerCase(), ...role.skills.flatMap(expand)].flatMap((s) =>
      s.split(/\s+/)
    )
    return { role, words: [...new Set(words)] }
  })

  return (query: string) => {
    const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
    return index
      .filter(({ words }) =>
        tokens.every((token) => words.some((word) => word.startsWith(token)))
      )
      .map((hit) => hit.role)
  }
}
