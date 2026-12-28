// 按需引入 ECharts 模块，减少打包体积
import * as echarts from 'echarts/core'
import { BarChart, LineChart, LinesChart, MapChart, PieChart, ScatterChart } from 'echarts/charts'
import {
  GeoComponent,
  GridComponent,
  LegendComponent,
  TitleComponent,
  TooltipComponent,
  VisualMapComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'

echarts.use([
  BarChart,
  LineChart,
  LinesChart,
  MapChart,
  PieChart,
  ScatterChart,
  GeoComponent,
  GridComponent,
  LegendComponent,
  TitleComponent,
  TooltipComponent,
  VisualMapComponent,
  CanvasRenderer,
])

export { echarts }

export const COLORS = {
  text: '#d7dae0',
  muted: '#8b919c',
  grid: '#2c3038',
  red: '#e5484d',
  redSoft: '#ff8a8e',
  palette: ['#e5484d', '#f2a541', '#4cc3a5', '#5b9cf2', '#b18cf2', '#e57ec2', '#8fbf5a', '#f27f5b', '#59c2d9', '#c9b458', '#9aa3b2', '#d46a6a'],
}

export const baseTooltip = {
  backgroundColor: 'rgba(22,24,28,0.96)',
  borderColor: '#3a3f48',
  textStyle: { color: COLORS.text, fontSize: 12 },
  confine: true,
}
