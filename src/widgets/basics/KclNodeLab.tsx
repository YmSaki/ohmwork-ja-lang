import * as React from "react"
import { Arrow, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Port, Readout, Schematic, SliderField, Tex, Wire, formatSI, trace } from "@/lab"

/** Current that reads as "fast" on the wires. The sliders stop at 10 mA. */
const SCALE = 0.005

/**
 * One node, three branches. Set the current coming in (I1) and the current one
 * branch takes away (I2); KCL fixes the third: I3 = I1 − I2. When I2 is the
 * larger, I3 turns negative: its real direction is into the node.
 */
export function KclNodeLab() {
  // sliders work in mA so the steps stay exact (0.5 mA), the model in amps
  const [in1, setIn1] = React.useState(5)
  const [out2, setOut2] = React.useState(3)
  const i1 = in1 / 1000
  const i2 = out2 / 1000
  const i3 = i1 - i2
  const reversed = i3 < 0
  const mA = (v: number) => formatSI(v / 1000, "A")

  let note: string
  if (i1 === 0 && i2 === 0) note = "3 本の枝のどれにも電流が流れていません。0 = 0 + 0 で、法則はそのまま成り立ちます。"
  else if (i3 === 0) note = `流れ込む ${formatSI(i1, "A")} は、すべて枝 2 から流れ出ます。枝 3 には電流が流れません。`
  else if (i2 === 0) note = `枝 2 には電流が流れず、流れ込む ${formatSI(i1, "A")} はすべて枝 3 から流れ出ます。`
  else if (reversed) {
    const lead = i1 === 0 ? `I1 は 0 なのに、枝 2 からは ${formatSI(i2, "A")} が流れ出ようとします。この電流は` : `枝 2 から流れ出る ${formatSI(i2, "A")} は、I1 が運んでくる ${formatSI(i1, "A")} より多くなります。不足分の ${formatSI(-i3, "A")} は`
    note = `${lead}枝 3 から補うしかありません。I3 が負の値になるのは、実際の向きが図で仮定した向きと逆で、節点へ流れ込んでいるということです。`
  } else note = `節点に流れ込むのは ${formatSI(i1, "A")}、流れ出るのは ${formatSI(i2, "A")} + ${formatSI(i3, "A")} です。入った分だけ出ていくので、節点に電荷はたまりません。`

  return (
    <Lab
      title="節点を流れる電流"
      hint="I1 と I2 を調整すると、I3 は出入りが等しくなる値に自動で変わります。"
      onReset={() => {
        setIn1(5)
        setOut2(3)
      }}
    >
      <LabStage>
        {/*
          Node at (140, 75). I1 arrives from (30, 75); I2 leaves along the top to (270, 30); I3 along the bottom to (270, 120).
          Arrows with their values: I1 under its wire (y = 89), I2 and I3 inside the fork (y = 42 and y = 108).
        */}
        <Schematic width={300} height={150} label="1 つの節点に 3 本の枝がつながり、1 本が流入、2 本が流出する">
          <Wire points={[[30, 75], [140, 75]]} current={i1} scale={SCALE} />
          <Wire points={[[140, 75], [140, 30], [270, 30]]} current={i2} scale={SCALE} />
          <Wire points={[[140, 75], [140, 120], [270, 120]]} current={i3} scale={SCALE} />
          <Junction x={140} y={75} />
          <Port x={30} y={75} />
          <Port x={270} y={30} />
          <Port x={270} y={120} />
          <Arrow from={[55, 89]} to={[115, 89]} label={`I1 = ${formatSI(i1, "A")}`} color={trace.current} />
          <Arrow from={[175, 42]} to={[235, 42]} label={`I2 = ${formatSI(i2, "A")}`} color={trace.current} />
          {reversed ? (
            <Arrow from={[235, 108]} to={[175, 108]} label={`流入 ${formatSI(-i3, "A")}`} color={trace.current} />
          ) : (
            <Arrow from={[175, 108]} to={[235, 108]} label={`I3 = ${formatSI(i3, "A")}`} color={trace.current} labelSide={-1} />
          )}
        </Schematic>
      </LabStage>
      <LabControls>
        <SliderField label="節点に流れ込む I1" value={in1} onChange={setIn1} min={0} max={10} step={0.5} format={mA} color={trace.current} />
        <SliderField label="枝 2 から流れ出る I2" value={out2} onChange={setOut2} min={0} max={10} step={0.5} format={mA} color={trace.current} />
      </LabControls>
      <LabReadouts>
        <Readout label="I1（流入）" value={formatSI(i1, "A")} color={trace.current} />
        <Readout label="I2（流出）" value={formatSI(i2, "A")} color={trace.current} />
        <Readout label={<Tex>{"I_3 = I_1 - I_2"}</Tex>} value={formatSI(i3, "A")} color={trace.current} sub={reversed ? "負の値：実際は流入" : "流出"} />
      </LabReadouts>
      <LabNote tone={reversed ? "warn" : "neutral"}>{note}</LabNote>
    </Lab>
  )
}
