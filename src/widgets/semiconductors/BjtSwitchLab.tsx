import * as React from "react"
import { Bjt, Ground, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Lamp, Plot, Port, Rail, Readout, Resistor, Schematic, SliderField, Tex, Wire, clamp, fixed, formatSI, sig, tex, trace } from "@/lab"

/*
 * NPN low-side switch, the hand-calculation model: Vbe is a fixed 0.7 V once
 * the base conducts, Ic = β·Ib until the load cannot give more, and a
 * saturated transistor keeps 0.2 V across collector–emitter.
 */
const VCC = 12
/** A 12 V, 100 mA lamp treated as a plain resistor. */
const R_LOAD = 120
const VBE = 0.7
const VCE_SAT = 0.2
const IC_SAT = (VCC - VCE_SAT) / R_LOAD
/** SOT-23 S8050. */
const P_MAX = 0.3

/** Any real current gets at least a crawl of dots, so "base flows, collector flows" always reads together. */
const flow = (i: number, scale: number) => (i > 1e-9 ? Math.max(i, scale * 0.005) : 0)

/** A 3.3 V pin switches a 12 V lamp through an NPN transistor: choose the base resistor, watch cutoff / active / saturation. */
export function BjtSwitchLab() {
  const [vin, setVin] = React.useState(3.3)
  const [rb, setRb] = React.useState(270)
  const [beta, setBeta] = React.useState(200)

  const ib = Math.max(0, (vin - VBE) / rb)
  const ic = Math.min(beta * ib, IC_SAT)
  const vce = VCC - ic * R_LOAD
  const pq = vce * ic + (ib > 0 ? VBE * ib : 0)
  const region = ib <= 0 ? "cutoff" : beta * ib < IC_SAT ? "active" : "saturated"
  /** How many times the base current exceeds the bare minimum for saturation. */
  const overdrive = (beta * ib) / IC_SAT
  const brightness = (ic / IC_SAT) ** 2

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: React.ReactNode
  if (region === "cutoff") {
    note = `遮断：制御電圧が 0.7 V を超えていないので、ベース電流が流れず、コレクタ電流も流れません。トランジスタは開いたスイッチのようになり、12 V がそのままかかって、ランプは点灯しません。`
  } else if (region === "active") {
    tone = pq > P_MAX * 0.5 ? "bad" : "warn"
    note = (
      <>
        能動領域：<Tex>{String.raw`I_C = \beta I_B = ${beta} \times ${tex.si(ib, "A")} = ${tex.si(ic, "A")}`}</Tex>。ランプは全点灯しません。トランジスタ自身に {fixed(vce, 1)} V がかかり、{formatSI(pq, "W")} を発熱します
        {pq > P_MAX * 0.5 ? "。表面実装の S8050 の上限は 300 mW しかありません" : ""}。スイッチとして使うなら、この状態は避けます。ベース抵抗を小さくしてください。
      </>
    )
  } else if (overdrive < 2) {
    tone = "warn"
    note = `ぎりぎり飽和：ベース電流は必要最小限より ${fixed((overdrive - 1) * 100, 0)}% 多いだけです。β が少し小さいトランジスタに替えたり、気温が少し下がったりすると、能動領域に戻ります。ベース抵抗をさらに小さくしてください。`
  } else if (ib > 0.02) {
    tone = "warn"
    note = `飽和していますが、ベース電流が ${formatSI(ib, "A")} あり、多くのマイコンのピンはこれほど出せません（一般に 20 mA 以下）。ベース抵抗をここまで小さくする必要はありません。`
  } else if (ic / ib > 30) {
    note = (
      <>
        飽和していますが、余裕は多くありません：<Tex>{String.raw`I_C / I_B \approx ${tex.num(sig(ic / ib, 2))}`}</Tex>。β が {beta} のこのトランジスタなら問題ありませんが、β が {sig(ic / ib, 2)} を下回るものに替えると能動領域に戻ります。経験的には{" "}
        <Tex>{"I_C / I_B"}</Tex> を 10〜20 に抑えます。
      </>
    )
  } else {
    tone = "good"
    note = (
      <>
        深い飽和：<Tex>{String.raw`I_C / I_B \approx ${tex.num(sig(ic / ib, 2))}`}</Tex>。ベース電流は必要最小限の {sig(overdrive, 2)} 倍あり、β が 50 しかないトランジスタに替えても導通します。Vce は {fixed(vce, 1)} V しかなく、ランプは全点灯し、トランジスタの消費は {formatSI(pq, "W")} だけです。
      </>
    )
  }

  // the plot is log–log: keep the operating point on the frame even when the currents are tiny or zero
  const markX = clamp(ib * 1000, 0.001, 100)
  const markY = clamp(ic * 1000, 0.1, 1000)

  return (
    <Lab
      title="トランジスタスイッチの実験台"
      hint="3.3 V のピンが NPN トランジスタを通して、12 V・約 100 mA のランプを制御します。ベース抵抗を大きくして、ランプがいつ暗くなるか見てください。次に β を小さくしてみましょう。"
      onReset={() => {
        setVin(3.3)
        setRb(270)
        setBeta(200)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Port (40,130) → Rb (110,130): terminals (80,130) / (140,130) → base (160,130).
           * NPN (190,130): collector (204,100), emitter (204,160).
           * Lamp (204,70) vertical: terminals (204,40) / (204,100). Rail at (204,30), ground at (204,172).
           */}
          <Schematic width={300} height={196} label="マイコンのピンがベース抵抗を通して NPN トランジスタを駆動し、トランジスタがランプとグランドの間でスイッチになる図">
            <Wire points={[[40, 130], [80, 130]]} current={flow(ib, 0.002)} scale={0.002} />
            <Wire points={[[140, 130], [160, 130]]} current={flow(ib, 0.002)} scale={0.002} />
            <Wire points={[[204, 30], [204, 40]]} current={flow(ic, 0.03)} scale={0.03} />
            <Wire points={[[204, 160], [204, 172]]} current={flow(ic + ib, 0.03)} scale={0.03} />
            <Rail x={204} y={30} label="12 V" />
            <Lamp x={204} y={70} rot={90} brightness={brightness} label="ランプ" />
            <Bjt x={190} y={130} label="S8050" value={`Vce ${fixed(vce, 1)} V`} color={region === "active" && pq > P_MAX * 0.5 ? trace.power : undefined} />
            <Ground x={204} y={172} />
            <Resistor x={110} y={130} label="Rb" value={formatSI(rb, "Ω")} />
            <Port x={40} y={130} label={`${fixed(vin, 2)} V`} side="bottom" color={trace.voltage} />
            <Label x={40} y={117} muted>
              ピン
            </Label>
          </Schematic>
          <div className="min-w-0">
            <Plot
              height={230}
              ariaLabel="ベース電流に対するコレクタ電流の変化：最初は β 倍で上がり、その後は負荷で頭打ちになる"
              x={{ min: 0.001, max: 100, log: true, format: (v) => sig(v, 2), label: "ベース電流 Ib (mA)" }}
              y={{ min: 0.1, max: 1000, log: true, format: (v) => sig(v, 3), label: "コレクタ電流 Ic (mA)" }}
              series={[{ fn: (x) => Math.min(beta * x, IC_SAT * 1000), label: `Ic = ${beta} × Ib、${formatSI(IC_SAT, "A")} で頭打ち`, color: trace.current }]}
              markers={[{ x: markX, y: markY, label: region === "cutoff" ? "遮断" : formatSI(ic, "A"), color: trace.current }]}
              lines={[{ x: (IC_SAT * 1000) / 10, label: "Ib = Ic ÷ 10", color: trace.good }]}
            />
            <p className="mt-1 text-caption text-muted-foreground">両方の軸が対数目盛りで、1 目盛りが 10 倍です。斜めの部分が能動領域、平らな部分が飽和領域です。</p>
          </div>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="ピンの出力電圧" value={vin} onChange={setVin} min={0} max={3.3} step={0.05} format={(v) => `${fixed(v, 2)} V`} color={trace.voltage} />
        <SliderField label="ベース抵抗 Rb" value={rb} onChange={setRb} min={100} max={1e6} log snap="E12" unit="Ω" />
        <SliderField label="電流増幅率 β" value={beta} onChange={setBeta} min={50} max={400} step={10} format={(v) => String(v)} />
      </LabControls>
      <LabReadouts>
        <Readout label="動作領域" value={region === "cutoff" ? "遮断" : region === "active" ? "能動" : "飽和"} />
        <Readout label="ベース電流 Ib" value={formatSI(ib, "A")} color={trace.current} />
        <Readout label="コレクタ電流 Ic" value={formatSI(ic, "A")} color={trace.current} />
        <Readout label="Vce" value={`${fixed(vce, 2)} V`} color={trace.voltage} />
        <Readout label="トランジスタの消費電力" value={formatSI(pq, "W")} color={trace.power} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
