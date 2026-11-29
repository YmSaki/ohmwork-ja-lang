import * as React from "react"
import { ControlField, Ground, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Lamp, Mosfet, Plot, Port, Rail, Readout, Schematic, Segmented, SliderField, Wire, clamp, fixed, formatSI, sig, trace } from "@/lab"

type Kind = "logic" | "standard"

/*
 * Simplified MOSFET: the textbook square-law channel (transconductance K,
 * threshold Vth) in series with a fixed resistance for the silicon and the
 * package. Fully on, Rds = rs + 1 / (K·(Vgs − Vth)):
 *   logic-level  33 mΩ at 3.3 V, 26 mΩ at 4.5 V, 19 mΩ at 10 V  (AO3400 / IRLZ44N territory)
 *   standard     off at 3 V,      37 mΩ at 4.5 V, 20 mΩ at 10 V  (IRFZ44N territory)
 * Close to real parts, but not any one part's datasheet.
 */
const FETS: Record<Kind, { name: string; vth: number; k: number; rs: number }> = {
  logic: { name: "ロジックレベル品", vth: 1.5, k: 30, rs: 0.015 },
  standard: { name: "標準品", vth: 3, k: 30, rs: 0.015 },
}

const VDD = 12

type State = "off" | "half" | "on"

/** N-MOS low-side switch with a resistive load to VDD. "half" = the channel is pinched off and limits the current itself. */
function operate(vgs: number, fet: { vth: number; k: number; rs: number }, rl: number): { id: number; vds: number; state: State } {
  const vov = vgs - fet.vth
  if (vov <= 0) return { id: 0, vds: VDD, state: "off" }
  const rTot = rl + fet.rs
  const idSat = (fet.k / 2) * vov * vov
  // saturation: even carrying idSat, the channel still has more than Vov across it
  if (VDD - idSat * rTot >= vov) return { id: idSat, vds: VDD - idSat * rl, state: "half" }
  // triode: find the channel voltage where channel current equals what the load passes (monotonic, so bisect)
  let lo = 0
  let hi = Math.min(vov, VDD)
  for (let n = 0; n < 50; n++) {
    const mid = (lo + hi) / 2
    if (fet.k * (vov * mid - (mid * mid) / 2) < (VDD - mid) / rTot) lo = mid
    else hi = mid
  }
  const id = (VDD - (lo + hi) / 2) / rTot
  return { id, vds: VDD - id * rl, state: "on" }
}

