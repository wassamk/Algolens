// Generates AlgoLens-ERD-v2.drawio from erd-data.js (the same data as the PDF page).
// usage (from docs/erd): node generate-drawio.mjs
// Open the result at https://app.diagrams.net (File > Open from > Device) or in draw.io desktop.

import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const code = fs.readFileSync(path.join(here, 'erd-data.js'), 'utf8')
const { SUBTITLE, COL, ENTITIES, LINKS, NOTES } = vm.runInNewContext(
  `${code}\n;({ SUBTITLE, COL, ENTITIES, LINKS, NOTES })`,
)

const HEAD = 26
const ROW = 16
const DEFAULT_W = 200
const KEY_W = 28
const COLORS = {
  head: '#1f3561', border: '#c9d1e0', rowLine: '#eef1f6', line: '#2b3550', label: '#5f6b80',
  type: '#8b95a8', newRow: '#fff7e0', newTag: '#c77700', PK: '#c62828', FK: '#1e5bb8', UQ: '#7b3fb0',
}
const ARROW = { one: 'ERmandOne', zeroOne: 'ERzeroToOne', many: 'ERzeroToMany' }

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const style = (o) => Object.entries(o).map(([k, v]) => (v === true ? k : `${k}=${v}`)).join(';') + ';'
const cells = []
const vertex = (id, value, st, parent, g) =>
  cells.push(`<mxCell id="${id}" value="${esc(value)}" style="${esc(style(st))}" vertex="1" parent="${parent}">` +
    `<mxGeometry x="${g.x ?? 0}" y="${g.y ?? 0}" width="${g.w}" height="${g.h}" as="geometry">` +
    (g.alt ? `<mxRectangle width="${g.w}" height="${g.h}" as="alternateBounds"/>` : '') +
    `</mxGeometry></mxCell>`)

// --- Title -----------------------------------------------------------------
vertex('title', 'AlgoLens — Entity Relationship Diagram',
  { text: true, html: 1, fontSize: 22, fontStyle: 1, fontColor: '#1b2c4f', align: 'left', verticalAlign: 'top', strokeColor: 'none', fillColor: 'none' },
  1, { x: 32, y: 18, w: 700, h: 32 })
vertex('subtitle', SUBTITLE,
  { text: true, html: 1, fontSize: 11, fontColor: '#7a8599', align: 'left', verticalAlign: 'top', strokeColor: 'none', fillColor: 'none' },
  1, { x: 32, y: 52, w: 1000, h: 20 })

// --- Tables ----------------------------------------------------------------
const rowId = (entity, i) => `R_${entity}_${i}`
for (const [name, e] of Object.entries(ENTITIES)) {
  e.w = e.w ?? DEFAULT_W
  e.h = HEAD + e.rows.length * ROW
  const longest = Math.max(...e.rows.map((r) => r[1].length + (r[3] ? 5 : 0)))
  const nameW = Math.min(e.w - KEY_W - 60, Math.round(longest * 5.9 + 10))
  const typeW = e.w - KEY_W - nameW

  vertex(`T_${name}`, name, {
    shape: 'table', startSize: HEAD, container: 1, collapsible: 0, childLayout: 'tableLayout', fixedRows: 1,
    rowLines: 0, fontStyle: 1, align: 'center', resizeLast: 1, html: 1, fillColor: COLORS.head, fontColor: '#ffffff',
    strokeColor: COLORS.border, swimlaneFillColor: '#ffffff', fontSize: 11,
  }, 1, { x: e.x, y: e.y, w: e.w, h: e.h })

  e.rows.forEach(([key, field, type, isNew], i) => {
    const rid = rowId(name, i)
    vertex(rid, '', {
      shape: 'tableRow', horizontal: 0, startSize: 0, swimlaneHead: 0, swimlaneBody: 0, top: 0, left: 0, right: 0,
      bottom: i === e.rows.length - 1 ? 0 : 1, strokeColor: COLORS.rowLine, collapsible: 0, dropTarget: 0,
      points: '[[0,0.5],[1,0.5]]', portConstraint: 'eastwest', fillColor: isNew ? COLORS.newRow : 'none',
    }, `T_${name}`, { y: HEAD + i * ROW, w: e.w, h: ROW })
    const cellBase = { shape: 'partialRectangle', connectable: 0, fillColor: 'none', top: 0, left: 0, bottom: 0, right: 0, html: 1, overflow: 'hidden', whiteSpace: 'nowrap', fontSize: 10, spacingLeft: 6 }
    vertex(`${rid}_k`, key, { ...cellBase, fontStyle: 1, fontSize: 9, fontColor: COLORS[key] ?? '#1c2433' }, rid, { w: KEY_W, h: ROW, alt: true })
    const label = isNew ? `${esc(field)} <b style="color:${COLORS.newTag};font-size:7px">NEW</b>` : esc(field)
    vertex(`${rid}_n`, label, { ...cellBase, align: 'left', fontStyle: key === 'PK' ? 1 : 0, fontColor: '#1c2433' }, rid, { x: KEY_W, w: nameW, h: ROW, alt: true })
    vertex(`${rid}_t`, type, { ...cellBase, align: 'right', spacingLeft: 0, spacingRight: 6, fontSize: 8, fontColor: COLORS.type }, rid, { x: KEY_W + nameW, w: typeW, h: ROW, alt: true })
  })
}

