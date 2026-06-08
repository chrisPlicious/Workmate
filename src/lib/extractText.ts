// pdfjs-dist and mammoth are heavy; load them on demand so they stay out of the
// initial bundle and only download when a matching file is actually extracted.

export async function extractTextFromFile(file: File): Promise<string> {
  const { name, type } = file

  // PDF
  if (type === 'application/pdf' || name.toLowerCase().endsWith('.pdf')) {
    const pdfjsLib = await import('pdfjs-dist')
    const { default: workerUrl } = await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

    const data = await file.arrayBuffer()
    const pdf = await pdfjsLib.getDocument({ data }).promise
    const pageTexts: string[] = []

    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i)
      const content = await page.getTextContent()
      const pageStr = content.items
        .map((item) => ('str' in item ? item.str : ''))
        .join(' ')
      pageTexts.push(pageStr)
    }

    const result = pageTexts.join('\n\n').trim()
    if (!result) throw new Error('No text could be extracted from this file')
    return result
  }

  // Plain text
  if (type === 'text/plain' || name.toLowerCase().endsWith('.txt')) {
    const result = (await file.text()).trim()
    if (!result) throw new Error('No text could be extracted from this file')
    return result
  }

  // DOCX
  if (
    type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    name.toLowerCase().endsWith('.docx')
  ) {
    const { default: mammoth } = await import('mammoth')
    const arrayBuffer = await file.arrayBuffer()
    const { value } = await mammoth.extractRawText({ arrayBuffer })
    const result = value.trim()
    if (!result) throw new Error('No text could be extracted from this file')
    return result
  }

  // Legacy .doc — not supported
  if (type === 'application/msword' || name.toLowerCase().endsWith('.doc')) {
    throw new Error('Legacy .doc not supported — upload PDF, DOCX, or TXT')
  }

  throw new Error(`Unsupported file type: ${type || name}`)
}
