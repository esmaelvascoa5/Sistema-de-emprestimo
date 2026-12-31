export type PdfReport = {
  title: string
  profile: string
  filters: string[]
  headers: string[]
  rows: string[][]
  totals: string[]
}

const WIDTH = 842, HEIGHT = 595, MARGIN = 30, BOTTOM = 555
const encoder = new TextEncoder()

function wrap(ctx: CanvasRenderingContext2D, value: string, width: number): string[] {
  const result: string[] = []
  for (const paragraph of value.split(/\r?\n/)) {
    let line = ''
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      if (line && ctx.measureText(line + ' ' + word).width <= width) { line += ' ' + word; continue }
      if (line) { result.push(line); line = '' }
      let rest = word
      while (rest.length > 1 && ctx.measureText(rest).width > width) {
        let length = 1
        while (length < rest.length && ctx.measureText(rest.slice(0, length + 1)).width <= width) length++
        result.push(rest.slice(0, length))
        rest = rest.slice(length)
      }
      line = rest
    }
    result.push(line)
  }
  return result.length ? result : ['']
}

async function logoImage(): Promise<HTMLImageElement | null> {
  const image = new Image()
  image.src = '/esm-credix-logo-cropped.png'
  try { await image.decode(); return image } catch { return null }
}

function jpeg(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => {
    if (!blob) { reject(new Error('Não foi possível criar a página.')); return }
    void blob.arrayBuffer().then((bytes) => resolve(new Uint8Array(bytes)), reject)
  }, 'image/jpeg', 0.92))
}

// Each rendered page is embedded as a JPEG in a standard PDF document.
function buildPdf(pages: Uint8Array[]): Blob {
  const parts: BlobPart[] = []
  const offsets: number[] = [0]
  let size = 0
  const append = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part
    parts.push(bytes as BlobPart)
    size += bytes.byteLength
  }
  const object = (id: number, body: string) => { offsets[id] = size; append(id + ' 0 obj\n' + body + '\nendobj\n') }
  append('%PDF-1.4\n')
  object(1, '<< /Type /Catalog /Pages 2 0 R >>')
  object(2, '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + pages.map((_, i) => (3 + i * 3) + ' 0 R').join(' ') + '] >>')
  pages.forEach((image, i) => {
    const id = 3 + i * 3
    object(id, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Im0 ' + (id + 2) + ' 0 R >> >> /Contents ' + (id + 1) + ' 0 R >>')
    const content = 'q\n842 0 0 595 0 0 cm\n/Im0 Do\nQ\n'
    object(id + 1, '<< /Length ' + encoder.encode(content).length + ' >>\nstream\n' + content + 'endstream')
    offsets[id + 2] = size
    append((id + 2) + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width 1684 /Height 1190 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + image.length + ' >>\nstream\n')
    append(image)
    append('\nendstream\nendobj\n')
  })
  const xref = size
  append('xref\n0 ' + offsets.length + '\n0000000000 65535 f \n')
  for (let i = 1; i < offsets.length; i++) append(String(offsets[i]).padStart(10, '0') + ' 00000 n \n')
  append('trailer\n<< /Size ' + offsets.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF')
  return new Blob(parts, { type: 'application/pdf' })
}

export async function downloadReportPdf(report: PdfReport) {
  const logo = await logoImage()
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH * 2
  canvas.height = HEIGHT * 2
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('O navegador não suporta a geração do PDF.')
  ctx.scale(2, 2)
  const pages: Uint8Array[] = []
  const available = WIDTH - MARGIN * 2
  const weights = report.headers.map((h, i) => Math.min(22, Math.max(9, h.length, ...report.rows.slice(0, 40).map((r) => Math.min(22, (r[i] ?? '').length)))))
  const sum = weights.reduce((a, b) => a + b, 0) || 1
  const widths = weights.map((w) => available * w / sum)
  let y = 0
  const header = () => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, WIDTH, HEIGHT)
    if (logo) {
      const w = Math.min(145, 38 * logo.width / logo.height), h = w * logo.height / logo.width
      ctx.drawImage(logo, MARGIN, 18, w, h)
    } else {
      ctx.fillStyle = '#8b651d'; ctx.font = 'bold 16px Arial'; ctx.fillText('ESM Credix', MARGIN, 42)
    }
    ctx.fillStyle = '#17202b'; ctx.font = 'bold 17px Arial'; ctx.fillText(report.title, 190, 34)
    ctx.font = '9px Arial'; ctx.fillStyle = '#485563'
    ctx.fillText(report.profile + ' · ' + new Date().toLocaleString('pt-PT', { timeZone: 'Africa/Luanda' }), 190, 49)
    ctx.fillStyle = '#ad832e'; ctx.fillRect(MARGIN, 65, available, 2)
    ctx.font = '9px Arial'; ctx.fillStyle = '#334155'
    const filterLines = wrap(ctx, report.filters.length ? report.filters.join(' | ') : 'Todos os registos disponíveis', available)
    y = 80
    for (const line of filterLines) { ctx.fillText(line, MARGIN, y); y += 11 }
    y += 7
    ctx.font = 'bold 8.5px Arial'
    const heads = report.headers.map((h, i) => wrap(ctx, h, Math.max(12, widths[i] - 8)))
    const height = Math.max(...heads.map((h) => h.length), 1) * 11 + 9
    let x = MARGIN
    heads.forEach((lines, i) => {
      ctx.fillStyle = '#e9edf1'; ctx.fillRect(x, y, widths[i], height)
      ctx.strokeStyle = '#cbd0d5'; ctx.strokeRect(x, y, widths[i], height)
      ctx.fillStyle = '#17202b'; lines.forEach((line, j) => ctx.fillText(line, x + 4, y + 12 + j * 11))
      x += widths[i]
    })
    y += height
  }
  const finish = async () => {
    ctx.fillStyle = '#485563'; ctx.font = '9px Arial'
    ctx.fillText('ESM Credix · Página ' + (pages.length + 1), MARGIN, 580)
    pages.push(await jpeg(canvas))
  }
  header()
  ctx.font = '9px Arial'
  for (const row of report.rows) {
    ctx.font = '9px Arial'
    const cells = row.map((v, i) => wrap(ctx, v, Math.max(12, widths[i] - 8)))
    const lines = Math.max(1, ...cells.map((c) => c.length))
    let offset = 0
    while (offset < lines) {
      if (y + 20 > BOTTOM) { await finish(); header(); ctx.font = '9px Arial' }
      const count = Math.min(lines - offset, Math.max(1, Math.floor((BOTTOM - y - 8) / 11)))
      const h = count * 11 + 8
      let x = MARGIN
      cells.forEach((lines, i) => {
        ctx.strokeStyle = '#cbd0d5'; ctx.strokeRect(x, y, widths[i], h)
        ctx.fillStyle = '#17202b'
        lines.slice(offset, offset + count).forEach((line, j) => ctx.fillText(line, x + 4, y + 12 + j * 11))
        x += widths[i]
      })
      y += h; offset += count
    }
  }
  for (const total of ['Registos · ' + report.rows.length, ...report.totals]) {
    if (y + 20 > BOTTOM) { await finish(); header() }
    y += 14; ctx.fillStyle = '#17202b'; ctx.font = 'bold 10px Arial'; ctx.fillText(total, MARGIN, y)
  }
  await finish()
  const url = URL.createObjectURL(buildPdf(pages))
  const link = document.createElement('a')
  link.href = url
  link.download = report.title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.pdf'
  document.body.appendChild(link); link.click(); link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
