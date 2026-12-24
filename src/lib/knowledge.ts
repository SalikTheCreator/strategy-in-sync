import type { KnowledgeBlock, KnowledgeBlockType, KnowledgePage, KnowledgeVersion, WorkspaceKind } from '../types'

export const TEAM_KNOWLEDGE_CATEGORIES = [
  'Scheduling',
  'Timekeeping',
  'Access & Permissions',
  'Playbooks',
  'Contacts & Escalations',
]

export const FAMILY_KNOWLEDGE_CATEGORIES = ['Playbooks', 'How-Tos', 'Contacts']

export const IMAGE_SIZE_LIMIT = 350_000

export function defaultKnowledgeCategories(workspace: WorkspaceKind): string[] {
  return workspace === 'family' ? FAMILY_KNOWLEDGE_CATEGORIES : TEAM_KNOWLEDGE_CATEGORIES
}

export function migrateKnowledgeCategory(category: string, workspace: WorkspaceKind): string {
  if (workspace === 'family') {
    if (category === 'Contacts & Escalations') return 'Contacts'
    return category || 'Playbooks'
  }
  if (category === 'How-Tos') return 'Timekeeping'
  if (category === 'Contacts') return 'Contacts & Escalations'
  return category || 'Playbooks'
}

export function newKnowledgeBlock(type: KnowledgeBlockType, text = ''): KnowledgeBlock {
  return {
    id: `kb-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    type,
    text,
    items: type === 'bullets' || type === 'steps' ? [''] : undefined,
  }
}

export function blocksToBody(blocks: KnowledgeBlock[]): string {
  return blocks
    .map((block) => {
      if (block.type === 'bullets' || block.type === 'steps') return (block.items ?? []).filter(Boolean).join('\n')
      if (block.type === 'image') return [block.caption, block.text].filter(Boolean).join(' ')
      return block.text
    })
    .filter(Boolean)
    .join('\n\n')
}

export function bodyToBlocks(title: string, body: string): KnowledgeBlock[] {
  const paragraphs = body
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
  return [
    { id: `kb-h1-${title.slice(0, 12)}`, type: 'h1', text: title },
    ...(paragraphs.length ? paragraphs : [body || '']).map((text, index) => ({
      id: `kb-p-${index}`,
      type: 'paragraph' as const,
      text,
    })),
  ]
}

export function normalizeBlocks(page: Pick<KnowledgePage, 'title' | 'body' | 'blocks'>): KnowledgeBlock[] {
  if (page.blocks?.length) {
    return page.blocks.map((block, index) => ({
      ...block,
      id: block.id || `kb-${index}`,
      items: block.type === 'bullets' || block.type === 'steps' ? block.items ?? [''] : block.items,
    }))
  }
  return bodyToBlocks(page.title, page.body)
}

export function tocFromBlocks(blocks: KnowledgeBlock[]): { id: string; level: 1 | 2 | 3; text: string }[] {
  return blocks
    .filter((block) => block.type === 'h1' || block.type === 'h2' || block.type === 'h3')
    .map((block) => ({
      id: block.id,
      level: block.type === 'h1' ? 1 : block.type === 'h2' ? 2 : 3,
      text: block.text || 'Untitled section',
    }))
}

export function pageHeadings(page: KnowledgePage): string[] {
  return normalizeBlocks(page)
    .filter((block) => block.type === 'h1' || block.type === 'h2' || block.type === 'h3')
    .map((block) => block.text)
}

export function pageSearchText(page: KnowledgePage): string {
  return [page.title, page.summary, page.category, page.body, ...(page.keywords ?? []), ...pageHeadings(page), blocksToBody(normalizeBlocks(page))]
    .join(' ')
    .toLowerCase()
}

function tokens(value: string): string[] {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((part) => part.length > 2)
}

export function rankKnowledgePages(
  pages: KnowledgePage[],
  title: string,
  details: string,
  category = '',
  keywords: string[] = [],
): KnowledgePage[] {
  const needle = new Set(tokens(`${title} ${details} ${category} ${keywords.join(' ')}`))
  if (!needle.size) return []
  return pages
    .map((page) => {
      const hay = new Set(tokens(`${page.title} ${page.summary} ${page.category} ${(page.keywords ?? []).join(' ')} ${pageHeadings(page).join(' ')}`))
      const overlap = [...needle].filter((token) => hay.has(token)).length
      const titleHit = title.trim().length >= 4 && page.title.toLowerCase().includes(title.trim().toLowerCase())
      return { page, score: overlap + (titleHit ? 2 : 0) }
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.page.title.localeCompare(b.page.title))
    .slice(0, 4)
    .map((entry) => entry.page)
}

export function suggestKnowledgePages(
  pages: KnowledgePage[],
  title: string,
  summary: string,
  keywords: string[] = [],
  ignoreId?: string,
): KnowledgePage[] {
  const needle = new Set(tokens(`${title} ${summary} ${keywords.join(' ')}`))
  if (needle.size < 1 || `${title} ${summary}`.trim().length < 4) return []
  return pages
    .filter((page) => page.id !== ignoreId)
    .map((page) => {
      const hay = new Set(tokens(`${page.title} ${page.summary} ${(page.keywords ?? []).join(' ')} ${pageHeadings(page).join(' ')}`))
      const overlap = [...needle].filter((token) => hay.has(token)).length
      const titleHit = page.title.toLowerCase().includes(title.trim().toLowerCase()) && title.trim().length >= 4
      return { page, score: overlap + (titleHit ? 2 : 0) }
    })
    .filter((entry) => entry.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((entry) => entry.page)
}

export function emptyKnowledgeDraft(category: string, title = '', summary = ''): {
  title: string
  summary: string
  body: string
  category: string
  keywords: string[]
  blocks: KnowledgeBlock[]
  note: string
} {
  const blocks = [newKnowledgeBlock('paragraph')]
  return {
    title,
    summary,
    body: blocksToBody(blocks),
    category,
    keywords: [],
    blocks,
    note: '',
  }
}

export function draftFromPage(page: KnowledgePage) {
  const blocks = normalizeBlocks(page)
  return {
    title: page.title,
    summary: page.summary,
    body: page.body || blocksToBody(blocks),
    category: page.category,
    keywords: page.keywords ?? [],
    blocks,
    note: '',
  }
}

export function knowledgeCategoryForHelp(category: string, family: boolean): string {
  if (family) return 'How-Tos'
  if (category === 'Timekeeping' || category === 'Geofencing') return 'Timekeeping'
  if (category === 'Admin') return 'Scheduling'
  return 'Playbooks'
}

export const STARTER_PARAGRAPH_PLACEHOLDER =
  'Start writing here, or click + H1 / Quick Templates above to add sections…'

export function starterKnowledgeBlocks(): KnowledgeBlock[] {
  return [newKnowledgeBlock('paragraph')]
}

export function knowledgeBlockLabel(type: KnowledgeBlock['type']): string {
  if (type === 'h1') return 'Heading 1'
  if (type === 'h2') return 'Heading 2'
  if (type === 'h3') return 'Heading 3'
  if (type === 'paragraph') return 'Paragraph'
  if (type === 'bullets') return 'Bullets'
  if (type === 'steps') return 'Steps'
  if (type === 'callout') return 'Tip Box'
  return 'Screenshot'
}

export const KNOWLEDGE_TEMPLATES = [
  {
    id: 'sop',
    label: 'How-To SOP',
    blocks: () => [
      newKnowledgeBlock('h1', 'Purpose'),
      newKnowledgeBlock('paragraph', 'Say what this guide helps someone finish, in one or two plain sentences.'),
      newKnowledgeBlock('h2', 'When to use this'),
      newKnowledgeBlock('paragraph', 'Describe the moment a teammate should open this page.'),
      newKnowledgeBlock('h2', 'Steps'),
      newKnowledgeBlock('steps', ''),
      newKnowledgeBlock('h2', 'Tips'),
      newKnowledgeBlock('callout', 'Add the one reminder that keeps people from making the usual mistake.'),
    ],
  },
  {
    id: 'runbook',
    label: 'Troubleshooting Runbook',
    blocks: () => [
      newKnowledgeBlock('h1', 'What went wrong'),
      newKnowledgeBlock('paragraph', 'Name the problem the way a teammate would describe it.'),
      newKnowledgeBlock('h2', 'Symptoms'),
      newKnowledgeBlock('bullets', ''),
      newKnowledgeBlock('h2', 'Checks'),
      newKnowledgeBlock('steps', ''),
      newKnowledgeBlock('h3', 'If it still fails'),
      newKnowledgeBlock('callout', 'Say who to ask and what note to leave before you escalate.'),
    ],
  },
  {
    id: 'onboarding',
    label: 'New-Hire Onboarding Guide',
    blocks: () => [
      newKnowledgeBlock('h1', 'Welcome'),
      newKnowledgeBlock('paragraph', 'Tell a new teammate what this guide covers and who it is for.'),
      newKnowledgeBlock('h2', 'First day'),
      newKnowledgeBlock('steps', ''),
      newKnowledgeBlock('h2', 'Who to ask'),
      newKnowledgeBlock('bullets', ''),
      newKnowledgeBlock('h2', 'First week'),
      newKnowledgeBlock('h3', 'Day 2'),
      newKnowledgeBlock('paragraph', 'List the second-day tasks.'),
      newKnowledgeBlock('h3', 'Day 3'),
      newKnowledgeBlock('paragraph', 'List the third-day tasks.'),
    ],
  },
] as const

export type DiffToken = { kind: 'same' | 'add' | 'remove'; text: string }

export type KnowledgeDiffRow =
  | { kind: 'added'; block: KnowledgeBlock }
  | { kind: 'removed'; block: KnowledgeBlock }
  | { kind: 'modified'; before: KnowledgeBlock; after: KnowledgeBlock; tokens: DiffToken[] }
  | { kind: 'same'; block: KnowledgeBlock }

export function blockPlainText(block: KnowledgeBlock): string {
  if (block.type === 'bullets' || block.type === 'steps') return (block.items ?? []).filter(Boolean).join('\n')
  if (block.type === 'image') return [block.caption, block.src ? 'Screenshot' : '', block.text].filter(Boolean).join(' · ')
  return block.text
}

function tokenizeDiff(value: string): string[] {
  return value.split(/(\s+)/).filter((part) => part.length > 0)
}

export function wordDiff(before: string, after: string): DiffToken[] {
  const left = tokenizeDiff(before)
  const right = tokenizeDiff(after)
  const rows = left.length + 1
  const cols = right.length + 1
  const table = Array.from({ length: rows }, () => Array<number>(cols).fill(0))
  for (let i = left.length - 1; i >= 0; i -= 1) {
    for (let j = right.length - 1; j >= 0; j -= 1) {
      table[i][j] = left[i] === right[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1])
    }
  }
  const tokens: DiffToken[] = []
  let i = 0
  let j = 0
  while (i < left.length && j < right.length) {
    if (left[i] === right[j]) {
      tokens.push({ kind: 'same', text: left[i] })
      i += 1
      j += 1
    } else if (table[i + 1][j] >= table[i][j + 1]) {
      tokens.push({ kind: 'remove', text: left[i] })
      i += 1
    } else {
      tokens.push({ kind: 'add', text: right[j] })
      j += 1
    }
  }
  while (i < left.length) {
    tokens.push({ kind: 'remove', text: left[i] })
    i += 1
  }
  while (j < right.length) {
    tokens.push({ kind: 'add', text: right[j] })
    j += 1
  }
  return tokens
}

function versionBlocks(version: KnowledgeVersion | undefined): KnowledgeBlock[] {
  if (!version) return []
  if (version.blocks?.length) return version.blocks
  return bodyToBlocks(version.title, version.body)
}

export function diffKnowledgeVersions(previous: KnowledgeVersion | undefined, current: KnowledgeVersion): KnowledgeDiffRow[] {
  const before = versionBlocks(previous)
  const after = versionBlocks(current)
  const beforeById = new Map(before.map((block) => [block.id, block]))
  const afterIds = new Set(after.map((block) => block.id))
  const rows: KnowledgeDiffRow[] = []
  for (const block of after) {
    const prior = beforeById.get(block.id)
    if (!prior) {
      rows.push({ kind: 'added', block })
      continue
    }
    if (prior.type === block.type && blockPlainText(prior) === blockPlainText(block)) {
      rows.push({ kind: 'same', block })
      continue
    }
    rows.push({
      kind: 'modified',
      before: prior,
      after: block,
      tokens: wordDiff(blockPlainText(prior), blockPlainText(block)),
    })
  }
  for (const block of before) {
    if (!afterIds.has(block.id)) rows.push({ kind: 'removed', block })
  }
  return rows
}
