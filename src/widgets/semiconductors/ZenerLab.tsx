import * as React from "react"
import { Battery, Diode, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Port, Readout, Resistor, Schematic, SliderField, SwitchField, Wire, fixed, formatSI, solveDiodeLoop, trace } from "@/lab"

/*
 * A 5.1 V, 0.5 W zener (BZX55C5V1 class) in breakdown: an exponential knee
 * that passes 5 mA at 5.1 V and gains a decade every 0.23 V, i.e. about 20 Ω
 * of dynamic resistance at 5 mA, 100 Ω at 1 mA. Low-voltage zeners really are
 * this soft.
 */
const VZ = 5.1
const SLOPE = 0.1
const IS_Z = 5e-3 * Math.exp(-VZ / SLOPE)
const P_MAX = 0.5

/** Series resistor + zener, with an optional load across the zener. Thevenin turns it into "a source behind a resistor feeds a diode". */
function regulate(vin: number, r: number, rl: number | null) {
  const vth = rl == null ? vin : (vin * rl) / (r + rl)
  const rth = rl == null ? r : (r * rl) / (r + rl)
  const { vd, id } = solveDiodeLoop(vth, rth, IS_Z, SLOPE)
  return { vout: vd, iz: id, il: rl == null ? 0 : vd / rl, ir: (vin - vd) / r, open: vth }
}

