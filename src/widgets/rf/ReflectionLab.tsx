import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, PlayButton, Readout, Segmented, SliderField, TAU, Tex, fixed, formatSI, percent, trace, usePlayback, useTime } from "@/lab"
import { Canvas, formatDb } from "./kit"

const Z0 = 50

type Signal = "pulse" | "cw"

/* Pulse animation, in units of "line lengths travelled by the pulse centre". */
const LEAD = 0.2 // the pulse starts this far before the line and exits this far past it
const PULSE_WIDTH = 0.06
const CYCLE = 2 + 2 * LEAD + 0.3
const SPEED = 0.55 // line lengths per second
const START = LEAD + 0.5 // first frame: pulse in the middle of the line, so a paused widget still shows something
/* Continuous wave: two wavelengths fit on the line. */
const BETA = 2 * TAU

const pulse = (x: number) => Math.exp(-((x / PULSE_WIDTH) ** 2))

const formatLoad = (z: number) => (z === 0 ? "0 Ω（短絡）" : Number.isFinite(z) ? formatSI(z, "Ω") : "∞（開放）")

/**
 * A 50 Ω line into an adjustable load. Γ = (ZL − Z0) / (ZL + Z0) sets how much
 * of the incident wave comes back and with which sign; the source is matched,
 * so what returns is absorbed there.
 */
