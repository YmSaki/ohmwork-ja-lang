import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, TAU, Tex, dbV, formatSI, percent, sig, trace, useWidth } from "@/lab"

type Shape = "square" | "saw" | "triangle"
type Scale = "linear" | "db"

const MAX_N = 30
const SAMPLES = 800
/** The readouts quote frequencies for a 1 kHz fundamental. */
const F0 = 1000

/** Fourier sine coefficient of the n-th harmonic, for a wave that swings between −1 and +1. */
function coeff(shape: Shape, n: number): number {
  const odd = n % 2 === 1
  if (shape === "square") return odd ? 4 / (Math.PI * n) : 0
  if (shape === "saw") return ((odd ? 1 : -1) * 2) / (Math.PI * n)
  return odd ? (((n - 1) / 2) % 2 === 0 ? 1 : -1) * (8 / (Math.PI * Math.PI * n * n)) : 0
}

/** Two periods of the ideal wave as corner points. */
const IDEAL: Record<Shape, [number, number][]> = {
  square: [
    [0, 1],
    [0.5, 1],
    [0.5, -1],
    [1, -1],
    [1, 1],
    [1.5, 1],
    [1.5, -1],
    [2, -1],
  ],
  saw: [
    [0, 0],
    [0.5, 1],
    [0.5, -1],
    [1.5, 1],
    [1.5, -1],
    [2, 0],
  ],
  triangle: [
    [0, 0],
    [0.25, 1],
    [0.75, -1],
    [1.25, 1],
    [1.75, -1],
    [2, 0],
  ],
}
/** Mean square of the ideal wave (Parseval: each harmonic of amplitude b carries b²/2 of it). */
const MEAN_SQUARE: Record<Shape, number> = { square: 1, saw: 1 / 3, triangle: 1 / 3 }
const NAME: Record<Shape, string> = { square: "矩形波", saw: "のこぎり波", triangle: "三角波" }

