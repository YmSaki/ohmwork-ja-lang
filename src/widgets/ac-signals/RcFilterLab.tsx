import * as React from "react"
import { Capacitor, ControlField, Ground, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Port, Readout, Resistor, Schematic, Segmented, SliderField, TAU, Tex, Wire, dbV, fixed, formatSI, percent, sig, trace } from "@/lab"

type Kind = "lp" | "hp"

const DB_FLOOR = -60
const N = 400

/** A large multiple in words a reader can take in: "63 倍", "1.9 万倍". */
function many(x: number): string {
  return x >= 1e4 ? `${sig(x / 1e4, 2)} 万倍` : `${sig(x, 2)} 倍`
}

/** |Vout / Vin| and the phase of Vout relative to Vin (degrees) for a first-order RC filter at f / fc = u. */
function response(kind: Kind, u: number) {
  const gain = (kind === "lp" ? 1 : u) / Math.hypot(1, u)
  const phase = ((kind === "lp" ? -Math.atan(u) : Math.atan(1 / u)) * 180) / Math.PI
  return { gain, phase }
}

/** First-order RC low-pass / high-pass: the Bode plot with the input frequency on it, and what the output looks like in time. */
export function RcFilterLab() {
  const [kind, setKind] = React.useState<Kind>("lp")
  const [r, setR] = React.useState(1500)
  const [c, setC] = React.useState(100e-9)
  const [freq, setFreq] = React.useState(1000)

  const fc = 1 / (TAU * r * c)
  const u = freq / fc
  const { gain, phase } = response(kind, u)
  const gainDb = dbV(gain)
  // rounded for display; "|| 0" turns −0 into 0 so a flat response never reads "−0.0"
  const dbShown = Math.round(gainDb * 10) / 10 || 0
  const phaseShown = Math.round(phase * 10) / 10 || 0

  const { vin, vout } = React.useMemo(() => {
    const vin: [number, number][] = []
    const vout: [number, number][] = []
    const rad = (phase * Math.PI) / 180
    for (let k = 0; k <= N; k++) {
      const x = (2 * k) / N // time in periods of the input
      vin.push([x, Math.sin(TAU * x)])
      vout.push([x, gain * Math.sin(TAU * x + rad)])
    }
    return { vin, vout }
  }, [gain, phase])

  const hz = formatSI(freq, "Hz")
  const fcText = formatSI(fc, "Hz")
  const times = gain >= 0.001 ? `${sig(gain, 3)} 倍` : "0.001 倍未満"
  const left = gain >= 0.001 ? `入力の ${sig(gain, 3)} 倍に減る` : "入力の 1000 分の 1 にも届かない"
  const passed = gain > 0.9995 ? "出力と入力はほぼ同じ大きさ" : `出力は入力の ${percent(gain, 1)}`
  const lp = kind === "lp"
  // how far the input is from the cut-off, on the side where this filter attenuates
  const into = lp ? u : 1 / u

  let tone: "neutral" | "good" | "warn" = "neutral"
  let note: string
  if (into <= 0.2) {
    tone = "good"
    note = lp
      ? `${hz} はカットオフ周波数 ${fcText} よりずっと低く、コンデンサのリアクタンスが抵抗よりはるかに大きいので、信号はほぼそのまま通り、${passed}。`
      : `${hz} はカットオフ周波数 ${fcText} よりずっと高く、コンデンサのリアクタンスが抵抗よりはるかに小さいので、信号はほぼそのまま通り、${passed}。`
  } else if (into < 5) {
    note = `${hz} はカットオフ周波数 ${fcText} の近くです。出力は入力の ${times}（${fixed(dbShown, 1)} dB）で、位相は${lp ? "遅れ" : "進み"} ${fixed(Math.abs(phase), 0)}° です。ちょうどカットオフ周波数では 0.707 倍、45° になります。`
  } else {
    tone = "warn"
    note = lp
      ? `${hz} はカットオフ周波数 ${fcText} の ${many(u)} で、出力は${left}。この区間では、周波数が 10 倍になるごとに出力は 1/10（−20 dB）になります。`
      : `カットオフ周波数 ${fcText} は ${hz} の ${many(1 / u)} で、出力は${left}。この区間では、周波数が 1/10 になるごとに出力は 1/10（−20 dB）になります。`
  }

  /*
   * Schematic, 270 × 160. Signal path along y=50.
   *   Vin port (30, 50), name above it
   *   series part centre (100, 50) → terminals (70, 50) and (130, 50); labels above (baselines y≈20 and 35)
   *   output node (170, 50); Vout port (230, 50), name above it
   *   shunt part centre (170, 100) rot 90 → terminals (170, 70) and (170, 130); labels to its right (x ≥ 186)
   *   ground hangs from (170, 130) down to y=148
   */
  const rText = formatSI(r, "Ω")
  const cText = formatSI(c, "F")

  return (
    <Lab
      title="RC フィルタの実験台"
      hint="入力周波数を動かすと、丸が曲線に沿って動きます。R や C を変えると、カットオフ周波数 fc（縦の破線。曲線がここで −3 dB まで下がる）が左右に動きます。"
      onReset={() => {
        setKind("lp")
        setR(1500)
        setC(100e-9)
        setFreq(1000)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)]">
          <Schematic width={270} height={160} label={lp ? "RC ローパスフィルタ：抵抗が信号経路に直列に入り、コンデンサが出力からグランドへつながる" : "RC ハイパスフィルタ：コンデンサが信号経路に直列に入り、抵抗が出力からグランドへつながる"}>
            <Wire
              points={[
                [30, 50],
                [70, 50],
              ]}
            />
            <Wire
              points={[
                [130, 50],
                [230, 50],
              ]}
            />
            <Wire
              points={[
                [170, 50],
                [170, 70],
              ]}
            />
            {lp ? (
              <>
                <Resistor x={100} y={50} label="R" value={rText} />
                <Capacitor x={170} y={100} rot={90} label="C" value={cText} />
              </>
            ) : (
              <>
                <Capacitor x={100} y={50} label="C" value={cText} />
                <Resistor x={170} y={100} rot={90} label="R" value={rText} />
              </>
            )}
            <Junction x={170} y={50} />
            <Ground x={170} y={130} />
            <Port x={30} y={50} label="Vin" side="top" />
            <Port x={230} y={50} label="Vout" side="top" color={trace.voltage} />
          </Schematic>
          <Plot
            height={230}
            x={{ min: 10, max: 1e6, log: true, label: "周波数 (Hz)" }}
            y={{ min: DB_FLOOR, max: 10, label: "ゲイン (dB)", ticks: [-60, -40, -20, 0] }}
            series={[{ fn: (f) => dbV(response(kind, f / fc).gain), label: "出力 ÷ 入力", color: trace.voltage }]}
            lines={[{ x: fc, label: `fc ${fcText}` }]}
            markers={[
              { x: fc, y: -3.01, color: trace.ref },
              { x: freq, y: Math.max(gainDb, DB_FLOOR), color: trace.voltage },
            ]}
          />
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="フィルタの種類">
          <Segmented
            aria-label="フィルタの種類"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "lp", label: "ローパス" },
              { value: "hp", label: "ハイパス" },
            ]}
          />
        </ControlField>
        <SliderField label="入力周波数 f" value={freq} onChange={setFreq} min={10} max={1e6} log unit="Hz" color={trace.voltage} />
        <SliderField label="抵抗 R" value={r} onChange={setR} min={100} max={100e3} log snap="E12" unit="Ω" />
        <SliderField label="コンデンサ C" value={c} onChange={setC} min={1e-9} max={10e-6} log snap="E12" unit="F" />
      </LabControls>
      <LabStage>
        <Plot
          height={200}
          x={{ min: 0, max: 2, label: "時間（入力信号の周期）", ticks: [0, 0.5, 1, 1.5, 2] }}
          y={{ min: -1.2, max: 1.2, label: "電圧 (V)", ticks: [-1, -0.5, 0, 0.5, 1] }}
          series={[
            { points: vin, label: "入力 Vin、ピーク 1 V", color: trace.ref, dashed: true },
            { points: vout, label: `出力 Vout、ピーク ${formatSI(gain, "V")}`, color: trace.voltage },
          ]}
        />
      </LabStage>
      <LabReadouts>
        <Readout label="カットオフ周波数 fc" value={fcText} sub={<Tex>{String.raw`1/(2\pi RC)`}</Tex>} />
        <Readout label="ゲイン" value={times} sub={`${fixed(dbShown, 1)} dB`} color={trace.voltage} />
        <Readout label="位相のずれ" value={`${fixed(phaseShown, 1)}°`} sub={phaseShown === 0 ? "ほぼ同時" : phaseShown < 0 ? "出力が入力より遅れる" : "出力が入力より進む"} />
        <Readout label="時定数 RC" value={formatSI(r * c, "s")} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