// --- Relationships (same routes as the PDF) ----------------------------------
const rowIndex = (e, row) => (typeof row === 'number' ? row : e.rows.findIndex((r) => r[1] === row))
const rowCenterY = (e, i) => e.y + HEAD + i * ROW + ROW / 2

LINKS.forEach((l, n) => {
  const a = ENTITIES[l.from]
  const b = ENTITIES[l.to]
  const st = {
    edgeStyle: 'orthogonalEdgeStyle', rounded: 0, html: 1, endFill: 0, startFill: 0, strokeColor: COLORS.line,
    startArrow: ARROW[l.fromEnd], endArrow: ARROW[l.toEnd], startSize: 10, endSize: 10,
    fontSize: 9, fontStyle: 2, fontColor: COLORS.label, labelBackgroundColor: '#ffffff',
  }
  let source, target, points = []

  if (l.route === 'up' || l.route === 'down') {
    source = `T_${l.from}`
    target = `T_${l.to}`
    const down = l.route === 'down'
    Object.assign(st, { exitX: 0.5, exitY: down ? 1 : 0, entryX: 0.5, entryY: down ? 0 : 1, exitDx: 0, exitDy: 0, entryDx: 0, entryDy: 0 })
  } else {
    const aLeft = a.x < b.x
    const bi = rowIndex(b, l.toRow)
    const by = rowCenterY(b, bi)
    target = rowId(l.to, bi)
    Object.assign(st, { entryX: aLeft ? 0 : 1, entryY: 0.5, entryDx: 0, entryDy: 0 })
    if (l.fromRow !== undefined) {
      // fromRow only positions the line; attach to the table (not that row) so the diagram
      // doesn't suggest that field is the link. The child end stays on its real FK row.
      const ai = rowIndex(a, l.fromRow)
      const ay = rowCenterY(a, ai)
      source = `T_${l.from}`
      Object.assign(st, { exitX: aLeft ? 1 : 0, exitY: +((ay - a.y) / a.h).toFixed(4), exitDx: 0, exitDy: 0 })
      if (ay !== by) {
        const bus = l.bus ?? Math.round(((aLeft ? a.x + a.w : a.x) + (aLeft ? b.x : b.x + b.w)) / 2)
        points = [[bus, ay], [bus, by]]
      }
    } else {
      // straight across: leave the parent table at the child row's height
      source = `T_${l.from}`
      Object.assign(st, { exitX: aLeft ? 1 : 0, exitY: +((by - a.y) / a.h).toFixed(4), exitDx: 0, exitDy: 0 })
    }
  }

  cells.push(`<mxCell id="E${n}" value="${esc(l.label)}" style="${esc(style(st))}" edge="1" parent="1" source="${source}" target="${target}">` +
    `<mxGeometry relative="1" as="geometry">` +
    (points.length ? `<Array as="points">${points.map(([x, y]) => `<mxPoint x="${x}" y="${y}"/>`).join('')}</Array>` : '') +
    `</mxGeometry></mxCell>`)
})

