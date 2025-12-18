'use client'

import { useEffect, useMemo } from 'react'
import * as am5 from '@amcharts/amcharts5'
import * as am5xy from '@amcharts/amcharts5/xy'
import am5themes_Dark from '@amcharts/amcharts5/themes/Dark'
import am5themes_Animated from '@amcharts/amcharts5/themes/Animated'
import { useMultiChartStore } from '../stores/multiChartStore'

type SeriesKind = 'line' | 'candlestick'

function seedOhlc(seed: number, points: number, startTs: number, stepMs: number, startPrice = 100) {
  let ts = startTs
  const data: any[] = []
  let price = startPrice + (seed % 7) * 2
  for (let i = 0; i < points; i++) {
    const open = price
    const delta = (Math.random() - 0.5) * 2
    const close = Math.max(1, open + delta)
    const high = Math.max(open, close) + Math.random() * 0.6
    const low = Math.min(open, close) - Math.random() * 0.6
    const volume = 100 + Math.round(Math.random() * 50)
    data.push({ Date: ts, Open: open, High: high, Low: low, Close: close, Volume: volume })
    price = close
    ts += stepMs
  }
  return data
}

function seedLine(seed: number, points: number, startTs: number, stepMs: number, startPrice = 100) {
  let ts = startTs
  const data: any[] = []
  let price = startPrice + (seed % 7) * 2
  for (let i = 0; i < points; i++) {
    const delta = (Math.random() - 0.5) * 2
    price = Math.max(1, price + delta)
    data.push({ Date: ts, Close: price, showBullets: i === points - 1 })
    ts += stepMs
  }
  return data
}

export default function MultiCharts({
  chartsCount = 4,
  seriesType = 'candlestick' as SeriesKind
}: {
  chartsCount?: number
  seriesType?: SeriesKind
}) {
  const ids = useMemo(() => Array.from({ length: chartsCount }, (_, i) => `chart-${i}`), [chartsCount])
  const store = useMultiChartStore()

  // Init charts in store
  useEffect(() => {
    ids.forEach((id) => store.initChart(id, { seriesType }))
    return () => {
      ids.forEach((id) => store.cleanupChart(id))
    }
  }, [ids, seriesType])

  useEffect(() => {
    ids.forEach((id, idx) => {
      const c = store.charts[id]
      if (!c) return

      // Create AM5 runtime
      const root = am5.Root.new(id)
      root.setThemes([am5themes_Dark.new(root), am5themes_Animated.new(root)])

      const chart = root.container.children.push(
        am5xy.XYChart.new(root, { panX: true, panY: false, wheelX: 'panX', wheelY: 'zoomX' })
      )

      const xAxis = chart.xAxes.push(
        am5xy.DateAxis.new(root, {
          baseInterval: { timeUnit: 'second', count: 1 },
          renderer: am5xy.AxisRendererX.new(root, { minGridDistance: 60 })
        })
      )

      const yAxis = chart.yAxes.push(am5xy.ValueAxis.new(root, { renderer: am5xy.AxisRendererY.new(root, {}) }))

      let series: am5xy.LineSeries | am5xy.CandlestickSeries
      if (c.config.seriesType === 'line') {
        series = chart.series.push(
          am5xy.LineSeries.new(root, {
            valueXField: 'Date',
            valueYField: 'Close',
            xAxis,
            yAxis,
            tooltip: am5.Tooltip.new(root, { labelText: '{valueY}' })
          })
        )
        series.strokes.template.setAll({ strokeWidth: 2 })
        series.fills.template.setAll({ visible: true, fillOpacity: 0.15 })
      } else {
        series = chart.series.push(
          am5xy.CandlestickSeries.new(root, {
            valueXField: 'Date',
            valueYField: 'Close',
            openValueYField: 'Open',
            highValueYField: 'High',
            lowValueYField: 'Low',
            xAxis,
            yAxis,
            clustered: false
          })
        )
      }

      // Seed data
      const stepMs = 1000
      const initialPoints = 120
      const now = Date.now()
      const data =
        c.config.seriesType === 'line'
          ? seedLine(idx + 1, initialPoints, now - initialPoints * stepMs, stepMs)
          : seedOhlc(idx + 1, initialPoints, now - initialPoints * stepMs, stepMs)
      series.data.setAll(data)

      chart.appear(0, 0)
      series.appear(0, 0)

      // Attach runtime into zustand (like your pattern)
      store.attachRuntime(id, { root, chart, xAxis, yAxis, series })

      // Live update interval (short, throttled)
      const intervalId = window.setInterval(() => {
        const sAny: any = store.charts[id]?.runtime.series
        const x: any = store.charts[id]?.runtime.xAxis
        const cfg = store.charts[id]?.config
        if (!sAny || !x || !cfg) return

        const values: any[] = sAny.data.values
        if (!values?.length) return
        const last = values[values.length - 1]
        const ts = last.Date + stepMs

        if (cfg.seriesType === 'line') {
          const next = Math.max(1, last.Close + (Math.random() - 0.5) * 2)
          values.push({ Date: ts, Close: next, showBullets: true })
          if (values.length > cfg.maxPoints) values.shift()

          const lastItem = sAny.dataItems[sAny.dataItems.length - 1]
          lastItem?.animate?.({
            key: 'valueYWorking',
            to: next,
            duration: cfg.animMs,
            easing: am5.ease.linear
          })
        } else {
          const open = last.Close
          const close = Math.max(1, open + (Math.random() - 0.5) * 2)
          const high = Math.max(open, close) + Math.random() * 0.6
          const low = Math.min(open, close) - Math.random() * 0.6
          const volume = 100 + Math.round(Math.random() * 50)
          values.push({ Date: ts, Open: open, High: high, Low: low, Close: close, Volume: volume })
          if (values.length > cfg.maxPoints) values.shift()

          const lastItem = sAny.dataItems[sAny.dataItems.length - 1]
          lastItem?.animate?.({
            key: 'valueYWorking',
            to: close,
            duration: cfg.animMs,
            easing: am5.ease.linear
          })
        }

        try {
          const start = x.get('start') ?? 0.8
          const end = x.get('end') ?? 1
          x.zoom(start, end, 60)
        } catch {}
      }, store.charts[id]?.config.updateMs ?? 1000)

      store.setIntervalId(id, intervalId)

      return () => {
        store.cleanupChart(id)
      }
    })

    return () => {
      ids.forEach((id) => store.cleanupChart(id))
    }
  }, [ids, store.charts])

  return (
    <div className="chartsGrid">
      {ids.map((id) => (
        <div key={id} id={id} className="chart" />
      ))}
    </div>
  )
}