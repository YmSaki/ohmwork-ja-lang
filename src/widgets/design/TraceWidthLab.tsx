import * as React from "react"
import { catVar } from "@/lib/categorical"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Schematic, Segmented, SliderField, Wire, clamp, fixed, formatSI, sig, trace } from "@/lab"

/*
 * IPC-2221 trace sizing:
 *   I = k · ΔT^0.44 · A^0.725      A in mil², k = 0.048 (outer layer) or 0.024 (inner layer)
 *   A = (I / (k · ΔT^0.44))^(1 / 0.725),   width = A / thickness,   1 oz copper = 1.378 mil ≈ 35 μm
 * Resistance of the trace: R = ρ · L / (w · t), ρ(copper) = 1.72e-8 Ω·m.
 */
const MIL_PER_OZ = 1.378
const M_PER_OZ = 35e-6
const MM_PER_MIL = 0.0254
const RHO_CU = 1.72e-8
/** Narrowest trace a low-cost fab will make, in mm (order of magnitude). The resistance uses at least this width. */
const FAB_MIN = 0.15
/** The IPC-2221 charts stop around 400 mil. */
const CHART_MAX = 10

const COPPER = catVar("amber")
const PX_PER_MM = 12
const MAX_PX = 64

type Oz = "0.5" | "1" | "2"
type Layer = "outer" | "inner"

function widthMm(i: number, dT: number, oz: number, layer: Layer) {
  const k = layer === "inner" ? 0.024 : 0.048
  const area = (i / (k * dT ** 0.44)) ** (1 / 0.725)
  return (area / (oz * MIL_PER_OZ)) * MM_PER_MIL
}

const fmtMm = (w: number) => (w >= 10 ? sig(w, 3) : w >= 0.1 ? fixed(w, 2) : sig(w, 2))

