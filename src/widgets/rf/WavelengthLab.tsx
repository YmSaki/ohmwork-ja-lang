import * as React from "react"
import { catVar } from "@/lib/categorical"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, PlayButton, Readout, SliderField, TAU, Tex, formatSI, trace, usePlayback, useTime } from "@/lab"
import { C0, Canvas, formatLength } from "./kit"

const F_MIN = 1e5
const F_MAX = 1e11
const DECADES = 6

const LICENSED = catVar("purple")
const FREE = catVar("teal")

interface Band {
  id: string
  /** Text on the quick-jump button; bands without one are only found by dragging. */
  chip?: string
  /** 0: licensed services (upper row). 1: licence-free bands (lower row). */
  row: 0 | 1
  /** [low, high] in Hz. A service may own several pieces. */
  ranges: [number, number][]
  /** Where the button lands. */
  jump: number
  note: string
}

/* Allocations differ by country; these are the commonly quoted edges. */
const BANDS: Band[] = [
  {
    id: "mw",
    chip: "中波放送",
    row: 0,
    ranges: [[526.5e3, 1606.5e3]],
    jump: 1e6,
    note: "中波放送（日本では 531〜1602 kHz）：AM ラジオ局です。波長は数百 m で、地面に沿って丘を回り込み、夜は電離層で反射して千 km 以上先まで届くこともあります。",
  },
  {
    id: "nfc",
    chip: "NFC",
    row: 1,
    ranges: [[13.553e6, 13.567e6]],
    jump: 13.56e6,
    note: "13.56 MHz：NFC、交通系 IC カード、入退室カードです。波長は 22 m ですが、読み取り距離は数 cm しかありません。2 つのコイルの間の磁界結合を使っていて、放射される電磁波ではないからです。",
  },
  {
    id: "fm",
    chip: "FM 放送",
    row: 0,
    ranges: [[87.5e6, 108e6]],
    jump: 98e6,
    note: "FM 放送（日本では 76〜95 MHz、ワイド FM を含む）：波長は約 3 m で、ほぼ見通せる範囲にしか届かないので、都市ごとに送信所があります。",
  },
  {
    id: "433",
    chip: "433 MHz",
    row: 1,
    ranges: [[433.05e6, 434.79e6]],
    jump: 433.92e6,
    note: "433 MHz 帯の免許不要バンド（433.05〜434.79 MHz）：欧州などでキーレスエントリー、リモコンコンセント、ワイヤレスチャイムに使われます。回り込みはよいものの、帯域全体で 1.74 MHz 幅しかなく、速く送れません。日本では使えず、特定小電力無線（400 MHz 帯の別の帯域）などを使います。",
  },
  {
    id: "868",
    chip: "868 MHz",
    row: 1,
    ranges: [[863e6, 870e6]],
    jump: 868e6,
    note: "868 MHz（863〜870 MHz）：欧州の免許不要バンドで、LoRa や無線検針に使われます。日本の LoRa 機器は 920 MHz 帯を使います。",
  },
  {
    id: "915",
    chip: "915 MHz",
    row: 1,
    ranges: [[902e6, 928e6]],
    jump: 915e6,
    note: "915 MHz（902〜928 MHz）：米州の免許不要バンドで、LoRa や Z-Wave に使われます。日本では 920 MHz 帯（920.5〜928.1 MHz）が免許不要で、LoRa、Wi-SUN、Z-Wave などが使えますが、技適が必要です。欧州や日本の他の帯域は別の業務に割り当てられていて、勝手には使えません。",
  },
  {
    id: "gnss",
    chip: "GPS L1",
    row: 0,
    ranges: [[1559e6, 1610e6]],
    jump: 1575.42e6,
    note: "衛星測位 L1（1575.42 MHz）：GPS L1 や準天頂衛星（みちびき）の L1C/A がこの周波数を中心にしています。衛星は 2 万 km 離れていて、地上に届く信号はノイズより弱く、スペクトラム拡散で拾い出します。",
  },
  {
    id: "cell",
    chip: "携帯電話",
    row: 0,
    ranges: [
      [703e6, 960e6],
      [1710e6, 2200e6],
      [2300e6, 2400e6],
      [2496e6, 2690e6],
      [3300e6, 4200e6],
      [4400e6, 5000e6],
    ],
    jump: 1.8e9,
    note: "携帯電話（2G〜5G）：国ごとに割り当てが違い、おおむね 700〜960 MHz、1.7〜2.7 GHz、3.3〜5 GHz に集中しています。日本でも通信事業者が免許を取得して占有します。",
  },
  {
    id: "2g4",
    chip: "2.4 GHz",
    row: 1,
    ranges: [[2400e6, 2483.5e6]],
    jump: 2.45e9,
    note: "2.4 GHz 帯の免許不要バンド（2400〜2483.5 MHz）：世界共通です。Wi-Fi、Bluetooth、Zigbee、ワイヤレスマウス、電子レンジが、この 83.5 MHz の中にひしめいています。",
  },
  {
    id: "wifi5",
    chip: "5 GHz Wi-Fi",
    row: 1,
    ranges: [[5150e6, 5850e6]],
    jump: 5.5e9,
    note: "5 GHz の Wi-Fi（5150〜5850 MHz、開放されている区間は国ごとに違います。日本では W52/W53/W56）：使える帯域幅が 2.4 GHz 帯の数倍あり、速くて混雑も少ない一方、壁の透過は不利です。",
  },
  {
    id: "mmw",
    chip: "5G ミリ波",
    row: 0,
    ranges: [[24.25e9, 29.5e9]],
    jump: 28e9,
    note: "5G ミリ波（24.25〜29.5 GHz 付近、日本では 28 GHz 帯）：1 チャネルだけで数百 MHz 幅があり、速度は非常に高い一方、壁 1 枚、木 1 本で遮られます。",
  },
  {
    id: "60g",
    row: 1,
    ranges: [[57e9, 66e9]],
    jump: 60e9,
    note: "60 GHz 帯の免許不要バンド（57〜66 GHz）：WiGig や、ジェスチャ・在室検知レーダーに使われます。酸素がこの周波数を吸収し、壁も通らないので、ほぼ 1 部屋の中だけで使われます。",
  },
  {
    id: "radar",
    row: 0,
    ranges: [[76e9, 81e9]],
    jump: 77e9,
    note: "車載ミリ波レーダー（76〜81 GHz）：波長は 4 mm 未満で、アンテナの列をそのままチップのパッケージ上に作れます。",
  },
]

