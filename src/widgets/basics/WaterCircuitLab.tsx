import * as React from "react"
import { catVar } from "@/lib/categorical"
import { Battery, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Resistor, Schematic, SliderField, Switch, SwitchField, Wire, formatSI, lerp, trace } from "@/lab"

const WATER = catVar("teal")

/** The water analogy next to the real thing: pump ↔ battery, narrow pipe ↔ resistor, valve ↔ switch. */
export function WaterCircuitLab() {
  const [v, setV] = React.useState(6)
  const [r, setR] = React.useState(300)
  const [on, setOn] = React.useState(true)
  const i = on ? v / r : 0
  // the narrow pipe gets thinner as resistance grows (log scale, like the slider)
  const bore = lerp(13, 2.5, Math.log(r / 100) / Math.log(20))
  return (
    <Lab
      title="水路と電気回路"
      hint="左が水、右が電気です。電圧と抵抗を調整し、回路を切ってみましょう。"
      onReset={() => {
        setV(6)
        setR(300)
        setOn(true)
      }}
    >
      <LabStage>
        <div className="flex flex-wrap justify-center gap-x-10 gap-y-4">
          <figure>
            <Schematic width={250} height={180} label="ポンプが水を細い管に流す、閉じた水路">
              <path d="M40 30H210V150H40Z" stroke="var(--input)" strokeWidth={16} />
              {/* the narrow section, with funnels at both ends */}
              <path d="M210 58V122" stroke="var(--sunken)" strokeWidth={18} strokeLinecap="butt" />
              <path d={`M202 58H218L${210 + bore / 2} 72V108L218 122H202L${210 - bore / 2} 108V72Z`} fill="var(--input)" stroke="none" />
              <Wire points={[[40, 150], [40, 30], [210, 30], [210, 150], [40, 150]]} current={i} scale={0.06} color="none" dotColor={WATER} />
              {/* valve */}
              <path d="M116 22L134 38V22L116 38Z" fill={on ? "var(--background)" : "currentColor"} />
              <Label x={125} y={14} muted>
                バルブ{on ? "（開）" : "（閉）"}
              </Label>
              {/* pump */}
              <circle cx={40} cy={90} r={17} fill="var(--background)" />
              <path d="M33 96L40 82L47 96Z" fill={WATER} stroke="none" />
              <Label x={64} y={86} anchor="start">
                ポンプ
              </Label>
              <Label x={64} y={102} anchor="start" muted>
                水圧をつくる
              </Label>
              <Label x={194} y={86} anchor="end">
                細い管
              </Label>
              <Label x={194} y={102} anchor="end" muted>
                水の流れを妨げる
              </Label>
            </Schematic>
            <figcaption className="mt-1 text-center text-caption text-muted-foreground">水路：ポンプ → 細い管 → ポンプへ戻る</figcaption>
          </figure>
          <figure>
            <Schematic width={250} height={180} label="電池、スイッチ、抵抗でできた閉じた回路">
              <Wire points={[[40, 60], [40, 30], [95, 30]]} current={i} scale={0.06} />
              <Wire points={[[155, 30], [210, 30], [210, 60]]} current={i} scale={0.06} />
              <Wire points={[[210, 120], [210, 150], [40, 150], [40, 120]]} current={i} scale={0.06} />
              <Switch x={125} y={30} closed={on} onClick={() => setOn((o) => !o)} label="スイッチ" labelSide="bottom" />
              <Battery x={40} y={90} rot={90} label="電池" value="電圧をつくる" />
              <Resistor x={210} y={90} rot={90} label="抵抗" value="電流を妨げる" labelSide="left" />
            </Schematic>
            <figcaption className="mt-1 text-center text-caption text-muted-foreground">電気回路：電池 → 抵抗 → 電池へ戻る</figcaption>
          </figure>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="電圧（水圧）" value={v} onChange={setV} min={1} max={12} step={0.5} unit="V" color={trace.voltage} />
        <SliderField label="抵抗（管が細いほど大きい）" value={r} onChange={setR} min={100} max={2000} log unit="Ω" />
        <SwitchField label="回路をつなぐ" checked={on} onChange={setOn} />
      </LabControls>
      <LabReadouts>
        <Readout label="電圧" value={formatSI(v, "V")} color={trace.voltage} />
        <Readout label="抵抗" value={formatSI(r, "Ω")} />
        <Readout label="電流" value={formatSI(i, "A")} color={trace.current} />
      </LabReadouts>
      <LabNote tone={on ? "neutral" : "warn"}>
        {on
          ? `${formatSI(v, "V")} の電圧が電荷を押し、${formatSI(r, "Ω")} の抵抗を通して ${formatSI(i, "A")} の電流が流れます。`
          : "回路が切れました。電池の電圧はそのままですが、電荷の行き場がなく、電流は 0 です。"}
      </LabNote>
    </Lab>
  )
}
