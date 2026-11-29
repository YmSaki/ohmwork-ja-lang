import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, TAU, Tex, formatSI, sig, tex, trace } from "@/lab"

type Shape = "sine" | "square" | "triangle"

/** The screen always shows the same 4 ms, so a higher frequency packs more cycles into it. */
const WINDOW_MS = 4

const volts = (v: number) => formatSI(v, "V")

/** The waveform as [time in ms, volts]. Square and triangle waves get exact corner points so edges stay sharp. */
function waveform(shape: Shape, amp: number, offset: number, freq: number, duty: number): [number, number][] {
  const period = 1000 / freq
  const pts: [number, number][] = []
  if (shape === "sine") {
    const n = 800
    for (let k = 0; k <= n; k++) {
      const t = (WINDOW_MS * k) / n
      pts.push([t, offset + amp * Math.sin((TAU * t) / period)])
    }
    return pts
  }
  if (shape === "triangle") {
    // a corner every quarter period: centre, top, centre, bottom … (the plot clips what runs past the window)
    const levels = [0, 1, 0, -1]
    for (let k = 0; (k - 1) * (period / 4) < WINDOW_MS; k++) pts.push([(k * period) / 4, offset + amp * levels[k % 4]])
    return pts
  }
  const hi = offset + amp
  const lo = offset - amp
  for (let k = 0; k * period < WINDOW_MS; k++) {
    const t0 = k * period
    const fall = t0 + duty * period
    pts.push([t0, hi], [fall, hi], [fall, lo], [t0 + period, lo])
  }
  return pts
}

/** A function generator feeding a scope: pick a shape, set amplitude / frequency / offset, read Vpp, RMS, period and mean. */
export function WaveformLab() {
  const [shape, setShape] = React.useState<Shape>("sine")
  const [amp, setAmp] = React.useState(3)
  const [freq, setFreq] = React.useState(500)
  const [offset, setOffset] = React.useState(0)
  const [dutyPct, setDutyPct] = React.useState(50)

  const duty = dutyPct / 100
  const points = React.useMemo(() => waveform(shape, amp, offset, freq, duty), [shape, amp, offset, freq, duty])

  const vmax = offset + amp
  const vmin = offset - amp
  // mean = the DC part; the AC part's RMS depends on the shape; the two add like the sides of a right triangle
  const mean = shape === "square" ? offset + amp * (2 * duty - 1) : offset
  const acRms = shape === "sine" ? amp / Math.SQRT2 : shape === "triangle" ? amp / Math.sqrt(3) : 2 * amp * Math.sqrt(duty * (1 - duty))
  const rms = Math.hypot(mean, acRms)
  const period = 1 / freq

  const unipolar = vmin >= -1e-9
  const rmsHint =
    amp === 0
      ? "直流の実効値はその値そのもの"
      : Math.abs(mean) > 1e-9
        ? `うち交流成分は ${volts(acRms)}`
        : shape === "sine"
          ? "振幅 × 0.707"
          : shape === "triangle"
            ? "振幅 × 0.577"
            : "矩形波：振幅に等しい"

  let tone: "neutral" | "good" = "neutral"
  let note: React.ReactNode
  if (amp === 0) {
    note = `振幅が 0 なので、波形は平らな線になりました。これは ${volts(offset)} の直流で、電圧は時間とともに変わりません。`
  } else if (unipolar && vmax <= 3.3 + 1e-9) {
    tone = "good"
    note = "波形全体が 0〜3.3 V の範囲に収まり、負の電圧がないので、3.3 V マイコンの ADC ピンにそのまま入力できます。"
  } else if (shape === "square") {
    note = `矩形波は 1 周期のうち ${sig(dutyPct, 3)}% の時間を ${volts(vmax)} にとどまり、残りの時間を ${volts(vmin)} にとどまるので、平均値は ${volts(mean)} です。`
  } else if (unipolar) {
    note = `オフセットが波形全体を 0 V より上に持ち上げています。電圧は上下していますが、向きは変わりません。実効値 ${volts(rms)} には直流成分も含まれます。`
  } else if (offset !== 0) {
    note = `波形は ${volts(offset)} を中心に上下に振れ、平均値はこのオフセットです。実効値 ${volts(rms)} は、直流成分と交流成分を合成したものです。`
  } else if (shape === "sine") {
    note = (
      <>
        正弦波の実効値は振幅の 0.707 倍です：<Tex>{String.raw`${tex.si(amp, "V")} \times 0.707 = ${tex.si(rms, "V")}`}</Tex>。抵抗に出させる熱は、{volts(rms)} の直流と同じです。
      </>
    )
  } else {
    note = (
      <>
        三角波の実効値は振幅の 0.577 倍です：<Tex>{String.raw`${tex.si(amp, "V")} \times 0.577 = ${tex.si(rms, "V")}`}</Tex>。振幅が同じなら、正弦波より発熱は少なくなります。
      </>
    )
  }

  return (
    <Lab
      title="波形パラメータの実験台"
      hint="波形を切り替え、振幅、周波数、オフセットを調整します。2 本の横の破線が波形の最高点と最低点で、その間隔がピーク間電圧です。縦の破線は 1 周期を示します。"
      onReset={() => {
        setShape("sine")
        setAmp(3)
        setFreq(500)
        setOffset(0)
        setDutyPct(50)
      }}
    >
      <LabStage>
        <Plot
          height={250}
          x={{ min: 0, max: WINDOW_MS, label: "時間 (ms)" }}
          y={{ min: -8, max: 8, label: "電圧 (V)", ticks: [-8, -4, 0, 4, 8] }}
          series={[
            { points, label: "電圧", color: trace.voltage },
            {
              points: [
                [0, mean],
                [WINDOW_MS, mean],
              ],
              label: "平均値",
              color: trace.second,
              dashed: true,
              width: 1.5,
            },
          ]}
          lines={amp > 0 ? [{ x: period * 1000, label: `周期 ${formatSI(period, "s")}` }, { y: vmax, label: `最高 ${volts(vmax)}` }, { y: vmin }] : []}
        />
      </LabStage>
      <LabControls>
        <ControlField label="波形">
          <Segmented
            aria-label="波形"
            value={shape}
            onValueChange={setShape}
            options={[
              { value: "sine", label: "正弦波" },
              { value: "square", label: "矩形波" },
              { value: "triangle", label: "三角波" },
            ]}
          />
        </ControlField>
        <SliderField label="振幅（ピーク）" value={amp} onChange={setAmp} min={0} max={5} step={0.05} unit="V" color={trace.voltage} />
        <SliderField label="周波数" value={freq} onChange={setFreq} min={250} max={2500} step={50} unit="Hz" />
        <SliderField label="直流オフセット" value={offset} onChange={setOffset} min={-3} max={3} step={0.05} unit="V" color={trace.second} />
        <SliderField label="デューティ比（矩形波のみ有効）" value={dutyPct} onChange={setDutyPct} min={5} max={95} step={1} unit="%" disabled={shape !== "square"} />
      </LabControls>
      <LabReadouts>
        <Readout label="ピーク間電圧" value={volts(2 * amp)} sub={`${volts(vmin)} 〜 ${volts(vmax)}`} color={trace.voltage} />
        <Readout label="実効値" value={volts(rms)} sub={rmsHint} />
        <Readout label="周期" value={formatSI(period, "s")} sub={<Tex>{`1/${tex.si(freq, "Hz")}`}</Tex>} />
        <Readout label="平均値" value={volts(mean)} sub={shape === "square" ? "デューティ比で変わる" : "直流オフセットに等しい"} color={trace.second} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