/** The spectrum: one bar per harmonic. Harmonics above `upTo` are drawn faint: they are not in the sum. */
function SpectrumBars({ amps, upTo, scale }: { amps: number[]; upTo: number; scale: Scale }) {
  const [ref, width] = useWidth<HTMLDivElement>(640)
  const height = 210
  const m = { l: 44, r: 14, t: 26, b: 42 }
  const pw = Math.max(40, width - m.l - m.r)
  const ph = height - m.t - m.b
  const slot = pw / MAX_N
  const barW = Math.max(2, slot * 0.62)
  const db = scale === "db"
  // linear: 0 … 1.4 × the wave's peak; dB: −60 … +5 dB relative to that peak
  const lo = db ? -60 : 0
  const hi = db ? 5 : 1.4
  const yOf = (v: number) => m.t + (1 - (v - lo) / (hi - lo)) * ph
  const base = m.t + ph
  const yTicks = db ? [-60, -40, -20, 0] : [0, 0.5, 1]
  const xTicks = [1, 5, 10, 15, 20, 25, 30]
  const cutX = m.l + upTo * slot
  const cutLeft = cutX > m.l + pw - 100
  return (
    <div ref={ref} className="w-full min-w-0">
      <div className="mb-1 flex min-h-5 flex-wrap items-center gap-x-4 gap-y-1 text-caption text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <svg aria-hidden width="10" height="10" className="shrink-0">
            <rect width="10" height="10" rx="2" fill={trace.voltage} />
          </svg>
          足し合わせた高調波
        </span>
        <span className="inline-flex items-center gap-1.5">
          <svg aria-hidden width="10" height="10" className="shrink-0">
            <rect width="10" height="10" rx="2" fill="var(--input)" />
          </svg>
          まだ加えていないもの
        </span>
      </div>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="各次高調波の振幅の棒グラフ" className="block max-w-full select-none">
        <g stroke="var(--border)" strokeWidth="1">
          {yTicks.map((v) => (
            <line key={v} x1={m.l} x2={m.l + pw} y1={yOf(v)} y2={yOf(v)} />
          ))}
        </g>
        <rect x={m.l} y={m.t} width={pw} height={ph} fill="none" stroke="var(--input)" strokeWidth="1" />
        <g className="tabular fill-faint-foreground text-caption">
          {xTicks.map((n) => (
            <text key={n} x={m.l + (n - 0.5) * slot} y={base + 16} textAnchor="middle">
              {n}
            </text>
          ))}
          {yTicks.map((v) => (
            <text key={v} x={m.l - 6} y={yOf(v) + 4} textAnchor="end">
              {sig(v)}
            </text>
          ))}
          <text x={m.l + pw / 2} y={height - 6} textAnchor="middle">
            高調波の次数 n（周波数 = n × 基本波の周波数）
          </text>
          <text x={4} y={14} textAnchor="start">
            {db ? "高調波の振幅 (dB、波形のピークを 0 dB とする)" : "高調波の振幅（波形のピークを 1 とする）"}
          </text>
        </g>
        {amps.map((a, k) => {
          const n = k + 1
          const v = db ? (a > 0 ? dbV(a) : -Infinity) : a
          if (!(v > lo)) return null
          const top = yOf(Math.min(v, hi))
          return (
            <rect key={n} x={m.l + (n - 0.5) * slot - barW / 2} y={top} width={barW} height={base - top} rx={Math.min(2, barW / 2)} fill={n <= upTo ? trace.voltage : "var(--input)"}>
              <title>{`第 ${n} 次高調波、振幅 ${sig(a, 3)}`}</title>
            </rect>
          )
        })}
        <line x1={cutX} x2={cutX} y1={m.t} y2={base} stroke="var(--faint-foreground)" strokeWidth="1.25" strokeDasharray="4 4" />
        <text x={cutX + (cutLeft ? -6 : 6)} y={m.t + 14} textAnchor={cutLeft ? "end" : "start"} className="tabular fill-faint-foreground text-caption">
          {`第 ${upTo} 次まで残す`}
        </text>
      </svg>
    </div>
  )
}

