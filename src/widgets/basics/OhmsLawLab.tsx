import * as React from "react"
import { Battery, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Resistor, Schematic, SliderField, Tex, Wire, formatSI, tex, trace } from "@/lab"

/** Battery + resistor loop beside its I–V line: change V or R, watch the current and the operating point move. */
export function OhmsLawLab({ compact }: { /** Shorter version for the home page. */ compact?: boolean }) {
  const [v, setV] = React.useState(6)
  const [r, setR] = React.useState(330)
  const i = v / r
  return (
    <Lab
      title="オームの法則の実験台"
      hint={compact ? undefined : "スライダーを動かします。電圧を上げるか抵抗を下げると、電流は増えます。青い点の速さが電流の大きさを表します。"}
      onReset={() => {
        setV(6)
        setR(330)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          <Schematic width={250} height={180} label="電池 1 本に抵抗 1 本をつないだ回路">
            <Label x={125} y={19} color={trace.current}>
              I = {formatSI(i, "A")}
            </Label>
            <Wire points={[[40, 60], [40, 30], [210, 30], [210, 60]]} current={i} scale={0.05} />
            <Wire points={[[210, 120], [210, 150], [40, 150], [40, 120]]} current={i} scale={0.05} />
            <Battery x={40} y={90} rot={90} label="電池" value={formatSI(v, "V")} />
            <Resistor x={210} y={90} rot={90} label="抵抗" value={formatSI(r, "Ω")} labelSide="left" />
          </Schematic>
          <Plot
            height={compact ? 170 : 200}
            x={{ min: 0, max: 12, label: "電圧 (V)" }}
            y={{ min: 0, max: 120, label: "電流 (mA)" }}
            series={[{ fn: (x) => (x / r) * 1000, label: `この ${formatSI(r, "Ω")} の抵抗の電圧・電流特性`, color: trace.current }]}
            markers={[{ x: v, y: i * 1000, label: formatSI(i, "A"), color: trace.current }]}
          />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="電圧 V" value={v} onChange={setV} min={0} max={12} step={0.1} unit="V" color={trace.voltage} />
        <SliderField label="抵抗 R" value={r} onChange={setR} min={100} max={10000} log snap="E12" unit="Ω" />
      </LabControls>
      {compact ? (
        <LabNote>
          <Tex>{`I = \\frac{V}{R} = \\frac{${tex.si(v, "V")}}{${tex.si(r, "Ω")}} = ${tex.si(i, "A")}`}</Tex>
        </LabNote>
      ) : (
        <LabReadouts>
          <Readout label="電圧 V" value={formatSI(v, "V")} color={trace.voltage} />
          <Readout label="抵抗 R" value={formatSI(r, "Ω")} />
          <Readout label={<>電流 <Tex>{"I = V/R"}</Tex></>} value={formatSI(i, "A")} color={trace.current} />
        </LabReadouts>
      )}
    </Lab>
  )
}
