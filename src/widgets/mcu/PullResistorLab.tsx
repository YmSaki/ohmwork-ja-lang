import * as React from "react"
import {
  Chip,
  ControlField,
  Ground,
  Junction,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  LabStage,
  Label,
  PlayButton,
  Plot,
  Rail,
  Readout,
  Resistor,
  Schematic,
  Segmented,
  SliderField,
  Switch,
  SwitchField,
  Wire,
  clamp,
  fixed,
  formatSI,
  trace,
  usePlayback,
  useTime,
} from "@/lab"
import { smoothNoise } from "./shared"

type Mode = "up" | "down" | "float"

const VDD = 3.3
/** CMOS input thresholds: above 0.7·VDD is surely 1, below 0.3·VDD surely 0. */
const VIH = 0.7 * VDD
const VIL = 0.3 * VDD
/** Interference assumed to couple into the pin node (peak). Its voltage is this current times the pull resistor. */
const I_NOISE = 2e-6
/** The scope trace shows the last second, sampled on a fixed time grid so it scrolls without shimmering. */
const WINDOW = 1
const DT = 1 / 150

/** Pin voltage at time `tau` (s) for the present wiring. */
function pinVoltage(mode: Mode, pressed: boolean, r: number, tau: number): number {
  if (mode === "float") {
    // released: nothing sets the level, the pin follows whatever couples into it
    if (!pressed) return clamp(VDD / 2 + 2.6 * (0.75 * smoothNoise(tau * 5, 1) + 0.25 * smoothNoise(tau * 23, 2)), 0, VDD)
    return 0
  }
  const wobble = r * I_NOISE * (0.7 * smoothNoise(tau * 6, 3) + 0.3 * smoothNoise(tau * 19, 4))
  if (mode === "up") return pressed ? 0 : clamp(VDD - wobble, 0, VDD)
  return pressed ? VDD : clamp(wobble, 0, VDD)
}

/**
 * A push button on an input pin, with a pull-up, a pull-down or nothing at
 * all. Shows the pin voltage as a scrolling trace and what the MCU reads;
 * without a resistor the released pin floats and the reading jumps around.
 */
