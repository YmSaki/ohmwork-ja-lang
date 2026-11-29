import * as React from "react"
import { catVar } from "@/lib/categorical"
import { cn } from "@/lib/utils"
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
  trace,
  useFrame,
  type Level,
  type TimingSpan,
} from "@/lab"
import { hex, parseHex } from "./shared"

const DEFAULT_MASTER = 0xa5
const DEFAULT_SLAVE = 0x3c
/** Slots in the diagram: 0 idle · 1 CS low · 2–17 eight clock periods (two slots each) · 18 CS still low · 19 idle. */
const N = 20
/** Animation speed of the cursor, slots per second. */
const SPEED = 5
const MOSI_COLOR = trace.second
const MISO_COLOR = trace.third

/**
 * The four lines of one byte exchange in SPI mode 0–3 (mode = CPOL·2 + CPHA).
 * Period k (k = 0 is the MSB) has its leading clock edge at slot 2 + 2k and
 * its trailing edge at 3 + 2k.
 *   CPHA 0: data changes on trailing edges, is sampled on leading edges
 *   CPHA 1: data changes on leading edges, is sampled on trailing edges
 */
function buildWaves(mode: number, master: number, slave: number) {
  const cpol = ((mode >> 1) & 1) as 0 | 1
  const cpha = (mode & 1) as 0 | 1
  const active = (1 - cpol) as 0 | 1
  const bitOf = (byte: number, k: number) => ((byte >> (7 - k)) & 1) as 0 | 1
  const cs: Level[] = []
  const sck: Level[] = []
  const mosi: Level[] = []
  const miso: Level[] = []
  for (let slot = 0; slot < N; slot++) {
    const selected = slot >= 1 && slot <= 18
    cs.push(selected ? 0 : 1)
    sck.push(slot >= 2 && slot <= 17 && slot % 2 === 0 ? active : cpol)
    // which bit sits on the data lines during this slot
    let k = cpha ? Math.floor((slot - 2) / 2) : Math.floor((slot - 1) / 2)
    if (cpha && slot === 18) k = 7 // no clock edge left to shift it away
    const live = selected && k >= 0 && k <= 7
    mosi.push(live ? bitOf(master, k) : "x")
    miso.push(!selected ? "z" : live ? bitOf(slave, k) : "x")
  }
  /** Slot positions of the eight sampling edges. */
  const edges = Array.from({ length: 8 }, (_, k) => (cpha ? 3 : 2) + 2 * k)
  /** Each data bit is valid for one slot either side of its sampling edge. */
  const spans: TimingSpan[] = edges.map((e, k) => ({ from: e - 1, to: e + 1, label: `b${7 - k}` }))
  return { cs, sck, mosi, miso, edges, spans, cpol, cpha }
}

/** Eight cells, MSB on the left. Bits that arrived from the other side are tinted and take that side's colour. */
function ShiftRegister({ title, value, arrived, ownColor, otherColor, caption }: { title: string; value: number; arrived: number; ownColor: string; otherColor: string; caption: string }) {
  return (
    <div className="min-w-0">
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-caption">
        <span className="font-medium">{title}</span>
        <span className="tabular text-muted-foreground">{hex(value)}</span>
      </div>
      <div className="flex gap-1">
        {Array.from({ length: 8 }, (_, j) => {
          const foreign = j >= 8 - arrived
          return (
            <span key={j} className={cn("tabular grid h-7 min-w-0 flex-1 place-items-center rounded-sm border text-body font-medium", foreign && "bg-muted")} style={{ color: foreign ? otherColor : ownColor }}>
              {(value >> (7 - j)) & 1}
            </span>
          )
        })}
      </div>
      <p className="mt-1.5 text-caption text-muted-foreground">{caption}</p>
    </div>
  )
}

/**
 * One byte exchanged over SPI: CS, SCK, MOSI and MISO in any of the four
 * modes, the sampling edges marked, and the two shift registers that swap
 * their contents one bit per clock.
 */
