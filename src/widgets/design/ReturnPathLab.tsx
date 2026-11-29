import * as React from "react"
import { catVar } from "@/lib/categorical"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Schematic, SliderField, SwitchField, Wire, formatSI, percent, trace, type Pt } from "@/lab"

/*
 * Where does the return current flow in a ground plane? A qualitative sketch,
 * not a field solver. The share that hugs the trace follows the usual
 * "inductive part of an impedance" curve,
 *
 *   s = x / √(1 + x²),   x = f / f_c,   f_c ≈ 30 kHz
 *
 * so the plane is resistive (straight-line return) at 1 kHz and inductive
 * (return under the trace) by 1 MHz, which is the order of magnitude seen on
 * real boards.
 *
 * Canvas 320 × 220, top view:
 *   plane 10..310 × 10..210
 *   driver A box 48..72 × 158..182 (centre 60, 170); receiver B box 248..272 × 158..182 (centre 260, 170)
 *   signal trace (top layer): (60, 158) → (60, 60) → (260, 60) → (260, 158)
 *   low-frequency return: seven arcs from B to A, bulging to y = 170 ± 10, ± 20, ± 30 at mid-span (140..200)
 *   high-frequency return: the trace's path backwards, drawn as a 12 px band under it
 *   slot in the plane: x 156..164, y 10..106; the band then dips around its end through (160, 124)
 */
const FC = 30e3
const PLANE = catVar("amber", true)

const ARCS = [-3, -2, -1, 0, 1, 2, 3].map((k) => ({
  k,
  // quadratic Bézier from B (260, 170) to A (60, 170), control point (160, 170 + 20k)
  points: Array.from({ length: 21 }, (_, n): Pt => {
    const t = n / 20
    return [260 - 200 * t, 170 + 40 * k * t * (1 - t)]
  }),
}))

const UNDER_TRACE = "M260 158V60H60V158"
const AROUND_SLOT = "M260 158V60H208L172 112L160 124L148 112L112 60H60V158"
const EXTRA_LOOP = "M208 60L172 112L160 124L148 112L112 60Z"

