import MultiCharts from '../components/MultiCharts'

export default function Page() {
  return (
    <main>
      <MultiCharts chartsCount={4} seriesType="candlestick" />
    </main>
  )
}