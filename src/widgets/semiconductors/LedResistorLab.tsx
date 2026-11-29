import * as React from "react"
import { Battery, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Led, Plot, Readout, Resistor, Schematic, Segmented, SliderField, Wire, fixed, formatSI, percent, solveDiodeLoop, trace } from "@/lab"

type Hue = "red" | "green" | "blue" | "white"

/*
 * Each LED is a Shockley junction plus a little series resistance, pinned so
 * that it drops `vf` at 10 mA. Red then reads 1.76 V at 1 mA and 2.08 V at
 * 20 mA; blue / white 2.75 V and 3.15 V — the spread real parts show.
 */
const LEDS: Record<Hue, { name: string; vf: number; nVt: number; rs: number }> = {
  red: { name: "赤", vf: 2.0, nVt: 0.05, rs: 5 },
  green: { name: "緑", vf: 2.2, nVt: 0.05, rs: 6 },
  blue: { name: "青", vf: 3.0, nVt: 0.07, rs: 10 },
  white: { name: "白", vf: 3.0, nVt: 0.07, rs: 10 },
}

/** Vf in the table above is quoted at this current; it is also the current the suggested resistor aims for. */
const I_NOM = 0.01
/** Rated continuous current of an ordinary indicator LED. */
const I_MAX = 0.02

function ledLoop(vs: number, r: number, led: { vf: number; nVt: number; rs: number }) {
  const is = I_NOM / (Math.exp((led.vf - I_NOM * led.rs) / led.nVt) - 1)
  const { vd, id } = solveDiodeLoop(vs, r + led.rs, is, led.nVt)
  return { i: id, v: vd + id * led.rs }
}

const E12 = [1, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2]

/** The smallest E12 value that is not below `v` (v > 0): rounding a current-limiting resistor up is the safe direction. */
function ceilE12(v: number): number {
  const decade = 10 ** Math.floor(Math.log10(v))
  for (const d of [decade, decade * 10]) {
    for (const b of E12) {
      const c = Number((b * d).toPrecision(3))
      if (c >= v * 0.999) return c
    }
  }
  return v
}

