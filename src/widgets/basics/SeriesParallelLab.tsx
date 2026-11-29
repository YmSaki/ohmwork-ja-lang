import * as React from "react"
import { Battery, ControlField, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Resistor, Schematic, Segmented, SliderField, SwitchField, Tex, Wire, formatSI, parallel, percent, tex, trace } from "@/lab"

type Mode = "series" | "parallel"

/** Battery voltage. 6 V with 1 kΩ, 2 kΩ and 3 kΩ gives the round numbers the lesson works through. */
const V = 6
/** Current that reads as "fast" on the wires: 6 mA, the largest branch current at the starting values. */
const SCALE = 0.006
const NAMES = ["R1", "R2", "R3"]

/**
 * Two or three resistors on a 6 V battery, wired in series or in parallel.
 * Series: I = V / ΣR, each drop is I·R. Parallel: each branch carries V / R, the total is their sum.
 */
export function SeriesParallelLab() {
  const [mode, setMode] = React.useState<Mode>("series")
  const [three, setThree] = React.useState(true)
  const [r1, setR1] = React.useState(1000)
  const [r2, setR2] = React.useState(2000)
  const [r3, setR3] = React.useState(3000)

  const series = mode === "series"
  const rs = three ? [r1, r2, r3] : [r1, r2]
  const req = series ? rs.reduce((sum, r) => sum + r, 0) : parallel(...rs)
  const total = V / req
  const parts = rs.map((r, k) => ({ name: NAMES[k], r, v: series ? total * r : V, i: series ? total : V / r }))
  const [p1, p2, p3] = parts
  const i3 = p3 ? p3.i : 0

  const biggest = parts.reduce((a, b) => (b.r > a.r ? b : a))
  const smallest = parts.reduce((a, b) => (b.r < a.r ? b : a))
  const allEqual = biggest.r === smallest.r
  const count = three ? "3" : "2"
  const sum = <Tex>{`${parts.map((p) => tex.si(p.r, "Ω")).join(" + ")} = ${tex.si(req, "Ω")}`}</Tex>

  let note: React.ReactNode
  if (series) {
    note = allEqual ? (
      <>
        直列：同じ {formatSI(total, "A")} の電流が、各抵抗を順に流れます。{count} 本の抵抗が同じ値なので、6 V は等分され、1 本あたり {formatSI(p1.v, "V")} です。合成抵抗は {sum}。
      </>
    ) : (
      <>
        直列：同じ {formatSI(total, "A")} の電流が、各抵抗を順に流れます。{biggest.name} がいちばん大きく、分担する電圧も最大です（{formatSI(biggest.v, "V")}）。合成抵抗は {sum}。
      </>
    )
  } else {
    note = allEqual
      ? `並列：どの抵抗の両端も 6 V です。同じ抵抗を ${count} 本並列にすると電流は等分され、合成抵抗 ${formatSI(req, "Ω")} は 1 本の${three ? "3 分の 1" : "半分"}になります。`
      : `並列：どの抵抗の両端も 6 V です。${smallest.name} がいちばん小さく、流れる電流も最大です（${formatSI(smallest.i, "A")}）。合成抵抗 ${formatSI(req, "Ω")} は、最小の ${smallest.name}（${formatSI(smallest.r, "Ω")}）よりさらに小さくなります。`
  }

  return (
    <Lab
      title="直列と並列の実験台"
      hint="接続方法を切り替えて、抵抗値を動かします。青い点が速いほど電流が大きく、オレンジの数字が各抵抗の両端の電圧です。"
      onReset={() => {
        setMode("series")
        setThree(true)
        setR1(1000)
        setR2(2000)
        setR3(3000)
      }}
    >
      <LabStage>
        {/* the schematic is 340 wide, so the bars only sit beside it at full lesson width */}
        <div className="grid items-center gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)]">
          {series ? (
            /*
             * One loop. Battery (30, 110): + at (30, 80), − at (30, 140). Top wire y = 50, return wire y = 170, right side x = 320.
             * R1 (100, 50): 70…130. R2 (190, 50): 160…220. R3 (280, 50): 250…310. Name and value above, voltage and current below.
             */
            <Schematic width={340} height={190} label={`${count} 本の抵抗を直列にして 6 V の電池につないだ図`}>
              <Wire points={[[30, 80], [30, 50], [70, 50]]} current={total} scale={SCALE} />
              <Wire points={[[130, 50], [160, 50]]} current={total} scale={SCALE} />
              {three ? (
                <>
                  <Wire points={[[220, 50], [250, 50]]} current={total} scale={SCALE} />
                  <Wire points={[[310, 50], [320, 50], [320, 170], [30, 170], [30, 140]]} current={total} scale={SCALE} />
                </>
              ) : (
                <Wire points={[[220, 50], [320, 50], [320, 170], [30, 170], [30, 140]]} current={total} scale={SCALE} />
              )}
              <Battery x={30} y={110} rot={90} value="6 V" />
              {parts.map((p, k) => (
                <React.Fragment key={p.name}>
                  <Resistor x={100 + k * 90} y={50} label={p.name} value={formatSI(p.r, "Ω")} />
                  <Label x={100 + k * 90} y={75} color={trace.voltage}>
                    {formatSI(p.v, "V")}
                  </Label>
                  <Label x={100 + k * 90} y={90} color={trace.current}>
                    {formatSI(p.i, "A")}
                  </Label>
                </React.Fragment>
              ))}
              <Label x={175} y={157} color={trace.current}>
                回路電流 I = {formatSI(total, "A")}
              </Label>
            </Schematic>
          ) : (
            /*
             * Rails at y = 50 and y = 170. Battery (30, 110): + at (30, 80), − at (30, 140).
             * Branches at x = 100, 180, 260: resistor (x, 110) with terminals (x, 80) and (x, 140).
             * Four lines of text right of each branch (x + 14 … x + 66), clear of the next branch at x + 73.
             */
            <Schematic width={340} height={190} label={`${count} 本の抵抗を並列にして 6 V の電池につないだ図`}>
              <Label x={65} y={38} color={trace.current}>
                I = {formatSI(total, "A")}
              </Label>
              <Wire points={[[30, 80], [30, 50], [100, 50]]} current={total} scale={SCALE} />
              <Wire points={[[100, 50], [100, 80]]} current={p1.i} scale={SCALE} />
              <Wire points={[[100, 140], [100, 170]]} current={p1.i} scale={SCALE} />
              {three ? (
                <>
                  <Wire points={[[100, 50], [180, 50]]} current={p2.i + i3} scale={SCALE} />
                  <Wire points={[[180, 50], [180, 80]]} current={p2.i} scale={SCALE} />
                  <Wire points={[[180, 140], [180, 170]]} current={p2.i} scale={SCALE} />
                  <Wire points={[[180, 50], [260, 50], [260, 80]]} current={i3} scale={SCALE} />
                  <Wire points={[[260, 140], [260, 170], [180, 170]]} current={i3} scale={SCALE} />
                  <Wire points={[[180, 170], [100, 170]]} current={p2.i + i3} scale={SCALE} />
                  <Junction x={180} y={50} />
                  <Junction x={180} y={170} />
                </>
              ) : (
                <>
                  <Wire points={[[100, 50], [180, 50], [180, 80]]} current={p2.i} scale={SCALE} />
                  <Wire points={[[180, 140], [180, 170], [100, 170]]} current={p2.i} scale={SCALE} />
                </>
              )}
              <Wire points={[[100, 170], [30, 170], [30, 140]]} current={total} scale={SCALE} />
              <Junction x={100} y={50} />
              <Junction x={100} y={170} />
              <Battery x={30} y={110} rot={90} value="6 V" />
              {parts.map((p, k) => (
                <React.Fragment key={p.name}>
                  <Resistor x={100 + k * 80} y={110} rot={90} />
                  <Label x={114 + k * 80} y={92} anchor="start">
                    {p.name}
                  </Label>
                  <Label x={114 + k * 80} y={107} anchor="start" muted>
                    {formatSI(p.r, "Ω")}
                  </Label>
                  <Label x={114 + k * 80} y={122} anchor="start" color={trace.voltage}>
                    {formatSI(p.v, "V")}
                  </Label>
                  <Label x={114 + k * 80} y={137} anchor="start" color={trace.current}>
                    {formatSI(p.i, "A")}
                  </Label>
                </React.Fragment>
              ))}
            </Schematic>
          )}
          {/* how the shared quantity is split: voltage in series, current in parallel */}
          <div className="min-w-0">
            <p className="text-small font-medium">{series ? "電源の 6 V の分かれ方" : `全体の電流 ${formatSI(total, "A")} の分かれ方`}</p>
            <p className="text-caption text-muted-foreground">{series ? "抵抗値が大きいほど、分担する電圧が増えます。" : "抵抗値が小さいほど、流れる電流が増えます。"}</p>
            <ul className="mt-3 grid gap-2.5">
              {parts.map((p) => {
                const share = series ? p.v / V : p.i / total
                return (
                  <li key={p.name} className="grid grid-cols-[1.75rem_minmax(0,1fr)_7rem] items-center gap-2 text-small">
                    <span className="font-medium">{p.name}</span>
                    <span aria-hidden className="h-2 overflow-hidden rounded-full bg-input">
                      <span className="block h-full rounded-full" style={{ width: `${share * 100}%`, background: series ? trace.voltage : trace.current }} />
                    </span>
                    <span className="tabular text-right text-muted-foreground">
                      {series ? formatSI(p.v, "V") : formatSI(p.i, "A")} · {percent(share)}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="接続方法">
          <Segmented
            aria-label="接続方法"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "series", label: "直列" },
              { value: "parallel", label: "並列" },
            ]}
          />
        </ControlField>
        <SwitchField label="3 本目の抵抗 R3 をつなぐ" checked={three} onChange={setThree} />
        <SliderField label="抵抗 R1" value={r1} onChange={setR1} min={100} max={10000} log snap="E24" unit="Ω" />
        <SliderField label="抵抗 R2" value={r2} onChange={setR2} min={100} max={10000} log snap="E24" unit="Ω" />
        <SliderField label="抵抗 R3" value={r3} onChange={setR3} min={100} max={10000} log snap="E24" unit="Ω" disabled={!three} />
      </LabControls>
      <LabReadouts>
        <Readout label="電源電圧" value={formatSI(V, "V")} color={trace.voltage} />
        <Readout label={series ? "合成抵抗 = 各抵抗の和" : "合成抵抗 = 逆数の和の逆数"} value={formatSI(req, "Ω")} />
        <Readout label="全体の電流 = 電圧 ÷ 合成抵抗" value={formatSI(total, "A")} color={trace.current} />
      </LabReadouts>
      <LabNote>{note}</LabNote>
    </Lab>
  )
}
