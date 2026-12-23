// Small Markdown parser shared by the chat renderer and the PDF / Word exporters.
// Produces plain data, never HTML, so model output cannot inject markup.

export type Inline =
  | { type: 'text' | 'bold' | 'italic' | 'code'; text: string }
  | { type: 'link'; text: string; href: string }

export type Block =
  | { type: 'heading'; level: number; inline: Inline[] }
  | { type: 'paragraph' | 'quote'; inline: Inline[] }
  | { type: 'list'; items: { depth: number; ordered: boolean; number: number; inline: Inline[] }[] }
  | { type: 'code'; lang: string; text: string }
  | { type: 'table'; head: Inline[][]; rows: Inline[][][] }
  | { type: 'rule' }

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*\n]*\*|\[[^\]]+\]\((?:\/[^\s)]*|https?:\/\/[^\s)]+)\))/g

export function parseInline(text: string): Inline[] {
  return text
    .split(INLINE)
    .filter(Boolean)
    .map((t): Inline => {
      if (t.length > 4 && t.startsWith('**') && t.endsWith('**')) return { type: 'bold', text: t.slice(2, -2) }
      if (t.length > 2 && t.startsWith('`') && t.endsWith('`')) return { type: 'code', text: t.slice(1, -1) }
      const link = t.match(/^\[([^\]]+)\]\((\S+)\)$/)
      if (link) return { type: 'link', text: link[1].replace(/\*\*|`/g, ''), href: link[2] }
      if (t.length > 2 && /^\*[^*]+\*$/.test(t)) return { type: 'italic', text: t.slice(1, -1) }
      return { type: 'text', text: t }
    })
}

export const plainText = (inline: Inline[]) => inline.map((i) => i.text).join('')

const LIST = /^(\s*)(?:[-*•]|(\d+)[.)])\s+(.*)$/
const DIVIDER = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/
const cells = (line: string) =>
  line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => parseInline(c.trim().replace(/\\\|/g, '|').replace(/<br\s*\/?>/gi, ' ')))

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n')
  const out: Block[] = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) {
      i++
      continue
    }
    const fence = line.match(/^\s*```\s*([\w+#.-]*)/)
    if (fence) {
      const body: string[] = []
      i++
      while (i < lines.length && !/^\s*```/.test(lines[i])) body.push(lines[i++])
      i++
      out.push({ type: 'code', lang: fence[1].toLowerCase(), text: body.join('\n') })
      continue
    }
    if (line.includes('|') && i + 1 < lines.length && lines[i + 1].includes('-') && DIVIDER.test(lines[i + 1])) {
      const head = cells(line)
      const rows: Inline[][][] = []
      i += 2
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(cells(lines[i++]))
      out.push({ type: 'table', head, rows: rows.map((r) => head.map((_, c) => r[c] || [])) })
      continue
    }
    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*$/)
    if (heading) {
      out.push({ type: 'heading', level: heading[1].length, inline: parseInline(heading[2]) })
      i++
      continue
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      out.push({ type: 'rule' })
      i++
      continue
    }
    if (LIST.test(line)) {
      const items: Extract<Block, { type: 'list' }>['items'] = []
      while (i < lines.length) {
        const m = lines[i].match(LIST)
        if (m) items.push({ depth: Math.min(3, Math.floor(m[1].length / 2)), ordered: Boolean(m[2]), number: Number(m[2]) || 0, inline: parseInline(m[3]) })
        else if (/^\s{2,}\S/.test(lines[i]) && items.length) items[items.length - 1].inline.push({ type: 'text', text: ' ' }, ...parseInline(lines[i].trim()))
        else break
        i++
      }
      out.push({ type: 'list', items })
      continue
    }
    const quote = line.match(/^\s*>\s?(.*)$/)
    if (quote) {
      out.push({ type: 'quote', inline: parseInline(quote[1]) })
      i++
      continue
    }
    out.push({ type: 'paragraph', inline: parseInline(line.trim()) })
    i++
  }
  return out
}
