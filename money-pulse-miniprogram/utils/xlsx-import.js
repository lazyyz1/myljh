function decodeXml(value) {
  return String(value || '')
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function attribute(source, name) {
  const match = String(source || '').match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))
  return match ? match[1] : ''
}

function textNodes(source) {
  const values = []
  const pattern = /<t\b[^>]*>([\s\S]*?)<\/t>/g
  let match
  while ((match = pattern.exec(source))) values.push(decodeXml(match[1]))
  return values.join('')
}

function sharedStrings(xml) {
  if (!xml) return []
  const result = []
  const pattern = /<si\b[^>]*>([\s\S]*?)<\/si>/g
  let match
  while ((match = pattern.exec(xml))) result.push(textNodes(match[1]))
  return result
}

function columnIndex(reference) {
  const letters = String(reference || '').match(/[A-Z]+/i)
  if (!letters) return 0
  return letters[0].toUpperCase().split('').reduce((sum, char) => sum * 26 + char.charCodeAt(0) - 64, 0) - 1
}

function worksheetRows(sheetXml, sharedXml = '') {
  const strings = sharedStrings(sharedXml)
  const rows = []
  const rowPattern = /<row\b[^>]*>([\s\S]*?)<\/row>/g
  let rowMatch
  while ((rowMatch = rowPattern.exec(sheetXml))) {
    const row = []
    const cellPattern = /<c\b([^>]*)>([\s\S]*?)<\/c>/g
    let cellMatch
    while ((cellMatch = cellPattern.exec(rowMatch[1]))) {
      const attrs = cellMatch[1]
      const body = cellMatch[2]
      const index = columnIndex(attribute(attrs, 'r'))
      const type = attribute(attrs, 't')
      const rawValue = (body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/) || [])[1] || ''
      let value = decodeXml(rawValue)
      if (type === 's') value = strings[Number(rawValue)] || ''
      if (type === 'inlineStr') value = textNodes(body)
      row[index] = value
    }
    rows.push(row.map((item) => item || ''))
  }
  return rows
}

function csvCell(value) {
  const text = String(value || '')
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function worksheetToCsv(sheetXml, sharedXml = '') {
  return worksheetRows(sheetXml, sharedXml).map((row) => row.map(csvCell).join(',')).join('\n')
}

function firstSheetPath(workbookXml, relationshipsXml) {
  const relationId = ((String(workbookXml || '').match(/<sheet\b[^>]*r:id="([^"]+)"/) || [])[1])
  if (!relationId) return 'xl/worksheets/sheet1.xml'
  const relationshipPattern = /<Relationship\b([^>]*)\/?\s*>/g
  let match
  while ((match = relationshipPattern.exec(relationshipsXml))) {
    if (attribute(match[1], 'Id') !== relationId) continue
    const target = attribute(match[1], 'Target').replace(/^\//, '')
    if (!target) break
    return target.startsWith('xl/') ? target : `xl/${target.replace(/^\.\//, '')}`
  }
  return 'xl/worksheets/sheet1.xml'
}

module.exports = { firstSheetPath, sharedStrings, worksheetRows, worksheetToCsv }