// --- Legend ------------------------------------------------------------------
const LX = COL.d, LY = 90, LW = 236
const legendRows = [
  ['PK', 'Primary key', COLORS.PK], ['FK', 'Foreign key (link to another entity)', COLORS.FK],
  ['UQ', 'Unique value', COLORS.UQ], ['?', 'Optional attribute (may be empty)', '#1c2433'],
  ['one', 'Exactly one'], ['zeroOne', 'Zero or one'], ['many', 'Zero or many'],
]
const notesH = NOTES.length * 13 + 8
const LH = 34 + legendRows.length * 17 + notesH + 12
vertex('legend', '', { rounded: 0, html: 1, fillColor: '#f8fafc', strokeColor: COLORS.border }, 1, { x: LX, y: LY, w: LW, h: LH })
vertex('legend_t', 'Legend', { text: true, html: 1, fontSize: 13, fontStyle: 1, fontColor: '#1b2c4f', align: 'left', strokeColor: 'none', fillColor: 'none' }, 1, { x: LX + 14, y: LY + 8, w: 120, h: 20 })
legendRows.forEach(([k, text, color], i) => {
  const y = LY + 34 + i * 17
  if (ARROW[k]) {
    cells.push(`<mxCell id="lg_${k}" value="" style="${esc(style({ endArrow: ARROW[k], endFill: 0, startArrow: 'none', endSize: 10, html: 1, strokeColor: COLORS.line }))}" edge="1" parent="1">` +
      `<mxGeometry relative="1" as="geometry"><mxPoint x="${LX + 14}" y="${y + 8}" as="sourcePoint"/><mxPoint x="${LX + 40}" y="${y + 8}" as="targetPoint"/></mxGeometry></mxCell>`)
  } else {
    vertex(`lg_${i}_k`, k, { text: true, html: 1, fontSize: 9.5, fontStyle: 1, fontColor: color, align: 'left', strokeColor: 'none', fillColor: 'none' }, 1, { x: LX + 14, y, w: 26, h: 16 })
  }
  vertex(`lg_${i}_v`, text, { text: true, html: 1, fontSize: 10.5, fontColor: '#1c2433', align: 'left', strokeColor: 'none', fillColor: 'none' }, 1, { x: LX + 46, y, w: LW - 56, h: 16 })
})
vertex('legend_notes', NOTES.map(esc).join('<br>'), {
  text: true, html: 1, fontSize: 9, fontStyle: 2, fontColor: '#7a8599', align: 'left', verticalAlign: 'top',
  whiteSpace: 'wrap', strokeColor: 'none', fillColor: 'none',
}, 1, { x: LX + 14, y: LY + 34 + legendRows.length * 17 + 6, w: LW - 24, h: notesH })

// --- Write ---------------------------------------------------------------------
const xml = `<mxfile host="AlgoLens generate-drawio.mjs" type="device">
  <diagram id="algolens-erd-v2" name="AlgoLens ERD v2">
    <mxGraphModel dx="1320" dy="980" grid="1" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" pageWidth="1320" pageHeight="980" math="0" shadow="0">
      <root>
        <mxCell id="0"/>
        <mxCell id="1" parent="0"/>
        ${cells.join('\n        ')}
      </root>
    </mxGraphModel>
  </diagram>
</mxfile>
`
const out = path.join(here, 'AlgoLens-ERD-v2.drawio')
fs.writeFileSync(out, xml, 'utf8')
console.log(`wrote ${path.basename(out)}: ${Object.keys(ENTITIES).length} tables, ${LINKS.length} relationships, ${cells.length} cells`)
