import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, Select, SliderField, fixed, formatSI, sig, trace } from "@/lab"
import { formatDb } from "./kit"

/** Free-space path loss in dB, distance in metres, frequency in MHz. */
function fspl(metres: number, mhz: number) {
  return 20 * Math.log10(metres / 1000) + 20 * Math.log10(mhz) + 32.44
}

/* Typical receiver sensitivities (order of magnitude; real parts vary by a few dB with data rate and chip). */
const RECEIVERS = [
  { value: "wifi", label: "Wi-Fi 高速：約 −75 dBm", name: "Wi-Fi", dbm: -75 },
  { value: "ble", label: "Bluetooth BLE：約 −95 dBm", name: "BLE", dbm: -95 },
  { value: "zigbee", label: "Zigbee：約 −100 dBm", name: "Zigbee", dbm: -100 },
  { value: "lora", label: "LoRa SF12：約 −137 dBm", name: "LoRa SF12", dbm: -137 },
]

const BANDS = [
  { value: "433", label: "433" },
  { value: "868", label: "868" },
  { value: "920", label: "920" },
  { value: "2400", label: "2400" },
  { value: "5800", label: "5800" },
]

const D_MIN = 1
const D_MAX = 20_000

function formatDistance(metres: number) {
  if (metres >= 999.5) return `${sig(metres / 1000, 3)} km`
  if (metres >= 0.995) return `${sig(metres, 3)} m`
  return `${sig(metres * 100, 2)} cm`
}

const INITIAL = { tx: 0, gt: 0, gr: 0, band: "2400", distance: 10, extra: 0, receiver: "ble" }

/** A link budget you can drag: everything in dB adds up to the received power, compared against what the receiver needs. */
export function LinkBudgetLab() {
  const [s, setS] = React.useState(INITIAL)
  const set =
    <K extends keyof typeof INITIAL>(key: K) =>
    (v: (typeof INITIAL)[K]) =>
      setS((old) => ({ ...old, [key]: v }))

  const mhz = Number(s.band)
  const receiver = RECEIVERS.find((r) => r.value === s.receiver) ?? RECEIVERS[1]
  const eirp = s.tx + s.gt
  const received = (metres: number) => eirp + s.gr - fspl(metres, mhz) - s.extra
  const loss = fspl(s.distance, mhz)
  const pr = received(s.distance)
  const margin = pr - receiver.dbm
  // the distance at which the margin runs out: solve FSPL(d) = EIRP + Gr − extra − sensitivity
  const reach = 1000 * 10 ** ((eirp + s.gr - s.extra - receiver.dbm - 32.44 - 20 * Math.log10(mhz)) / 20)

  const note: { tone: "good" | "warn" | "bad"; text: string } =
    margin < 0
      ? { tone: "bad", text: `受信電力 ${formatDb(pr, "dBm")} は感度より ${fixed(-margin, 1)} dB 低く、受信できません。距離を縮める、送信電力を上げる、高ゲインのアンテナにする、あるいはもっと高感度な（その分遅い）方式に替えてください。` }
      : margin < 10
        ? { tone: "warn", text: `マージンは ${fixed(margin, 1)} dB しかありません。机上では通じますが、人が通ったりドアを閉めたりしただけで切れるかもしれません。実際の設計では、フェージングマージンを少なくとも 10〜20 dB 確保します。` }
        : { tone: "good", text: `マージンは ${fixed(margin, 1)} dB で、リンクは信頼できます。マージンは距離に換えられます。自由空間では 6 dB ごとに距離が 2 倍になります。${reach > D_MAX ? "ただし数十 km 先の「理論上の最大距離」は、遮るものがまったくない場合にだけ成り立ち、地上では先に地形と地球の曲率にぶつかります。" : ""}` }

  return (
    <Lab title="リンクバジェット計算機" hint="距離と追加損失を動かして、受信電力がいつ感度を下回るか見ます。" onReset={() => setS(INITIAL)}>
      <LabStage>
        <Plot
          height={240}
          x={{ min: D_MIN, max: D_MAX, log: true, label: "距離 (m)" }}
          y={{ min: -160, max: 40, label: "受信電力 (dBm)" }}
          series={[
            { fn: received, label: "受信電力", color: trace.voltage },
            { fn: () => receiver.dbm, label: `${receiver.name} の感度 ${fixed(receiver.dbm, 0)} dBm`, color: trace.ref, dashed: true },
          ]}
          lines={reach >= D_MIN && reach <= D_MAX ? [{ x: reach, label: `理論上の最大距離 ${formatDistance(reach)}` }] : []}
          markers={[{ x: s.distance, y: pr, label: formatDb(pr, "dBm"), color: trace.voltage }]}
        />
      </LabStage>
      <LabControls>
        <SliderField label="送信電力" value={s.tx} onChange={set("tx")} min={-10} max={30} step={1} format={(v) => `${fixed(v, 0)} dBm（${formatSI(10 ** (v / 10) / 1000, "W")}）`} color={trace.voltage} />
        <SliderField label="距離" value={s.distance} onChange={set("distance")} min={D_MIN} max={D_MAX} log unit="m" />
        <SliderField label="送信アンテナのゲイン" value={s.gt} onChange={set("gt")} min={-5} max={12} step={0.5} unit="dBi" />
        <SliderField label="受信アンテナのゲイン" value={s.gr} onChange={set("gr")} min={-5} max={12} step={0.5} unit="dBi" />
        <SliderField label="追加損失（壁、人体、給電線）" value={s.extra} onChange={set("extra")} min={0} max={60} step={1} unit="dB" color={trace.power} />
        <ControlField label="周波数（MHz）">
          <Segmented size="sm" value={s.band} onValueChange={set("band")} options={BANDS} aria-label="周波数（MHz）" />
        </ControlField>
        <ControlField label="受信機の感度（代表的な値）">
          <Select options={RECEIVERS} value={s.receiver} onValueChange={set("receiver")} aria-label="受信機の感度" className="w-full" />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="EIRP" value={formatDb(eirp, "dBm")} sub="送信電力 + 送信アンテナのゲイン" />
        <Readout label="自由空間伝搬損失" value={formatDb(loss)} />
        <Readout label="受信電力" value={formatDb(pr, "dBm")} color={trace.voltage} />
        <Readout label="リンクマージン" value={formatDb(margin)} sub={`受信電力 − 感度（${fixed(receiver.dbm, 0)} dBm）`} />
        <Readout label="理論上の最大距離" value={formatDistance(reach)} sub="自由空間、マージン 0" />
      </LabReadouts>
      <LabNote tone={note.tone}>{note.text}</LabNote>
    </Lab>
  )
}
