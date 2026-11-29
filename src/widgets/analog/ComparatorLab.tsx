import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, OpAmp, Plot, Port, Rail, Readout, Schematic, Segmented, SliderField, TAU, Wire, clamp, dbV, fixed, formatSI, percent, sig, trace } from "@/lab"

const RAIL = 5 // supply rails are ±5 V; the output cannot go past them
const AMP = 3 // input sine amplitude, volts
const PERIOD = 20 // ms (50 Hz)
const WINDOW = 40 // ms shown: two periods
const SAMPLES = 800

type Feed = "plus" | "minus"

const vin = (t: number) => AMP * Math.sin((TAU * t) / PERIOD)
const gainText = (a: number) => (a >= 10000 ? `${sig(a / 10000)} 万倍` : `${sig(a)} 倍`)

/** An op-amp with no feedback: Vout = A·(V+ − V−), clipped at the rails. With A ≈ 100 000 that is a comparator. */
export function ComparatorLab() {
  const [vref, setVref] = React.useState(1)
  const [gain, setGain] = React.useState(100000)
  const [feed, setFeed] = React.useState<Feed>("plus")

  const output = React.useMemo(() => {
    const pts: [number, number][] = []
    for (let k = 0; k <= SAMPLES; k++) {
      const t = (WINDOW * k) / SAMPLES
      const diff = feed === "plus" ? vin(t) - vref : vref - vin(t)
      pts.push([t, clamp(gain * diff, -RAIL, RAIL)])
    }
    return pts
  }, [vref, gain, feed])

  // share of the time the signal is above the reference
  const above = vref >= AMP ? 0 : vref <= -AMP ? 1 : 0.5 - Math.asin(vref / AMP) / Math.PI
  const positive = feed === "plus" ? above : 1 - above
  const stuck = above === 0 || above === 1
  const linear = RAIL / gain

  let tone: "neutral" | "warn" = "neutral"
  let note: string
  if (gain < 1000) {
    tone = "warn"
    note = `開ループゲインは ${gainText(gain)} しかなく、入力差が ±${formatSI(linear, "V")} に達して初めて出力が電源レールに張りつき、波形には入力の形が残ります。実際のオペアンプのゲインは 10 万倍前後で、この遷移区間は見えないほど狭くなります。`
  } else if (stuck) {
    note = `基準電圧が入力の${vref > 0 ? "最高点（+3 V）より高い" : "最低点（−3 V）より低い"}ため、2 つの入力端のどちらが高いかは変わらず、出力は ${positive === 1 ? "+5 V" : "−5 V"} のままです。`
  } else if (feed === "plus") {
    note = `Vin が ${fixed(vref, 1)} V より高いと、非反転入力（+）が反転入力（−）より高くなり、出力は +5 V に跳ね上がります。低いと −5 V に落ちます。中間の状態はありません。`
  } else {
    note = `信号を反転入力（−）に切り替えました。Vin が ${fixed(vref, 1)} V より高いと出力は逆に −5 V に落ち、低いときに +5 V になります。`
  }

  return (
    <Lab
      title="開ループのオペアンプをコンパレータとして使う"
      hint="基準電圧を動かして、出力がどこで反転するか見ます。次に開ループゲインを小さくして、なぜコンパレータらしくなくなるかを確かめます。"
      onReset={() => {
        setVref(1)
        setGain(100000)
        setFeed("plus")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Op-amp centre (134, 85): upper input (94, 71), lower input (94, 99), output (178, 85).
           * Supply pins leave the triangle's sloped edges at x = 134: top edge y ≈ 70, bottom edge y ≈ 100.
           */}
          <Schematic width={262} height={156} label="帰還のないオペアンプ：一方の入力端に信号、もう一方に基準電圧をつなぐ">
            <Wire points={[[24, 71], [94, 71]]} />
            <Wire points={[[24, 99], [94, 99]]} />
            <Wire points={[[178, 85], [214, 85]]} />
            <Wire points={[[134, 45], [134, 70]]} />
            <Wire points={[[134, 100], [134, 125]]} />
            <Rail x={134} y={45} label="+5 V" />
            <path d="M126 125H142" />
            <Label x={134} y={142}>
              −5 V
            </Label>
            <OpAmp x={134} y={85} plusOnTop={feed === "plus"} />
            <Port x={24} y={71} color={trace.voltage} />
            <Port x={24} y={99} />
            <Port x={214} y={85} label="Vout" color={trace.second} />
            <Label x={56} y={62} color={trace.voltage}>
              Vin
            </Label>
            <Label x={56} y={118} muted>
              Vref = {fixed(vref, 1)} V
            </Label>
          </Schematic>
          <Plot
            height={230}
            x={{ min: 0, max: WINDOW, label: "時間 (ms)" }}
            y={{ min: -6, max: 6, label: "電圧 (V)", ticks: [-5, -2.5, 0, 2.5, 5] }}
            series={[
              { fn: vin, label: "入力 Vin", color: trace.voltage },
              { fn: () => vref, label: "基準 Vref", color: trace.ref, dashed: true },
              { points: output, label: "出力 Vout", color: trace.second },
            ]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="基準電圧 Vref" value={vref} onChange={setVref} min={-4} max={4} step={0.1} format={(v) => `${fixed(v, 1)} V`} />
        <SliderField label="開ループゲイン A" value={gain} onChange={setGain} min={1} max={1000000} log format={gainText} />
        <ControlField label="信号 Vin のつなぎ先">
          <Segmented
            aria-label="信号をつなぐ入力端"
            value={feed}
            onValueChange={setFeed}
            options={[
              { value: "plus", label: "非反転入力 +" },
              { value: "minus", label: "反転入力 −" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="開ループゲイン" value={gainText(gain)} sub={`${fixed(dbV(gain), 0)} dB`} />
        <Readout label="飽和しない入力差" value={`±${formatSI(linear, "V")}`} sub="超えると電源レールに張りつく" />
        <Readout label="出力が正の時間" value={percent(positive)} color={trace.second} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