/** Build a square, sawtooth or triangle wave out of sine waves, one harmonic at a time, and watch its spectrum. */
export function FourierLab() {
  const [shape, setShape] = React.useState<Shape>("square")
  const [upTo, setUpTo] = React.useState(5)
  const [scale, setScale] = React.useState<Scale>("linear")

  const amps = React.useMemo(() => Array.from({ length: MAX_N }, (_, k) => Math.abs(coeff(shape, k + 1))), [shape])
  const synth = React.useMemo(() => {
    const pts: [number, number][] = []
    for (let k = 0; k <= SAMPLES; k++) {
      const x = (2 * k) / SAMPLES // time in periods
      let y = 0
      for (let n = 1; n <= upTo; n++) {
        const b = coeff(shape, n)
        if (b !== 0) y += b * Math.sin(TAU * n * x)
      }
      pts.push([x, y])
    }
    return pts
  }, [shape, upTo])

  // which harmonics are actually in the sum (a square wave has no even ones)
  const included = amps.map((a, k) => (a > 0 && k < upTo ? k + 1 : 0)).filter((n) => n > 0)
  const last = included[included.length - 1]
  const power = included.reduce((sum, n) => sum + amps[n - 1] ** 2 / 2, 0)
  const error = Math.sqrt(Math.max(0, MEAN_SQUARE[shape] - power) / MEAN_SQUARE[shape])
  const listed = included.length <= 4 ? `第 ${included.join("、")} 次` : `第 ${included.slice(0, 3).join("、")} … ${last} 次`

  let note: React.ReactNode
  if (shape === "square") {
    if (included.length === 1)
      note = (
        <>
          基本波だけ：振幅が約 1.27（<Tex>{String.raw`4/\pi`}</Tex>）の正弦波です。矩形波と周波数は同じですが、角はまったくありません。
        </>
      )
    else if (last < 10) note = `第 ${last} 次高調波まで加えました。エッジは急になりましたが、平らな部分にはまだ波打ちが残っています。矩形波には奇数次の高調波しかないので、偶数次のところは空いています。`
    else note = `第 ${last} 次高調波まで加えました。かなり矩形波に近づいています。ジャンプの両側にできる小さなとがりは、ジャンプの高さの約 9% で、高調波を増やしても消えず、幅が狭くなるだけです。`
  } else if (shape === "saw") {
    if (included.length === 1)
      note = (
        <>
          基本波だけ。のこぎり波には奇数次も偶数次も高調波があり、振幅は <Tex>{"1/n"}</Tex> で小さくなります。
        </>
      )
    else if (last < 10) note = `第 ${last} 次高調波まで加えました。傾斜の形は整いましたが、ジャンプの部分はまだ丸いままです。ジャンプが急なほど、多くの高次高調波が必要になります。`
    else note = `第 ${last} 次高調波まで加えました。傾斜はかなりまっすぐです。矩形波と同じく、ジャンプの両側の小さなとがりは、高調波を増やしても消えません。`
  } else {
    if (included.length === 1)
      note = (
        <>
          基本波だけでもかなり三角波に似ていて、差はわずか {percent(error)} です。三角波にはジャンプがなく、高調波は <Tex>{"1/n^2"}</Tex> で減衰し、高次の高調波はとても弱くなります。
        </>
      )
    else note = `第 ${last} 次高調波まで加えて、差は ${percent(error, 1)} だけになりました。三角波には角はあってもジャンプはないので、数個の高調波で足ります。`
  }

  return (
    <Lab
      title="正弦波を足し合わせて波形をつくる"
      hint="高調波を 1 つずつ加えて、上の合成波形が理想の波形にどう近づくか、下のスペクトルでどの棒が点灯するかを見ます。"
      onReset={() => {
        setShape("square")
        setUpTo(5)
        setScale("linear")
      }}
    >
      <LabStage>
        <Plot
          height={230}
          x={{ min: 0, max: 2, label: "時間（周期）", ticks: [0, 0.5, 1, 1.5, 2] }}
          y={{ min: -1.5, max: 1.5, label: "電圧 (V)", ticks: [-1, 0, 1] }}
          series={[
            { points: IDEAL[shape], label: `理想的な${NAME[shape]}`, color: trace.ref, dashed: true },
            { points: synth, label: `正弦波 ${included.length} 個の和`, color: trace.voltage },
          ]}
        />
        <div className="mt-4">
          <SpectrumBars amps={amps} upTo={upTo} scale={scale} />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <ControlField label="目標の波形">
          <Segmented
            aria-label="目標の波形"
            value={shape}
            onValueChange={setShape}
            options={[
              { value: "square", label: "矩形波" },
              { value: "saw", label: "のこぎり波" },
              { value: "triangle", label: "三角波" },
            ]}
          />
        </ControlField>
        <SliderField label="何次の高調波まで残すか" value={upTo} onChange={setUpTo} min={1} max={MAX_N} step={1} format={(v) => `第 ${v} 次`} color={trace.voltage} />
        <ControlField label="スペクトルの縦軸">
          <Segmented
            aria-label="スペクトルの縦軸"
            value={scale}
            onValueChange={setScale}
            options={[
              { value: "linear", label: "リニア" },
              { value: "db", label: "デシベル" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="足し合わせた数" value={`正弦波 ${included.length} 個`} sub={listed} color={trace.voltage} />
        <Readout label="最高の周波数成分" value={formatSI(last * F0, "Hz")} sub="基本波を 1 kHz として計算" />
        <Readout label="理想の波形との差" value={percent(error, 1)} sub="二乗平均平方根誤差" />
      </LabReadouts>
      <LabNote>{note}</LabNote>
    </Lab>
  )
}
