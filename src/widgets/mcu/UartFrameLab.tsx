import * as React from "react"
import {
  Button,
  ControlField,
  Input,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  LabStage,
  Readout,
  Segmented,
  SliderField,
  Timing,
  fixed,
  formatSI,
  sig,
  trace,
  useFrame,
  type Level,
  type TimingMark,
  type TimingSpan,
} from "@/lab"
import { bin, hex } from "./shared"

type Parity = "none" | "even" | "odd"

/** Idle slots drawn before and after the frame. */
const IDLE = 2
/** Animation speed of the "send" cursor, bits per second. */
const SPEED = 3
const DEFAULT_CHAR = "A"

/** "A" → 'A', a space is named so it can be seen. */
function charName(code: number): string {
  return code === 0x20 ? "スペース" : `'${String.fromCharCode(code)}'`
}

/**
 * One UART frame on the wire: idle high, start bit, eight data bits (LSB
 * first), optional parity, stop bit. The receiver runs its own clock from the
 * start edge; a baud-rate mismatch moves its sample points a little more with
 * every bit, until late bits are read from the neighbouring slot.
 */
export function UartFrameLab() {
  const [text, setText] = React.useState(DEFAULT_CHAR)
  const [baud, setBaud] = React.useState<"9600" | "115200">("9600")
  const [parity, setParity] = React.useState<Parity>("none")
  const [drift, setDrift] = React.useState(2)
  /** Cursor position in slots while a frame is being "sent"; null shows the whole frame. */
  const [pos, setPos] = React.useState<number | null>(null)

  // only printable ASCII goes on the wire; anything else falls back to "A"
  const typed = text.length === 1 ? text.charCodeAt(0) : -1
  const valid = typed >= 0x20 && typed <= 0x7e
  const byte = valid ? typed : DEFAULT_CHAR.charCodeAt(0)

  // the frame, one entry per bit, in the order it leaves the pin
  const data = Array.from({ length: 8 }, (_, k) => ((byte >> k) & 1) as 0 | 1)
  const ones = data.reduce<number>((a, b) => a + b, 0)
  const frame: { name: string; level: 0 | 1 }[] = [
    { name: "スタート", level: 0 },
    ...data.map((level, k) => ({ name: `D${k}`, level })),
    ...(parity === "none" ? [] : [{ name: "パリティ", level: ((parity === "even" ? ones : ones + 1) % 2) as 0 | 1 }]),
    { name: "ストップ", level: 1 },
  ]
  const n = IDLE + frame.length + IDLE

  // receiver: sample k sits (k + 0.5) of ITS bit times after the start edge
  const rate = 1 + drift / 100
  const samples = frame.map((_, k) => {
    const at = (k + 0.5) / rate // in transmitter bit times
    const slot = Math.floor(at)
    const level: 0 | 1 = slot < frame.length ? frame[slot].level : 1 // past the stop bit the line idles high
    return { at, level, ok: slot === k }
  })
  const rxByte = samples.slice(1, 9).reduce((acc, s, k) => acc | (s.level << k), 0)
  const framingError = samples[samples.length - 1].level === 0
  const firstBad = samples.findIndex((s) => !s.ok)
  const lastShift = Math.abs(samples[samples.length - 1].at - (frame.length - 0.5))

  const tx: Level[] = [1, 1, ...frame.map((b) => b.level), 1, 1]
  const rx: Level[] = [1, 1, ...samples.map((s) => s.level), 1, 1]
  const spans: TimingSpan[] = [
    { from: 0, to: IDLE, label: "アイドル" },
    ...frame.map((b, k) => ({ from: IDLE + k, to: IDLE + k + 1, label: b.name, highlight: !samples[k].ok })),
    { from: n - IDLE, to: n, label: "アイドル" },
  ]
  const marks: TimingMark[] = samples.map((s) => ({ at: Math.min(n, IDLE + s.at), color: s.ok ? trace.good : trace.power }))

  useFrame(
    (dt) =>
      setPos((p) => {
        if (p == null) return null
        const next = p + dt * SPEED
        return next >= n ? null : next
      }),
    pos != null,
  )

  const bitTime = 1 / Number(baud)
  const sending = pos == null ? null : frame[Math.floor(pos) - IDLE]

  let tone: "neutral" | "good" | "bad" = "neutral"
  let note: string
  if (pos != null) {
    note = sending ? `「${sending.name}」を送信中：TX 線は ${sending.level ? "High" : "Low"} で、${formatSI(bitTime, "s")} のあいだ保持します。` : "線路はアイドル：TX は High を保ちます。"
  } else if (firstBad >= 0) {
    tone = "bad"
    note = `ずれ ${sig(Math.abs(drift))}%：誤差が 1 ビットごとに累積し、「${frame[firstBad].name}」からサンプル点が隣のビットにずれ込みます。受信側は ${hex(rxByte)} を読み取りました${rxByte === byte ? "（この文字はたまたま誤読しませんでしたが、別の文字なら誤ります）" : `。正しい値は ${hex(byte)} です`}${framingError ? "。ストップビットも 0 と読まれ、フレーミングエラーになります" : ""}。`
  } else if (drift === 0) {
    tone = "good"
    note = "両側のボーレートが完全に一致しています。どのサンプル点（縦の破線）も、ビットのちょうど真ん中に当たります。"
  } else {
    tone = "good"
    note = `受信側が ${sig(Math.abs(drift))}% ${drift > 0 ? "速い" : "遅い"}：サンプル点が 1 ビットごとに${drift > 0 ? "早く" : "遅く"}なり、ストップビットまでに累計で ${fixed(lastShift, 2)} ビットずれますが、まだビットの範囲内で、読み取り値は ${hex(byte)} のままです。`
  }
  if (!valid && pos == null) note = `入力欄が印字可能な ASCII 文字ではないので、${DEFAULT_CHAR} として送ります。${note}`

  return (
    <Lab
      title="シリアル通信の 1 フレーム"
      hint="上の行は TX 線の波形、下の行は受信側が読み取った各ビットです。ボーレートのずれを動かして、サンプル点（縦の破線）がどうずれていくか見てください。"
      onReset={() => {
        setText(DEFAULT_CHAR)
        setBaud("9600")
        setParity("none")
        setDrift(2)
        setPos(null)
      }}
    >
      <LabStage>
        <Timing
          signals={[
            { label: "TX", values: tx },
            { label: "読み取り", values: rx, color: trace.second },
          ]}
          spans={spans}
          marks={marks}
          cursor={pos ?? undefined}
          minSlot={28}
          ariaLabel={`シリアルフレームのタイミングチャート：文字 ${charName(byte)}、TX 線と受信側が読み取ったビット`}
        />
        <p className="mt-2 text-caption text-muted-foreground">縦の破線は受信側のサンプリング時刻です。色つきのビットは、サンプル点がすでに別のビットに入っています。</p>
      </LabStage>
      <LabControls>
        <ControlField label="送信する文字">
          <Input aria-label="送信する文字" className="w-16 text-center" value={text} onChange={(e) => setText(e.target.value.slice(-1))} />
          <Button onClick={() => setPos(0)}>1 フレーム送る</Button>
        </ControlField>
        <ControlField label="ボーレート">
          <Segmented
            aria-label="ボーレート"
            value={baud}
            onValueChange={setBaud}
            options={[
              { value: "9600", label: "9600" },
              { value: "115200", label: "115200" },
            ]}
          />
        </ControlField>
        <ControlField label="パリティビット">
          <Segmented
            aria-label="パリティビット"
            value={parity}
            onValueChange={setParity}
            options={[
              { value: "none", label: "なし" },
              { value: "even", label: "偶数パリティ" },
              { value: "odd", label: "奇数パリティ" },
            ]}
          />
        </ControlField>
        <SliderField label="受信側のボーレートのずれ" value={drift} onChange={setDrift} min={-10} max={10} step={0.5} format={(v) => `${v > 0 ? "+" : ""}${sig(v)}%`} />
      </LabControls>
      <LabReadouts>
        <Readout label="送信" value={`${charName(byte)} = ${hex(byte)}`} sub={`2 進数 ${bin(byte)}、下位ビットから送る`} />
        <Readout label="1 ビットの長さ" value={formatSI(bitTime, "s")} sub={`1 フレーム ${frame.length} ビット、${formatSI(frame.length * bitTime, "s")}`} />
        <Readout
          label="受信側の読み取り"
          value={`${hex(rxByte)}${rxByte >= 0x20 && rxByte <= 0x7e ? ` ${charName(rxByte)}` : ""}`}
          sub={framingError ? "フレーミングエラー：ストップビットが 1 でない" : rxByte === byte ? "送信と一致" : "誤読"}
          color={trace.second}
        />
        <Readout label="ストップビット位置でのずれ" value={`${fixed(lastShift, 2)} ビット`} sub="0.5 ビットを超えると誤サンプル" />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
