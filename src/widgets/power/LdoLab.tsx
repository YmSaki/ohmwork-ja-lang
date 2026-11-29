import * as React from "react"
import {
  ControlField,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  LabStage,
  Label,
  Plot,
  Readout,
  Resistor,
  Schematic,
  Segmented,
  SliderField,
  Source,
  Tex,
  Wire,
  fixed,
  formatSI,
  percent,
  tex,
  trace,
} from "@/lab"

type Target = "3.3" | "5"
type Regulator = "ams1117" | "modern"
type Package = "sot23" | "sot223" | "to220"

/** Dropout voltage: how far the input must stay above the output. */
const DROPOUT: Record<Regulator, number> = { ams1117: 1.1, modern: 0.2 }
/** Junction-to-ambient thermal resistance in °C/W, typical order of magnitude on a small board without a heatsink. */
const THETA_JA: Record<Package, number> = { sot23: 250, sot223: 90, to220: 60 }
const AMBIENT = 25
/** Rated maximum junction temperature, and roughly where thermal shutdown trips. */
const T_RATED = 125
const T_SHUTDOWN = 150
/** Most low-dropout CMOS regulators are only rated for about 6 V at the input. */
const MODERN_VIN_MAX = 6
const VIN_MAX = 15

const temp = (t: number) => `${Math.round(t)} °C`