export function ReflectionLab() {
  const [zl, setZl] = React.useState(150)
  const [signal, setSignal] = React.useState<Signal>("pulse")
  const playback = usePlayback()
  const t = useTime(playback.playing)

  const gamma = zl === 0 ? -1 : Number.isFinite(zl) ? (zl - Z0) / (zl + Z0) : 1
  const mag = Math.abs(gamma)
  const vswr = mag >= 1 ? Infinity : (1 + mag) / (1 - mag)
  const returnLoss = mag === 0 ? Infinity : 20 * Math.log10(1 / mag)
  const reflected = mag * mag
  const gammaText = gamma === 0 ? "0" : `${gamma > 0 ? "+" : "−"}${fixed(mag, 2)}`

  // voltage along the line, u = 0 at the source and 1 at the load
  const travelled = (START + t * SPEED) % CYCLE
  const incidentAt = travelled - LEAD
  const voltage = (u: number) =>
    signal === "pulse"
      ? pulse(u - incidentAt) + gamma * pulse(u - (2 - incidentAt))
      : Math.cos(TAU * 0.5 * t - BETA * u) + gamma * Math.cos(TAU * 0.5 * t - BETA * (2 - u))
  const envelope = (u: number) => Math.sqrt(Math.max(0, 1 + gamma * gamma + 2 * gamma * Math.cos(2 * BETA * (1 - u))))

  const status =
    signal === "cw"
      ? mag === 0
        ? "進行波：包絡線がどこでも同じ高さ"
        : `包絡線の最大 ${fixed(1 + mag, 2)}、最小 ${fixed(1 - mag, 2)}`
      : incidentAt <= 1
        ? "入射パルス →"
        : mag === 0
          ? "負荷に到達：完全に吸収された"
          : `← 反射パルス（入射の ${gammaText} 倍）`

  let note: { tone: "neutral" | "good" | "warn" | "bad"; text: string }
  if (mag === 0) note = { tone: "good", text: "負荷が線の特性インピーダンスにちょうど等しいので、波は端まで来て完全に吸収され、まったく反射しません。これが「整合」で、電力はすべて負荷に送られます。" }
  else if (zl === 0) note = { tone: "bad", text: "短絡：負荷の両端の電圧は 0 でなければならないので、線上に大きさが等しく向きが逆の波が生まれて戻っていきます。電力はすべて戻り、まったく送られません。" }
  else if (!Number.isFinite(zl)) note = { tone: "bad", text: "開放：電流は端まで来ても行き場がなく、電圧は末端で 2 倍に重なり、そのまま跳ね返ります。電力はすべて戻り、まったく送られません。" }
  else {
    const side = gamma > 0 ? `負荷が ${Z0} Ω より大きいので、反射波は入射波と同相` : `負荷が ${Z0} Ω より小さいので、反射波は入射波と逆相`
    const amount = `振幅は入射の ${percent(mag)} で、電力の ${percent(reflected, reflected < 0.1 ? 1 : 0)} が戻ります`
    note =
      vswr <= 1.5
        ? { tone: "good", text: `${side}。${amount}。VSWR は 1.5 以下で、実務上は十分によく整合しています。` }
        : vswr <= 3
          ? { tone: "warn", text: `${side}。${amount}。VSWR が 1.5 を超えているので、アンテナとパワーアンプの間に整合回路を入れるのが普通です。` }
          : { tone: "bad", text: `${side}。${amount}。深刻なミスマッチで、戻ってきた電力が送信機のパワーアンプを焼損させるおそれもあります。` }
  }

  return (
    <Lab
      title="伝送線路での反射"
      hint="負荷インピーダンスを変えて、波が線の端に着いたあと、どれだけ跳ね返るか、正か負かを見ます。"
      actions={<PlayButton playback={playback} />}
      onReset={() => {
        setZl(150)
        setSignal("pulse")
      }}
    >
      <LabStage>
        <Canvas height={214} label={`50 Ω の伝送線路に ${formatLoad(zl)} の負荷をつないだ場合の線上の電圧波形。反射係数は ${gammaText}`}>
          {(w) => {
            // line from xs to xl; voltage plot above it: 0 V on y = 84, 30 px per unit
            const xs = 30
            const xl = w - 30
            const len = xl - xs
            const y0 = 84
            const unit = 30
            const n = 220
            let d = ""
            let top = ""
            let bottom = ""
            for (let i = 0; i <= n; i++) {
              const u = i / n
              const x = (xs + u * len).toFixed(1)
              d += `${i ? "L" : "M"}${x} ${(y0 - unit * voltage(u)).toFixed(1)}`
              if (signal === "cw") {
                const e = unit * envelope(u)
                top += `${i ? "L" : "M"}${x} ${(y0 - e).toFixed(1)}`
                bottom += `${i ? "L" : "M"}${x} ${(y0 + e).toFixed(1)}`
              }
            }
            const lx = w - 14 // the load sits here, the source at x = 14
            return (
              <>
                <Label x={xs} y={14} anchor="start" size={12} muted>
                  {status}
                </Label>
                {/* voltage scale */}
                <g stroke="var(--border)" strokeWidth={1}>
                  <line x1={xs} x2={xl} y1={y0 - unit} y2={y0 - unit} />
                  <line x1={xs} x2={xl} y1={y0 + unit} y2={y0 + unit} />
                  <line x1={xl} x2={xl} y1={24} y2={144} strokeDasharray="3 4" />
                </g>
                <line x1={xs} x2={xl} y1={y0} y2={y0} stroke="var(--input)" strokeWidth={1} />
                <Label x={xs - 6} y={y0 - unit + 4} anchor="end" size={12} color="var(--faint-foreground)">
                  +1
                </Label>
                <Label x={xs - 6} y={y0 + 4} anchor="end" size={12} color="var(--faint-foreground)">
                  0
                </Label>
                <Label x={xs - 6} y={y0 + unit + 4} anchor="end" size={12} color="var(--faint-foreground)">
                  −1
                </Label>
                {signal === "cw" && <path d={`${top}${bottom}`} stroke={trace.ref} strokeWidth={1.25} strokeDasharray="4 4" />}
                <path d={d} stroke={trace.voltage} strokeWidth={2} />

                {/* the line itself: two conductors, source on the left, load on the right */}
                <rect x={xs} y={162} width={len} height={28} fill="var(--muted)" stroke="none" />
                <path d={`M14 168V162H${lx - (Number.isFinite(zl) ? 0 : 6)}M14 184V190H${lx - (Number.isFinite(zl) ? 0 : 6)}`} />
                <circle cx={14} cy={176} r={8} fill="var(--sunken)" />
                <path d="M9 176C10.5 171 12.5 171 14 176S17.5 181 19 176" strokeWidth={1.25} />
                <Label x={(xs + xl) / 2} y={180.5} size={12} muted>
                  伝送線路 Z₀ = {Z0} Ω
                </Label>
                {zl === 0 ? (
                  <path d={`M${lx} 162V190`} />
                ) : Number.isFinite(zl) ? (
                  <>
                    <path d={`M${lx} 162V168M${lx} 184V190`} />
                    <rect x={lx - 5} y={168} width={10} height={16} fill="var(--sunken)" />
                  </>
                ) : (
                  <>
                    <circle cx={lx - 6} cy={162} r={2.5} fill="var(--sunken)" />
                    <circle cx={lx - 6} cy={190} r={2.5} fill="var(--sunken)" />
                  </>
                )}
                <Label x={4} y={208} anchor="start" size={12} muted>
                  信号源 {Z0} Ω
                </Label>
                <Label x={w - 4} y={208} anchor="end" size={12} muted>
                  負荷 {zl === 0 ? "短絡" : Number.isFinite(zl) ? formatSI(zl, "Ω") : "開放"}
                </Label>
              </>
            )
          }}
        </Canvas>
      </LabStage>
      <LabControls>
        <SliderField label="負荷インピーダンス ZL" value={zl} onChange={(v) => setZl(Number(v.toPrecision(2)))} min={5} max={500} log format={formatLoad} />
        <ControlField label="極端な場合">
          <Button size="sm" aria-pressed={zl === 0} className={zl === 0 ? "border-foreground" : undefined} onClick={() => setZl(0)}>
            短絡
          </Button>
          <Button size="sm" aria-pressed={zl === Z0} className={zl === Z0 ? "border-foreground" : undefined} onClick={() => setZl(Z0)}>
            整合 {Z0} Ω
          </Button>
          <Button size="sm" aria-pressed={zl === Infinity} className={zl === Infinity ? "border-foreground" : undefined} onClick={() => setZl(Infinity)}>
            開放
          </Button>
        </ControlField>
        <ControlField label="入力する信号">
          <Segmented
            size="sm"
            value={signal}
            onValueChange={setSignal}
            options={[
              { value: "pulse", label: "単一パルス" },
              { value: "cw", label: "連続正弦波" },
            ]}
            aria-label="入力する信号"
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="反射係数 Γ" value={gammaText} color={trace.voltage} sub={<Tex>{String.raw`(Z_L - Z_0)/(Z_L + Z_0)`}</Tex>} />
        <Readout label="電圧定在波比 VSWR" value={Number.isFinite(vswr) ? fixed(vswr, 2) : "∞"} sub={<Tex>{String.raw`(1 + |\Gamma|)/(1 - |\Gamma|)`}</Tex>} />
        <Readout label="リターンロス" value={formatDb(returnLoss)} sub="−20 · log|Γ|" />
        <Readout label="負荷に届く電力" value={percent(1 - reflected, 1)} sub={`反射 ${percent(reflected, 1)}`} />
      </LabReadouts>
      <LabNote tone={note.tone}>{note.text}</LabNote>
    </Lab>
  )
}