/* ITU band names. Each runs from the previous `to` up to its own. */
const ITU = [
  { to: 3e5, code: "LF", name: "低周波（長波）", note: "低周波（長波）：波長は 1 km 以上で、地表に沿って数千 km 伝わり、航法や時刻供給（日本の標準電波 JJY は 40 kHz と 60 kHz）に使われます。使える帯域幅が極めて小さく、あまりデータを送れません。" },
  { to: 3e6, code: "MF", name: "中周波（中波）", note: "中周波：中波放送のほか、海上通信やアマチュア無線にも使われます。波長は数百 m で、アンテナは鉄塔か長い線になります。" },
  { to: 3e7, code: "HF", name: "高周波（短波）", note: "高周波（短波）：電離層で反射して地上に戻り、1 回の反射で千 km 以上届きます。短波放送、遠洋通信、アマチュア無線に使われます。" },
  { to: 3e8, code: "VHF", name: "超短波（VHF）", note: "超短波（VHF）：トランシーバ、航空通信、FM 放送に使われます。電離層では反射せず、ほぼ見通し距離で伝わります。" },
  { to: 3e9, code: "UHF", name: "極超短波（UHF）", note: "極超短波（UHF）：テレビ、トランシーバ、携帯電話、Wi-Fi、Bluetooth がここにあります。アンテナは数 cm から数十 cm で、壁の透過や回り込みもまずまずで、もっとも混み合う帯域です。" },
  { to: 3e10, code: "SHF", name: "マイクロ波（SHF）", note: "マイクロ波（センチ波）：衛星放送、レーダー、固定マイクロ波回線に使われます。帯域は豊富ですが、ほぼ直進しかせず、遮蔽に弱くなります。" },
  { to: Infinity, code: "EHF", name: "ミリ波（EHF）", note: "ミリ波：帯域は極めて広いものの、雨、壁、木の葉でも信号が大きく弱まり、近距離か、狙いを定めたビームにしか向きません。" },
]
const ITU_EDGES = [F_MIN, 3e5, 3e6, 3e7, 3e8, 3e9, 3e10, F_MAX]

/** One slider step is 1.4%, so a band narrower than that is still "hit" when the frequency lands right beside it. */
const NEAR = 1.015

function findBand(f: number): { band: Band; inside: boolean } | undefined {
  const order = [...BANDS.filter((b) => b.row === 1), ...BANDS.filter((b) => b.row === 0)]
  const inside = order.find((b) => b.ranges.some(([lo, hi]) => f >= lo && f <= hi))
  if (inside) return { band: inside, inside: true }
  const near = order.find((b) => b.ranges.some(([lo, hi]) => f >= lo / NEAR && f <= hi * NEAR))
  return near ? { band: near, inside: false } : undefined
}