/** Return current in a ground plane: spread out at low frequency, under the trace at high frequency, forced around a slot. */
export function ReturnPathLab() {
  const [f, setF] = React.useState(1000)
  const [slot, setSlot] = React.useState(false)

  const x = f / FC
  const s = x / Math.sqrt(1 + x * x)
  const direct = 1 - s

  const where = s < 0.2 ? "広がって、直線で戻る" : s < 0.8 ? "両方の経路を通る" : slot ? "スリットのせいで迂回する" : "信号線の真下に張り付く"
  let tone: "neutral" | "good" | "warn" | "bad" = "neutral"
  let note: string
  if (s < 0.2) {
    note = `${formatSI(f, "Hz")} は低周波です。この周波数では、グランドプレーンはただの広い抵抗体で、帰り電流は広がって、A と B の間のいちばん短い直線に沿って戻ります。${slot ? "このスリットは直線上をふさいでいないので、ほとんど影響しません。" : ""}`
  } else if (s < 0.8) {
    tone = slot ? "warn" : "neutral"
    note = `遷移域：電流の一部はまだ直線を通り、残りはすでに信号線の下に寄ってきています。周波数が高いほど、インダクタンスが支配する成分が増えます。${slot ? "信号線の下に寄ってきた分は、スリットに行く手をふさがれます。" : ""}`
  } else if (!slot) {
    tone = "good"
    note = `${formatSI(f, "Hz")} は高周波です。電流はインダクタンスがいちばん小さい経路、つまりループ面積がいちばん小さい経路を通ります。帰り電流は信号線の真下に張り付き、影のように追いかけます。`
  } else {
    tone = "bad"
    note = "高周波の帰り電流はスリットを越えられず、スリットの端まで回り込んでから戻ってくるしかありません。この余分な 1 周がループアンテナになり、外へ放射し、外からのノイズも拾います。一緒に迂回する隣の信号とは、クロストークも起きます。高速の信号線は、グランドプレーンのスリットや分割をまたがないでください。"
  }

  return (
    <Lab
      title="帰り電流はどの経路を通るか"
      hint="周波数を動かして、グランドプレーンの帰り電流が「広がって直線で戻る」状態から「信号線に沿って戻る」状態に変わる様子を見ます。次にグランドプレーンにスリットを開けます。定性的な模式図で、電磁界シミュレーションではありません。"
      onReset={() => {
        setF(1000)
        setSlot(false)
      }}
    >
      <LabStage>
        <Schematic width={320} height={220} label="上から見た図：信号線は最上層で A からカーブして B へ向かい、帰り電流は下のグランドプレーンの中を B から A へ戻る">
          <rect x={10} y={10} width={300} height={200} rx={6} fill={PLANE} stroke="var(--border)" />
          {/* low-frequency return: fans out around the straight line from B back to A */}
          {direct > 0.02 &&
            ARCS.map((a) => {
              const weight = 1 - 0.18 * Math.abs(a.k)
              return (
                <g key={a.k} opacity={0.2 + 0.8 * direct * weight}>
                  <Wire points={a.points} current={direct * weight} scale={1} color={trace.current} width={1.5} />
                </g>
              )
            })}
          {/* high-frequency return: a band in the plane right under the trace */}
          {s > 0.02 && slot && <path d={EXTRA_LOOP} fill="var(--destructive)" opacity={0.18 * s} stroke="none" />}
          {s > 0.02 && <path d={slot ? AROUND_SLOT : UNDER_TRACE} stroke={trace.current} strokeWidth={12} opacity={0.12 + 0.48 * s} />}
          {slot && <rect x={156} y={10} width={8} height={96} fill="var(--sunken)" stroke="var(--muted-foreground)" strokeWidth={1} />}
          {/* the signal trace on the top layer, current flowing A → B */}
          <Wire points={[[60, 158], [60, 60], [260, 60], [260, 158]]} current={1} scale={1} width={2.5} />
          <rect x={48} y={158} width={24} height={24} rx={3} fill="var(--background)" />
          <rect x={248} y={158} width={24} height={24} rx={3} fill="var(--background)" />
          <Label x={60} y={174.5} weight={600}>
            A
          </Label>
          <Label x={260} y={174.5} weight={600}>
            B
          </Label>
          <Label x={42} y={174.5} anchor="end" muted>
            ドライバ
          </Label>
          <Label x={278} y={174.5} anchor="start" muted>
            受信側
          </Label>
          <Label x={105} y={50}>
            信号線（最上層）
          </Label>
          <Label x={302} y={30} anchor="end" muted>
            グランドプレーン（銅箔ベタ）
          </Label>
          {slot && (
            <Label x={170} y={46} anchor="start" muted>
              スリット
            </Label>
          )}
          {slot && s > 0.5 && (
            <Label x={132} y={122} anchor="end" color="var(--destructive)">
              ループが大きくなる
            </Label>
          )}
        </Schematic>
        <p className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-caption text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-0.5 w-4 bg-foreground" />
            信号線の電流（往き）
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-1.5 w-4 rounded-full opacity-60" style={{ background: trace.current }} />
            グランドプレーンの帰り電流（戻り）
          </span>
        </p>
      </LabStage>
      <LabControls>
        <SliderField label="信号の周波数" value={f} onChange={setF} min={100} max={1e8} log unit="Hz" />
        <SwitchField label="グランドプレーンにスリットを 1 本開ける" hint="スリットが信号線の真下を横切る" checked={slot} onChange={setSlot} />
      </LabControls>
      <LabReadouts>
        <Readout label="信号の周波数" value={formatSI(f, "Hz")} />
        <Readout label="信号線に沿って戻る割合（模式的）" value={percent(s)} color={trace.current} />
        <Readout label="帰り電流の通り方" value={where} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
