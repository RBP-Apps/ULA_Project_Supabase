'use client'

import React, { useState } from 'react'

export interface ChartDatum {
  key: string
  label: string
  value: number
  color: string
  subLabel?: string
}

export interface StackedDatum {
  key: string
  label: string
  completed: number
  inProgress: number
  pending: number
  delayed: number
}

export interface LineDatum {
  key: string
  label: string
  total: number
  completed: number
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
}

function arcPath(cx: number, cy: number, outerR: number, innerR: number, startAngle: number, endAngle: number): string {
  const sweep = Math.min(359.99, endAngle - startAngle)
  const end = startAngle + sweep
  const p1 = polarToCartesian(cx, cy, outerR, end)
  const p2 = polarToCartesian(cx, cy, outerR, startAngle)
  const largeArc = sweep > 180 ? 1 : 0
  if (innerR <= 0) {
    return `M ${cx} ${cy} L ${p2.x} ${p2.y} A ${outerR} ${outerR} 0 ${largeArc} 1 ${p1.x} ${p1.y} Z`
  }
  const p3 = polarToCartesian(cx, cy, innerR, startAngle)
  const p4 = polarToCartesian(cx, cy, innerR, end)
  return [
    `M ${p2.x} ${p2.y}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p1.x} ${p1.y}`,
    `L ${p4.x} ${p4.y}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p3.x} ${p3.y}`,
    'Z',
  ].join(' ')
}

