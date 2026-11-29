import * as React from "react"
import { Capacitor, ControlField, Inductor, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Resistor, Schematic, Segmented, SliderField, Source, TAU, Tex, Wire, fixed, formatSI, tex, trace } from "@/lab"

type Kind = "r" | "c" | "l" | "rc"

/** Fixed parts, the same values the lesson's worked examples use. */
const R = 1000
const C = 100e-9
const L = 10e-3
/** The source: 1 V peak. */
const VP = 1
/** The current trace is drawn at 3/4 height so it stays visible when it lies on top of the voltage. */
const I_DRAWN = 0.75
const N = 400

const ohms = (v: number) => formatSI(v, "Ω")

/** One element across an AC source: who peaks first, the voltage or the current, and by how much. */
export function ImpedancePhaseLab() {
  const [kind, setKind] = React.useState<Kind>("c")
  const [freq, setFreq] = React.useState(1000)

  const xc = 1 / (TAU * freq * C)
  const xl = TAU * freq * L
  // |Z| and how far the current runs ahead of the voltage (degrees; negative = behind)
  const z = kind === "r" ? R : kind === "c" ? xc : kind === "l" ? xl : Math.hypot(R, xc)
  const lead = kind === "r" ? 0 : kind === "c" ? 90 : kind === "l" ? -90 : (Math.atan2(xc, R) * 180) / Math.PI
  const ip = VP / z

  const { v, i } = React.useMemo(() => {
    const v: [number, number][] = []
    const i: [number, number][] = []
    const rad = (lead * Math.PI) / 180
    for (let k = 0; k <= N; k++) {
      const x = (2 * k) / N // time in periods
      v.push([x, Math.sin(TAU * x)])
      i.push([x, I_DRAWN * Math.sin(TAU * x + rad)])
    }
    return { v, i }
  }, [lead])

  const hz = formatSI(freq, "Hz")
  const amps = formatSI(ip, "A")
  const phaseText = lead === 0 ? "同相" : `電流が${lead > 0 ? "進み" : "遅れ"} ${fixed(Math.abs(lead), kind === "rc" ? 1 : 0)}°`
  const nearShort = z < 5

  let note: React.ReactNode
  if (kind === "r") {
    note = `抵抗：電流と電圧は同時にピークに達します。周波数が変わっても、インピーダンスは ${ohms(R)}、電流のピークは ${amps} のままです。`
  } else if (kind === "c") {
    note = nearShort
      ? `コンデンサ：${hz} ではリアクタンスが ${ohms(xc)} しかなく、これだけ高い周波数ではほぼ短絡です。1 V で ${amps} の電流が流れます。位相関係は変わらず、電流は 90° 進んだままです。`
      : `コンデンサ：電流は電圧より 4 分の 1 周期早くピークに達します（90° 進み）。${hz} ではリアクタンスは ${ohms(xc)}、電流のピークは ${amps} です。`
  } else if (kind === "l") {
    note = nearShort
      ? `インダクタ：${hz} ではリアクタンスが ${ohms(xl)} しかなく、これだけ低い周波数ではほぼ電線と同じです。1 V で ${amps} の電流が流れます。位相関係は変わらず、電流は 90° 遅れたままです。`
      : `インダクタ：電流は電圧より 4 分の 1 周期遅れてピークに達します（90° 遅れ）。${hz} ではリアクタンスは ${ohms(xl)}、電流のピークは ${amps} です。`
  } else {
    note =
      xc > 3 * R
        ? `容量性リアクタンス ${ohms(xc)} は抵抗よりずっと大きく、全体のインピーダンス ${ohms(z)} はほぼコンデンサで決まります。電流は ${fixed(lead, 1)}° 進み、全体としてコンデンサに近い振る舞いです。`
        : xc < R / 3
          ? `容量性リアクタンスは ${ohms(xc)} しかなく抵抗よりずっと小さいので、全体のインピーダンス ${ohms(z)} はほぼ抵抗そのものです。電流の進みは ${fixed(lead, 1)}° だけで、全体として抵抗に近い振る舞いです。`
          : (
            <>
              直列にしたインピーダンスは <Tex>{String.raw`\sqrt{R^2 + X_C^2} = ${tex.si(z, "Ω")}`}</Tex>で、単純に足した {ohms(R + xc)} にはなりません。電流は {fixed(lead, 1)}° 進み、抵抗の 0° とコンデンサの 90° の間に入ります。
            </>
          )
  }

  /*
   * Schematic, 250 × 185. Loop: top wire y=50, bottom wire y=170.
   *   source  centre (40, 110) rot 90 → terminals (40, 80) and (40, 140); labels to its right, inside the loop (x ≥ 62)
   *   element centre (180, 110) rot 90 → terminals (180, 80) and (180, 140); labels to its right (x ≥ 195)
   *   RC only: R centre (110, 50) → terminals (80, 50) and (140, 50); labels above (baselines y=20 and 35)
   */
  const element =
    kind === "l" ? (
      <Inductor x={180} y={110} rot={90} label="L" value={formatSI(L, "H")} />
    ) : kind === "r" ? (
      <Resistor x={180} y={110} rot={90} label="R" value={ohms(R)} />
    ) : (
      <Capacitor x={180} y={110} rot={90} label="C" value={formatSI(C, "F")} />
    )

  return (
    <Lab
      title="電圧と電流、どちらが先にピークに達するか"
      hint="交流信号源につなぐ部品を替えて、2 本の曲線のピーク（丸）のどちらが先かを比べます。さらに周波数を動かして、電流の大きさと位相がそれぞれどう変わるか見てください。"
      onReset={() => {
        setKind("c")
        setFreq(1000)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          <Schematic width={250} height={185} label="交流信号源に測定対象の部品をつないだ回路">
            {kind === "rc" ? (
              <>
                <Wire
                  points={[
                    [40, 80],
                    [40, 50],
                    [80, 50],
                  ]}
                />
                <Wire
                  points={[
                    [140, 50],
                    [180, 50],
                    [180, 80],
                  ]}
                />
                <Resistor x={110} y={50} label="R" value={ohms(R)} />
              </>
            ) : (
              <Wire
                points={[
                  [40, 80],
                  [40, 50],
                  [180, 50],
                  [180, 80],
                ]}
              />
            )}
            <Wire
              points={[
                [180, 140],
                [180, 170],
                [40, 170],
                [40, 140],
              ]}
            />
            <Source x={40} y={110} rot={90} kind="ac" label="信号源" value="ピーク 1 V" />
            {element}
          </Schematic>
          <Plot
            height={220}
            x={{ min: 0, max: 2, label: "時間（周期）", ticks: [0, 0.5, 1, 1.5, 2] }}
            y={{ min: -1.25, max: 1.25, label: "電圧と電流（それぞれ自身のピークで正規化）", ticks: [-1, 0, 1] }}
            series={[
              { points: v, label: `電圧、ピーク ${formatSI(VP, "V")}`, color: trace.voltage },
              { points: i, label: `電流、ピーク ${amps}`, color: trace.current, dashed: true },
            ]}
            markers={[
              { x: 1.25, y: 1, color: trace.voltage },
              { x: 1.25 - lead / 360, y: I_DRAWN, color: trace.current },
            ]}
          />
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="信号源につなぐ部品">
          <Segmented
            aria-label="信号源につなぐ部品"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "r", label: "抵抗" },
              { value: "c", label: "コンデンサ" },
              { value: "l", label: "インダクタ" },
              { value: "rc", label: "RC 直列" },
            ]}
          />
        </ControlField>
        <SliderField label="周波数 f" value={freq} onChange={setFreq} min={10} max={1e6} log unit="Hz" />
      </LabControls>
      <LabReadouts>
        <Readout label="インピーダンスの大きさ |Z|" value={ohms(z)} sub={kind === "rc" ? <Tex>{String.raw`\sqrt{R^2 + X_C^2}`}</Tex> : kind === "c" ? "容量性リアクタンス Xc" : kind === "l" ? "誘導性リアクタンス XL" : "抵抗 R"} />
        <Readout label="電流のピーク" value={amps} sub={<Tex>{String.raw`1\,\mathrm{V} / |Z|`}</Tex>} color={trace.current} />
        <Readout label="位相" value={phaseText} sub={lead === 0 ? "ピークが同時" : lead > 0 ? "電流のピークが先" : "電流のピークが後"} />
      </LabReadouts>
      <LabNote tone={nearShort ? "warn" : "neutral"}>{note}</LabNote>
    </Lab>
  )
}
