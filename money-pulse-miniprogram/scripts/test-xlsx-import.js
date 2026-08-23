const assert = require('assert')
const xlsxImport = require('../utils/xlsx-import')
const billImport = require('../utils/bill-import')

const sharedXml = `<?xml version="1.0"?><sst><si><t>交易时间</t></si><si><t>交易类型</t></si><si><t>交易对方</t></si><si><t>商品</t></si><si><t>收/支</t></si><si><t>金额(元)</t></si><si><t>瑞幸咖啡</t></si><si><t>拿铁</t></si><si><t>商户消费</t></si><si><t>支出</t></si></sst>`
const sheetXml = `<?xml version="1.0"?><worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c><c r="E1" t="s"><v>4</v></c><c r="F1" t="s"><v>5</v></c></row><row r="2"><c r="A2"><v>46220.5</v></c><c r="B2" t="s"><v>8</v></c><c r="C2" t="s"><v>6</v></c><c r="D2" t="s"><v>7</v></c><c r="E2" t="s"><v>9</v></c><c r="F2"><v>18</v></c></row></sheetData></worksheet>`
const workbookXml = `<workbook><sheets><sheet name="账单" sheetId="1" r:id="rId1"/></sheets></workbook>`
const relationshipsXml = `<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>`

assert.equal(xlsxImport.firstSheetPath(workbookXml, relationshipsXml), 'xl/worksheets/sheet1.xml')
const csv = xlsxImport.worksheetToCsv(sheetXml, sharedXml)
const result = billImport.analyze(csv)
assert.equal(result.records.length, 1)
assert.equal(result.records[0].category, '餐饮')
assert.equal(result.records[0].date, '2026-07-17')
assert.equal(result.records[0].time, '12:00')
assert.equal(result.records[0].amount, 18)
console.log('XLSX import tests passed.')
