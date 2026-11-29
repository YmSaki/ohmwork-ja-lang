import { Plot, trace } from "@/lab"

/*
 * Static figure: how much heat the teaching LDO (OW1117-3.3, θJA = 90 °C/W) may dissipate
 * at each ambient temperature, P = (TJ − TA) / θJA, for TJ = 125 °C (recommended) and 150 °C (absolute maximum).
 */
const THETA = 90
const allowed = (tjMax: number) => (ta: number) => Math.max(0, (tjMax - ta) / THETA)

export function DeratingFigure() {
  return (
    <Plot
      height={220}
      x={{ min: -40, max: 150, label: "周囲温度 TA (°C)" }}
      y={{ min: 0, max: 2.2, label: "許容される発熱 (W)" }}
      series={[
        { fn: allowed(125), label: "接合部温度 125 °C 以下（推奨）", color: trace.power },
        { fn: allowed(150), label: "接合部温度 150 °C 以下（限界）", color: trace.ref, dashed: true },
      ]}
      markers={[{ x: 40, y: allowed(125)(40), label: "40 °C で約 0.94 W", color: trace.power }]}
      ariaLabel="ディレーティング曲線：周囲温度が高いほどレギュレータの許容発熱は小さくなる。推奨の接合部温度 125 °C で計算すると、25 °C で約 1.1 W、125 °C で 0 になる"
    />
  )
}
