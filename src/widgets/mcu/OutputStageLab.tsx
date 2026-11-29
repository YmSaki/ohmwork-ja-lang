import * as React from "react"
import {
  ControlField,
  Ground,
  Junction,
  Lab,
  LabControls,
  LabNote,
  LabReadouts,
  LabStage,
  Label,
  Mosfet,
  Port,
  Rail,
  Readout,
  Resistor,
  Schematic,
  Segmented,
  SwitchField,
  Wire,
  formatSI,
  trace,
} from "@/lab"

const VDD = 3.3
const R_PULL = 4700

/**
 * The two transistors behind an output pin. Push-pull drives both ways;
 * open-drain can only pull low, so a "1" needs an external pull-up — without
 * one the pin is left floating.
 */
export function OutputStageLab() {
  const [kind, setKind] = React.useState<"pp" | "od">("pp")
  const [out, setOut] = React.useState<"1" | "0">("1")
  const [pullup, setPullup] = React.useState(false)

  const pOn = kind === "pp" && out === "1"
  const nOn = out === "0"
  const pin: "high" | "low" | "float" = nOn ? "low" : pOn || pullup ? "high" : "float"
  // the only current in this picture: pull-up → pin → lower transistor → ground
  const i = nOn && pullup ? VDD / R_PULL : 0
  const pinText = pin === "high" ? "3.3 V" : pin === "low" ? "0 V" : "フローティング"
  const upper = kind === "od" ? "未使用" : pOn ? "オン" : "オフ"
  const lower = nOn ? "オン" : "オフ"

  let tone: "neutral" | "good" | "warn" = "neutral"
  let note: string
  if (kind === "pp") {
    note =
      out === "1"
        ? `プッシュプル出力 1：上側のトランジスタがオンになり、ピンを 3.3 V につなぎます。外へ電流を出せます（ソース電流）。${pullup ? "外付けのプルアップは、このとき働きません。" : ""}`
        : `プッシュプル出力 0：下側のトランジスタがオンになり、ピンをグランドにつなぎます。流れ込む電流を吸い込めます（シンク電流）。${pullup ? `プルアップ抵抗には無駄に ${formatSI(i, "A")} が流れ続けます。` : ""}`
  } else if (out === "0") {
    note = `オープンドレイン出力 0：下側のトランジスタがオンになり、ピンがグランドへ引かれます。${pullup ? `プルアップ抵抗には ${formatSI(i, "A")} が流れます。` : ""}`
  } else if (pullup) {
    tone = "good"
    note = "オープンドレイン出力 1：下側のトランジスタがオフになり、IC は「手を離し」、外付けのプルアップ抵抗がピンを 3.3 V に引きます。"
  } else {
    tone = "warn"
    note = "オープンドレイン出力 1 なのにプルアップがありません。どのトランジスタもオンにならず、ピンはハイインピーダンスで、誰もレベルを決めません。オープンドレイン出力にはプルアップ抵抗が必須です。"
  }

  /*
   * Layout (300 × 200). Chip boundary: dashed box x 16–150, y 6–194.
   *   control box x 24–44, y 66–146 → gates at (56, 76) and (56, 136)
   *   P-MOSFET (86, 76) flipped: source (100, 46) on the rail, drain (100, 106)
   *   N-MOSFET (86, 136): drain (100, 106), source (100, 166) on ground
   *   output node (100, 106) → pad (150, 106) → (200, 106) → port (250, 106)
   *   external pull-up (200, 76) vertical: A (200, 46) on its rail, B (200, 106)
   */
  return (
    <Lab
      title="プッシュプル出力とオープンドレイン出力"
      hint="出力の種類を切り替え、プログラムに 1 か 0 を書かせて、どのトランジスタがオンになり、ピンがどんなレベルになるか見ます。"
      onReset={() => {
        setKind("pp")
        setOut("1")
        setPullup(false)
      }}
    >
      <LabStage>
        <Schematic width={300} height={200} label="出力ピン内部の上側・下側のトランジスタと、外付けのプルアップ抵抗">
          <rect x={16} y={6} width={134} height={188} rx={6} stroke="var(--input)" strokeDasharray="4 4" />
          <Label x={24} y={21} anchor="start" muted>
            IC の内部
          </Label>
          <rect x={24} y={66} width={20} height={80} rx={3} />
          <Label x={34} y={162} muted>
            制御
          </Label>
          <Wire points={[[44, 76], [56, 76]]} />
          <Wire points={[[44, 136], [56, 136]]} />
          <Rail x={100} y={46} label="3.3 V" />
          <Mosfet type="p" flip x={86} y={76} dim={!pOn} />
          <Mosfet type="n" x={86} y={136} dim={!nOn} />
          {/* names beside the transistors (kept out of the parts so they do not fade with them) */}
          <Label x={114} y={73} anchor="start">
            上側
          </Label>
          <Label x={114} y={88} anchor="start" muted>
            {upper}
          </Label>
          <Label x={114} y={133} anchor="start">
            下側
          </Label>
          <Label x={114} y={148} anchor="start" muted>
            {lower}
          </Label>
          <Ground x={100} y={166} />
          <Wire points={[[100, 106], [250, 106]]} />
          <Junction x={100} y={106} />
          <rect x={146} y={102} width={8} height={8} fill="var(--background)" />
          {pullup && (
            <>
              <Rail x={200} y={46} label="3.3 V" />
              <Resistor x={200} y={76} rot={90} label="外付けプルアップ" value={formatSI(R_PULL, "Ω")} />
              <Junction x={200} y={106} />
              <Wire points={[[200, 46], [200, 106], [100, 106], [100, 166]]} current={i} scale={0.0007} color="none" />
            </>
          )}
          <Port x={250} y={106} label="ピン" />
          <Label x={200} y={130} color={pin === "float" ? undefined : trace.voltage} muted={pin === "float"}>
            {pinText}
          </Label>
        </Schematic>
      </LabStage>
      <LabControls columns={3}>
        <ControlField label="出力の種類">
          <Segmented
            aria-label="出力の種類"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "pp", label: "プッシュプル" },
              { value: "od", label: "オープンドレイン" },
            ]}
          />
        </ControlField>
        <ControlField label="プログラムがピンに書く値">
          <Segmented
            aria-label="プログラムがピンに書く値"
            value={out}
            onValueChange={setOut}
            options={[
              { value: "1", label: "1" },
              { value: "0", label: "0" },
            ]}
          />
        </ControlField>
        <SwitchField label="外付けプルアップ抵抗" checked={pullup} onChange={setPullup} />
      </LabControls>
      <LabReadouts>
        <Readout label="上側" value={upper} />
        <Readout label="下側" value={lower} />
        <Readout label="ピン" value={pin === "high" ? "3.3 V（High）" : pin === "low" ? "0 V（Low）" : "ハイインピーダンス（フローティング）"} color={trace.voltage} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