/** Interactive Pie or Donut Chart with hover tooltip, legend, counts, percentages, and click drill-down. */
export function InteractivePieChart({
  data,
  donut = false,
  centerValue,
  centerLabel,
  activeKey,
  onSelect,
}: {
  data: ChartDatum[]
  donut?: boolean
  centerValue?: string
  centerLabel?: string
  activeKey?: string | null
  onSelect?: (d: ChartDatum) => void
}) {
  const [hovered, setHovered] = useState<ChartDatum | null>(null)
  const nonZero = data.filter((d) => d.value > 0)
  const total = nonZero.reduce((a, d) => a + d.value, 0)

  if (total === 0) {
    return <div className="db-chart-empty">No live records match the current filters.</div>
  }

  let angle = 0
  const slices = nonZero.map((d) => {
    const sliceDeg = (d.value / total) * 360
    const start = angle
    angle += sliceDeg
    return { d, start, end: start + sliceDeg, pct: Math.round((d.value / total) * 100) }
  })

  return (
    <div className="db-pie-layout">
      <div className="db-pie-svg-wrap">
        <svg viewBox="0 0 200 200" className="db-pie-svg" role="img" aria-label={centerLabel || 'Distribution chart'}>
          {slices.map(({ d, start, end }) => {
            const isSelected = activeKey === d.key
            const isHover = hovered?.key === d.key
            const outerR = isSelected || isHover ? 90 : 84
            const innerR = donut ? 54 : 0
            return (
              <path
                key={d.key}
                d={arcPath(100, 100, outerR, innerR, start, end)}
                fill={d.color}
                stroke="#ffffff"
                strokeWidth={2}
                opacity={activeKey && !isSelected ? 0.45 : 1}
                style={{ cursor: onSelect ? 'pointer' : 'default', transition: 'all 0.16s ease' }}
                onMouseEnter={() => setHovered(d)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => onSelect?.(d)}
              />
            )
          })}
          {donut && (
            <g pointerEvents="none">
              <text x="100" y="96" textAnchor="middle" className="db-donut-val">
                {hovered ? hovered.value : centerValue ?? total}
              </text>
              <text x="100" y="114" textAnchor="middle" className="db-donut-lbl">
                {hovered ? `${Math.round((hovered.value / total) * 100)}% · ${hovered.label.slice(0, 14)}` : centerLabel || 'Total'}
              </text>
            </g>
          )}
        </svg>
        {hovered && !donut && (
          <div className="db-chart-tooltip">
            <strong>{hovered.label}</strong>: {hovered.value} ({Math.round((hovered.value / total) * 100)}%)
          </div>
        )}
      </div>

      <div className="db-legend-list">
        {data.map((d) => {
          const pct = total ? Math.round((d.value / total) * 100) : 0
          const isSelected = activeKey === d.key
          return (
            <button
              key={d.key}
              type="button"
              className={`db-legend-item ${isSelected ? 'active' : ''}`}
              onClick={() => onSelect?.(d)}
              disabled={!onSelect || d.value === 0}
              title={`Filter table by ${d.label}`}
            >
              <span className="db-legend-dot" style={{ background: d.color }} />
              <span className="db-legend-name">{d.label}</span>
              <span className="db-legend-num">
                <strong>{d.value}</strong>
                <small>{pct}%</small>
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/** Interactive Horizontal Bar Chart for Stage / Department / User comparisons. */
export function InteractiveBarChart({
  data,
  activeKey,
  onSelect,
  unit = '',
}: {
  data: ChartDatum[]
  activeKey?: string | null
  onSelect?: (d: ChartDatum) => void
  unit?: string
}) {
  if (data.length === 0) {
    return <div className="db-chart-empty">No records to compare for this selection.</div>
  }
  const max = Math.max(1, ...data.map((d) => d.value))
  const total = data.reduce((a, d) => a + d.value, 0)

  return (
    <div className="db-hbar-list">
      {data.map((d) => {
        const w = Math.max(d.value > 0 ? 3 : 0, Math.round((d.value / max) * 100))
        const pct = total ? Math.round((d.value / total) * 100) : 0
        const isActive = activeKey === d.key
        return (
          <button
            key={d.key}
            type="button"
            className={`db-hbar-row ${isActive ? 'active' : ''}`}
            onClick={() => onSelect?.(d)}
            title={`${d.label}: ${d.value}${unit} (${pct}%) — Click to view records`}
          >
            <div className="db-hbar-meta">
              <span className="db-hbar-label">{d.label}</span>
              <span className="db-hbar-val">
                <strong>{d.value.toLocaleString('en-IN')}{unit}</strong>
                <small>{pct}%</small>
              </span>
            </div>
            <div className="db-hbar-track">
              <div className="db-hbar-fill" style={{ width: `${w}%`, background: d.color }} />
            </div>
          </button>
        )
      })}
    </div>
  )
}

/** Interactive Stacked Bar Chart comparing Completed, In Progress, Pending, and Delayed records. */
export function InteractiveStackedBarChart({
  data,
  activeKey,
  onSelect,
}: {
  data: StackedDatum[]
  activeKey?: string | null
  onSelect?: (key: string, label: string, bucket?: 'completed' | 'inProgress' | 'pending' | 'delayed') => void
}) {
  const [tip, setTip] = useState<string | null>(null)
  if (data.length === 0) {
    return <div className="db-chart-empty">No comparison groups match the current filters.</div>
  }
  const max = Math.max(1, ...data.map((d) => d.completed + d.inProgress + d.pending + d.delayed))

  return (
    <div className="db-stack-wrap">
      <div className="db-stack-legend">
        <span><i style={{ background: '#16a34a' }} /> Completed</span>
        <span><i style={{ background: '#2563eb' }} /> In Progress</span>
        <span><i style={{ background: '#ea580c' }} /> Pending</span>
        <span><i style={{ background: '#dc2626' }} /> Delayed / Rejected</span>
      </div>
      {tip && <div className="db-chart-tooltip inline">{tip}</div>}
      <div className="db-stack-list">
        {data.map((d) => {
          const sum = d.completed + d.inProgress + d.pending + d.delayed
          const scale = (v: number) => `${(v / max) * 100}%`
          const isActive = activeKey === d.key
          return (
            <div key={d.key} className={`db-stack-row ${isActive ? 'active' : ''}`}>
              <button
                type="button"
                className="db-stack-name"
                onClick={() => onSelect?.(d.key, d.label)}
                title={`View all ${sum} records for ${d.label}`}
              >
                <span>{d.label}</span>
                <b>{sum}</b>
              </button>
              <div className="db-stack-track">
                {d.completed > 0 && (
                  <button
                    type="button"
                    style={{ width: scale(d.completed), background: '#16a34a' }}
                    onMouseEnter={() => setTip(`${d.label} — Completed: ${d.completed}`)}
                    onMouseLeave={() => setTip(null)}
                    onClick={() => onSelect?.(d.key, d.label, 'completed')}
                    aria-label={`${d.label} completed ${d.completed}`}
                  />
                )}
                {d.inProgress > 0 && (
                  <button
                    type="button"
                    style={{ width: scale(d.inProgress), background: '#2563eb' }}
                    onMouseEnter={() => setTip(`${d.label} — In Progress: ${d.inProgress}`)}
                    onMouseLeave={() => setTip(null)}
                    onClick={() => onSelect?.(d.key, d.label, 'inProgress')}
                    aria-label={`${d.label} in progress ${d.inProgress}`}
                  />
                )}
                {d.pending > 0 && (
                  <button
                    type="button"
                    style={{ width: scale(d.pending), background: '#ea580c' }}
                    onMouseEnter={() => setTip(`${d.label} — Pending: ${d.pending}`)}
                    onMouseLeave={() => setTip(null)}
                    onClick={() => onSelect?.(d.key, d.label, 'pending')}
                    aria-label={`${d.label} pending ${d.pending}`}
                  />
                )}
                {d.delayed > 0 && (
                  <button
                    type="button"
                    style={{ width: scale(d.delayed), background: '#dc2626' }}
                    onMouseEnter={() => setTip(`${d.label} — Delayed/Rejected: ${d.delayed}`)}
                    onMouseLeave={() => setTip(null)}
                    onClick={() => onSelect?.(d.key, d.label, 'delayed')}
                    aria-label={`${d.label} delayed ${d.delayed}`}
                  />
                )}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** Interactive Trend Line Chart (Daily / Weekly / Monthly) with dots, grid, and clickable points. */
export function InteractiveLineChart({
  data,
  activeKey,
  onSelect,
}: {
  data: LineDatum[]
  activeKey?: string | null
  onSelect?: (d: LineDatum) => void
}) {
  const [hovered, setHovered] = useState<LineDatum | null>(null)
  if (data.length === 0) {
    return <div className="db-chart-empty">No dated trend records available for the selected range.</div>
  }

  const W = 560
  const H = 190
  const padL = 36
  const padR = 16
  const padT = 18
  const padB = 34
  const maxY = Math.max(2, ...data.map((d) => Math.max(d.total, d.completed)))
  const innerW = W - padL - padR
  const innerH = H - padT - padB

  const xOf = (i: number) => (data.length === 1 ? padL + innerW / 2 : padL + (i / (data.length - 1)) * innerW)
  const yOf = (v: number) => padT + innerH - (v / maxY) * innerH

  const totalLine = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i)} ${yOf(d.total)}`).join(' ')
  const compLine = data.map((d, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i)} ${yOf(d.completed)}`).join(' ')
  const totalArea = `${totalLine} L ${xOf(data.length - 1)} ${padT + innerH} L ${xOf(0)} ${padT + innerH} Z`

  const ticks = [0, Math.round(maxY / 2), maxY]

  return (
    <div className="db-line-wrap">
      <div className="db-stack-legend">
        <span><i style={{ background: '#0e7a6d' }} /> Registered / Total</span>
        <span><i style={{ background: '#2563eb' }} /> Commissioned / Completed</span>
        {hovered && (
          <b className="db-line-hover-readout">
            {hovered.label}: {hovered.total} total · {hovered.completed} completed
          </b>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="db-line-svg" role="img" aria-label="Trend line chart">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} y1={yOf(t)} x2={W - padR} y2={yOf(t)} stroke="#e6eef0" strokeDasharray="3 3" />
            <text x={padL - 8} y={yOf(t) + 3} textAnchor="end" className="db-axis-text">
              {t}
            </text>
          </g>
        ))}

        <path d={totalArea} fill="rgba(14, 122, 109, 0.1)" />
        <path d={totalLine} fill="none" stroke="#0e7a6d" strokeWidth={2.5} strokeLinejoin="round" />
        <path d={compLine} fill="none" stroke="#2563eb" strokeWidth={2.2} strokeLinejoin="round" />

        {data.map((d, i) => {
          const cx = xOf(i)
          const active = activeKey === d.key
          const showLabel = data.length <= 10 || i % Math.ceil(data.length / 8) === 0 || i === data.length - 1
          return (
            <g
              key={d.key}
              style={{ cursor: onSelect ? 'pointer' : 'default' }}
              onMouseEnter={() => setHovered(d)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => onSelect?.(d)}
            >
              <rect x={cx - 14} y={padT} width={28} height={innerH + padB} fill="transparent" />
              <circle cx={cx} cy={yOf(d.total)} r={active || hovered?.key === d.key ? 5.5 : 3.5} fill="#0e7a6d" stroke="#fff" strokeWidth={1.5} />
              <circle cx={cx} cy={yOf(d.completed)} r={active || hovered?.key === d.key ? 5 : 3} fill="#2563eb" stroke="#fff" strokeWidth={1.5} />
              {showLabel && (
                <text x={cx} y={H - 12} textAnchor="middle" className="db-axis-text">
                  {d.label}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </div>
  )
}