export function PullResistorLab() {
  const [mode, setMode] = React.useState<Mode>("up")
  const [pressed, setPressed] = React.useState(false)
  const [r, setR] = React.useState(10000)
  const playback = usePlayback()
  const t = useTime(playback.playing)

  // the last second of pin voltage; x is "seconds ago"
  const points: [number, number][] = []
  let lo = VDD
  let hi = 0
  for (let k = Math.ceil((t - WINDOW) / DT); k * DT <= t; k++) {
    const v = pinVoltage(mode, pressed, r, k * DT)
    points.push([k * DT - t, v])
    lo = Math.min(lo, v)
    hi = Math.max(hi, v)
  }
  const vNow = pinVoltage(mode, pressed, r, t)
  points.push([0, vNow])
  lo = Math.min(lo, vNow)
  hi = Math.max(hi, vNow)

  const bit = vNow > VDD / 2 ? 1 : 0
  const reliable = lo >= VIH || hi <= VIL
  const hasR = mode !== "float"
  const i = hasR && pressed ? VDD / r : 0
  const wobble = r * I_NOISE
  const name = mode === "up" ? "プルアップ" : "プルダウン"

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (mode === "float") {
    if (pressed) {
      tone = "warn"
      note = "押している間は、ボタンがピンをグランドにつなぎ、確実に 0 が読めます。しかし手を離すと、ピンはまた誰にも管理されなくなります。"
    } else {
      tone = "bad"
      note = "ピンがフローティング：電圧を決めるものが何もなく、周囲のわずかなノイズだけで読み取り値が 0 と 1 の間で乱れます。プログラムは、誰かがボタンを連打していると勘違いします。"
    }
  } else if (pressed) {
    if (i > 0.002) {
      tone = "warn"
      note = `読み取りは問題ありませんが、抵抗が小さすぎます。押している間ずっと、${formatSI(i, "A")} が無駄に電源からグランドへ流れます。`
    } else {
      note = `押すと、ボタンがピンを${mode === "up" ? "グランド" : " 3.3 V"}に直接つなぎ、${bit} が読めます。抵抗に流れる ${formatSI(i, "A")} は小さく、気にしなくてかまいません。`
    }
  } else if (wobble > VIL) {
    tone = "bad"
    note = `抵抗が大きすぎます。近くのノイズがピンに約 2 μA の電流を結合するとすると、${formatSI(r, "Ω")} の上で ${fixed(wobble, 2)} V の揺れになり、${mode === "up" ? "High" : "Low"} レベルはもう当てになりません。`
  } else if (wobble > 0.3) {
    tone = "warn"
    note = `離したとき ${bit} が読めますが、${formatSI(r, "Ω")} はすでに大きめです。同じノイズがその上で ${fixed(wobble, 2)} V の揺れになり、これ以上大きくすると誤読します。`
  } else {
    tone = "good"
    note = `離すと、${name}抵抗がピンを ${mode === "up" ? "3.3 V" : "0 V"} に引き、${bit} が読めます。入力ピンはほとんど電流を取らないので、抵抗の電圧降下はありません。`
  }

  /*
   * Layout (250 × 180): one column at x = 80.
   *   rail (80, 30) · upper part (80, 60): A (80, 30), B (80, 90) · node (80, 90)
   *   lower part (80, 120): A (80, 90), B (80, 150) · ground (80, 150)
   *   node → pin: (80, 90) → (151, 90); chip body x 165–235, y 55–125
   * Pull-up: resistor above, button below. Pull-down: button above, resistor below.
   */
  const buttonY = mode === "down" ? 60 : 120
  const resistorY = mode === "down" ? 120 : 60
  const toggle = () => setPressed((p) => !p)

  return (
    <Lab
      title="ボタン、プルアップ、プルダウン"
      hint="3 通りの接続を切り替えながら、ボタンを押して離し、ピンの電圧とマイコンが読む値を見ます。さらに抵抗を両端まで動かしてみましょう。"
      actions={<PlayButton playback={playback} />}
      onReset={() => {
        setMode("up")
        setPressed(false)
        setR(10000)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          <Schematic width={250} height={180} label="マイコンの入力ピンにボタンをつなぎ、プルアップまたはプルダウン抵抗を組み合わせた図">
            {hasR ? (
              <Rail x={80} y={30} label="3.3 V" />
            ) : (
              <Label x={80} y={56} muted>
                何もつないでいない
              </Label>
            )}
            {hasR && <Resistor x={80} y={resistorY} rot={90} label={`${name}抵抗`} value={formatSI(r, "Ω")} labelSide="left" />}
            <Switch x={80} y={buttonY} rot={90} closed={pressed} onClick={toggle} ariaLabel={pressed ? "ボタンを離す" : "ボタンを押す"} />
            <Label x={64} y={buttonY + 4.5} anchor="end">
              ボタン
            </Label>
            <Ground x={80} y={150} />
            <Wire points={[[80, 90], [151, 90]]} />
            {hasR && <Junction x={80} y={90} />}
            {/* current only flows while the button is held: rail → resistor and button → ground */}
            {hasR && <Wire points={[[80, 30], [80, 150]]} current={i} scale={0.0033} color="none" />}
            <Label x={118} y={82} color={trace.voltage}>
              {fixed(vNow, 2)} V
            </Label>
            <Chip x={200} y={90} w={70} h={70} left={["GPIO"]} />
            <Label x={200} y={77} weight={600}>
              読み取り {bit}
            </Label>
            <Label x={200} y={114} muted>
              マイコン
            </Label>
          </Schematic>
          <Plot
            height={200}
            x={{ min: -WINDOW, max: 0, label: "時間 (s)", ticks: [-1, -0.75, -0.5, -0.25, 0] }}
            y={{ min: -0.3, max: 3.7, label: "ピンの電圧 (V)", ticks: [0, 1, 2, 3] }}
            series={[{ points, label: "ピンの電圧", color: trace.voltage }]}
            lines={[
              { y: VIH, label: "2.31 V より高いと 1" },
              { y: VIL, label: "0.99 V より低いと 0" },
            ]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <ControlField label="ピンの外側のつなぎ方">
          <Segmented
            aria-label="ピンの外側のつなぎ方"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "up", label: "プルアップ" },
              { value: "down", label: "プルダウン" },
              { value: "float", label: "フローティング" },
            ]}
          />
        </ControlField>
        <SwitchField label="ボタンを押し続ける" checked={pressed} onChange={setPressed} hint="図の中のボタンをクリックしてもかまいません" />
        <SliderField label="抵抗値" value={r} onChange={setR} min={100} max={1e6} log snap="E12" unit="Ω" disabled={!hasR} />
      </LabControls>
      <LabReadouts>
        <Readout label="ピンの電圧" value={`${fixed(vNow, 2)} V`} color={trace.voltage} />
        <Readout label="マイコンの読み取り値" value={bit} sub={reliable ? "安定" : "不安定"} />
        <Readout label="抵抗に流れる電流" value={formatSI(i, "A")} color={trace.current} sub="押している間だけ流れる" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
