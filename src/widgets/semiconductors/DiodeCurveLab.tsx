import * as React from "react"
import { Battery, ControlField, Diode, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Resistor, Schematic, Segmented, SliderField, Tex, Wire, diodeCurrent, fixed, formatSI, sig, solveDiodeLoop, tex, trace } from "@/lab"

type Kind = "si" | "schottky"

/*
 * Shockley parameters. Silicon follows the 1N4148 SPICE model (Is 2.5 nA,
 * n 1.75 → n·Vt 45 mV): 0.58 V at 1 mA, 0.68 V at 10 mA, 0.79 V at 100 mA.
 * The Schottky is a generic small rectifier: 0.21 / 0.28 / 0.34 V at the same
 * currents, and 200 times the leakage.
 */
const DIODES: Record<Kind, { name: string; variant: "diode" | "schottky"; is: number; nVt: number }> = {
  si: { name: "シリコンダイオード", variant: "diode", is: 2.5e-9, nVt: 0.045 },
  schottky: { name: "ショットキー", variant: "schottky", is: 5e-7, nVt: 0.028 },
}

/*
 * The plot's x axis is stretched the way textbooks draw diode curves: the
 * reverse half spans 10 V, the forward half 1 V. Axis position u is −1…1.
 */
const fromAxis = (u: number) => (u < 0 ? u * 10 : u)
const toAxis = (v: number) => (v < 0 ? v / 10 : v)