/** The shunt regulator everyone builds first: output follows the input up to 5.1 V, then holds — as long as the zener keeps some current. */
export function ZenerLab() {
  const [vin, setVin] = React.useState(9)
  const [r, setR] = React.useState(330)
  const [loaded, setLoaded] = React.useState(false)
  const [rl, setRl] = React.useState(1000)
  const load = loaded ? rl : null

  const { vout, iz, il, ir, open } = regulate(vin, r, load)
  const pz = vout * iz
  const hot = pz > P_MAX
  const regulating = iz >= 1e-3

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (hot) {
    tone = "bad"
    note = `ツェナーダイオードが ${formatSI(pz, "W")} を消費し、定格電力 0.5 W を超えているので焼損します。直列抵抗が小さすぎます。大きくしてください。`
  } else if (regulating) {
    tone = "good"
    note = `ツェナーダイオードが降伏して導通し、出力を ${fixed(vout, 2)} V に保ちます。余った ${fixed(vin - vout, 2)} V は直列抵抗にかかります。抵抗から ${formatSI(ir, "A")} が流れてきて${loaded ? `、負荷が ${formatSI(il, "A")} を取り、残りの ${formatSI(iz, "A")} がツェナーダイオードに流れます。` : "、すべてツェナーダイオードに流れます。"}`
  } else if (loaded && vin > VZ && open < VZ + 0.2) {
    tone = "warn"
    note = `負荷が電流を取りすぎています。直列抵抗と負荷で分圧すると ${fixed(open, 2)} V しか残らず、ツェナーダイオードに十分な電流（${formatSI(iz, "A")} しかない）が流れず、安定せずに出力が ${fixed(vout, 2)} V まで下がります。直列抵抗を小さくするか、負荷を軽くしてください。`
  } else if (vin > VZ) {
    tone = "warn"
    note = `ツェナーダイオードに ${formatSI(iz, "A")} しか流れず、降伏曲線の曲がり角にあるので、出力（${fixed(vout, 2)} V）は入力につられて揺れます。一般に 1 mA 以上を保ちます。`
  } else {
    note = `入力が 5.1 V に届かず、ツェナーダイオードは降伏せず、ほとんど導通しません。出力は${loaded ? "直列抵抗と負荷の分圧で決まります" : "入力に追従します"}。`
  }

  return (
    <Lab
      title="ツェナーダイオードの実験台"
      hint="入力電圧を 0 から上げて、出力が 5.1 V 付近で「押さえられる」様子を見ます。次に負荷をつなぎ、負荷抵抗を小さくしてみましょう。"
      onReset={() => {
        setVin(9)
        setR(330)
        setLoaded(false)
        setRl(1000)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Battery (40,110) vertical: + (40,80), − (40,140).
           * Resistor R (120,50): terminals (90,50) / (150,50).
           * Output node (200,50). Zener (200,110) pointing up: cathode (200,80), anode (200,140).
           * Load (270,110) vertical: terminals (270,80) / (270,140). Return wire along y = 170.
           */}
          <Schematic width={320} height={190} label="入力電源が直列抵抗を通してツェナーダイオードにつながり、負荷がツェナーダイオードの両端に並列につながる図">
            <Wire points={[[40, 80], [40, 50], [90, 50]]} current={ir} scale={0.03} />
            <Wire points={[[150, 50], [200, 50]]} current={ir} scale={0.03} />
            <Wire points={[[200, 50], [200, 80]]} current={iz} scale={0.03} />
            <Wire points={[[200, 140], [200, 170]]} current={iz} scale={0.03} />
            <Wire points={[[200, 170], [40, 170], [40, 140]]} current={ir} scale={0.03} />
            {loaded ? (
              <>
                <Wire points={[[200, 50], [270, 50], [270, 80]]} current={il} scale={0.03} />
                <Wire points={[[270, 140], [270, 170], [200, 170]]} current={il} scale={0.03} />
                <Resistor x={270} y={110} rot={90} label="負荷" value={formatSI(rl, "Ω")} labelSide="left" />
              </>
            ) : (
              <>
                <Wire points={[[200, 50], [270, 50]]} />
                <Port x={270} y={50} />
              </>
            )}
            <Junction x={200} y={50} />
            <Junction x={200} y={170} />
            <Battery x={40} y={110} rot={90} label="入力" value={`${fixed(vin, 1)} V`} />
            <Resistor x={120} y={50} label="R" value={formatSI(r, "Ω")} />
            <Diode x={200} y={110} rot={270} variant="zener" label="ツェナー" value="5.1 V" labelSide="left" color={hot ? trace.power : undefined} />
            <Label x={236} y={36} color={trace.voltage}>
              出力 {fixed(vout, 2)} V
            </Label>
          </Schematic>
          <Plot
            height={220}
            ariaLabel="入力電圧に対する出力電圧の変化を示す曲線"
            x={{ min: 0, max: 15, label: "入力電圧 (V)" }}
            y={{ min: 0, max: 8, label: "出力電圧 (V)" }}
            series={[
              { fn: (x) => regulate(x, r, load).vout, label: "出力電圧", color: trace.voltage },
              { fn: (x) => (load == null ? x : (x * load) / (r + load)), label: "ツェナーダイオードがない場合の値", color: trace.ref, dashed: true },
            ]}
            markers={[{ x: vin, y: vout, label: `${fixed(vout, 2)} V`, color: trace.voltage }]}
            lines={[{ y: VZ, label: "5.1 V" }]}
          />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="入力電圧" value={vin} onChange={setVin} min={0} max={15} step={0.1} format={(x) => `${fixed(x, 1)} V`} color={trace.voltage} />
        <SliderField label="直列抵抗 R" value={r} onChange={setR} min={47} max={4700} log snap="E12" unit="Ω" />
        <SwitchField label="負荷をつなぐ" checked={loaded} onChange={setLoaded} hint="ツェナーダイオードの両端に並列" />
        <SliderField label="負荷抵抗" value={rl} onChange={setRl} min={100} max={10000} log snap="E12" unit="Ω" disabled={!loaded} />
      </LabControls>
      <LabReadouts>
        <Readout label="出力電圧" value={`${fixed(vout, 2)} V`} color={trace.voltage} />
        <Readout label="ツェナー電流" value={formatSI(iz, "A")} color={trace.current} />
        <Readout label="ツェナーの消費電力" value={formatSI(pz, "W")} color={trace.power} sub="定格 0.5 W" />
        <Readout label="負荷電流" value={loaded ? formatSI(il, "A") : "負荷なし"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