/** How wide a trace must be for a given current, and what it costs in resistance and voltage drop. */
export function TraceWidthLab() {
  const [i, setI] = React.useState(1)
  const [dT, setDT] = React.useState(10)
  const [oz, setOz] = React.useState<Oz>("1")
  const [layer, setLayer] = React.useState<Layer>("outer")
  const [len, setLen] = React.useState(50)

  const ounces = Number(oz)
  const need = widthMm(i, dT, ounces, layer)
  const needMil = need / MM_PER_MIL
  const used = Math.max(need, FAB_MIN)
  const r = (RHO_CU * (len / 1000)) / ((used / 1000) * (ounces * M_PER_OZ))
  const drop = i * r
  const heat = i * i * r

  /*
   * Picture (300 × 150), top view at 12 px per mm:
   *   board 10..290 × 10..140; trace centred on y = 66 from pad (46, 66) to pad (254, 66),
   *   at most 64 px wide (y 34..98); width label above it; below, a 0603 part
   *   (1.6 × 0.8 mm = 19.2 × 9.6 px at 40..59.2 × 112..121.6) and a 5 mm scale bar (220..280, y = 117).
   */
  const px = clamp(used * PX_PER_MM, 1.5, MAX_PX)
  const tooWide = used * PX_PER_MM > MAX_PX

  const layerName = layer === "inner" ? "内層" : "外層"
  let tone: "neutral" | "warn" | "bad" = "neutral"
  let note: string
  if (need > CHART_MAX) {
    tone = "bad"
    note = `計算上は幅 ${fmtMm(need)} mm 必要で、IPC-2221 のグラフがカバーする範囲（おおよそ 10 mm 以内）を超えているため、この値は参考程度です。これほどの電流を 1 本の配線で流すべきではありません。広いベタ銅箔にする、銅箔を厚くする、または外層に移します。`
  } else if (need > 3) {
    tone = "warn"
    note = `幅 ${fmtMm(need)} mm 必要です。これだけ太い配線は、ふつうベタ銅箔にします。銅箔を厚くする、外層に替える、許容温度上昇を緩めるなどで、細くできます。`
  } else if (drop > 0.1) {
    tone = "warn"
    note = `温度上昇は問題ありませんが、この ${len} mm の配線では ${formatSI(drop, "V")} の電圧降下が起きます。電源の配線は温度上昇だけでなく電圧降下も見る必要があります。幅を広げるか、配線を短くします。`
  } else if (need < FAB_MIN) {
    note = `温度上昇で計算すると ${fmtMm(need)} mm で済みますが、これは基板メーカーが作れるいちばん細い配線（約 0.1〜0.15 mm）より細いです。このような小電流の配線は、ふつう使う 0.2〜0.25 mm で描けば十分です。下の抵抗値は ${FAB_MIN} mm で計算しています。`
  } else {
    note = `${formatSI(i, "A")} の電流、許容温度上昇 ${dT}°C で、${layerName}の配線は少なくとも幅 ${fmtMm(need)} mm（${sig(needMil, 3)} mil）必要です。${layer === "inner" ? "内層は基板材に包まれて放熱が悪く、同じ電流でも外層よりずっと太くする必要があります。" : "実際に描くときは、さらに余裕を持たせます。"}`
  }

  return (
    <Lab
      title="配線幅の計算機"
      hint="電流、銅箔の厚さ、許容温度上昇を調整して、配線を何 mm の幅で描く必要があるか見ます。次に配線を長くして、抵抗と電圧降下を見ます。"
      onReset={() => {
        setI(1)
        setDT(10)
        setOz("1")
        setLayer("outer")
        setLen(50)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)]">
          <Schematic width={300} height={150} label={`幅 ${fmtMm(used)} mm の配線と、その隣に同じ縮尺で描いた 0603 の抵抗`}>
            <rect x={10} y={10} width={280} height={130} rx={6} fill={catVar("green", true)} stroke="var(--border)" />
            <path d="M46 66H254" stroke={COPPER} strokeWidth={px} strokeLinecap="butt" />
            <circle cx={46} cy={66} r={8} fill={COPPER} stroke="none" />
            <circle cx={254} cy={66} r={8} fill={COPPER} stroke="none" />
            <circle cx={46} cy={66} r={3} fill="var(--background)" stroke="none" />
            <circle cx={254} cy={66} r={3} fill="var(--background)" stroke="none" />
            <Wire points={[[46, 66], [254, 66]]} current={i} scale={10} color="none" />
            <Label x={150} y={66 - px / 2 - 8}>
              配線幅 {fmtMm(used)} mm{tooWide ? "（図に収まらない）" : ""}
            </Label>
            {/* a 0603 part at the same scale */}
            <rect x={40} y={112} width={19.2} height={9.6} fill="var(--background)" strokeWidth={1} />
            <rect x={40} y={112} width={4.5} height={9.6} fill="var(--muted-foreground)" stroke="none" />
            <rect x={54.7} y={112} width={4.5} height={9.6} fill="var(--muted-foreground)" stroke="none" />
            <Label x={66} y={121} anchor="start" muted>
              0603 の抵抗、同じ縮尺
            </Label>
            {/* 5 mm scale bar */}
            <path d="M220 117H280M220 113V121M280 113V121" stroke="var(--muted-foreground)" strokeWidth={1.25} />
            <Label x={250} y={134} muted>
              5 mm
            </Label>
          </Schematic>
          <Plot
            height={200}
            x={{ min: 0, max: 10, label: "電流 (A)" }}
            y={{ min: 0, max: CHART_MAX, label: "必要な配線幅 (mm)" }}
            series={[
              { fn: (a) => widthMm(a, dT, ounces, "outer"), label: "外層", color: trace.current },
              { fn: (a) => widthMm(a, dT, ounces, "inner"), label: "内層", color: trace.second, dashed: true },
            ]}
            markers={[{ x: i, y: Math.min(need, CHART_MAX), label: `${fmtMm(need)} mm`, color: layer === "inner" ? trace.second : trace.current }]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="電流" value={i} onChange={setI} min={0.1} max={10} step={0.1} unit="A" color={trace.current} />
        <SliderField label="許容温度上昇" value={dT} onChange={setDT} min={10} max={60} step={5} unit="°C" />
        <SliderField label="配線の長さ" value={len} onChange={setLen} min={5} max={200} step={5} format={(v) => `${v} mm`} />
        <ControlField label="銅箔の厚さ">
          <Segmented aria-label="銅箔の厚さ" value={oz} onValueChange={setOz} options={[{ value: "0.5", label: "0.5 oz" }, { value: "1", label: "1 oz" }, { value: "2", label: "2 oz" }]} />
        </ControlField>
        <ControlField label="配線はどの層か">
          <Segmented aria-label="配線はどの層か" value={layer} onValueChange={setLayer} options={[{ value: "outer", label: "外層" }, { value: "inner", label: "内層" }]} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="必要な最小配線幅" value={`${fmtMm(need)} mm`} sub={`${sig(needMil, 3)} mil`} />
        <Readout label="配線の抵抗" value={formatSI(r, "Ω")} sub={`幅 ${fmtMm(used)} mm、長さ ${len} mm で計算`} />
        <Readout label="電圧降下" value={formatSI(drop, "V")} color={trace.voltage} sub={`発熱 ${formatSI(heat, "W")}`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