/** What a quarter-wave antenna of this size looks like in practice. */
function antennaSize(quarter: number): string {
  if (quarter >= 100) return "100 m 級の鉄塔"
  if (quarter >= 10) return "数十 m の塔"
  if (quarter >= 1) return "数 m の伸縮ロッド"
  if (quarter >= 0.1) return "小さな棒 1 本"
  if (quarter >= 0.01) return "基板上に描ける"
  if (quarter >= 0.001) return "爪の上に 1 列並べられる"
  return "チップのパッケージに作り込める"
}

const TICKS = ["100 kHz", "1 MHz", "10 MHz", "100 MHz", "1 GHz", "10 GHz", "100 GHz"]

/** The radio spectrum on a log axis: who lives where, and a cursor at the current frequency. */
function SpectrumStrip({ f, activeId }: { f: number; activeId?: string }) {
  const ituIndex = ITU.findIndex((b) => f < b.to)
  return (
    <Canvas height={78} label="100 kHz から 100 GHz までの電波スペクトル：上の段は免許が必要な業務、下の段は免許不要バンド、縦線が現在の周波数">
      {(w) => {
        const x0 = 16
        const pw = w - 32
        const fx = (hz: number) => x0 + (Math.log10(hz / F_MIN) / DECADES) * pw
        const sparse = pw < 420
        const cx = fx(f)
        return (
          <>
            {/* ITU band names */}
            {ITU.map((b, i) => (
              <Label key={b.code} x={(fx(ITU_EDGES[i]) + fx(ITU_EDGES[i + 1])) / 2} y={13} size={12} weight={i === ituIndex ? 600 : 400} color={i === ituIndex ? "var(--foreground)" : "var(--faint-foreground)"}>
                {b.code}
              </Label>
            ))}
            {ITU_EDGES.slice(1, -1).map((edge) => (
              <line key={edge} x1={fx(edge)} x2={fx(edge)} y1={3} y2={56} stroke="var(--border)" strokeWidth={1} />
            ))}
            {/* the two rows */}
            <rect x={x0} y={20} width={pw} height={14} rx={2} fill="var(--muted)" stroke="none" />
            <rect x={x0} y={38} width={pw} height={14} rx={2} fill="var(--muted)" stroke="none" />
            {BANDS.flatMap((b) =>
              b.ranges.map(([lo, hi], i) => {
                const width = Math.max(3, fx(hi) - fx(lo))
                return (
                  <rect
                    key={`${b.id}${i}`}
                    x={(fx(lo) + fx(hi)) / 2 - width / 2}
                    y={b.row === 0 ? 20 : 38}
                    width={width}
                    height={14}
                    rx={1.5}
                    fill={b.row === 0 ? LICENSED : FREE}
                    opacity={b.id === activeId ? 1 : 0.4}
                    stroke="none"
                  />
                )
              }),
            )}
            {/* frequency axis */}
            <line x1={x0} x2={x0 + pw} y1={56} y2={56} stroke="var(--input)" strokeWidth={1} />
            {TICKS.map((text, i) => {
              const x = x0 + (pw * i) / DECADES
              const labelled = !sparse || i % 2 === 0
              return (
                <g key={text}>
                  <line x1={x} x2={x} y1={56} y2={labelled ? 61 : 59} stroke="var(--input)" strokeWidth={1} />
                  {labelled && (
                    <Label x={i === 0 ? x - 6 : i === DECADES ? x + 6 : x} y={74} size={12} anchor={i === 0 ? "start" : i === DECADES ? "end" : "middle"} color="var(--faint-foreground)">
                      {text}
                    </Label>
                  )}
                </g>
              )
            })}
            {/* cursor */}
            <line x1={cx} x2={cx} y1={18} y2={56} strokeWidth={1.5} />
            <path d={`M${cx - 4} 16H${cx + 4}L${cx} 22Z`} fill="currentColor" strokeWidth={1} />
          </>
        )
      }}
    </Canvas>
  )
}

