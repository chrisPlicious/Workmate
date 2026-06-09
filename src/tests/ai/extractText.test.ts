import { describe, it, expect, vi, beforeAll } from 'vitest'

// pdfjs-dist is mocked globally in setup.ts

// Patch File.prototype.text and arrayBuffer for jsdom (not implemented by default)
beforeAll(() => {
  if (!File.prototype.text) {
    File.prototype.text = function () {
      return new Promise<string>((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as string)
        reader.readAsText(this)
      })
    }
  }
  if (!File.prototype.arrayBuffer) {
    File.prototype.arrayBuffer = function () {
      return new Promise<ArrayBuffer>((resolve) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as ArrayBuffer)
        reader.readAsArrayBuffer(this)
      })
    }
  }
})

// mammoth — mock before importing extractText so the module doesn't try native bindings
vi.mock('mammoth', () => ({
  default: {
    extractRawText: vi.fn(async () => ({ value: 'docx content' })),
  },
}))

import { extractTextFromFile } from '@/lib/extractText'

function makeFile(content: string, name: string, type: string): File {
  return new File([content], name, { type })
}

describe('extractTextFromFile', () => {
  it('extracts text from a plain .txt file by MIME type', async () => {
    const file = makeFile('Hello world', 'note.txt', 'text/plain')
    const result = await extractTextFromFile(file)
    expect(result).toBe('Hello world')
  })

  it('extracts text from a .txt file by extension when type is empty', async () => {
    const file = makeFile('  padded  ', 'note.txt', '')
    const result = await extractTextFromFile(file)
    expect(result).toBe('padded')
  })

  it('throws when txt file is empty/whitespace', async () => {
    const file = makeFile('   ', 'empty.txt', 'text/plain')
    await expect(extractTextFromFile(file)).rejects.toThrow('No text could be extracted')
  })

  it('throws for legacy .doc files', async () => {
    const file = makeFile('binary', 'old.doc', 'application/msword')
    await expect(extractTextFromFile(file)).rejects.toThrow('Legacy .doc not supported')
  })

  it('throws for unsupported file types', async () => {
    const file = makeFile('data', 'file.xyz', 'application/octet-stream')
    await expect(extractTextFromFile(file)).rejects.toThrow('Unsupported file type')
  })

  it('returns pdfjs result for PDF (mocked — 0 pages → throws)', async () => {
    // pdfjs mock returns 0 pages so text is empty → throws
    const file = makeFile('%PDF-1.4 fake', 'doc.pdf', 'application/pdf')
    await expect(extractTextFromFile(file)).rejects.toThrow('No text could be extracted')
  })

  it('calls mammoth for .docx files and returns value', async () => {
    const file = makeFile('docx binary', 'report.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
    const result = await extractTextFromFile(file)
    expect(result).toBe('docx content')
  })
})
