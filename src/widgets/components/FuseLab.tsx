import * as React from "react"
import { Battery, Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Resistor, Schematic, SliderField, SwitchField, Wire, clamp, fixed, formatSI, percent, trace, useFrame } from "@/lab"

const VS = 12
/** The fuse's rated current: what it carries forever. */
const RATED = 2
/** Below this the element never gets hot enough to melt (a little above the rating, as on real fuses). */
const MIN_FUSING = 1.25 * RATED
/** Thermal time constant of the fuse element, seconds. */
const TAU_FUSE = 3
/** The most this wire can carry continuously before its insulation overheats. */
const WIRE_LIMIT = 5
/** The wire is much heavier than the fuse element, so it warms more slowly. */
const TAU_WIRE = 6

const INITIAL = { heat: 0, wire: 0, blown: false }

/**
 * A fuse between the supply and a load that can be made to draw too much.
 * Model: element and wire are each one thermal mass heated by I²R, so their
 * temperature rise follows dθ/dt = ((I / Ilimit)² − θ) / τ, with θ = 1 the
 * melting point of the element (or the limit of the wire's insulation).
 * From cold the fuse opens after t = −τ·ln(1 − (Imin / I)²): the more current, the sooner.
 */
export function FuseLab() {
  const [load, setLoad] = React.useState(1.5)
  const [fitted, setFitted] = React.useState(true)
  const [sim, setSim] = React.useState(INITIAL)

  const open = fitted && sim.blown
  const i = open ? 0 : load
  const heatTarget = fitted ? (i / MIN_FUSING) ** 2 : 0
  const wireTarget = (i / WIRE_LIMIT) ** 2
  const moving = Math.abs(sim.heat - heatTarget) > 1e-3 || Math.abs(sim.wire - wireTarget) > 1e-3
  useFrame((dt) => {
    setSim((s) => {
      const heat = s.heat + (heatTarget - s.heat) * (1 - Math.exp(-dt / TAU_FUSE))
      const wire = s.wire + (wireTarget - s.wire) * (1 - Math.exp(-dt / TAU_WIRE))
      return { heat, wire, blown: s.blown || (fitted && heat >= 1) }
    })
  }, moving)

  const willBlow = load > MIN_FUSING
  const blowTime = willBlow ? -TAU_FUSE * Math.log(1 - (MIN_FUSING / load) ** 2) : Infinity
  const blowText = blowTime < 1 ? `約 ${fixed(blowTime, 2)} s` : `約 ${fixed(blowTime, 1)} s`
  const wireHot = sim.wire >= 1
  const glow = clamp(sim.heat, 0, 1)

  let tone: "neutral" | "good" | "warn" | "bad" = "good"
  let note: string
  if (!fitted) {
    if (load > WIRE_LIMIT) {
      tone = "bad"
      note = `ヒューズがない状態で、${formatSI(load, "A")} はこの電線が長く耐えられる ${WIRE_LIMIT} A を超えています。電線は熱くなり続け、被覆が軟化して煙を出し、このままでは発火します。ヒューズはこれを防ぐためのものです。`
    } else {
      tone = "warn"
      note = "ヒューズがありません。いまの電流なら電線は耐えられますが、負荷が短絡したら電流を遮断するものが何もありません。"
    }
  } else if (sim.blown) {
    tone = "warn"
    note =
      load > RATED
        ? `ヒューズが溶断して電流は 0 になりました。自分が犠牲になって、電線と電源を守ったのです。負荷はまだ ${formatSI(load, "A")} を求めています。故障を直さずに交換しても、新しいヒューズも切れます。`
        : "ヒューズは溶断済みで、電流は 0 です。負荷電流は定格以内に戻ったので、ヒューズを交換できます。"
  } else if (load <= RATED) {
    note = `負荷電流 ${formatSI(load, "A")} は定格 ${RATED} A を超えていないので、ヒューズはつながったままで切れません。`
  } else if (!willBlow) {
    tone = "warn"
    note = "電流は定格を超えていますが、まだ溶断点には届きません。ヒューズは熱くなっても、ずっと切れないことがあります。正確な電流制限器ではなく、定格付近では反応がとても遅いのです。"
  } else {
    tone = "warn"
    note = `電流は定格の ${fixed(load / RATED, 1)} 倍で、ヒューズ素子は温度が上がっています。冷えた状態から数えて${blowText}後に溶断します。電流が大きいほど、早く切れます。`
  }

  return (
    <Lab
      title="ヒューズの実験台"
      hint="負荷電流を上げて、ヒューズの定格を超えてみます。溶断したら、ヒューズなしだとどうなるかも試しましょう。"
      onReset={() => {
        setLoad(1.5)
        setFitted(true)
        setSim(INITIAL)
      }}
    >
      <LabStage>
        {/*
          Battery (40,100) vertical: + (40,70), − (40,130). Fuse centred (130,40): (100,40) – (160,40).
          Load (250,100) vertical: (250,70) – (250,130). Bottom rail y = 160.
        */}
        <Schematic width={300} height={186} label={`12 V 電源が${fitted ? `${RATED} A のヒューズ` : "電線"}を通して負荷に電力を供給する図`}>
          {/* the wire warming up */}
          <path d="M40 70V40H100M160 40H250V70M250 130V160H40V130" stroke={trace.power} strokeWidth={7} opacity={clamp((sim.wire - 0.25) / 0.75, 0, 1) * 0.55} />
          <Wire points={[[40, 70], [40, 40], [100, 40]]} current={i} scale={5} />
          <Wire points={[[160, 40], [250, 40], [250, 70]]} current={i} scale={5} />
          <Wire points={[[250, 130], [250, 160], [40, 160], [40, 130]]} current={i} scale={5} />
          <Battery x={40} y={100} rot={90} label={`${VS} V`} />
          <Resistor x={250} y={100} rot={90} label="負荷" value={formatSI(VS / load, "Ω")} labelSide="left" />
          {!fitted ? (
            <path d="M100 40H160" />
          ) : open ? (
            <>
              <path d="M100 40H123l2.5 4M160 40H137l-2.5 4" />
              <rect x={114} y={33} width={32} height={14} rx={3} />
              <Label x={130} y={66} color={trace.power}>
                溶断
              </Label>
            </>
          ) : (
            <>
              <path d="M100 40H160" />
              <path d="M116 40H144" stroke={trace.power} strokeWidth={3.5} opacity={glow} />
              <rect x={114} y={33} width={32} height={14} rx={3} />
            </>
          )}
          <Label x={130} y={20}>
            {fitted ? `ヒューズ ${RATED} A` : "ヒューズなし"}
          </Label>
          <Label x={145} y={150} color={trace.current}>
            I = {formatSI(i, "A")}
          </Label>
          <Label x={145} y={179} muted>
            電線が長く耐えられるのは最大 {WIRE_LIMIT} A
          </Label>
        </Schematic>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="負荷電流" value={load} onChange={setLoad} min={0.5} max={10} step={0.1} unit="A" color={trace.current} />
        <SwitchField
          label="ヒューズを付ける"
          hint="オフ = 電線で直接つなぐ"
          checked={fitted}
          onChange={(on) => {
            setFitted(on)
            // switching it back on fits a fresh fuse
            if (on) setSim((s) => ({ ...s, heat: 0, blown: false }))
          }}
        />
        <ControlField label="溶断したあと">
          <Button disabled={!open} onClick={() => setSim((s) => ({ ...s, heat: 0, blown: false }))}>
            ヒューズを交換
          </Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="実際の電流" value={formatSI(i, "A")} color={trace.current} />
        <Readout label="ヒューズ" value={!fitted ? "なし" : sim.blown ? "溶断" : "正常"} sub={fitted && !sim.blown ? `素子の温度上昇 ${percent(glow)}、100% で溶断` : undefined} />
        <Readout label="この電流で溶断するまでの時間" value={!fitted ? "—" : willBlow ? blowText : "溶断しない"} />
        <Readout label="電線の温度上昇" value={percent(sim.wire)} color={trace.power} sub={wireHot ? "上限超過、過熱" : "100% が上限"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
