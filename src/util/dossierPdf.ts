import { dossierFields, type Dossier } from '@/store/campaignRoster'
import { blockPrefix, decodeSheetText, parseSheetInline, type SheetInline } from './sheetFormatting'

type PdfFont = {
  encodeText: (text: string) => unknown
  widthOfTextAtSize: (text: string, size: number) => number
}
type ImageBox = { x: number; y: number; width: number; height: number }
type PdfPage = {
  drawText: (text: string, options: { x: number; y: number; font: PdfFont; size: number }) => void
  drawImage: (image: unknown, options: ImageBox) => void
}
type DossierPdf = {
  addPage: (size: [number, number]) => PdfPage
  embedFont: (name: string) => Promise<PdfFont>
  embedPng: (dataUrl: string) => Promise<unknown>
}
type Run = { text: string; style: number }

const fonts = ['Helvetica', 'Helvetica-Bold', 'Helvetica-Oblique', 'Helvetica-BoldOblique']
const pageWidth = 595.28
const pageHeight = 841.89
const margin = 48

function inlineRuns(parts: SheetInline[], style: number): Run[] {
  return parts.flatMap(part => typeof part === 'string' ? [{ text: part, style }]
    : inlineRuns(part.content, style | (part.emphasis === 'bold' ? 1 : 2)))
}

function wrap(runs: Run[], maxWidth: number, measure: (run: Run) => number): Run[][] {
  const lines: Run[][] = []
  let line: Run[] = []
  let width = 0
  function endLine() {
    lines.push(line)
    line = []
    width = 0
  }
  function append(run: Run, advance: number) {
    line.push(run)
    width += advance
  }

  for (const run of runs) {
    for (const text of run.text.match(/\s+|\S+/gu) ?? []) {
      const token = { ...run, text }
      const advance = measure(token)
      if (width + advance > maxWidth && line.length) endLine()
      if (!line.length && lines.length && !text.trim()) continue
      if (advance <= maxWidth) {
        append(token, advance)
        continue
      }
      for (const char of text) {
        const part = { ...run, text: char }
        const partWidth = measure(part)
        if (width + partWidth > maxWidth && line.length) endLine()
        append(part, partWidth)
      }
    }
  }
  if (line.length || !lines.length) endLine()
  return lines
}

export async function appendDossierPages(
  pdf: DossierPdf,
  name: string,
  dossier: Dossier,
  label: (field: typeof dossierFields[number] | 'dossier') => string,
) {
  const sections = dossierFields
    .map(field => ({ field, ...decodeSheetText(dossier[field]) }))
    .filter(section => section.text.trim())
  if (!sections.length) return

  const embeddedFonts = await Promise.all(fonts.map(font => pdf.embedFont(font)))
  const title = `${label('dossier')} · ${name}`
  let page: PdfPage
  let y = 0
  let pageNumber = 0
  let canvas: HTMLCanvasElement | undefined

  async function draw(runs: Run[], size: number, leading: number, indent = 0, paginate = true) {
    const supportsText = runs.every(run => {
      try {
        embeddedFonts[run.style].encodeText(run.text)
        return true
      } catch {
        return false
      }
    })
    const cssFont = (style: number) => `${style & 2 ? 'italic ' : ''}${style & 1 ? 'bold ' : ''}${size}px Arial, sans-serif`
    const context = supportsText ? null : (canvas ??= document.createElement('canvas')).getContext('2d')
    if (!supportsText && !context) throw new Error('Could not render Dossier characters')
    const measure = (run: Run) => {
      if (!context) return embeddedFonts[run.style].widthOfTextAtSize(run.text, size)
      context.font = cssFont(run.style)
      return context.measureText(run.text).width
    }
    const availableWidth = pageWidth - 2 * margin - indent
    for (const line of wrap(runs, availableWidth, measure)) {
      if (paginate && y < margin + size) await newPage()
      let x = margin + indent
      if (context && canvas && line.length) {
        // Preserve text outside the PDF standard fonts with browser font fallback.
        const scale = 2
        const ascent = size * 1.3
        const descent = size * 0.4
        const width = Math.min(availableWidth, line.reduce((sum, run) => sum + measure(run), 0) + 3)
        const height = ascent + descent
        canvas.width = Math.ceil(width * scale)
        canvas.height = Math.ceil(height * scale)
        context.scale(scale, scale)
        for (const run of line) {
          const advance = measure(run)
          context.fillText(run.text, x - margin - indent, ascent)
          x += advance
        }
        const image = await pdf.embedPng(canvas.toDataURL('image/png'))
        page.drawImage(image, { x: margin + indent, y: y - descent, width, height })
      } else {
        for (const run of line) {
          if (run.text.trim()) page.drawText(run.text, { x, y, size, font: embeddedFonts[run.style] })
          x += measure(run)
        }
      }
      y -= leading
    }
  }

  async function newPage() {
    page = pdf.addPage([pageWidth, pageHeight])
    pageNumber++
    y = pageHeight - margin
    await draw([{ text: title, style: 1 }], 18, 23, 0, false)
    page.drawText(String(pageNumber), {
      x: pageWidth - margin, y: 27, font: embeddedFonts[0], size: 9
    })
    y -= 13
  }

  await newPage()
  for (const { field, formatted, text } of sections) {
    if (y < margin + 48) await newPage()
    await draw([{ text: label(field), style: 1 }], 14, 22)
    for (const rawLine of text.split(/\r\n?|\n/)) {
      const line = rawLine.replace(/\t/g, '    ')
      const prefix = formatted ? line.match(blockPrefix) : null
      const marker = prefix?.[1]
      const heading = marker?.startsWith('#')
      const list = marker && !heading
      const body = prefix ? line.slice(prefix[0].length) : line
      const runs = formatted ? inlineRuns(parseSheetInline(body), heading ? 1 : 0)
        : [{ text: body, style: 0 }]
      if (list) runs.unshift({ text: marker === '-' ? '•  ' : `${marker}  `, style: 0 })
      if (heading && y < margin + 34) await newPage()
      await draw(runs, heading ? 13 : 11, heading ? 20 : 16, list ? 12 : 0)
    }
    y -= 14
  }
}
