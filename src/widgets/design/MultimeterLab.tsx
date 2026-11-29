import * as React from "react"
import { catVar } from "@/lib/categorical"
import { Battery, ControlField, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Resistor, Schematic, Segmented, SliderField, Switch, SwitchField, Wire, clamp, fixed, formatSI, parallel, trace } from "@/lab"

/*
 * A 9 V battery, a switch and two series resistors (R2 = 2 · R1), with a
 * multimeter connected the right way for each measurement:
 *   voltage    meter (≈ 10 MΩ) across R2:    V = 9 V · (R2 ∥ 10 MΩ) / (R1 + R2 ∥ 10 MΩ)
 *   current    loop opened between R1 and R2, meter (≈ 10 Ω on the mA range) in series:  I = 9 V / (R1 + R2 + 10 Ω)
 *   resistance power off, meter across R2 (R1's other end floats, so it reads R2 alone)
 *
 * Canvas 340 × 196:
 *   battery (36, 115) rot 90: + (36, 85), − (36, 145)
 *   switch  (80, 50):  (50, 50) – (110, 50)
 *   R1      (150, 50): (120, 50) – (180, 50)
 *   R2      (210, 115) rot 90: (210, 85) – (210, 145)
 *   top-right corner (210, 50); bottom wire y = 180
 *   meter body 262..332 × 72..158; red jack (262, 128), black jack (262, 146)
 *   voltage / resistance: red lead → (244, 128) → (244, 66) → (210, 66); black lead → (236, 146) → (236, 164) → (210, 164)
 *   current: wire removed between (190, 50) and (210, 70);
 *            red lead (190, 50) → (250, 50) → (250, 128) → jack; black lead jack → (232, 146) → (232, 70) → (210, 70)
 */
const VB = 9
const R_VOLTMETER = 10e6
const R_AMMETER = 10
const RED = catVar("red")
const BLACK = "var(--foreground)"

type Mode = "v" | "a" | "ohm"

const errorText = (err: number) => (Math.abs(err) < 0.0005 ? "0.1% 未満" : `${fixed(err * 100, 1)}%`)