/** Supply + resistor + LED: pick the colour, set the resistor, see the current, the glow and what the resistor burns. */
export function LedResistorLab() {
  const [vs, setVs] = React.useState(5)
  const [r, setR] = React.useState(330)
  const [hue, setHue] = React.useState<Hue>("red")
  const led = LEDS[hue]

  const { i, v } = ledLoop(vs, r, led)
  const pr = i * i * r
  const headroom = vs - led.vf
  const suggested = headroom > 0 ? ceilE12(headroom / I_NOM) : null
  const over = i > I_MAX

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (over) {
    tone = "bad"
    note =
      i > 0.1
        ? `電流は ${formatSI(i, "A")} で、上限 20 mA の ${fixed(i / I_MAX, 0)} 倍です。LED はすぐに焼損します。抵抗を大きくしてください。`
        : i > 0.03
          ? `電流は ${formatSI(i, "A")} で、上限 20 mA をはるかに超えています。LED は過熱してすぐ暗くなり、まもなく焼損します。抵抗を大きくしてください。`
          : `電流は ${formatSI(i, "A")} で、定格 20 mA を超えています。すぐには焼けませんが、LED の発熱が増えて寿命が縮みます。抵抗を 1 段大きくしてください。`
  } else if (i < 1e-4 && headroom <= 0) {
    tone = "warn"
    note = `電源は ${fixed(vs, 1)} V しかなく、この LED の順方向電圧（約 ${fixed(led.vf, 1)} V）より低いので、電流はほぼ 0 で点灯しません。抵抗をどれだけ小さくしても効果はありません。`
  } else if (i < 1e-3) {
    tone = "warn"
    note = `電流は ${formatSI(i, "A")} しかなく、LED はとても暗く、明るい場所ではほとんど見えません。抵抗を小さくしてください。`
  } else if (i < 5e-3) {
    note = `電流は ${formatSI(i, "A")}：明るくはありませんが、インジケータには十分で、省電力でもあります。`
  } else {
    tone = "good"
    note = `電流は ${formatSI(i, "A")} で、5〜20 mA の範囲に入っており、明るさは適切です。LED 自身に ${fixed(v, 2)} V がかかり、抵抗が残りの ${fixed(vs - v, 2)} V を分担します。`
  }
  if (!over && i >= 1e-4 && headroom < 0.8) {
    if (tone === "good") tone = "neutral"
    note += "電源電圧と LED の順方向電圧が近すぎます。Vf が少しずれるだけで電流が大きく変わり、この組み合わせでは明るさをそろえにくくなります。"
  }
  if (pr > 0.25) note += `抵抗が ${formatSI(pr, "W")} を消費するので、一般的な 1/4 W の抵抗でも焼けます。`
  else if (pr > 0.1 && !over) note += `抵抗が ${formatSI(pr, "W")} を消費するので、0603 のチップ抵抗（0.1 W）では耐えられません。1 サイズ大きいパッケージにしてください。`

  return (
    <Lab
      title="LED の電流制限抵抗の実験台"
      hint="電源電圧と LED の色を替えて、抵抗を調整します。電流は 20 mA 以下にします。抵抗を最小まで下げるとどうなるか試しましょう。"
      onReset={() => {
        setVs(5)
        setR(330)
        setHue("red")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Battery (40,100) vertical: + (40,70), − (40,130).
           * Resistor (125,40): terminals (95,40) / (155,40).
           * LED (210,100) vertical: anode (210,70), cathode (210,130); its glow reaches 26 px out.
           */}
          <Schematic width={260} height={190} label="電源、電流制限抵抗、LED 1 個を直列につないだ回路">
            <Wire points={[[40, 70], [40, 40], [95, 40]]} current={i} scale={0.02} />
            <Wire points={[[155, 40], [210, 40], [210, 70]]} current={i} scale={0.02} />
            <Wire points={[[210, 130], [210, 160], [40, 160], [40, 130]]} current={i} scale={0.02} />
            <Battery x={40} y={100} rot={90} label="電源" value={`${fixed(vs, 1)} V`} />
            <Resistor x={125} y={40} label={`R = ${formatSI(r, "Ω")}`} />
            <Led x={210} y={100} rot={90} color={hue} brightness={i / I_MAX} label="LED" value={`${fixed(v, 2)} V`} labelSide="left" />
            <Label x={125} y={180} color={over ? trace.power : trace.current}>
              I = {formatSI(i, "A")}
            </Label>
          </Schematic>
          <Plot
            height={220}
            ariaLabel="電流制限抵抗に対する LED 電流の変化を示す曲線"
            x={{ min: 10, max: 10000, log: true, label: "電流制限抵抗 (Ω)" }}
            y={{ min: 0, max: 40, label: "LED 電流 (mA)" }}
            series={[{ fn: (rx) => ledLoop(vs, rx, led).i * 1000, label: `${fixed(vs, 1)} V の電源での${led.name}色 LED の電流`, color: trace.current }]}
            // off-scale currents stay pinned to the top edge; the label still says the real value
            markers={[{ x: r, y: Math.min(i * 1000, 40), label: formatSI(i, "A"), color: over ? trace.power : trace.current }]}
            lines={[{ y: I_MAX * 1000, label: "上限 20 mA", color: trace.power }, ...(suggested != null ? [{ x: suggested, label: `推奨 ${formatSI(suggested, "Ω")}`, color: trace.good }] : [])]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="電源電圧" value={vs} onChange={setVs} min={1.5} max={12} step={0.1} format={(x) => `${fixed(x, 1)} V`} color={trace.voltage} />
        <SliderField label="電流制限抵抗 R" value={r} onChange={setR} min={10} max={10000} log snap="E12" unit="Ω" />
        <ControlField label="LED の色">
          <Segmented
            aria-label="LED の色"
            value={hue}
            onValueChange={setHue}
            options={[
              { value: "red", label: "赤" },
              { value: "green", label: "緑" },
              { value: "blue", label: "青" },
              { value: "white", label: "白" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="LED 電流" value={formatSI(i, "A")} color={over ? trace.power : trace.current} />
        <Readout label="LED 両端の電圧" value={`${fixed(v, 2)} V`} color={trace.voltage} />
        <Readout label="明るさ" value={percent(Math.min(1, i / I_MAX))} sub="20 mA を 100% とする" />
        <Readout label="抵抗の消費電力" value={formatSI(pr, "W")} color={trace.power} />
        <Readout label="推奨抵抗値" value={suggested != null ? formatSI(suggested, "Ω") : "—"} sub={suggested != null ? "10 mA で計算し、大きい側の標準値を選ぶ" : "電源電圧が足りず点灯しない"} color={trace.good} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
