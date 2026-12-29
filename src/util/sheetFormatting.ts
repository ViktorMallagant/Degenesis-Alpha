// The marker opts a single field into formatting. Existing strings stay literal.
const formatMarker = '#!degenesis-format-v1\n'

export function decodeSheetText(value: string) {
  const formatted = value.startsWith(formatMarker)
  return { formatted, text: formatted ? value.slice(formatMarker.length) : value }
}

export function encodeSheetText(text: string, formatted: boolean): string {
  return formatted && text ? formatMarker + text : text
}

export const sheetStyles = ['bold', 'italic', 'heading', 'bullets', 'numbered'] as const
export type SheetStyle = typeof sheetStyles[number]
export const blockPrefix = /^(#{1,3}|-|\d{1,9}\.) /

export function formatSheetSelection(text: string, start: number, end: number, style: SheetStyle, formatted: boolean) {
  if (!formatted) {
    // Escape existing formatting-like punctuation before the first toolbar edit.
    let startShift = 0
    let endShift = 0
    text = text.replace(/^(?:#{1,3}|-|\d{1,9}\.) |[\\*_]/gm, (match: string, offset: number) => {
      const escapeAt = /^\d/.test(match) ? match.indexOf('.') : 0
      if (offset + escapeAt < start) startShift++
      if (offset + escapeAt < end) endShift++
      return match.slice(0, escapeAt) + '\\' + match.slice(escapeAt)
    })
    start += startShift
    end += endShift
  }

  if (style === 'bold' || style === 'italic') {
    const marker = style === 'bold' ? '**' : '_'
    const selected = text.slice(start, end)
    const before = text.slice(0, start)
    const after = text.slice(end)
    if (selected && before.endsWith(marker) && after.startsWith(marker) &&
        !before.endsWith('\\' + marker)) {
      return { text: before.slice(0, -marker.length) + selected + after.slice(marker.length),
        start: start - marker.length, end: end - marker.length }
    }

    if (selected.length > marker.length * 2 && !selected.includes('\n') &&
        selected.startsWith(marker) && selected.endsWith(marker)) {
      const body = selected.slice(marker.length, -marker.length)
      return { text: before + body + after, start, end: start + body.length }
    }
    const replacement = selected ? selected.replace(/[^\n]+/g, line => {
      // Leave block markers and whitespace outside the inline emphasis.
      const prefix = line.match(blockPrefix)?.[0] ?? ''
      const content = line.slice(prefix.length)
      return prefix + content.replace(/\S(?:.*\S)?/, word => marker + word + marker)
    }) : marker + marker
    const cursor = start + marker.length
    return { text: before + replacement + after,
      start: selected ? start : cursor, end: selected ? start + replacement.length : cursor }
  }

  const lineStart = start === 0 ? 0 : text.lastIndexOf('\n', start - 1) + 1
  const endOfLine = end > start && text[end - 1] === '\n' ? end - 1 : text.indexOf('\n', end)
  const lineEnd = endOfLine === -1 ? text.length : endOfLine
  const lines = text.slice(lineStart, lineEnd).split('\n')
  const marker = style === 'heading' ? '# ' : style === 'bullets' ? '- ' : '1. '
  const matching = style === 'numbered' ? /^\d{1,9}\. / : style === 'heading' ? /^#{1,3} / : /^- /
  const remove = formatted && lines.some(line => line.trim()) &&
    lines.every(line => !line.trim() || matching.test(line))
  let number = 0
  const replacement = lines.map(line => {
    if (!line.trim() && lines.length > 1) return line
    const body = line.replace(blockPrefix, '')
    if (remove) return body
    return (style === 'numbered' ? `${++number}. ` : marker) + body
  }).join('\n')
  const caret = lineStart + replacement.length
  return { text: text.slice(0, lineStart) + replacement + text.slice(lineEnd),
    start: start === end ? caret : lineStart, end: caret }
}
