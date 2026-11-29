import * as React from "react"
import { Battery, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Resistor, Schematic, Segmented, SliderField, Tex, Wire, clamp, formatSI, percent, sig, trace } from "@/lab"

/** Rated power of the resistor on the bench: the three sizes the lesson's table talks about. */
const RATINGS = [
  { value: "0.1", label: "1/10 W", watts: 0.1, name: "1/10 W（0603 チップ）" },
  { value: "0.25", label: "1/4 W", watts: 0.25, name: "1/4 W（一般的なリード品）" },
  { value: "1", label: "1 W", watts: 1, name: "1 W" },
] as const
type RatingId = (typeof RATINGS)[number]["value"]

/**
 * Battery + resistor loop where the resistor heats up with P = V² / R, beside
 * the P–V parabola. Push the voltage up and the part goes past its rating.
 */
export function PowerLab() {
  const [v, setV] = React.useState(5)
  const [r, setR] = React.useState(100)
  const [ratingId, setRatingId] = React.useState<RatingId>("0.25")
  const rating = RATINGS.find((x) => x.value === ratingId) ?? RATINGS[1]

  const i = v / r
  const p = v * i
  const ratio = p / rating.watts // 1 = exactly at the rating
  // the body shifts from the normal ink to the "heat" colour as it nears its rating, then starts to glow
  const heat = clamp(ratio, 0, 1)
  const bodyColor = `color-mix(in oklab, ${trace.power} ${Math.round(heat * 100)}%, var(--foreground))`
  const glow = clamp(ratio, 0, 3)

  let tone: "neutral" | "good" | "warn" | "bad" = "good"
  let note: string
  if (p === 0) {
    tone = "neutral"
    note = "電圧が 0 なので電流は流れず、抵抗は発熱しません。"
  } else if (ratio <= 0.5) {
    note = `電力は ${formatSI(p, "W")} で、定格 ${rating.label} の ${percent(ratio)} です。半分以内に収まっていて余裕があり、長く使えます。`
  } else if (ratio <= 1) {
    tone = "warn"
    note = `電力は ${formatSI(p, "W")} で、定格 ${rating.label} の ${percent(ratio)} まで使っています。超えてはいませんが、抵抗はかなり熱くなります。設計では定格の半分程度までにするのが普通です。`
  } else if (ratio <= 2) {
    tone = "bad"
    note = `電力は ${formatSI(p, "W")} で、定格の ${rating.label} を超えています（${percent(ratio)}）。抵抗は過熱して変色し、抵抗値がずれ、長く使えば焼損します。定格電力の大きい抵抗に替えるか、抵抗値を大きくしてください。`
  } else {
    tone = "bad"
    note = `電力は ${formatSI(p, "W")} で、定格 ${rating.label} の ${sig(ratio, 2)} 倍です。この抵抗はすぐに煙を出して焼損します。`
  }

  return (
    <Lab
      title="抵抗の発熱実験台"
      hint="電圧と抵抗を調整して、抵抗にかかる電力を見ます。電圧を上げると、電力がどれだけ急に増えるかに注目してください。"
      onReset={() => {
        setV(5)
        setR(100)
        setRatingId("0.25")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
            Same loop as the Ohm's law bench. Battery (40, 90): + at (40, 60), − at (40, 120).
            Resistor (210, 90): terminals (210, 60) and (210, 120). Heat lines sit right of it (x 226–240).
          */}
          <Schematic width={250} height={180} label="電池に抵抗をつなぎ、電力が上がるほど抵抗が赤くなる図">
            <Label x={125} y={19} color={trace.current}>
              I = {formatSI(i, "A")}
            </Label>
            {glow > 0.25 && <circle cx={210} cy={90} r={12 + glow * 5} fill={trace.power} stroke="none" opacity={0.06 + glow * 0.09} />}
            <Wire points={[[40, 60], [40, 30], [210, 30], [210, 60]]} current={i} scale={0.05} />
            <Wire points={[[210, 120], [210, 150], [40, 150], [40, 120]]} current={i} scale={0.05} />
            <Battery x={40} y={90} rot={90} label="電池" value={formatSI(v, "V")} />
            <Resistor x={210} y={90} rot={90} label="抵抗" value={formatSI(r, "Ω")} labelSide="left" color={bodyColor} />
            {ratio > 1 && (
              <g stroke={trace.power} strokeWidth={1.5} opacity={clamp(ratio - 0.6, 0.4, 1)}>
                <path d="M228 108q-5 -6 0 -12t0 -12t0 -12" />
                <path d="M239 108q-5 -6 0 -12t0 -12t0 -12" />
              </g>
            )}
            <Label x={125} y={136} color={trace.power}>
              P = {formatSI(p, "W")}
            </Label>
          </Schematic>
          <Plot
            height={200}
            x={{ min: 0, max: 12, label: "電圧 (V)" }}
            y={{ min: 0, max: 1.5, label: "電力 (W)" }}
            series={[{ fn: (x) => (x * x) / r, label: `${formatSI(r, "Ω")} の抵抗の電力 P = V² ÷ R`, color: trace.power }]}
            lines={[{ y: rating.watts, label: `定格 ${rating.label}` }]}
            markers={[{ x: v, y: p, label: formatSI(p, "W"), color: trace.power }]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="電圧 V" value={v} onChange={setV} min={0} max={12} step={0.1} unit="V" color={trace.voltage} />
        <SliderField label="抵抗 R" value={r} onChange={setR} min={100} max={10000} log snap="E12" unit="Ω" />
        <ControlField label="抵抗の定格電力">
          <Segmented aria-label="抵抗の定格電力" size="sm" value={ratingId} onValueChange={setRatingId} options={RATINGS.map((x) => ({ value: x.value, label: x.label }))} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label={<>電流 <Tex>{"I = V/R"}</Tex></>} value={formatSI(i, "A")} color={trace.current} />
        <Readout label={<>電力 <Tex>{"P = VI"}</Tex></>} value={formatSI(p, "W")} color={trace.power} />
        <Readout label="定格電力に対する割合" value={percent(ratio)} sub={`定格 ${rating.name}`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