/** A linear regulator as a self-adjusting series resistor: output, heat, efficiency and junction temperature. */
export function LdoLab() {
  const [vin, setVin] = React.useState(12)
  const [target, setTarget] = React.useState<Target>("3.3")
  const [i, setI] = React.useState(0.5)
  const [regulator, setRegulator] = React.useState<Regulator>("ams1117")
  const [pkg, setPkg] = React.useState<Package>("sot223")

  const vset = Number(target)
  const dropout = DROPOUT[regulator]
  const vinMin = vset + dropout
  const regulating = vin >= vinMin
  // below "output + dropout" the pass element is fully on and the output just follows the input down
  const vout = regulating ? vset : Math.max(0, vin - dropout)
  const vdrop = vin - vout
  const heat = vdrop * i
  const efficiency = vout / vin
  const theta = THETA_JA[pkg]
  const tj = AMBIENT + heat * theta
  const rPass = vdrop / i

  let tone: "good" | "warn" | "bad" = "good"
  let note: string
  if (regulator === "modern" && vin > MODERN_VIN_MAX) {
    tone = "bad"
    note = `低ドロップアウトの CMOS LDO の多くは、入力耐圧が ${MODERN_VIN_MAX} V 程度しかなく、${formatSI(vin, "V")} をつなぐと破壊されます。入力電圧が高いときは、耐圧が足りる型番を選ぶか、先に DC-DC で 1 段下げてください。`
  } else if (!regulating) {
    tone = "warn"
    note = `入力 ${formatSI(vin, "V")} が「出力 + ドロップアウト電圧」= ${formatSI(vinMin, "V")} を下回っています。パストランジスタを全開にしても足りず、出力は ${formatSI(vout, "V")} まで下がり、入力に追従して変わるので、安定化は効いていません。`
  } else if (tj > T_SHUTDOWN) {
    tone = "bad"
    note = `発熱は ${formatSI(heat, "W")} で、熱抵抗から見積もると接合部温度は ${temp(tj)} に達します。実際の IC は ${T_SHUTDOWN} °C 前後で過熱保護が働いて出力を遮断し、冷えるとまたつながるので、回路は再起動を繰り返します。入力電圧を下げるか、DC-DC に替えてください。`
  } else if (tj > T_RATED) {
    tone = "warn"
    note = `接合部温度は約 ${temp(tj)} で、許容される動作上限 ${T_RATED} °C を超えています。もう少し熱くなると過熱保護が働きます。放熱のよいパッケージにするか、銅箔を広げるか、電圧降下を減らしてください。`
  } else {
    note = `発熱は ${formatSI(heat, "W")}、接合部温度は約 ${temp(tj)} で、長く動作できます。効率は ${percent(efficiency)} で、入力 1 W のうち ${fixed(1 - efficiency, 2)} W が熱になります。`
  }

  return (
    <Lab
      title="リニアレギュレータの実験台"
      hint="初期状態は、12 V を 3.3 V に下げ、負荷 0.5 A です。入力電圧を下げて、発熱と接合部温度がどう変わるか見ます。さらに出力より低くなるまで下げてみましょう。"
      onReset={() => {
        setVin(12)
        setTarget("3.3")
        setI(0.5)
        setRegulator("ams1117")
        setPkg("sot223")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Layout (280 × 190). Top rail y = 50, bottom rail y = 170.
           * Source (40, 110) vertical: + (40, 80), − (40, 140).
           * Pass element (150, 50) horizontal: (120, 50), (180, 50).
           * Load (250, 110) vertical: (250, 80), (250, 140).
           */}
          <Schematic width={280} height={190} label="入力電源が、自動で調整される直列抵抗（パストランジスタ）を通して負荷に電力を供給する図">
            <Wire points={[[40, 80], [40, 50], [120, 50]]} current={i} scale={1} />
            <Wire points={[[180, 50], [250, 50], [250, 80]]} current={i} scale={1} />
            <Wire points={[[250, 140], [250, 170], [40, 170], [40, 140]]} current={i} scale={1} />
            <Source kind="dc" x={40} y={110} rot={90} label="入力" value={formatSI(vin, "V")} />
            <Resistor variable x={150} y={50} color={tj > T_RATED ? trace.power : undefined} />
            <Label x={150} y={24}>パストランジスタ</Label>
            <Label x={150} y={80} muted>
              電圧降下 {formatSI(vdrop, "V")}
            </Label>
            <Label x={150} y={96} color={trace.power}>
              発熱 {formatSI(heat, "W")}
            </Label>
            <Label x={215} y={38} color={trace.voltage}>
              {formatSI(vout, "V")}
            </Label>
            <Resistor x={250} y={110} rot={90} label="負荷" value={formatSI(i, "A")} labelSide="left" />
          </Schematic>
          <Plot
            height={220}
            x={{ min: 0, max: VIN_MAX, label: "入力電圧 (V)" }}
            y={{ min: 0, max: 6.5, label: "出力電圧 (V)" }}
            series={[
              // stops short of the top band, where the "最低入力" label sits
              { points: [[0, 0], [5.5, 5.5]], label: "出力 = 入力", color: trace.ref, dashed: true, width: 1.5 },
              { points: [[0, 0], [dropout, 0], [vinMin, vset], [VIN_MAX, vset]], label: "レギュレータの出力", color: trace.voltage },
            ]}
            lines={[{ x: vinMin, label: `最低入力 ${formatSI(vinMin, "V")}` }]}
            markers={[{ x: vin, y: vout, label: formatSI(vout, "V"), color: trace.voltage }]}
          />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="入力電圧" value={vin} onChange={setVin} min={2} max={VIN_MAX} step={0.1} unit="V" color={trace.voltage} />
        <SliderField label="負荷電流" value={i} onChange={setI} min={0.01} max={1} step={0.01} unit="A" color={trace.current} />
        <ControlField label="出力電圧">
          <Segmented
            aria-label="出力電圧"
            value={target}
            onValueChange={setTarget}
            options={[
              { value: "3.3", label: "3.3 V" },
              { value: "5", label: "5 V" },
            ]}
          />
        </ControlField>
        <ControlField label="レギュレータのドロップアウト電圧">
          <Segmented
            aria-label="レギュレータのドロップアウト電圧"
            value={regulator}
            onValueChange={setRegulator}
            options={[
              { value: "ams1117", label: "AMS1117 約 1.1 V" },
              { value: "modern", label: "新型 LDO 約 0.2 V" },
            ]}
          />
        </ControlField>
        <ControlField label="パッケージ（熱抵抗は代表的な値）">
          <Segmented
            aria-label="パッケージ"
            value={pkg}
            onValueChange={setPkg}
            options={[
              { value: "sot23", label: "SOT-23" },
              { value: "sot223", label: "SOT-223" },
              { value: "to220", label: "TO-220" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="出力電圧" value={formatSI(vout, "V")} color={trace.voltage} />
        <Readout label={<>発熱 <Tex>{String.raw`(V_{\mathrm{in}} - V_{\mathrm{out}}) \times I`}</Tex></>} value={formatSI(heat, "W")} color={trace.power} sub={`パストランジスタの等価抵抗 ${formatSI(rPass, "Ω")}`} />
        <Readout label={<>効率 <Tex>{String.raw`\approx V_{\mathrm{out}} / V_{\mathrm{in}}`}</Tex></>} value={percent(efficiency, 1)} />
        <Readout label="接合部温度の見積もり" value={temp(tj)} sub={<Tex>{`${AMBIENT}\\,{}^{\\circ}\\mathrm{C} + ${tex.si(heat, "W")} \\times ${theta}\\,{}^{\\circ}\\mathrm{C/W}`}</Tex>} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
