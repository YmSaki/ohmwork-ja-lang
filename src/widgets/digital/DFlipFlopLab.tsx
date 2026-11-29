import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Port, Readout, Schematic, SwitchField, Timing, Wire, trace, type Level } from "@/lab"

type Bit = 0 | 1

/** One column of the timing diagram. `edge` marks a slot that starts with a rising clock edge. */
interface Slot {
  clk: Bit
  d: Bit
  q: Bit
  edge?: boolean
}

/** What the learner did last: changed D, or clocked in a new / an unchanged value. */
type LastAction = "d" | "captured" | "same"

interface State {
  d: Bit
  q: Bit
  hist: Slot[]
  last: LastAction
}

/** Slots the diagram shows; older ones scroll off the left. */
const WINDOW = 20

// A short story to start from: D goes high, a clock edge copies it into Q, then D drops and Q keeps the 1.
const INITIAL: State = {
  d: 0,
  q: 1,
  last: "d",
  hist: [
    { clk: 0, d: 0, q: 0 },
    { clk: 0, d: 1, q: 0 },
    { clk: 1, d: 1, q: 1, edge: true },
    { clk: 0, d: 1, q: 1 },
    { clk: 0, d: 0, q: 1 },
  ],
}

type Action = { type: "d"; value: Bit } | { type: "pulse" } | { type: "reset" }

function reduce(s: State, action: Action): State {
  const push = (...slots: Slot[]) => [...s.hist, ...slots].slice(-WINDOW)
  switch (action.type) {
    case "d":
      if (action.value === s.d) return s
      return { ...s, d: action.value, last: "d", hist: push({ clk: 0, d: action.value, q: s.q }) }
    case "pulse":
      // the rising edge copies D into Q; nothing happens on the way back down
      return { ...s, q: s.d, last: s.d === s.q ? "same" : "captured", hist: push({ clk: 1, d: s.d, q: s.d, edge: true }, { clk: 0, d: s.d, q: s.d }) }
    case "reset":
      return INITIAL
  }
}

const hot = (on: boolean) => (on ? { color: trace.voltage, width: 2.25 } : {})

/**
 * An edge-triggered D flip-flop driven by hand: change D whenever you like,
 * Q only follows when a clock pulse arrives. Every action adds to the timing
 * diagram, so the "Q copies D on the rising edge" rule can be read off it.
 */
export function DFlipFlopLab() {
  const [s, dispatch] = React.useReducer(reduce, INITIAL)
  const { d, q, hist } = s
  // the part of the window not reached yet just continues the present levels (drawn faded)
  const row = (pick: (slot: Slot) => Bit, rest: Bit): Level[] => Array.from({ length: WINDOW }, (_, i) => (i < hist.length ? pick(hist[i]) : rest))
  const edges = hist.flatMap((slot, i) => (slot.edge ? [{ at: i }] : []))
  return (
    <Lab title="D フリップフロップ" hint="D を好きに切り替えてから、クロックパルスを 1 つ送ります。Q はクロックの立ち上がりエッジ（縦の破線）の瞬間にだけ D をコピーし、それ以外の時間は D を無視します。" onReset={() => dispatch({ type: "reset" })}>
      <LabStage>
        <div className="flex flex-col gap-4">
          {/* box x 100…180, y 26…96; D pin at y = 46, CLK pin at y = 76, Q pin at y = 46 */}
          <Schematic width={280} height={106} label={`D フリップフロップ：D = ${d}、Q = ${q}`}>
            <Label x={140} y={16} muted>
              D フリップフロップ（74HC74 の半分）
            </Label>
            <Wire points={[[40, 46], [100, 46]]} {...hot(d === 1)} />
            <Wire points={[[40, 76], [100, 76]]} />
            <Wire points={[[180, 46], [240, 46]]} {...hot(q === 1)} />
            <rect x={100} y={26} width={80} height={70} rx={3} fill="var(--background)" />
            {/* the small triangle marks an edge-triggered clock input */}
            <path d="M100 70L110 76L100 82" />
            <Label x={108} y={50.5} anchor="start">
              D
            </Label>
            <Label x={115} y={80.5} anchor="start">
              CLK
            </Label>
            <Label x={172} y={50.5} anchor="end">
              Q
            </Label>
            <Port x={40} y={46} side="top" label={`D = ${d}`} color={d ? trace.voltage : undefined} />
            <Port x={40} y={76} side="bottom" label="CLK" />
            <Port x={240} y={46} side="top" label={`Q = ${q}`} color={q ? trace.voltage : undefined} />
          </Schematic>
          <Timing
            minSlot={10}
            cursor={hist.length}
            marks={edges}
            signals={[
              { label: "CLK", values: row((slot) => slot.clk, 0), color: trace.ref },
              { label: "D", values: row((slot) => slot.d, d), color: trace.second },
              { label: "Q", values: row((slot) => slot.q, q) },
            ]}
            ariaLabel="タイミングチャート：クロック CLK、入力 D、出力 Q の履歴"
          />
        </div>
      </LabStage>
      <LabControls>
        <SwitchField label="入力 D" checked={d === 1} onChange={(v) => dispatch({ type: "d", value: v ? 1 : 0 })} hint={d ? "High（1）" : "Low（0）"} />
        <ControlField label="クロック CLK">
          <Button onClick={() => dispatch({ type: "pulse" })}>クロックパルスを 1 つ送る</Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="入力 D" value={d} color={trace.second} />
        <Readout label="出力 Q" value={q} color={trace.voltage} />
        <Readout label="Q と D" value={d === q ? "一致" : "不一致"} sub={d === q ? undefined : "次のクロックエッジを待つ"} />
      </LabReadouts>
      <LabNote tone={s.last === "captured" ? "good" : "neutral"}>
        {s.last === "captured"
          ? `クロックの立ち上がりエッジが来ました。フリップフロップはこの瞬間の D（${d}）を Q にコピーし、そのまま記憶し続けます。`
          : s.last === "same"
            ? `クロックの立ち上がりエッジが来ましたが、D は ${d} のままで、Q は同じ値をコピーしただけなので変化は見えません。先に D を変えてからクロックを送ってください。`
            : d === q
              ? `D は ${d} に戻り、Q と同じになりました。途中の変化はクロックエッジに当たらなかったので、Q はそれが起きたことをまったく知りません。`
              : `D は ${d} に変わりましたが、クロックエッジがまだ来ていないので、Q は ${q} を記憶したままです。クロックパルスを 1 つ送ってみましょう。`}
      </LabNote>
    </Lab>
  )
}
