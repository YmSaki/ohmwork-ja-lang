import * as React from "react"
import { Ground, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, OpAmp, Plot, Rail, Readout, Resistor, Schematic, SliderField, SwitchField, Wire, formatSI, parallel, percent, trace } from "@/lab"

const VS = 5
const R1 = 10e3
const R2 = 10e3
const V_OPEN = (VS * R2) / (R1 + R2) // 2.5 V with nothing connected
const I_MAX = 0.02 // what this op-amp's output can deliver

/** The divider feeding the load directly: the load sits in parallel with R2. */
const direct = (rl: number) => {
  const lower = parallel(R2, rl)
  return (VS * lower) / (R1 + lower)
}
/** Through a follower: the output copies the tap, until the output current limit. */
const buffered = (rl: number) => Math.min(V_OPEN, I_MAX * rl)

/** A loaded voltage divider, with and without a voltage follower in between. */
export function FollowerLab() {
  const [rl, setRl] = React.useState(1000)
  const [buffer, setBuffer] = React.useState(false)

  const v = buffer ? buffered(rl) : direct(rl)
  const iLoad = v / rl
  const tap = buffer ? V_OPEN : v
  const limited = buffer && I_MAX * rl < V_OPEN
  const drop = 1 - v / V_OPEN
  const color = buffer ? trace.good : trace.voltage

  let tone: "neutral" | "good" | "warn" = "neutral"
  let note: string
  if (buffer && limited) {
    tone = "warn"
    note = `${formatSI(rl, "Ω")} の負荷は 2.5 V のとき ${formatSI(V_OPEN / rl, "A")} を必要とし、このオペアンプの出力能力 20 mA を超えるので、電圧は ${formatSI(v, "V")} まで下がります。ボルテージフォロワも何でも駆動できるわけではありません。`
  } else if (buffer) {
    tone = "good"
    note = `オペアンプの入力端は電流を取らないので、分圧点は 2.5 V に安定します。出力もそれに追従して 2.5 V になり、負荷が必要とする ${formatSI(iLoad, "A")} はすべてオペアンプの電源から供給されます。`
  } else if (drop > 0.05) {
    tone = "warn"
    note = `負荷が R2 と並列になり、下側の抵抗は 10 kΩ から ${formatSI(parallel(R2, rl), "Ω")} に変わって、電圧は 2.5 V から ${formatSI(v, "V")} に下がりました（${percent(drop)} 低下）。`
  } else {
    note = `負荷が分圧抵抗よりずっと大きいので、取り出す電流は ${formatSI(iLoad, "A")} だけで、電圧の低下は ${percent(drop, 1)} にとどまります。負荷抵抗が小さいほど、低下は大きくなります。`
  }

  return (
    <Lab
      title="負荷つきの分圧回路：直接つなぐ場合とフォロワを入れる場合"
      hint="まず負荷抵抗を小さくして、電圧がどう下がるか見ます。次にボルテージフォロワをオンにします。"
      onReset={() => {
        setRl(1000)
        setBuffer(false)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Divider on x = 60: rail (60, 30), R1 (60, 60), tap (60, 95), R2 (60, 130), ground (60, 160).
           * Load RL (232, 140): top (232, 110), bottom (232, 170).
           * Follower: op-amp (150, 109), + on top → + (110, 95), − (110, 123), output (194, 109);
           * its supply pin meets the sloped top edge at (150, 94).
           */}
          <Schematic width={300} height={196} label={buffer ? "分圧回路をボルテージフォロワ経由で負荷につないだ図" : "分圧回路を負荷に直接つないだ図"}>
            <Rail x={60} y={30} label="5 V" />
            <Resistor x={60} y={60} rot={90} label="R1" value="10 kΩ" labelSide="left" />
            <Wire points={[[60, 90], [60, 100]]} />
            <Resistor x={60} y={130} rot={90} label="R2" value="10 kΩ" labelSide="left" />
            <Ground x={60} y={160} />
            <Junction x={60} y={95} />
            <Resistor x={232} y={140} rot={90} label="RL" value={formatSI(rl, "Ω")} />
            <Ground x={232} y={170} />
            {buffer ? (
              <>
                <Wire points={[[60, 95], [110, 95]]} current={0} scale={0.002} />
                <Wire points={[[150, 56], [150, 94]]} current={iLoad} scale={0.002} />
                <Rail x={150} y={56} label="5 V" />
                <Wire points={[[194, 109], [194, 152], [100, 152], [100, 123], [110, 123]]} />
                <Wire points={[[194, 109], [232, 109], [232, 110]]} current={iLoad} scale={0.002} />
                <OpAmp x={150} y={109} plusOnTop />
                <Junction x={194} y={109} />
                <Label x={88} y={87} color={trace.voltage}>
                  {formatSI(tap, "V")}
                </Label>
                <Label x={240} y={99} color={color}>
                  {formatSI(v, "V")}
                </Label>
              </>
            ) : (
              <>
                <Wire points={[[60, 95], [232, 95], [232, 110]]} current={iLoad} scale={0.002} />
                <Label x={146} y={86} color={color}>
                  {formatSI(v, "V")}
                </Label>
              </>
            )}
          </Schematic>
          <Plot
            height={220}
            x={{ min: 10, max: 1e6, log: true, label: "負荷抵抗 (Ω)" }}
            y={{ min: 0, max: 3, label: "負荷の電圧 (V)" }}
            series={[
              { fn: direct, label: "負荷に直接つなぐ", color: trace.voltage, dashed: buffer },
              { fn: buffered, label: "フォロワ経由", color: trace.good, dashed: !buffer },
            ]}
            markers={[{ x: rl, y: v, color }]}
          />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="負荷抵抗 RL" value={rl} onChange={setRl} min={10} max={1e6} log snap="E12" unit="Ω" />
        <SwitchField label="ボルテージフォロワを入れる" checked={buffer} onChange={setBuffer} hint="分圧点と負荷の間にオペアンプを 1 段入れる" />
      </LabControls>
      <LabReadouts>
        <Readout label="無負荷時の分圧" value={formatSI(V_OPEN, "V")} />
        <Readout label="負荷の電圧" value={formatSI(v, "V")} color={color} />
        <Readout label="分圧点から取り出す電流" value={buffer ? "≈ 0" : formatSI(iLoad, "A")} color={trace.current} sub={buffer ? "オペアンプの入力端は電流を取らない" : "すべて負荷に流れる"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
