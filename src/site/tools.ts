import { BatteryMedium, Binary, Combine, Divide, Hourglass, Lightbulb, Omega, Palette, RadioTower, Timer, Volume2, Waves, type LucideIcon } from "lucide-react"

/*
 * The toolbox's list: names, icons, order and search words. The sidebar's ⌘K palette reads it, so it
 * stays free of the calculators themselves (those, with KaTeX, load with the tools page).
 * Ids are URLs (/tools/<id>): don't rename one that has shipped.
 */
export interface ToolMeta {
  id: string
  title: string
  icon: LucideIcon
  /** Extra words the ⌘K palette matches. */
  keywords: string[]
  /** The lesson that explains it: "basics/ohms-law". */
  lesson?: string
}

export const TOOL_GROUPS: { label: string; tools: ToolMeta[] }[] = [
  {
    label: "部品",
    tools: [
      { id: "color-code", title: "抵抗のカラーコード", icon: Palette, keywords: ["color code", "resistor", "カラーコード", "色帯", "読み方", "E24", "E96"], lesson: "components/resistors" },
      { id: "led", title: "LED の電流制限抵抗", icon: Lightbulb, keywords: ["LED", "電流制限抵抗", "current limiting", "順方向電圧"], lesson: "semiconductors/leds-zeners" },
      { id: "series-parallel", title: "抵抗の直列・並列", icon: Combine, keywords: ["series", "parallel", "直列", "並列", "合成抵抗"], lesson: "basics/series-parallel" },
    ],
  },
  {
    label: "回路",
    tools: [
      { id: "ohm", title: "オームの法則と電力", icon: Omega, keywords: ["ohm's law", "V=IR", "オーム", "電流", "電圧", "電力"], lesson: "basics/ohms-law" },
      { id: "divider", title: "分圧回路", icon: Divide, keywords: ["voltage divider", "分圧", "分圧抵抗"], lesson: "basics/voltage-divider" },
      { id: "battery", title: "電池の駆動時間", icon: BatteryMedium, keywords: ["battery", "mAh", "駆動時間", "電池"], lesson: "basics/power-energy" },
    ],
  },
  {
    label: "交流と RF",
    tools: [
      { id: "rc", title: "RC 時定数とカットオフ周波数", icon: Hourglass, keywords: ["RC", "time constant", "cutoff", "時定数", "カットオフ周波数", "フィルタ"], lesson: "ac-signals/rc-filters" },
      { id: "lc", title: "LC 共振周波数", icon: Waves, keywords: ["LC", "resonance", "共振", "共振周波数"], lesson: "ac-signals/resonance" },
      { id: "decibel", title: "デシベル換算", icon: Volume2, keywords: ["dB", "dBm", "decibel", "デシベル"], lesson: "ac-signals/spectrum" },
      { id: "wavelength", title: "周波数と波長", icon: RadioTower, keywords: ["wavelength", "frequency", "波長", "アンテナ", "antenna"], lesson: "rf/em-waves" },
    ],
  },
  {
    label: "デジタルとタイミング",
    tools: [
      { id: "adc", title: "ADC の分解能", icon: Binary, keywords: ["ADC", "LSB", "分解能", "基準電圧"], lesson: "digital/adc-dac" },
      { id: "555", title: "555 無安定発振", icon: Timer, keywords: ["555", "astable", "発振", "デューティ比"], lesson: "analog/oscillators-555" },
    ],
  },
]

/** Every tool in on-screen order. The first is what /tools opens on a wide screen. */
export const TOOLS: ToolMeta[] = TOOL_GROUPS.flatMap((g) => g.tools)

export const toolPath = (id: string) => `/tools/${id}`
