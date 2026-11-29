import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, fixed, trace } from "@/lab"
import { smoothNoise } from "./shared"

/** The bits being sent, one after another. */
const BITS = [1, 0, 1, 1, 0, 0, 1, 0, 1, 1, 1, 0, 0, 1, 0, 1] as const
/** Waveform samples per bit. */
const SPB = 20
/** Single-ended signalling: 0 V / 3.3 V, receiver threshold half way. */
const V_HIGH = 3.3
const V_TH = V_HIGH / 2
/** Differential pair: each line swings ±1 V around 2.5 V, in opposite directions, so A − B is ±2 V. */
const V_CM = 2.5
const V_SWING = 1
const FIRST_SEED = 1
const Y_AXIS = { min: -5, max: 8, ticks: [-4, 0, 4, 8] }
const X_TICKS = [0, 4, 8, 12, 16]

/** Interference picked up along the cable, scaled so its largest excursion is exactly 1. Repeatable for a given seed. */
function noiseShape(seed: number): number[] {
  const raw: number[] = []
  for (let i = 0; i <= BITS.length * SPB; i++) {
    const t = i / SPB
    raw.push(0.6 * smoothNoise(t * 0.9, seed * 3 + 1) + 0.4 * smoothNoise(t * 2.7, seed * 3 + 2))
  }
  const peak = Math.max(...raw.map(Math.abs)) || 1
  return raw.map((v) => v / peak)
}

/** A row of received bits; the wrong ones are underlined and coloured. */
function BitRow({ label, bits }: { label: string; bits: number[] }) {
  return (
    <div className="flex items-baseline gap-3">
      <span className="w-16 shrink-0 text-caption text-muted-foreground">{label}</span>
      <span className="tabular flex flex-wrap gap-x-2 text-body font-medium">
        {[0, 4, 8, 12].map((g) => (
          <span key={g}>
            {bits.slice(g, g + 4).map((b, k) =>
              b === BITS[g + k] ? (
                <span key={k}>{b}</span>
              ) : (
                <span key={k} className="text-destructive underline decoration-2 underline-offset-4">
                  {b}
                </span>
              ),
            )}
          </span>
        ))}
      </span>
    </div>
  )
}

/**
 * The same interference on a single wire and on a differential pair. On one
 * wire it pushes bits across the threshold; on the pair it lands on both
 * lines alike and drops out of the difference.
 */
export function DifferentialLab() {
  const [amp, setAmp] = React.useState(2.5)
  const [seed, setSeed] = React.useState(FIRST_SEED)

  const shape = React.useMemo(() => noiseShape(seed), [seed])
  const single: [number, number][] = []
  const lineA: [number, number][] = []
  const lineB: [number, number][] = []
  const diff: [number, number][] = []
  shape.forEach((n, i) => {
    const bit = BITS[Math.min(BITS.length - 1, Math.floor(i / SPB))]
    const x = i / SPB
    const swing = bit ? V_SWING : -V_SWING
    const a = V_CM + swing + amp * n
    const b = V_CM - swing + amp * n
    single.push([x, bit * V_HIGH + amp * n])
    lineA.push([x, a])
    lineB.push([x, b])
    diff.push([x, a - b])
  })
  // both receivers look at the middle of each bit
  const centre = (k: number) => k * SPB + SPB / 2
  const singleRx = BITS.map((_, k) => (single[centre(k)][1] > V_TH ? 1 : 0))
  const diffRx = BITS.map((_, k) => (diff[centre(k)][1] > 0 ? 1 : 0))
  const singleErrors = singleRx.filter((b, k) => b !== BITS[k]).length
  const diffErrors = diffRx.filter((b, k) => b !== BITS[k]).length
  const wrong = BITS.map((_, k) => k).filter((k) => singleRx[k] !== BITS[k])

  let tone: "neutral" | "good" | "bad" = "good"
  let note: string
  if (singleErrors > 0) {
    tone = "bad"
    note = `シングルエンド：ノイズが ${singleErrors} ビットを 1.65 V のしきい値の向こうへ押し出し、誤読しました（赤い点）。差動：同じノイズが A と B に同時に乗るので、引き算で消え、${diffErrors === 0 ? "誤りは 1 ビットもありません" : `${diffErrors} ビットが誤りです`}。`
  } else if (amp > V_TH) {
    tone = "neutral"
    note = `ノイズのピークは ${fixed(amp, 1)} V で、シングルエンドのしきい値を越えるほど大きいのですが、この組ではちょうどサンプリングの瞬間に当たりませんでした。別のノイズで見直してみましょう。`
  } else {
    note = `ノイズのピークは ${fixed(amp, 1)} V で、シングルエンド信号のしきい値（High と Low がそれぞれしきい値から 1.65 V）にまだ届かず、どちらの方式も誤読していません。さらに大きくしてみましょう。`
  }

  return (
    <Lab
      title="シングルエンド信号と差動信号"
      hint="2 つの方式で同じ 16 ビットを送り、線路には同じノイズが乗ります。ノイズを大きくして、どちらが先に誤るか見てください。"
      onReset={() => {
        setAmp(2.5)
        setSeed(FIRST_SEED)
      }}
    >
      <LabStage>
        <div className="flex flex-col gap-4">
          <Plot
            height={180}
            x={{ min: 0, max: BITS.length, ticks: X_TICKS }}
            y={{ ...Y_AXIS, label: "シングルエンド：信号線 1 本のグランドに対する電圧 (V)" }}
            series={[{ points: single, label: "信号 + ノイズ", color: trace.voltage }]}
            lines={[{ y: V_TH, label: "判定しきい値 1.65 V" }]}
            markers={wrong.map((k) => ({ x: k + 0.5, y: single[centre(k)][1], color: trace.power }))}
            ariaLabel="ノイズが乗ったシングルエンド信号の波形"
          />
          <Plot
            height={200}
            x={{ min: 0, max: BITS.length, label: "時間（ビット）", ticks: X_TICKS }}
            y={{ ...Y_AXIS, label: "差動：2 本の線それぞれの電圧と、その差 (V)" }}
            series={[
              { points: lineA, label: "A", color: trace.voltage, width: 1.5 },
              { points: lineB, label: "B", color: trace.second, width: 1.5 },
              { points: diff, label: "A − B（受信側はこれだけを見る）", color: trace.good, width: 2.5 },
            ]}
            ariaLabel="同じノイズが乗った差動ペア A、B の波形と、A − B"
          />
          <div className="flex flex-col gap-1">
            <BitRow label="送信" bits={[...BITS]} />
            <BitRow label="シングルエンドの受信" bits={singleRx} />
            <BitRow label="差動の受信" bits={diffRx} />
          </div>
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="コモンモードノイズの振幅（ピーク）" value={amp} onChange={setAmp} min={0} max={4} step={0.1} unit="V" color={trace.power} />
        <ControlField label="ノイズ">
          <Button onClick={() => setSeed((s) => s + 1)}>ノイズを替える</Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="シングルエンドの誤り" value={`${singleErrors} / ${BITS.length} ビット`} color={trace.power} />
        <Readout label="差動の誤り" value={`${diffErrors} / ${BITS.length} ビット`} color={trace.good} />
        <Readout label="差動電圧 A − B" value="±2 V" sub="ノイズで変わらない" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
