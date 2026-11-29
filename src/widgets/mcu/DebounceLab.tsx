import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, fixed, trace } from "@/lab"

const VDD = 3.3
/** Time window of the plots, ms. */
const T_MAX = 80
const TICKS = [0, 20, 40, 60, 80]

/** One click of the button: the instants (ms) at which the contact toggles while closing, then while opening. */
interface Bounce {
  press: number[]
  release: number[]
}

/** What the lab shows before the first click: 4 falling edges on the way down, 1 more on the way up. */
const FIRST: Bounce = { press: [5, 5.9, 7.2, 8.1, 9.6, 10.5, 12], release: [33, 34.1, 35.4] }

/** A fresh, random bounce pattern. Only called from the click handler, never while rendering. */
function randomBounce(): Bounce {
  const burst = (start: number, pairs: number) => {
    const out: number[] = []
    let t = start
    for (let k = 0; k < 2 * pairs + 1; k++) {
      out.push(Math.round(t * 10) / 10)
      t += 0.8 + Math.random() * 1.2
    }
    return out
  }
  return { press: burst(5, 1 + Math.floor(Math.random() * 3)), release: burst(32 + Math.random() * 2, Math.floor(Math.random() * 3)) }
}

/**
 * Software debouncing: a new level only counts once the raw signal has held
 * it for `hold` ms. Returns the instants at which the accepted state toggles
 * (it starts high, so even entries are presses).
 */
function debounce(edges: number[], hold: number): number[] {
  const out: number[] = []
  let raw = 1
  let state = 1
  edges.forEach((e, k) => {
    raw = 1 - raw
    const next = edges[k + 1] ?? Number.POSITIVE_INFINITY
    if (raw !== state && next - e >= hold) {
      state = raw
      out.push(e + hold)
    }
  })
  return out
}

/** Staircase points for a signal that starts high and toggles at each edge. */
function staircase(edges: number[], high: number): [number, number][] {
  const pts: [number, number][] = [[0, high]]
  let level = 1
  for (const e of edges) {
    if (e > T_MAX) break
    level = 1 - level
    pts.push([e, level * high])
  }
  pts.push([T_MAX, level * high])
  return pts
}

/**
 * One press of a real push button: the raw pin signal bounces for a few
 * milliseconds, and the MCU counts every falling edge unless the firmware
 * waits for the level to settle. Drag the debounce time to see the count.
 */
export function DebounceLab() {
  const [bounce, setBounce] = React.useState<Bounce>(FIRST)
  const [hold, setHold] = React.useState(10)

  const edges = [...bounce.press, ...bounce.release]
  const clean = debounce(edges, hold)
  const rawFalls = edges.length / 2
  const count = Math.ceil(clean.length / 2)
  /** How long the contact really stayed closed between the two bursts. */
  const held = bounce.release[0] - bounce.press[bounce.press.length - 1]
  const falls = clean.filter((_, k) => k % 2 === 0)

  let tone: "good" | "warn" | "bad"
  let note: string
  if (count === 0) {
    tone = "bad"
    note = `デバウンス時間 ${hold} ms が、今回押していた時間（約 ${fixed(held, 1)} ms）より長いので、この押下は認識されませんでした。人が押すボタンは通常 100 ms 以上押され続けるので、10〜20 ms のデバウンスなら取りこぼしません。`
  } else if (count === 1) {
    tone = "good"
    note = `レベルが ${hold} ms 変わらずに続いて初めて有効になります。チャタリングの各区間はそれより短いので、すべて無視され、押下は 1 回だけ数えられます。代わりに反応が ${hold} ms 遅れますが、人には感じられません。`
  } else if (hold === 0) {
    tone = "warn"
    note = `デバウンスなし：立ち下がりエッジのたびに 1 回の押下とみなされます。押したのは 1 回だけなのに、マイコンは ${count} 回と数えました。`
  } else {
    tone = "warn"
    note = `${hold} ms ではまだ足りません。チャタリングの中にはそれより長いものがあり、新しい押下とみなされて ${count} 回と数えられました。`
  }

  return (
    <Lab
      title="ボタンのチャタリングとデバウンス"
      hint="ボタンにはプルアップがついていて、離すと High、押すと Low になります。1 回押してから、デバウンス時間を動かしてみましょう。"
      onReset={() => {
        setBounce(FIRST)
        setHold(10)
      }}
    >
      <LabStage>
        <div className="flex flex-col gap-3">
          <Plot
            height={150}
            x={{ min: 0, max: T_MAX, ticks: TICKS }}
            y={{ min: -0.5, max: 4, label: "ピンの電圧 (V)", ticks: [0, VDD] }}
            series={[{ points: staircase(edges, VDD), label: "生の信号：接点がバウンスしている", color: trace.voltage, step: true }]}
            ariaLabel="ボタンのピンにかかる生の電圧"
          />
          <Plot
            height={170}
            x={{ min: 0, max: T_MAX, label: "時間 (ms)", ticks: TICKS }}
            y={{ min: -0.25, max: 1.5, label: "プログラムが認識するレベル (0 / 1)", ticks: [0, 1] }}
            series={[{ points: staircase(clean, 1), label: "デバウンス後", color: trace.second, step: true }]}
            markers={falls.filter((x) => x <= T_MAX).map((x) => ({ x, y: 0.5, color: trace.power }))}
            ariaLabel="デバウンス後にプログラムが認識するレベル"
          />
          <p className="text-caption text-muted-foreground">丸：マイコンがここで 1 回の「押下」を記録します。チャタリングを見やすくするため、今回は 30 ms 未満しか押していません。</p>
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="ボタン">
          <Button onClick={() => setBounce(randomBounce())}>ボタンを押す</Button>
        </ControlField>
        <SliderField label="デバウンス時間" value={hold} onChange={setHold} min={0} max={30} step={0.5} unit="ms" color={trace.second} />
      </LabControls>
      <LabReadouts>
        <Readout label="生の信号の立ち下がりエッジ" value={`${rawFalls} 個`} color={trace.voltage} />
        <Readout label="接点が安定して閉じていた時間" value={`${fixed(held, 1)} ms`} />
        <Readout label="マイコンが数えた回数" value={`${count} 回の押下`} color={trace.power} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
