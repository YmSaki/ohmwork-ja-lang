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
  SwitchField,
  Timing,
  formatSI,
  trace,
  useFrame,
  type Level,
  type TimingSpan,
} from "@/lab"
import { bin, hex, parseHex } from "./shared"

const DEFAULT_ADDR = 0x48
const DEFAULT_DATA = 0x5a
/** Animation speed of the cursor, slots per second (one bit is three slots). */
const SPEED = 10

interface Bit {
  name: string
  level: 0 | 1
  /** The slave drives SDA during this bit. */
  bySlave?: boolean
}

/**
 * Build the two waveforms of one single-byte transfer.
 * Every bit takes three slots with SCL low · high · low, so SDA (which only
 * changes at a bit boundary) always changes in the middle of an SCL-low
 * stretch and is steady while SCL is high. Start and stop are the two places
 * where SDA moves while SCL is high.
 */
function buildFrame(addr: number, read: boolean, data: number, online: boolean) {
  const bits: Bit[] = []
  for (let k = 6; k >= 0; k--) bits.push({ name: `A${k}`, level: ((addr >> k) & 1) as 0 | 1 })
  bits.push({ name: read ? "R" : "W", level: read ? 1 : 0 })
  // 9th clock: the addressed slave pulls SDA low. Nobody there: the pull-up keeps it high.
  bits.push(online ? { name: "ACK", level: 0, bySlave: true } : { name: "NACK", level: 1 })
  if (online) {
    for (let k = 7; k >= 0; k--) bits.push({ name: `D${k}`, level: ((data >> k) & 1) as 0 | 1, bySlave: read })
    // write: the slave acknowledges. read: the master answers NACK after the last byte it wants.
    bits.push(read ? { name: "NACK", level: 1 } : { name: "ACK", level: 0, bySlave: true })
  }

  // idle, idle, START (SDA falls while SCL is high), then SCL goes low
  const scl: Level[] = [1, 1, 1, 0]
  const sda: Level[] = [1, 1, 0, 0]
  const spans: TimingSpan[] = [{ from: 2, to: 4, label: "スタート" }]
  for (const b of bits) {
    const from = scl.length
    scl.push(0, 1, 0)
    sda.push(b.level, b.level, b.level)
    spans.push({ from, to: from + 3, label: b.name, highlight: b.bySlave })
  }
  // SDA is brought low while SCL is low, SCL rises, then STOP: SDA rises while SCL is high
  const from = scl.length
  scl.push(0, 1, 1, 1, 1)
  sda.push(0, 0, 1, 1, 1)
  spans.push({ from, to: from + 3, label: "ストップ" })
  return { bits, scl, sda, spans }
}

/**
 * One I²C transfer drawn bit by bit: start, 7-bit address, R/W, ACK, a data
 * byte, ACK, stop. Take the slave off the bus and the address goes
 * unanswered (NACK), so the master stops right there.
 */
