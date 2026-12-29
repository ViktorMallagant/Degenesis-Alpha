import { expect, test, vi } from 'vitest'
import { appendDossierPages } from '@/util/dossierPdf'
import { encodeSheetText } from '@/util/sheetFormatting'

function documentFixture() {
  const pages: { text: string; y: number; font: string }[][] = []
  const pdf = {
    addPage: () => {
      const lines: typeof pages[number] = []
      pages.push(lines)
      return {
        drawText: (text: string, { y, font }: { y: number; font: { name: string } }) => lines.push({ text, y, font: font.name }),
        drawImage: vi.fn()
      }
    },
    embedFont: async (name: string) => ({
      name,
      encodeText: vi.fn(),
      widthOfTextAtSize: (text: string, size: number) => text.length * size * 0.5
    }),
    embedPng: vi.fn()
  }
  return { pdf, pages }
}

test('a long Dossier paginates through the last line and retains its formatting', async () => {
  const { pdf, pages } = documentFixture()
  const body = Array.from({ length: 120 }, (_, i) => `Entry${i}`).join('\n')
  await appendDossierPages(pdf, 'Ori', {
    physicalDescription: '**literal**',
    personality: encodeSheetText('_Careful_', true),
    biography: encodeSheetText(`# Travels\n- **Scout**\n${'X'.repeat(250)}\n${body}`, true)
  }, field => field)

  expect(pages.length).toBeGreaterThan(2)
  expect(pages.every(page => page[0]?.text === 'dossier')).toBe(true)
  const lines = pages.flat()
  expect(lines.filter(line => /^Entry\d+$/.test(line.text)).map(line => line.text)).toEqual(body.split('\n'))
  expect(lines.filter(line => /^X+$/.test(line.text)).map(line => line.text).join('')).toBe('X'.repeat(250))
  expect(lines).toContainEqual(expect.objectContaining({ text: 'Scout', font: 'Helvetica-Bold' }))
  expect(lines).toContainEqual(expect.objectContaining({ text: 'Travels', font: 'Helvetica-Bold' }))
  expect(lines).toContainEqual(expect.objectContaining({ text: 'Careful', font: 'Helvetica-Oblique' }))
  expect(lines).toContainEqual(expect.objectContaining({ text: '**literal**', font: 'Helvetica' }))
  expect(lines).toContainEqual(expect.objectContaining({ text: '•' }))
  expect(lines.every(line => !line.text.includes('degenesis-format'))).toBe(true)
  expect(pdf.embedPng).not.toHaveBeenCalled()
})

test('an empty Dossier does not create a PDF page', async () => {
  const { pdf, pages } = documentFixture()
  await appendDossierPages(pdf, 'Ori', { physicalDescription: '', personality: '  ', biography: '\n' }, field => field)
  expect(pages).toHaveLength(0)
})