/** A source (either polarity) behind a resistor feeds a diode: the I–V curve, the load line and where they meet. */
export function DiodeCurveLab() {
  const [vs, setVs] = React.useState(5)
  const [r, setR] = React.useState(330)
  const [kind, setKind] = React.useState<Kind>("si")
  const d = DIODES[kind]

  const { vd, id } = solveDiodeLoop(vs, r, d.is, d.nVt)
  const vr = vs - vd
  const pr = id * id * r
  const conducting = id > 2e-4
  const hotResistor = pr > 0.25

  let tone: "neutral" | "good" | "warn" = "neutral"
  let note: React.ReactNode
  if (vs === 0) {
    note = "電源電圧が 0 なので、回路に電流は流れません。右へ動かすと順方向、左へ動かすと逆方向です。"
  } else if (vs < 0) {
    note =
      kind === "si"
        ? `逆方向で遮断：電源電圧 ${fixed(-vs, 1)} V がすべてダイオードにかかり、漏れる電流は ${formatSI(-id, "A")} だけで、青い点は動きません。1N4148 のようなシリコンダイオードは、100 V 前後まで降伏しません。`
        : `逆方向で遮断していますが、漏れ電流が ${formatSI(-id, "A")} あり、シリコンダイオードの 200 倍です。順方向電圧が低い代わりに、漏れ電流が大きく、耐圧が低くなります（SS14 は 40 V だけ）。`
  } else if (!conducting) {
    note = `ダイオードの両端は ${fixed(vd, 2)} V しかなく、しきい値に届かないので、電流は ${formatSI(id, "A")} しかなく、ほとんど導通しません。`
  } else {
    tone = "good"
    note = (
      <>
        順方向に導通：ダイオードで {fixed(vd, 2)} V 下がり、残りの {fixed(vr, 2)} V が抵抗にかかります。電流は抵抗で決まります：
        <Tex>{String.raw`\frac{${fixed(vs, 1)}\,\mathrm{V} - ${fixed(vd, 2)}\,\mathrm{V}}{${tex.si(r, "Ω")}} = ${tex.si(id, "A")}`}</Tex>。
        {hotResistor && `抵抗が ${formatSI(pr, "W")} を消費するので注意してください。一般的な 1/4 W の抵抗は焼けます。`}
      </>
    )
    if (hotResistor) tone = "warn"
  }

  return (
    <Lab
      title="ダイオードの電圧・電流特性の実験台"
      hint="電源電圧を正から負へ動かして、丸（動作点）が曲線上をどう動くか見ます。次にショットキーに切り替えて比べましょう。"
      onReset={() => {
        setVs(5)
        setR(330)
        setKind("si")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Battery (40,100) vertical: terminals (40,70) / (40,130); + on top when vs ≥ 0, flipped when negative.
           * Resistor (135,40): terminals (105,40) / (165,40).
           * Diode (230,100) vertical: anode (230,70), cathode (230,130).
           */}
          <Schematic width={280} height={190} label="電源が抵抗 1 本を通してダイオードにつながる回路">
            <Wire points={[[40, 70], [40, 40], [105, 40]]} current={id} scale={0.05} />
            <Wire points={[[165, 40], [230, 40], [230, 70]]} current={id} scale={0.05} />
            <Wire points={[[230, 130], [230, 160], [40, 160], [40, 130]]} current={id} scale={0.05} />
            <Battery x={40} y={100} rot={vs >= 0 ? 90 : 270} label={vs < 0 ? "電源（逆接続）" : "電源"} value={`${fixed(Math.abs(vs), 1)} V`} />
            <Resistor x={135} y={40} label={`R = ${formatSI(r, "Ω")}`} />
            <Diode x={230} y={100} rot={90} variant={d.variant} label={d.name} value={`${fixed(vd, 2)} V`} labelSide="left" />
            <Label x={135} y={180} color={trace.current}>
              I = {formatSI(id, "A")}
            </Label>
          </Schematic>
          <div className="min-w-0">
            <Plot
              height={230}
              samples={400}
              ariaLabel="ダイオードの電圧・電流特性曲線、負荷線、動作点"
              x={{ min: -1, max: 1, ticks: [-1, -0.5, 0, 0.5, 1], format: (u) => sig(fromAxis(u), 2), label: "ダイオード両端の電圧 (V)" }}
              y={{ min: -20, max: 100, ticks: [-20, 0, 20, 40, 60, 80, 100], format: (v) => sig(v, 3), label: "電流 (mA)" }}
              series={[
                {
                  // stop a little above the frame: the exponential reaches astronomical values at 1 V
                  fn: (u) => {
                    const ma = diodeCurrent(fromAxis(u), d.is, d.nVt) * 1000
                    return ma > 200 ? Number.NaN : ma
                  },
                  label: `${d.name}の電圧・電流特性`,
                  color: trace.current,
                },
                {
                  // drawn only on the side the source is on, where it meets the curve
                  fn: (u) => ((vs >= 0 ? u >= 0 : u <= 0) ? ((vs - fromAxis(u)) / r) * 1000 : Number.NaN),
                  label: "負荷線（電源と抵抗）",
                  color: trace.ref,
                  dashed: true,
                },
              ]}
              markers={[{ x: toAxis(vd), y: id * 1000, label: `${fixed(vd, vs < 0 ? 1 : 2)} V，${formatSI(id, "A")}`, color: trace.current }]}
              lines={[
                { x: -1, label: "逆方向" },
                { x: 0, label: "順方向" },
              ]}
            />
            <p className="mt-1 text-caption text-muted-foreground">横軸は左右で目盛りが違います。逆方向は 1 目盛り 5 V、順方向は 1 目盛り 0.5 V です。</p>
          </div>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="電源電圧" value={vs} onChange={setVs} min={-10} max={10} step={0.1} format={(v) => `${fixed(v, 1)} V`} color={trace.voltage} />
        <SliderField label="直列抵抗 R" value={r} onChange={setR} min={100} max={10000} log snap="E12" unit="Ω" />
        <ControlField label="ダイオードの種類">
          <Segmented
            aria-label="ダイオードの種類"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "si", label: "シリコンダイオード" },
              { value: "schottky", label: "ショットキー" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="ダイオード両端の電圧" value={`${fixed(vd, 2)} V`} color={trace.voltage} />
        <Readout label="電流" value={formatSI(id, "A")} color={trace.current} />
        <Readout label="抵抗の電圧" value={`${fixed(vr, 2)} V`} />
        <Readout label="状態" value={vs < 0 ? "逆方向で遮断" : conducting ? "順方向で導通" : "未導通"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
