import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, TAU, fixed, formatSI, percent, trace } from "@/lab"

type Mode = "am" | "fm" | "ask" | "fsk" | "bpsk"

/*
 * Everything is slowed down so the carrier's cycles are visible: an 8 ms
 * window, a 3 kHz carrier, and either a 250 Hz sine or 8 bits at 1 kbit/s as
 * the baseband. Real carriers run thousands of times faster than the data.
 */
const WINDOW = 8 // ms
const CARRIER = 3 // kHz
const TONE = 0.25 // kHz, the analogue baseband
const BIT_RATE = 1 // kbit/s
const SAMPLES = 1600
const INITIAL_BITS = [1, 0, 1, 1, 0, 0, 1, 0]
const TIME_TICKS = [0, 1, 2, 3, 4, 5, 6, 7, 8]

const MODES: { value: Mode; label: string }[] = [
  { value: "am", label: "AM" },
  { value: "fm", label: "FM" },
  { value: "ask", label: "ASK" },
  { value: "fsk", label: "FSK" },
  { value: "bpsk", label: "BPSK" },
]

const INITIAL = { amDepth: 0.6, fmDev: 1.5, askDepth: 1, fskDev: 1, pskShift: 180 }

/** One baseband, five ways to put it on a carrier: the top plot is the message, the bottom plot is what goes to the antenna. */
export function ModulationLab() {
  const [mode, setMode] = React.useState<Mode>("am")
  const [bits, setBits] = React.useState(INITIAL_BITS)
  const [p, setP] = React.useState(INITIAL)
  const digital = mode === "ask" || mode === "fsk" || mode === "bpsk"
  const set = (key: keyof typeof INITIAL) => (v: number) => setP((old) => ({ ...old, [key]: v }))

  const { wave, envelope } = React.useMemo(() => {
    const wave: [number, number][] = []
    const envelope: [number, number][] = []
    const dt = WINDOW / SAMPLES
    let phase = 0 // FSK keeps its phase continuous across bit edges
    for (let i = 0; i <= SAMPLES; i++) {
      const t = i * dt
      const bit = bits[Math.min(bits.length - 1, Math.floor(t * BIT_RATE))]
      const tone = Math.sin(TAU * TONE * t)
      let y = 0
      if (mode === "am") {
        const a = 1 + p.amDepth * tone
        y = a * Math.cos(TAU * CARRIER * t)
        envelope.push([t, Math.abs(a)])
      } else if (mode === "fm") {
        // phase = ∫ 2π (fc + Δf·sin(2π fm τ)) dτ
        y = Math.cos(TAU * CARRIER * t + (p.fmDev / TONE) * (1 - Math.cos(TAU * TONE * t)))
      } else if (mode === "ask") {
        y = (bit ? 1 : 1 - p.askDepth) * Math.cos(TAU * CARRIER * t)
      } else if (mode === "fsk") {
        y = Math.cos(phase)
        phase += TAU * (CARRIER + (bit ? p.fskDev : -p.fskDev)) * dt
      } else {
        y = Math.cos(TAU * CARRIER * t + (bit ? 0 : (p.pskShift * Math.PI) / 180))
      }
      wave.push([t, y])
    }
    return { wave, envelope }
  }, [mode, bits, p])

  const bitSteps = React.useMemo(() => [...bits.map((b, i) => [i, b] as [number, number]), [bits.length, bits[bits.length - 1]] as [number, number]], [bits])

  let slider: React.ReactNode
  let readouts: { label: string; value: string; sub?: string }[]
  let note: { tone: "neutral" | "good" | "warn" | "bad"; text: string }
  if (mode === "am") {
    slider = <SliderField label="変調度" value={p.amDepth} onChange={set("amDepth")} min={0} max={1.5} step={0.05} format={(v) => percent(v)} color={trace.voltage} />
    readouts = [
      { label: "変調度", value: percent(p.amDepth) },
      { label: "占有帯域幅", value: formatSI(2 * TONE * 1000, "Hz"), sub: "2 × ベースバンド周波数" },
    ]
    note =
      p.amDepth === 0
        ? { tone: "warn", text: "変調度 0：搬送波の振幅はまったく動かず、情報を何も運べません。" }
        : p.amDepth > 1
          ? { tone: "bad", text: "過変調：変調度が 100% を超え、包絡線が 0 に達したあと折り返すので、受信機が検波する波形は元の正弦波ではなくなり、音がひずみます。" }
          : { tone: "neutral", text: "振幅変調：搬送波の振幅がベースバンドに合わせて上下し、破線で描いた包絡線が元の信号です。受信機はダイオード 1 本で包絡線を検波して復元できますが、振幅に乗ったノイズもそのまま混ざります。" }
  } else if (mode === "fm") {
    slider = <SliderField label="周波数偏移 Δf" value={p.fmDev} onChange={set("fmDev")} min={0} max={2} step={0.05} format={(v) => formatSI(v * 1000, "Hz")} color={trace.voltage} />
    readouts = [
      { label: "瞬時周波数", value: `${fixed(CARRIER - p.fmDev, 2)}–${fixed(CARRIER + p.fmDev, 2)} kHz` },
      { label: "変調指数 β", value: fixed(p.fmDev / TONE, 1), sub: "Δf ÷ ベースバンド周波数" },
      { label: "占有帯域幅", value: formatSI(2 * (p.fmDev + TONE) * 1000, "Hz"), sub: "2 × (Δf + ベースバンド周波数)" },
    ]
    note =
      p.fmDev === 0
        ? { tone: "warn", text: "周波数偏移 0：純粋な搬送波だけで、情報を何も運べません。" }
        : { tone: "neutral", text: "周波数変調：振幅はずっと一定で、ベースバンドが高いところは波が密になり、低いところは疎になります。振幅に乗ったノイズはそのまま削れるので、AM より雑音に強くなります。代償として、周波数偏移が大きいほど占有帯域幅が広がります。" }
  } else if (mode === "ask") {
    slider = <SliderField label="変調度" value={p.askDepth} onChange={set("askDepth")} min={0} max={1} step={0.05} format={(v) => percent(v)} color={trace.voltage} />
    readouts = [
      { label: "0 を送るときの振幅", value: percent(1 - p.askDepth) },
      { label: "1 シンボル", value: "1 ビット" },
      { label: "占有帯域幅", value: formatSI(2 * BIT_RATE * 1000, "Hz"), sub: "約 2 × ビットレート" },
    ]
    note =
      p.askDepth === 0
        ? { tone: "bad", text: "変調度 0：0 を送る波形と 1 を送る波形がまったく同じで、受信機は区別できません。" }
        : p.askDepth === 1
          ? { tone: "neutral", text: "変調度 100% の ASK が OOK です。1 を送るときは搬送波を出し、0 を送るときはまったく出しません。リモコンキーなどの簡易な無線機の多くがこの方式で、回路が最も簡単で、0 を送る間は電力も使いません。" }
          : { tone: "neutral", text: `ASK：0 を送るとき、振幅は ${percent(1 - p.askDepth)} まで下がります。2 つの振幅の差が小さいほど、ノイズで区別がつきにくくなります。` }
  } else if (mode === "fsk") {
    const h = (2 * p.fskDev) / BIT_RATE
    slider = <SliderField label="周波数偏移 Δf" value={p.fskDev} onChange={set("fskDev")} min={0} max={2} step={0.05} format={(v) => formatSI(v * 1000, "Hz")} color={trace.voltage} />
    readouts = [
      { label: "0 / 1 を送るときの周波数", value: `${fixed(CARRIER - p.fskDev, 2)} / ${fixed(CARRIER + p.fskDev, 2)} kHz` },
      { label: "変調指数 h", value: fixed(h, 1), sub: "2Δf ÷ ビットレート" },
      { label: "占有帯域幅", value: formatSI(2 * (p.fskDev + BIT_RATE) * 1000, "Hz"), sub: "約 2 × (Δf + ビットレート)" },
    ]
    note =
      p.fskDev === 0
        ? { tone: "bad", text: "周波数偏移 0：2 つの周波数が重なり、0 と 1 の区別がなくなります。" }
        : h <= 0.7
          ? { tone: "neutral", text: `変調指数 h = ${fixed(h, 1)}：2 つの周波数の差はわずかで、目ではほとんど見分けられませんが、受信機は区別でき、占有帯域幅も小さくなります。Bluetooth の GFSK は h ≈ 0.5 を使います。` }
          : { tone: "neutral", text: "FSK：1 を送るときは少し高い周波数、0 を送るときは少し低い周波数を使い、振幅は変わりません。周波数偏移が大きいほど区別しやすく、占有帯域幅も広がります。" }
  } else {
    slider = <SliderField label="0 と 1 の位相差" value={p.pskShift} onChange={set("pskShift")} min={0} max={180} step={5} unit="°" color={trace.voltage} />
    readouts = [
      { label: "位相差", value: `${fixed(p.pskShift, 0)}°` },
      { label: "1 シンボル", value: "1 ビット" },
      { label: "占有帯域幅", value: formatSI(2 * BIT_RATE * 1000, "Hz"), sub: "約 2 × ビットレート" },
    ]
    note =
      p.pskShift === 0
        ? { tone: "bad", text: "位相差 0：0 を送る波形と 1 を送る波形がまったく同じで、受信機は区別できません。" }
        : p.pskShift === 180
          ? { tone: "good", text: "BPSK：0 を送るとき、搬送波を反転させます（位相差 180°）。2 つの波形は正反対で、2 つのシンボルを引き離せる最大の距離なので、雑音にもっとも強くなります。ビットの境目で波形が突然反転する様子を見てください。" }
          : { tone: "warn", text: `位相差は ${fixed(p.pskShift, 0)}° しかありません。2 つの波形が似ているので、同じノイズでも 180° の BPSK より誤判定しやすくなります。` }
  }

  return (
    <Lab
      title="変調の実験台"
      hint="変調方式を替えて、変調度や周波数偏移を動かします。上の図が伝えたい情報、下の図がアンテナに送る波形です。"
      onReset={() => {
        setMode("am")
        setBits(INITIAL_BITS)
        setP(INITIAL)
      }}
    >
      <LabStage>
        <div className="flex flex-col gap-3">
          {digital && (
            <div className="pl-11 pr-3.5">
              <p className="mb-1 text-caption text-muted-foreground">送信する 8 ビット（クリックで反転）</p>
              <div className="grid grid-cols-8 gap-1">
                {bits.map((b, i) => (
                  <Button
                    key={i}
                    size="sm"
                    aria-label={`${i + 1} ビット目、現在は ${b}。クリックで反転`}
                    aria-pressed={b === 1}
                    className={b ? "tabular w-full border-foreground px-0" : "tabular w-full px-0 text-muted-foreground"}
                    onClick={() => setBits((old) => old.map((v, k) => (k === i ? 1 - v : v)))}
                  >
                    {b}
                  </Button>
                ))}
              </div>
            </div>
          )}
          <Plot
            height={digital ? 136 : 150}
            x={{ min: 0, max: WINDOW, label: "時間 (ms)", ticks: TIME_TICKS }}
            y={digital ? { min: -0.3, max: 1.3, ticks: [0, 1] } : { min: -1.3, max: 1.3, ticks: [-1, 0, 1] }}
            series={[digital ? { points: bitSteps, step: true, label: "ベースバンド：ビット列", color: trace.second } : { fn: (t) => Math.sin(TAU * TONE * t), label: "ベースバンド：250 Hz の正弦波", color: trace.second }]}
            ariaLabel="ベースバンド信号の時間波形"
          />
          <Plot
            height={190}
            x={{ min: 0, max: WINDOW, label: "時間 (ms)", ticks: TIME_TICKS }}
            y={mode === "am" ? { min: -2.6, max: 2.6, ticks: [-2, -1, 0, 1, 2] } : { min: -1.3, max: 1.3, ticks: [-1, 0, 1] }}
            series={[
              { points: wave, label: "変調後の波形", color: trace.voltage, width: 1.5 },
              ...(mode === "am"
                ? [
                    { points: envelope, label: "包絡線", color: trace.ref, dashed: true, width: 1.5 },
                    { points: envelope.map(([t, a]) => [t, -a] as [number, number]), color: trace.ref, dashed: true, width: 1.5 },
                  ]
                : []),
            ]}
            ariaLabel="変調後の波形の時間変化"
          />
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="変調方式">
          <Segmented size="sm" value={mode} onValueChange={setMode} options={MODES} aria-label="変調方式" />
        </ControlField>
        {slider}
      </LabControls>
      <LabReadouts>
        <Readout label="搬送波" value={formatSI(CARRIER * 1000, "Hz")} sub="見やすいように、かなり遅くしてある" />
        {readouts.map((r) => (
          <Readout key={r.label} label={r.label} value={r.value} sub={r.sub} />
        ))}
      </LabReadouts>
      <LabNote tone={note.tone}>{note.text}</LabNote>
    </Lab>
  )
}
