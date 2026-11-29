import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, TAU, Tex, clamp, formatSI, sig, trace } from "@/lab"

/** A plain resistor to compare against: its line is flat. */
const R_REF = 1000
const Y_MIN = 0.1
const Y_MAX = 1e7

const ohms = (v: number) => formatSI(v, "Ω")

/** A large multiple in words a reader can take in: "250 倍", "1.9 万倍", "25 億倍". */
function many(x: number): string {
  return x >= 1e8 ? `${sig(x / 1e8, 2)} 億倍` : x >= 1e4 ? `${sig(x / 1e4, 2)} 万倍` : `${sig(x, 2)} 倍`
}

/** Reactance of one capacitor and one inductor across frequency, on log-log axes, next to a resistor that doesn't care. */
export function ReactanceLab() {
  const [freq, setFreq] = React.useState(1000)
  const [cap, setCap] = React.useState(100e-9)
  const [ind, setInd] = React.useState(10e-3)

  const xc = (f: number) => 1 / (TAU * f * cap)
  const xl = (f: number) => TAU * f * ind
  const xcNow = xc(freq)
  const xlNow = xl(freq)
  const ratio = xcNow / xlNow

  const hz = formatSI(freq, "Hz")
  let note: string
  if (ratio >= 100) note = `${hz} は、この 2 つの部品にとって低い周波数です。容量性リアクタンスは ${ohms(xcNow)} で、誘導性リアクタンス ${ohms(xlNow)} の ${many(ratio)} あります。この周波数の信号はインダクタを通りやすく、コンデンサは通りにくくなります。`
  else if (ratio <= 0.01) note = `${hz} は、この 2 つの部品にとって高い周波数です。誘導性リアクタンスは ${ohms(xlNow)} で、容量性リアクタンス ${ohms(xcNow)} の ${many(1 / ratio)} あります。この周波数の信号はコンデンサを通りやすく、インダクタは通りにくくなります。`
  else note = `${hz} では、2 つのリアクタンスの差は 100 倍未満です（容量性 ${ohms(xcNow)}、誘導性 ${ohms(xlNow)}）。2 本の線が交わる周波数が、共振周波数です（共振のレッスンで扱います）。`

  return (
    <Lab
      title="容量性・誘導性リアクタンスと周波数の関係"
      hint="周波数を動かして、丸が 2 本の線に沿って動く様子を見ます。コンデンサとインダクタの大きさを変えると、線全体が上下に動きます。両方の軸が対数目盛りです。"
      onReset={() => {
        setFreq(1000)
        setCap(100e-9)
        setInd(10e-3)
      }}
    >
      <LabStage>
        <Plot
          height={270}
          x={{ min: 10, max: 1e6, log: true, label: "周波数 (Hz)" }}
          y={{ min: Y_MIN, max: Y_MAX, log: true, label: "リアクタンス (Ω)" }}
          series={[
            { fn: xc, label: "容量性リアクタンス Xc", color: trace.second },
            { fn: xl, label: "誘導性リアクタンス XL", color: trace.third },
            { fn: () => R_REF, label: "1 kΩ の抵抗（比較用）", color: trace.ref, dashed: true, width: 1.5 },
          ]}
          lines={[{ x: freq, label: formatSI(freq, "Hz") }]}
          markers={[
            { x: freq, y: clamp(xcNow, Y_MIN, Y_MAX), color: trace.second },
            { x: freq, y: clamp(xlNow, Y_MIN, Y_MAX), color: trace.third },
          ]}
        />
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="周波数 f" value={freq} onChange={setFreq} min={10} max={1e6} log unit="Hz" />
        <SliderField label="コンデンサ C" value={cap} onChange={setCap} min={1e-9} max={10e-6} log snap="E12" unit="F" color={trace.second} />
        <SliderField label="インダクタ L" value={ind} onChange={setInd} min={100e-6} max={100e-3} log snap="E12" unit="H" color={trace.third} />
      </LabControls>
      <LabReadouts>
        <Readout label="容量性リアクタンス Xc" value={ohms(xcNow)} sub={<Tex>{String.raw`1/(2\pi fC)`}</Tex>} color={trace.second} />
        <Readout label="誘導性リアクタンス XL" value={ohms(xlNow)} sub={<Tex>{String.raw`2\pi fL`}</Tex>} color={trace.third} />
        <Readout label="比較：抵抗" value={ohms(R_REF)} sub="周波数に依存しない" color={trace.ref} />
      </LabReadouts>
      <LabNote>{note}</LabNote>
    </Lab>
  )
}