/** A gate voltage, two kinds of N-MOSFET and a 12 V load: how "on" is the switch, and where does the heat go. */
export function MosfetSwitchLab() {
  const [vgs, setVgs] = React.useState(3.3)
  const [iLoad, setILoad] = React.useState(2)
  const [kind, setKind] = React.useState<Kind>("logic")
  const fet = FETS[kind]
  const other = FETS[kind === "logic" ? "standard" : "logic"]
  const rl = VDD / iLoad

  const { id, vds, state } = operate(vgs, fet, rl)
  const rds = id > 0 ? vds / id : Infinity
  const p = vds * id
  const brightness = (id / iLoad) ** 2
  /** Effective drain–source resistance, for the plot. Infinity while off. */
  const rdsAt = (v: number, f: typeof fet) => {
    const o = operate(v, f, rl)
    return o.id > 0 ? o.vds / o.id : Infinity
  }

  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (state === "off") {
    note = `オフ：Vgs がしきい値電圧（${fixed(fet.vth, 1)} V）を超えていないので、チャネルができず、D–S 間は導通せず、負荷に電流は流れません。`
  } else if (state === "half") {
    tone = p >= 1 ? "bad" : "warn"
    note = `半開き：FET は ${formatSI(id, "A")} しか流せませんが、負荷は本来 ${formatSI(iLoad, "A")} を求めています。12 V のうち ${fixed(vds, 1)} V が FET にかかり、${formatSI(p, "W")} を発熱します${p >= 1 ? "。小さい表面実装品なら数秒で焼損します" : ""}。${kind === "standard" && vgs <= 3.5 ? "マイコンの 3.3 V ピンでは標準品を駆動できないので、ロジックレベル品に替えてください。" : "ゲート電圧をもう少し高くする必要があります。"}`
  } else if (p >= 1) {
    tone = "warn"
    note = `導通しましたが、Rds(on) がまだ ${formatSI(rds, "Ω")} あり、${formatSI(id, "A")} を流すと ${formatSI(p, "W")} を発熱するので、放熱板が必要です。ゲート電圧をもう少し上げるか、Rds(on) がより小さい FET に替えてください。`
  } else {
    tone = "good"
    note = `完全に導通：Rds(on) は ${formatSI(rds, "Ω")} しかなく、負荷の ${formatSI(rl, "Ω")} よりずっと小さいです。FET での電圧降下は ${formatSI(vds, "V")} だけで、発熱は ${formatSI(p, "W")}、ゲートに電流を流し続ける必要はありません。`
  }

  return (
    <Lab
      title="MOSFET スイッチの実験台"
      hint="まずゲート電圧を 3.3 V に置いて、2 種類の FET を切り替えて比べます。次に 0 からゆっくり上げて、D–S 間の抵抗が無限大からミリオーム級まで下がる様子を見ます。"
      onReset={() => {
        setVgs(3.3)
        setILoad(2)
        setKind("logic")
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Port (50,130) → gate (110,130). N-MOS (140,130): drain (154,100), source (154,160).
           * Lamp (154,70) vertical: terminals (154,40) / (154,100). Rail at (154,30), ground at (154,172).
           */}
          <Schematic width={260} height={196} label="N チャネル MOSFET を 12 V の負荷とグランドの間につないだローサイドスイッチ">
            <Wire points={[[50, 130], [110, 130]]} />
            <Wire points={[[154, 30], [154, 40]]} current={id} scale={2} />
            <Wire points={[[154, 160], [154, 172]]} current={id} scale={2} />
            <Rail x={154} y={30} label="12 V" />
            <Lamp x={154} y={70} rot={90} brightness={brightness} label="負荷" />
            <Mosfet x={140} y={130} label="N-MOS" value={`Vds ${vds >= 1 ? `${fixed(vds, 1)} V` : formatSI(vds, "V")}`} color={p >= 1 ? trace.power : undefined} />
            <Ground x={154} y={172} />
            <Port x={50} y={130} label={`${fixed(vgs, 1)} V`} side="bottom" color={trace.voltage} />
            <Label x={50} y={117} muted>
              ゲート
            </Label>
          </Schematic>
          <div className="min-w-0">
            <Plot
              height={230}
              ariaLabel="ゲート電圧に対するドレイン・ソース間の等価抵抗の変化を示す曲線"
              x={{ min: 0, max: 10, label: "ゲート・ソース間電圧 Vgs (V)" }}
              y={{ min: 0.01, max: 1000, log: true, format: (v) => (!Number.isFinite(v) ? "∞" : v >= 1000 ? `${sig(v / 1000, 3)}k` : sig(v, 3)), label: "D–S 間の抵抗 (Ω)" }}
              series={[
                { fn: (v) => rdsAt(v, fet), label: `${fet.name}（Vth ${fixed(fet.vth, 1)} V）`, color: trace.second },
                { fn: (v) => rdsAt(v, other), label: `${other.name}（比較用）`, color: trace.ref, dashed: true },
              ]}
              markers={[{ x: vgs, y: clamp(rds, 0.01, 1000), label: state === "off" ? "オフ" : formatSI(rds, "Ω"), color: trace.second }]}
              lines={[{ y: rl, label: `負荷 ${formatSI(rl, "Ω")}` }]}
            />
            <p className="mt-1 text-caption text-muted-foreground">縦軸は対数目盛りで、1 目盛りが 10 倍です。曲線が負荷の線と交わるところで、FET の発熱が最大になります。</p>
          </div>
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="ゲート電圧 Vgs" value={vgs} onChange={setVgs} min={0} max={10} step={0.1} format={(v) => `${fixed(v, 1)} V`} color={trace.voltage} />
        <SliderField label="負荷電流（全開時）" value={iLoad} onChange={setILoad} min={0.5} max={5} step={0.1} format={(v) => `${fixed(v, 1)} A`} color={trace.current} />
        <ControlField label="MOSFET の種類">
          <Segmented
            aria-label="MOSFET の種類"
            value={kind}
            onValueChange={setKind}
            options={[
              { value: "logic", label: "ロジックレベル品" },
              { value: "standard", label: "標準品" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="状態" value={state === "off" ? "オフ" : state === "half" ? "半開き" : "オン"} />
        <Readout label="D–S 間の抵抗" value={formatSI(rds, "Ω")} color={trace.second} sub={state === "on" ? "これが Rds(on)" : state === "half" ? "Rds(on) よりはるかに大きい" : undefined} />
        <Readout label="ドレイン電流 Id" value={formatSI(id, "A")} color={trace.current} />
        <Readout label="FET の消費電力" value={formatSI(p, "W")} color={trace.power} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