/** A sine wave drifting to the right over a ruler. The ruler re-ranges by decades so 1–10 wavelengths are always on screen. */
function TravellingWave({ wavelength, playing }: { wavelength: number; playing: boolean }) {
  const t = useTime(playing)
  const span = 10 ** Math.ceil(Math.log10(wavelength))
  const cycles = span / wavelength
  return (
    <Canvas height={104} label={`右へ進む電磁波。波長は ${formatLength(wavelength)}、画面の幅は ${formatLength(span)}`}>
      {(w) => {
        const x0 = 16
        const pw = w - 32
        const lpx = pw / cycles
        const shift = t * 0.12 * pw
        const n = 240
        let d = ""
        for (let i = 0; i <= n; i++) {
          const x = (pw * i) / n
          const y = 52 - 18 * Math.sin((TAU * (x - shift)) / lpx)
          d += `${i ? "L" : "M"}${(x0 + x).toFixed(1)} ${y.toFixed(1)}`
        }
        return (
          <>
            <Label x={x0} y={12} anchor="start" size={12} muted>
              1 波長 λ = {formatLength(wavelength)}
            </Label>
            <path d={`M${x0} 22H${x0 + lpx}M${x0} 18V26M${x0 + lpx} 18V26`} stroke="var(--muted-foreground)" strokeWidth={1.25} />
            <line x1={x0} x2={x0 + pw} y1={52} y2={52} stroke="var(--border)" strokeWidth={1} />
            <path d={d} stroke={trace.voltage} strokeWidth={2} />
            {/* ruler */}
            <line x1={x0} x2={x0 + pw} y1={82} y2={82} stroke="var(--input)" strokeWidth={1} />
            {Array.from({ length: 11 }, (_, i) => {
              const x = x0 + (pw * i) / 10
              return <line key={i} x1={x} x2={x} y1={82} y2={i % 5 === 0 ? 88 : 85} stroke="var(--input)" strokeWidth={1} />
            })}
            <Label x={x0} y={101} anchor="start" size={12} color="var(--faint-foreground)">
              0
            </Label>
            <Label x={x0 + pw / 2} y={101} size={12} color="var(--faint-foreground)">
              {formatLength(span / 2)}
            </Label>
            <Label x={x0 + pw} y={101} anchor="end" size={12} color="var(--faint-foreground)">
              {formatLength(span)}
            </Label>
          </>
        )
      }}
    </Canvas>
  )
}

/** Frequency → wavelength → antenna size, on a map of who uses which part of the spectrum. */
export function WavelengthLab() {
  const [f, setF] = React.useState(2.45e9)
  const playback = usePlayback()
  const wavelength = C0 / f
  const hit = findBand(f)
  const itu = ITU.find((b) => f < b.to) ?? ITU[ITU.length - 1]
  return (
    <Lab title="周波数・波長・スペクトル" hint="周波数を動かすか、よく使う周波数帯をクリックして、波長がどう変わるか、その周波数を誰が使っているかを見ます。" actions={<PlayButton playback={playback} />} onReset={() => setF(2.45e9)}>
      <LabStage>
        <div className="flex flex-col gap-4">
          <TravellingWave wavelength={wavelength} playing={playback.playing} />
          <div>
            <SpectrumStrip f={f} activeId={hit?.band.id} />
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-caption text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: LICENSED }} />
                上の段：免許が必要な業務
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: FREE }} />
                下の段：免許不要バンド
              </span>
            </div>
          </div>
        </div>
      </LabStage>
      <LabControls columns={1}>
        <SliderField label="周波数 f" value={f} onChange={setF} min={F_MIN} max={F_MAX} log format={(v) => formatSI(v, "Hz", 6)} />
        <ControlField label="よく使う周波数帯へ移動">
          {BANDS.filter((b) => b.chip).map((b) => (
            <Button key={b.id} size="sm" aria-pressed={hit?.band.id === b.id && hit.inside} className={hit?.band.id === b.id ? "border-foreground" : undefined} onClick={() => setF(b.jump)}>
              <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ background: b.row === 0 ? LICENSED : FREE }} />
              {b.chip}
            </Button>
          ))}
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label={<>波長 <Tex>{String.raw`\lambda = c/f`}</Tex></>} value={formatLength(wavelength)} color={trace.voltage} />
        <Readout label={<><Tex>{String.raw`\lambda/4`}</Tex> アンテナ</>} value={formatLength(wavelength / 4)} sub={antennaSize(wavelength / 4)} />
        <Readout label={<Tex>{String.raw`\lambda/10`}</Tex>} value={formatLength(wavelength / 10)} sub="導線がこれより長ければ高周波として扱う" />
        <Readout label="属する周波数帯" value={itu.code} sub={itu.name} />
      </LabReadouts>
      <LabNote>{hit ? `${hit.inside ? "" : "現在の周波数は、この帯域のすぐ隣です。"}${hit.band.note}` : itu.note}</LabNote>
    </Lab>
  )
}
