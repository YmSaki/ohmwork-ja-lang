import * as React from "react"
import { Battery, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Resistor, Schematic, SliderField, Switch, SwitchField, Tex, Wire, formatSI, parallel, percent, sig, tex, trace } from "@/lab"

/** Current that reads as "fast": the starting divider draws 167 μA unloaded and 300 μA loaded. */
const SCALE = 0.0005
/** Rating of an ordinary through-hole resistor, for the "these values are too small" warning. */
const RATED = 0.25

/**
 * Two-resistor divider with a switchable load. Unloaded: Vout = Vin·R2 / (R1 + R2).
 * Loaded: R2 is replaced by R2 ∥ RL. The plot shows the output sagging as the load gets heavier.
 */
export function VoltageDividerLab() {
  const [vin, setVin] = React.useState(5)
  const [r1, setR1] = React.useState(10000)
  const [r2, setR2] = React.useState(20000)
  const [load, setLoad] = React.useState(false)
  const [rl, setRl] = React.useState(10000)

  const ratioAt = (rLoad: number) => {
    const low = parallel(r2, rLoad)
    return low / (r1 + low)
  }
  const openRatio = r2 / (r1 + r2)
  const ratio = load ? ratioAt(rl) : openRatio
  const vOpen = vin * openRatio
  const vOut = vin * ratio
  const i1 = (vin - vOut) / r1
  const i2 = vOut / r2
  const iL = load ? vOut / rl : 0
  const drop = vOpen - vOut
  const dropShare = 1 - ratio / openRatio // openRatio > 0 because R2 ≥ 100 Ω
  const p1 = (vin - vOut) * i1
  const p2 = vOut * i2
  const hot = p1 > RATED || p2 > RATED

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: React.ReactNode
  if (!load) {
    note = (
      <>
        無負荷：
        <Tex>{`V_{\\mathrm{out}} = ${tex.si(vin, "V")} \\times \\frac{${tex.si(r2, "Ω")}}{${tex.si(r1, "Ω")} + ${tex.si(r2, "Ω")}} = ${tex.si(vOpen, "V")}`}</Tex>
        。「負荷をつなぐ」をオンにして、まだ安定しているか見てみましょう。
      </>
    )
  } else if (dropShare <= 0.1) {
    // RL ≥ 10·R2 always lands here (the sag is then at most 1/11); so does a small R1, whatever R2 is
    tone = "good"
    const sag = `Vout の低下は ${formatSI(drop, "V")}（${dropShare < 0.001 ? "0.1% 未満" : percent(dropShare, 1)}）にとどまります`
    note =
      rl >= 10 * r2
        ? `負荷 ${formatSI(rl, "Ω")} は R2 の ${sig(rl / r2, 2)} 倍あり、${sag}。ほとんど影響を受けません。`
        : `${sag}。負荷は R2 の 10 倍に届きませんが、R1 と R2 の並列値が ${formatSI(parallel(r1, r2), "Ω")} しかなく、負荷よりずっと小さいので耐えられます。`
  } else if (dropShare < 0.5) {
    tone = "warn"
    note = `負荷 ${formatSI(rl, "Ω")} を R2 と並列にすると ${formatSI(parallel(r2, rl), "Ω")} まで下がり、Vout は ${formatSI(vOpen, "V")} から ${formatSI(vOut, "V")} へ、${percent(dropShare)} 低下します。負荷抵抗が R2 の 10 倍以上あれば安定します。`
  } else {
    tone = "bad"
    const left = 1 - dropShare
    note = `負荷 ${formatSI(rl, "Ω")} は重すぎます。R2 と並列にすると ${formatSI(parallel(r2, rl), "Ω")} まで下がり、Vout は ${formatSI(vOpen, "V")} から ${formatSI(vOut, "V")} に落ちて、無負荷時の ${percent(left, left < 0.1 ? 1 : 0)} しかありません。この分圧回路では駆動できません。`
  }
  if (hot) {
    tone = "bad"
    note = (
      <>
        {note}なお、{p1 >= p2 ? "R1" : "R2"} 自身が {formatSI(Math.max(p1, p2), "W")} を消費し、一般的な抵抗の 1/4 W を超えています。抵抗値を小さくしすぎです。
      </>
    )
  }

  return (
    <Lab
      title="分圧回路の実験台"
      hint="まず R1 と R2 を調整して、Vout が比に応じて変わる様子を見ます。次に負荷をつなぎ、どれだけ下がるか確かめます。"
      onReset={() => {
        setVin(5)
        setR1(10000)
        setR2(20000)
        setLoad(false)
        setRl(10000)
      }}
    >
      <LabStage>
        {/* the schematic is 320 wide, so the plot only sits beside it at full lesson width */}
        <div className="grid items-center gap-x-6 gap-y-4 @2xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
            Battery (60, 120): + at (60, 90), − at (60, 150); its text is on the left.
            R1 (180, 80): 50…110.  Output node (180, 120).  R2 (180, 160): 130…190.  Ground rail y = 210.
            Switch (240, 120): 210…270.  Load (300, 160): 130…190, fed from (300, 120).
            Text left of each resistor ends at x − 16: R1 / R2 at 164, load at 284. Vout sits left of the node.
          */}
          <Schematic width={320} height={225} label="R1 と R2 を直列にして分圧し、出力端をスイッチ経由で負荷につないだ図">
            <Label x={120} y={28} color={trace.current}>
              I1 = {formatSI(i1, "A")}
            </Label>
            <Wire points={[[60, 90], [60, 40], [180, 40], [180, 50]]} current={i1} scale={SCALE} />
            <Wire points={[[180, 110], [180, 120]]} current={i1} scale={SCALE} />
            <Wire points={[[180, 120], [180, 130]]} current={i2} scale={SCALE} />
            <Wire points={[[180, 190], [180, 210]]} current={i2} scale={SCALE} />
            <Wire points={[[180, 210], [60, 210], [60, 150]]} current={i1} scale={SCALE} />
            <Wire points={[[180, 120], [210, 120]]} current={iL} scale={SCALE} />
            <Wire points={[[270, 120], [300, 120], [300, 130]]} current={iL} scale={SCALE} />
            <Wire points={[[300, 190], [300, 210], [180, 210]]} current={iL} scale={SCALE} />
            <Junction x={180} y={120} />
            <Junction x={180} y={210} />
            <Battery x={60} y={120} rot={90} label="Vin" value={formatSI(vin, "V")} labelSide="left" />
            <Resistor x={180} y={80} rot={90} label="R1" value={formatSI(r1, "Ω")} labelSide="left" />
            <Label x={196} y={84.5} anchor="start" color={trace.voltage}>
              電圧降下 {formatSI(vin - vOut, "V")}
            </Label>
            <Resistor x={180} y={160} rot={90} label="R2" value={formatSI(r2, "Ω")} labelSide="left" />
            <Label x={164} y={187} anchor="end" color={trace.current}>
              I2 = {formatSI(i2, "A")}
            </Label>
            <Label x={164} y={117} anchor="end" color={trace.voltage} weight={500}>
              Vout
            </Label>
            <Label x={164} y={132} anchor="end" color={trace.voltage} weight={500}>
              {formatSI(vOut, "V")}
            </Label>
            <Switch x={240} y={120} closed={load} onClick={() => setLoad((on) => !on)} ariaLabel={load ? "負荷を切り離す" : "負荷をつなぐ"} />
            <Resistor x={300} y={160} rot={90} label="負荷" value={formatSI(rl, "Ω")} labelSide="left" dim={!load} />
            <Label x={284} y={187} anchor="end" color={load ? trace.current : undefined} muted={!load}>
              IL = {formatSI(iL, "A")}
            </Label>
          </Schematic>
          <Plot
            height={215}
            x={{ min: 100, max: 1e6, log: true, label: "負荷抵抗 (Ω)" }}
            y={{ min: 0, max: 100, label: "Vout ÷ Vin (%)", format: (y) => `${sig(y, 3)}%` }}
            series={[
              { fn: (x) => ratioAt(x) * 100, label: "負荷をつないだときの出力", color: trace.voltage },
              // the unloaded level is a series, not a labelled reference line: its label would land on the "10 × R2" one
              { fn: () => openRatio * 100, label: "無負荷時の出力", color: trace.ref, dashed: true },
            ]}
            lines={[{ x: 10 * r2, label: "10 × R2" }]}
            markers={load ? [{ x: rl, y: ratio * 100, label: formatSI(vOut, "V"), color: trace.voltage }] : []}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="入力電圧 Vin" value={vin} onChange={setVin} min={1} max={12} step={0.1} unit="V" color={trace.voltage} />
        <SliderField label="上側の抵抗 R1" value={r1} onChange={setR1} min={100} max={100000} log snap="E24" unit="Ω" />
        <SliderField label="下側の抵抗 R2" value={r2} onChange={setR2} min={100} max={100000} log snap="E24" unit="Ω" />
        <SwitchField label="負荷をつなぐ" checked={load} onChange={setLoad} hint="回路図のスイッチをクリックしてもかまいません" />
        <SliderField label="負荷抵抗 RL" value={rl} onChange={setRl} min={100} max={1000000} log snap="E12" unit="Ω" disabled={!load} />
      </LabControls>
      <LabReadouts>
        <Readout label="無負荷の Vout" value={formatSI(vOpen, "V")} color={trace.ref} sub={`Vin の ${percent(openRatio, 1)}`} />
        <Readout label="負荷時の Vout" value={load ? formatSI(vOut, "V") : "負荷なし"} color={trace.voltage} sub={load ? `Vin の ${percent(ratio, 1)}` : undefined} />
        <Readout label="負荷による低下" value={load ? formatSI(drop, "V") : "0 V"} sub={load ? (dropShare < 0.001 ? "0.1% 未満" : `${percent(dropShare, 1)} 低下`) : undefined} />
        <Readout label={<>電源電流 <Tex>{"I_1 = I_2 + I_L"}</Tex></>} value={formatSI(i1, "A")} color={trace.current} sub={`${formatSI(i2, "A")} + ${formatSI(iL, "A")}`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