export function SpiLab() {
  const [mode, setMode] = React.useState<"0" | "1" | "2" | "3">("0")
  const [masterText, setMasterText] = React.useState("A5")
  const [slaveText, setSlaveText] = React.useState("3C")
  /** Bits exchanged so far when the picture stands still. */
  const [step, setStep] = React.useState(3)
  /** Cursor position while the exchange is being played; null when still. */
  const [anim, setAnim] = React.useState<number | null>(null)

  const masterParsed = parseHex(masterText)
  const slaveParsed = parseHex(slaveText)
  const master = masterParsed ?? DEFAULT_MASTER
  const slave = slaveParsed ?? DEFAULT_SLAVE
  const { cs, sck, mosi, miso, edges, spans, cpol, cpha } = React.useMemo(() => buildWaves(Number(mode), master, slave), [mode, master, slave])

  useFrame(
    (dt) =>
      setAnim((p) => {
        if (p == null) return null
        const next = p + dt * SPEED
        return next >= N ? null : next
      }),
    anim != null,
  )

  // k bits have been exchanged once the cursor has passed k sampling edges
  const k = anim == null ? step : edges.filter((e) => e <= anim).length
  const cursor = anim != null ? anim : k === 0 ? 1.5 : k >= 8 ? undefined : edges[k - 1] + 0.5
  const masterNow = ((master << k) | (slave >> (8 - k))) & 0xff
  const slaveNow = ((slave << k) | (master >> (8 - k))) & 0xff
  const rising = cpol === cpha

  let tone: "neutral" | "good" = "neutral"
  let note: string
  if (k === 0) {
    note = `チップセレクトが Low になって転送が始まりましたが、クロックはまだ動いていません。マスタは ${hex(master)} を、スレーブは ${hex(slave)} を送る準備ができていて、どちらも上位ビットから送ります。`
  } else if (k < 8) {
    note = `サンプリングエッジを ${k} 個過ぎました。マスタの上位 ${k} ビットはスレーブへ、スレーブの上位 ${k} ビットもマスタへ移りました。両側が同時に送り、同時に受けています。`
  } else {
    tone = "good"
    note = `8 クロック後、2 つのレジスタの中身がちょうど入れ替わりました。マスタは ${hex(slave)} を、スレーブは ${hex(master)} を受け取りました。モード ${mode} では${rising ? "立ち上がり" : "立ち下がり"}エッジでサンプルします。`
  }
  const fixes = [masterParsed == null && `マスタのバイトが 00〜FF の 16 進数ではないので、${hex(DEFAULT_MASTER)} として扱います。`, slaveParsed == null && `スレーブのバイトが 00〜FF の 16 進数ではないので、${hex(DEFAULT_SLAVE)} として扱います。`].filter(Boolean)
  if (fixes.length) note = `${fixes.join("")}${note}`

  return (
    <Lab
      title="SPI：1 バイトの交換"
      hint="4 つのモードを切り替えて、クロックのアイドルレベルとサンプリングエッジ（縦の破線）がどう変わるか見ます。クロック数を動かして、2 つのシフトレジスタが 1 ビットずつ入れ替わる様子を見ましょう。"
      onReset={() => {
        setMode("0")
        setMasterText("A5")
        setSlaveText("3C")
        setStep(3)
        setAnim(null)
      }}
    >
      <LabStage>
        <Timing
          signals={[
            { label: "CS", values: cs, color: catVar("gray") },
            { label: "SCK", values: sck },
            { label: "MOSI", values: mosi, color: MOSI_COLOR },
            { label: "MISO", values: miso, color: MISO_COLOR },
          ]}
          spans={spans}
          marks={edges.map((at) => ({ at, color: trace.good }))}
          cursor={cursor}
          ariaLabel={`SPI モード ${mode} のタイミングチャート：マスタが ${hex(master)} を送り、スレーブが ${hex(slave)} を返す`}
        />
        <p className="mt-2 text-caption text-muted-foreground">縦の破線がサンプリングエッジで、両側がこの瞬間にデータ線を読みます。二重線は「どちらでもよい」、点線はハイインピーダンスを表します。</p>
        <div className="mt-4 grid gap-x-6 gap-y-4 @lg:grid-cols-2">
          <ShiftRegister title="マスタのシフトレジスタ" value={masterNow} arrived={k} ownColor={MOSI_COLOR} otherColor={MISO_COLOR} caption="左端から出る → MOSI、MISO → 右端から入る" />
          <ShiftRegister title="スレーブのシフトレジスタ" value={slaveNow} arrived={k} ownColor={MISO_COLOR} otherColor={MOSI_COLOR} caption="左端から出る → MISO、MOSI → 右端から入る" />
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="SPI モード">
          <Segmented
            aria-label="SPI モード"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "0", label: "モード 0" },
              { value: "1", label: "1" },
              { value: "2", label: "2" },
              { value: "3", label: "3" },
            ]}
          />
        </ControlField>
        <SliderField
          label="経過したクロック数"
          value={k}
          onChange={(v) => {
            setAnim(null)
            setStep(Math.round(v))
          }}
          min={0}
          max={8}
          step={1}
          format={(v) => `${v} / 8`}
        />
        <ControlField label="マスタの送信（16 進数）">
          <span className="tabular text-small text-muted-foreground">0x</span>
          <Input aria-label="マスタが送るバイト（16 進数）" className="w-16" value={masterText} maxLength={4} onChange={(e) => setMasterText(e.target.value)} />
          <Button
            onClick={() => {
              setStep(8)
              setAnim(0)
            }}
          >
            1 バイトを交換
          </Button>
        </ControlField>
        <ControlField label="スレーブの応答（16 進数）">
          <span className="tabular text-small text-muted-foreground">0x</span>
          <Input aria-label="スレーブが返すバイト（16 進数）" className="w-16" value={slaveText} maxLength={4} onChange={(e) => setSlaveText(e.target.value)} />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="モード" value={`モード ${mode}`} sub={`CPOL = ${cpol}，CPHA = ${cpha}`} />
        <Readout label="クロックのアイドル時" value={cpol ? "High" : "Low"} />
        <Readout label="サンプリングエッジ" value={rising ? "立ち上がりエッジ" : "立ち下がりエッジ"} sub={`各周期の${cpha ? "2" : "1"} 番目のエッジ`} color={trace.good} />
        <Readout label="マスタのレジスタ" value={hex(masterNow)} color={MOSI_COLOR} />
        <Readout label="スレーブのレジスタ" value={hex(slaveNow)} color={MISO_COLOR} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