export function I2cFrameLab() {
  const [addrText, setAddrText] = React.useState("48")
  const [dataText, setDataText] = React.useState("5A")
  const [dir, setDir] = React.useState<"w" | "r">("w")
  const [online, setOnline] = React.useState(true)
  const [pos, setPos] = React.useState<number | null>(null)

  const addrParsed = parseHex(addrText, 0x7f)
  const dataParsed = parseHex(dataText, 0xff)
  const addr = addrParsed ?? DEFAULT_ADDR
  const data = dataParsed ?? DEFAULT_DATA
  const read = dir === "r"
  const { bits, scl, sda, spans } = React.useMemo(() => buildFrame(addr, read, data, online), [addr, read, data, online])
  const n = scl.length
  const firstByte = (addr << 1) | (read ? 1 : 0)
  const reserved = addr < 0x08 || addr > 0x77

  useFrame(
    (dt) =>
      setPos((p) => {
        if (p == null) return null
        const next = p + dt * SPEED
        return next >= n ? null : next
      }),
    pos != null,
  )

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (pos != null) {
    // spans[0] is the start condition, spans[1 … bits.length] the bits, the last one the stop condition
    const idx = spans.findIndex((s) => pos >= s.from && pos < s.to)
    const bit = idx >= 1 && idx <= bits.length ? bits[idx - 1] : undefined
    if (idx < 0) note = "バスはアイドル：SCL も SDA もプルアップ抵抗で High に引かれています。"
    else if (idx === 0) note = "スタートコンディション：SCL が High のまま、SDA が先に Low へ引かれます。すべてのスレーブがアドレスを聞き始めます。"
    else if (!bit) note = "ストップコンディション：SCL が先に High に戻り、そのあと SDA が High に上がります。バスが空きました。"
    else if (bit.name === "ACK") note = "ACK ビット：スレーブが SDA を Low に引いて、「受け取った」と知らせます。"
    else if (bit.name === "NACK") note = online ? "マスタは SDA を Low にしません（NACK）。これが読み出す最後のバイトです。" : "ACK ビット：誰も SDA を Low にしないので、High のままです（NACK）。"
    else if (bit.name === "R" || bit.name === "W") note = `R/W ビット = ${bit.level}：マスタは${bit.level ? "読み出し" : "書き込み"}を行います。`
    else if (bit.name.startsWith("A")) note = `アドレスビット ${bit.name} = ${bit.level}。上位ビットから送ります。`
    else note = `データビット ${bit.name} = ${bit.level}。${bit.bySlave ? "スレーブ" : "マスタ"}が送ります。`
  } else if (!online) {
    tone = "bad"
    note = `アドレス ${hex(addr)} にスレーブがありません。9 クロック目に誰も SDA を Low にせず、プルアップ抵抗で High のままになります。これが NACK です。マスタはそれを検出するとそのままストップコンディションを送り、データは送られません。`
  } else if (read) {
    note = `読み出し：アドレスのあとの R/W ビットは 1 です。スレーブは ACK を返したあと SDA を引き継ぎ、${hex(data)} を送ります（色つきのビットはすべてスレーブが駆動）。マスタは最後のバイトを受け取ると NACK を返し、「もう送らなくてよい」と伝えます。`
  } else {
    note = `書き込み：マスタがアドレス ${hex(addr)} と R/W ビット 0 を送り、スレーブが SDA を Low にして ACK を返します。次にマスタがデータ ${hex(data)} を送り、スレーブがもう一度 ACK を返し、最後にストップコンディションが来ます。`
  }
  if (pos == null) {
    const fixes = [addrParsed == null && `アドレスが 00〜7F の 16 進数ではないので、${hex(DEFAULT_ADDR)} として扱います。`, dataParsed == null && `データが 00〜FF の 16 進数ではないので、${hex(DEFAULT_DATA)} として扱います。`].filter(Boolean)
    if (fixes.length) note = `${fixes.join("")}${note}`
    else if (reserved && online) {
      tone = "warn"
      note = `${hex(addr)} は予約アドレス（0x00〜0x07 と 0x78〜0x7F）に入っており、通常のデバイスは使いません。${note}`
    }
  }

  return (
    <Lab
      title="I²C の 1 回の転送"
      hint="アドレス、読み書きの向き、データを変えて、2 本の線の波形を見ます。次にスレーブを外してみましょう。"
      onReset={() => {
        setAddrText("48")
        setDataText("5A")
        setDir("w")
        setOnline(true)
        setPos(null)
      }}
    >
      <LabStage>
        <Timing
          signals={[
            { label: "SCL", values: scl },
            { label: "SDA", values: sda, color: trace.second },
          ]}
          spans={spans}
          cursor={pos ?? undefined}
          minSlot={9}
          ariaLabel={`I²C のタイミングチャート：アドレス ${hex(addr)} に 1 バイトを${read ? "読み出す" : "書き込む"}`}
        />
        <p className="mt-2 text-caption text-muted-foreground">色つきのビットはスレーブが SDA を駆動します。SDA は SCL が Low のときにだけ変化します。例外はスタートとストップだけです。</p>
      </LabStage>
      <LabControls>
        <ControlField label="スレーブアドレス（7 ビット、16 進数）">
          <span className="tabular text-small text-muted-foreground">0x</span>
          <Input aria-label="スレーブアドレス（16 進数）" className="w-16" value={addrText} maxLength={4} onChange={(e) => setAddrText(e.target.value)} />
          <Button onClick={() => setPos(0)}>1 フレーム送る</Button>
        </ControlField>
        <ControlField label="データバイト（16 進数）">
          <span className="tabular text-small text-muted-foreground">0x</span>
          <Input aria-label="データバイト（16 進数）" className="w-16" value={dataText} maxLength={4} onChange={(e) => setDataText(e.target.value)} />
        </ControlField>
        <ControlField label="向き">
          <Segmented
            aria-label="向き"
            value={dir}
            onValueChange={setDir}
            options={[
              { value: "w", label: "マスタが書き込み" },
              { value: "r", label: "マスタが読み出し" },
            ]}
          />
        </ControlField>
        <SwitchField label="スレーブがつながっている" checked={online} onChange={setOnline} hint="オフ：このアドレスにデバイスがない" />
      </LabControls>
      <LabReadouts>
        <Readout label="7 ビットアドレス" value={hex(addr)} sub={`2 進数 ${bin(addr, 7)}`} />
        <Readout label="線上の最初のバイト" value={hex(firstByte)} sub="アドレスを 1 ビット左にずらし、最下位が R/W ビット" />
        <Readout label="データ" value={online ? hex(data) : "送られない"} sub={online ? (read ? "スレーブ → マスタ" : "マスタ → スレーブ") : "アドレスに応答なし"} color={trace.second} />
        <Readout label="SCL パルス" value={`${bits.length} 個`} sub={`100 kHz で約 ${formatSI(bits.length / 100e3, "s")}`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
