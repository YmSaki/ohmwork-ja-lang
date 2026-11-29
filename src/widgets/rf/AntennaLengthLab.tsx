import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Schematic, SliderField, Tex, formatSI, trace } from "@/lab"
import { C0, formatLength } from "./kit"

/** A real wire resonates a little short of the free-space figure (end effect, finite thickness). */
const SHORTENING = 0.95

const PRESETS = [
  { label: "433 MHz", f: 433.92e6 },
  { label: "868 MHz", f: 868e6 },
  { label: "2.45 GHz", f: 2.45e9 },
  { label: "5.8 GHz", f: 5.8e9 },
]

/** Frequency → how long to cut a half-wave dipole and a quarter-wave monopole. */
export function AntennaLengthLab() {
  const [f, setF] = React.useState(433.92e6)
  const wavelength = C0 / f
  const dipole = (wavelength / 2) * SHORTENING
  const monopole = (wavelength / 4) * SHORTENING

  const where =
    monopole > 0.3
      ? `モノポールは ${formatLength(monopole)} 必要で、携帯機器には収まらないので、通常はコイル状に巻くかインダクタを加えて短くします。代わりに効率と帯域幅が犠牲になります。`
      : monopole > 0.03
        ? `モノポールは ${formatLength(monopole)}：外付けのホイップアンテナやスプリングアンテナにちょうどよい長さです。`
        : `モノポールは ${formatLength(monopole)} しかありません。基板上にパターンとして描くか、チップアンテナ（セラミックアンテナ）を使えます。`

  return (
    <Lab title="アンテナ長の計算" hint="周波数を選んで、半波長ダイポールと 4 分の 1 波長モノポールがそれぞれどれくらいの長さになるか見ます。" onReset={() => setF(433.92e6)}>
      <LabStage>
        {/*
          300 × 170. Dipole on x = 70: arms 24…78 and 86…140, fed in the gap.
          Monopole on x = 200: 78…136 above a ground plane at y = 140.
        */}
        <Schematic width={300} height={170} label={`半波長ダイポールの全長は ${formatLength(dipole)}、4 分の 1 波長モノポールの長さは ${formatLength(monopole)}`}>
          <Label x={70} y={14}>
            半波長ダイポール
          </Label>
          <path d="M70 24V78M70 86V140" strokeWidth={3} strokeLinecap="butt" />
          <path d="M70 78H48M70 86H48" />
          <Label x={43} y={86.5} anchor="end" size={12} muted>
            給電線
          </Label>
          <path d="M94 24V140M90 24H98M90 140H98" stroke="var(--muted-foreground)" strokeWidth={1.25} />
          <Label x={102} y={79} anchor="start" size={12} muted>
            全長
          </Label>
          <Label x={102} y={95} anchor="start" color={trace.voltage} weight={600}>
            {formatLength(dipole)}
          </Label>

          <Label x={200} y={14}>
            λ/4 モノポール
          </Label>
          <path d="M200 78V136" strokeWidth={3} strokeLinecap="butt" />
          <path d="M165 140H235" />
          <path d="M171 140L165 148M183 140L177 148M195 140L189 148M207 140L201 148M219 140L213 148M231 140L225 148" stroke="var(--muted-foreground)" strokeWidth={1.25} />
          <path d="M221 78V136M217 78H225M217 136H225" stroke="var(--muted-foreground)" strokeWidth={1.25} />
          <Label x={229} y={111.5} anchor="start" color={trace.voltage} weight={600}>
            {formatLength(monopole)}
          </Label>
          <Label x={200} y={164} size={12} muted>
            グランドプレーン（もう半分の代わり）
          </Label>
        </Schematic>
      </LabStage>
      <LabControls>
        <SliderField label="動作周波数" value={f} onChange={setF} min={50e6} max={6e9} log format={(v) => formatSI(v, "Hz", 5)} />
        <ControlField label="よく使う周波数">
          {PRESETS.map((p) => (
            <Button key={p.label} size="sm" aria-pressed={f === p.f} className={f === p.f ? "border-foreground" : undefined} onClick={() => setF(p.f)}>
              {p.label}
            </Button>
          ))}
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="波長 λ" value={formatLength(wavelength)} />
        <Readout label="半波長ダイポールの全長" value={formatLength(dipole)} color={trace.voltage} sub={<Tex>{String.raw`0.95 \times \lambda/2`}</Tex>} />
        <Readout label={<><Tex>{String.raw`\lambda/4`}</Tex> モノポール</>} value={formatLength(monopole)} color={trace.voltage} sub={<Tex>{String.raw`0.95 \times \lambda/4`}</Tex>} />
      </LabReadouts>
      <LabNote>{where}これは空気中の細い導線の長さです。基板上に描いたり、樹脂ケースに入れたりすると、さらに短くなるので、最後は実測で合わせます。</LabNote>
    </Lab>
  )
}