/** The three basic multimeter measurements, each with its correct hook-up and the meter's own loading. */
export function MultimeterLab() {
  const [mode, setMode] = React.useState<Mode>("v")
  const [on, setOn] = React.useState(true)
  const [r1, setR1] = React.useState(1000)
  const r2 = 2 * r1

  const r2Loaded = parallel(r2, R_VOLTMETER)
  // loop current with the meter connected
  const i = !on ? 0 : mode === "v" ? VB / (r1 + r2Loaded) : mode === "a" ? VB / (r1 + r2 + R_AMMETER) : VB / (r1 + r2)
  const ideal = on ? VB / (r1 + r2) : 0
  const reading = mode === "v" ? i * r2Loaded : mode === "a" ? i : r2
  const truth = mode === "v" ? ideal * r2 : mode === "a" ? ideal : r2
  const invalid = mode === "ohm" && on
  const err = truth > 0 ? (reading - truth) / truth : 0
  const unit = mode === "v" ? "V" : mode === "a" ? "A" : "Ω"
  const shown = invalid ? "無効" : formatSI(reading, unit)
  const modeName = mode === "v" ? "直流電圧レンジ" : mode === "a" ? "直流電流レンジ" : "抵抗レンジ"
  // currents span five decades as R1 moves: map them to a visible dot speed on a log scale
  const flow = i > 0 ? clamp((Math.log10(i) + 7) / 5.5, 0.05, 1.2) : 0

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (mode === "ohm") {
    tone = on ? "bad" : "good"
    note = on
      ? "抵抗を測る前に、必ず電源を切ってください。抵抗レンジは、テスター自身が小さな電流を流して電圧を測り、抵抗値を計算します。回路に電気が来ていると、外部の電圧が読み値を乱し、テスターが壊れるおそれもあります。まず電源スイッチを切ってください。"
      : `電源は切れています。テスターが小さな電流を流して、R2 = ${formatSI(r2, "Ω")} と測れました。基板上で抵抗を測るときは注意が必要です。測れるのは、その抵抗と、並列につながっているすべての経路を合わせた抵抗値です。`
  } else if (!on) {
    note = mode === "v" ? "電源が切れていて、回路に電流が流れないので、R2 の両端は 0 V です。" : "電源が切れていて、回路に電流が流れないので、読み値は 0 です。"
  } else if (mode === "v") {
    tone = Math.abs(err) < 0.01 ? "good" : "warn"
    note =
      tone === "good"
        ? `電圧計を R2 の両端に並列につなぎ、赤いテストリードを電位の高い側につなぎます。テスターの内部抵抗は約 10 MΩ で、${formatSI(r2, "Ω")} よりずっと大きいので、つないでも回路はほとんど変わらず、読み値は信頼できます。`
        : `R2 は ${formatSI(r2, "Ω")} あり、テスターの内部抵抗 10 MΩ と同じオーダーになっています。テスターを並列につなぐと、この部分が ${formatSI(r2Loaded, "Ω")} になり、読み値は真の値 ${formatSI(truth, "V")} より ${fixed(-err * 100, 1)}% 低くなります。高抵抗の回路の電圧を測るときは、テスター自身も 1 本の抵抗であることを忘れないでください。`
  } else {
    tone = Math.abs(err) < 0.01 ? "good" : "warn"
    note =
      tone === "good"
        ? "回路を R1 と R2 の間で切り、その間にテスターを直列に入れます。電流が赤いテストリードから入り、黒いテストリードから出ると、テスターで測れます。電流レンジの内部抵抗は非常に小さく（ここでは 10 Ω）、回路にほとんど影響しません。"
        : `電流レンジの内部抵抗は約 10 Ω です。直列に入れると、回路の抵抗が ${formatSI(r1 + r2, "Ω")} から ${formatSI(r1 + r2 + R_AMMETER, "Ω")} になり、電流は ${fixed(-err * 100, 1)}% 小さくなります。回路自体の抵抗が小さいほど、この影響は大きくなります。`
  }

  return (
    <Lab
      title="テスターの 3 通りのつなぎ方"
      hint="電圧・電流・抵抗の測定を切り替えて、テストリードをどこにつなぐか見ます。次に R1 をメガオーム級にして、テスター自身が読み値に与える影響を見ましょう。"
      onReset={() => {
        setMode("v")
        setOn(true)
        setR1(1000)
      }}
    >
      <LabStage>
        <Schematic
          width={340}
          height={196}
          minScale={0.8}
          label={mode === "a" ? "電池、スイッチ、直列の 2 本の抵抗。回路を R1 と R2 の間で切り、その間にテスターを直列に入れて電流を測る" : `電池、スイッチ、直列の 2 本の抵抗。テスターを R2 の両端に並列につないで${mode === "v" ? "電圧" : "抵抗"}を測る`}
        >
          <Wire points={[[36, 85], [36, 50], [50, 50]]} current={flow} scale={1} />
          <Wire points={[[110, 50], [120, 50]]} current={flow} scale={1} />
          {mode === "a" ? (
            <>
              <Wire points={[[180, 50], [190, 50]]} current={flow} scale={1} />
              <Wire points={[[210, 70], [210, 85]]} current={flow} scale={1} />
              <Wire points={[[190, 50], [250, 50], [250, 128], [262, 128]]} current={flow} scale={1} color={RED} width={2} />
              <Wire points={[[262, 146], [232, 146], [232, 70], [210, 70]]} current={flow} scale={1} color={BLACK} width={2} />
              <Junction x={190} y={50} color={RED} />
              <Junction x={210} y={70} color={BLACK} />
              <Label x={186} y={40} anchor="start" muted>
                回路をここで切る
              </Label>
            </>
          ) : (
            <>
              <Wire points={[[180, 50], [210, 50], [210, 85]]} current={flow} scale={1} />
              <Wire points={[[262, 128], [244, 128], [244, 66], [210, 66]]} color={RED} width={2} />
              <Wire points={[[262, 146], [236, 146], [236, 164], [210, 164]]} color={BLACK} width={2} />
              <Junction x={210} y={66} color={RED} />
              <Junction x={210} y={164} color={BLACK} />
            </>
          )}
          <Wire points={[[210, 145], [210, 180], [36, 180], [36, 145]]} current={flow} scale={1} />
          <Battery x={36} y={115} rot={90} label="電池" value="9 V" />
          <Switch x={80} y={50} closed={on} onClick={() => setOn((o) => !o)} label="電源スイッチ" />
          <Resistor x={150} y={50} label="R1" value={formatSI(r1, "Ω")} />
          <Resistor x={210} y={115} rot={90} label="R2" value={formatSI(r2, "Ω")} labelSide="left" />
          {/* the multimeter: display, range, and the two jacks the leads plug into */}
          <Label x={297} y={64} muted>
            テスター
          </Label>
          <rect x={262} y={72} width={70} height={86} rx={5} fill="var(--background)" />
          <rect x={266} y={80} width={62} height={24} rx={2} fill="var(--sunken)" stroke="var(--input)" strokeWidth={1} />
          <Label x={297} y={97} weight={600} color={invalid ? "var(--destructive)" : undefined}>
            {shown}
          </Label>
          <Label x={297} y={119} size={12} muted>
            {modeName}
          </Label>
          <circle cx={262} cy={128} r={4} fill={RED} stroke="none" />
          <circle cx={262} cy={146} r={4} fill={BLACK} stroke="none" />
          <Label x={272} y={132.5} anchor="start" size={12} color={RED}>
            赤いテストリード
          </Label>
          <Label x={272} y={150.5} anchor="start" size={12}>
            黒いテストリード
          </Label>
        </Schematic>
      </LabStage>
      <LabControls columns={3}>
        <ControlField label="何を測るか">
          <Segmented aria-label="何を測るか" value={mode} onValueChange={setMode} options={[{ value: "v", label: "電圧" }, { value: "a", label: "電流" }, { value: "ohm", label: "抵抗" }]} />
        </ControlField>
        <SwitchField label="電源オン" hint="抵抗を測る前に切る" checked={on} onChange={setOn} />
        <SliderField label="R1 の抵抗値（R2 = 2 × R1）" value={r1} onChange={setR1} min={100} max={10e6} log snap="E12" unit="Ω" />
      </LabControls>
      <LabReadouts>
        <Readout label={`テスターの読み値（${modeName}）`} value={shown} color={mode === "v" ? trace.voltage : mode === "a" ? trace.current : undefined} />
        <Readout label="テスターをつながないときの真の値" value={formatSI(truth, unit)} />
        <Readout label="テスターによる誤差" value={invalid || truth <= 0 ? "—" : errorText(err)} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
