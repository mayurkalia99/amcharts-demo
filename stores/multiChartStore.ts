import { create } from 'zustand'
import type * as am5 from '@amcharts/amcharts5'
import type * as am5xy from '@amcharts/amcharts5/xy'

type SeriesKind = 'line' | 'candlestick'

export type ChartConfig = {
  id: string
  seriesType: SeriesKind
  updateMs: number
  maxPoints: number
  animMs: number
}

export type ChartRuntime = {
  root: am5.Root | null
  chart: am5xy.XYChart | null
  xAxis: am5xy.DateAxis | null
  yAxis: am5xy.ValueAxis | null
  series: am5xy.LineSeries | am5xy.CandlestickSeries | null
  intervalId?: number
}

type SingleChart = {
  config: ChartConfig
  runtime: ChartRuntime
}

type MultiChartState = {
  charts: Record<string, SingleChart>
  initChart: (id: string, cfg?: Partial<ChartConfig>) => void
  attachRuntime: (id: string, runtime: Partial<ChartRuntime>) => void
  setConfig: (id: string, cfg: Partial<ChartConfig>) => void
  setIntervalId: (id: string, intervalId: number) => void
  cleanupChart: (id: string) => void
}

const defaultConfig: Omit<ChartConfig, 'id'> = {
  seriesType: 'candlestick',
  updateMs: 1000,
  maxPoints: 200,
  animMs: 120
}

export const useMultiChartStore = create<MultiChartState>((set, get) => ({
  charts: {},

  initChart: (id, cfg) => {
    const config: ChartConfig = { id, ...defaultConfig, ...(cfg || {}) }
    set((s) => ({
      charts: {
        ...s.charts,
        [id]: {
          config,
          runtime: {
            root: null,
            chart: null,
            xAxis: null,
            yAxis: null,
            series: null
          }
        }
      }
    }))
  },

  attachRuntime: (id, runtime) => {
    set((s) => {
      const c = s.charts[id]
      if (!c) return s
      return {
        charts: {
          ...s.charts,
          [id]: {
            ...c,
            runtime: { ...c.runtime, ...runtime }
          }
        }
      }
    })
  },

  setConfig: (id, cfg) => {
    set((s) => {
      const c = s.charts[id]
      if (!c) return s
      return {
        charts: {
          ...s.charts,
          [id]: {
            ...c,
            config: { ...c.config, ...cfg }
          }
        }
      }
    })
  },

  setIntervalId: (id, intervalId) => {
    set((s) => {
      const c = s.charts[id]
      if (!c) return s
      return {
        charts: {
          ...s.charts,
          [id]: { ...c, runtime: { ...c.runtime, intervalId } }
        }
      }
    })
  },

  cleanupChart: (id) => {
    const c = get().charts[id]
    if (!c) return
    try {
      if (c.runtime.intervalId) clearInterval(c.runtime.intervalId)
    } catch {}
    try {
      c.runtime.root?.dispose()
    } catch {}
    set((s) => {
      const { [id]: _omit, ...rest } = s.charts
      return { charts: rest }
    })
  }
}))