import * as React from "react"
import { Arrow, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Plot, Readout, Schematic, SliderField, Tex, fixed, formatSI, percent, sig, tex, trace } from "@/lab"

/** LM35: 10 mV per °C, 0 V at 0 °C. */
const SENSITIVITY = 0.01
/** ADC reference: the highest voltage it can tell apart. */
const VREF = 3.3
/** The range this thermometer is supposed to cover. */
const T_FULL = 100

/**
 * One signal chain, stage by stage: temperature → LM35 (10 mV/°C) → amplifier → ADC.
 * Shows how gain and bit count set "how many °C is one LSB", and what clipping costs.
 */
export function SensorChainLab() {
  const [temp, setTemp] = React.useState(25)
  const [gain, setGain] = React.useState(1)
  const [bits, setBits] = React.useState(12)

  const vSensor = temp * SENSITIVITY
  const vIdeal = vSensor * gain
  const vAdc = Math.min(VREF, vIdeal)
  const clipped = vIdeal > VREF * 1.0005
  const levels = 2 ** bits
  const lsb = VREF / levels
  const code = Math.min(levels - 1, Math.floor(vAdc / lsb + 1e-9))
  const degPerLsb = lsb / (SENSITIVITY * gain)
  // the temperature at which the amplified signal reaches the top of the ADC
  const tClip = VREF / (SENSITIVITY * gain)
  const vFull = T_FULL * SENSITIVITY * gain
  const willClip = vFull > VREF * 1.0005
  const used = Math.min(1, vFull / VREF)

  const tone = clipped ? "bad" : willClip ? "warn" : used >= 0.7 ? "good" : "neutral"
  const note = clipped
    ? `増幅後は本来 ${formatSI(vIdeal, "V")} になるはずですが、ADC は 3.3 V までしか認識できず、読み値は ${levels - 1} で頭打ちになり、${fixed(tClip, 0)} °C 以上の温度はすべて同じ値になります。これが飽和です。`
    : willClip
      ? `いまは問題ありませんが、温度が ${fixed(tClip, 0)} °C を超えると飽和し、0〜100 °C の上半分が読めません。増幅率を 3.3 倍以内に下げる必要があります。`
      : used >= 0.7
        ? `0〜100 °C で ADC の測定範囲の ${percent(used)} を使い、飽和していません。いまは読み値が 1 つ変わるごとに ${sig(degPerLsb, 2)} °C を表します。`
        : `100 °C でも増幅後は ${formatSI(vFull, "V")} しかなく、ADC の測定範囲の ${percent(used)} しか使っておらず、残りのコードは無駄になっています。増幅率を上げると、1 コードが表す温度がもっと小さくなります。`

  return (
    <Lab
      title="信号チェーンの実験台"
      hint="温度がまず電圧になり、増幅されてから数値になります。増幅率と ADC のビット数を調整して、読み値の 1 コードが何度にあたるか見ます。さらに増幅率を大きくして、どう飽和するか見ましょう。"
      onReset={() => {
        setTemp(25)
        setGain(1)
        setBits(12)
      }}
    >
      <LabStage>
        <div className="grid gap-4">
          {/*
            Layout (340 × 110). Blocks sit on y = 32…82, signal line at y = 57.
            sensor box x 14…84 · amplifier triangle x 148…198 · ADC box x 256…326
            row above (y 22): what each block is; row below (y 101): its live value.
          */}
          <Schematic width={340} height={110} label="信号チェーン：温度が LM35 で電圧になり、増幅されて ADC に入る">
            <Label x={49} y={22} size={12} muted>
              センサ
            </Label>
            <Label x={173} y={22} size={12} muted>
              増幅
            </Label>
            <Label x={291} y={22} size={12} muted>
              AD 変換
            </Label>

            <rect x={14} y={32} width={70} height={50} rx={3} fill="var(--background)" />
            <Label x={49} y={54} weight={600}>
              LM35
            </Label>
            <Label x={49} y={71} size={12} muted>
              10 mV/°C
            </Label>

            <Arrow from={[84, 57]} to={[148, 57]} color="var(--foreground)" />
            <Label x={116} y={48} color={trace.voltage}>
              {formatSI(vSensor, "V")}
            </Label>

            <path d="M148 32V82L198 57Z" fill="var(--background)" />

            <Arrow from={[198, 57]} to={[256, 57]} color="var(--foreground)" />
            <Label x={227} y={48} color={clipped ? trace.power : trace.voltage}>
              {formatSI(vAdc, "V")}
            </Label>

            <rect x={256} y={32} width={70} height={50} rx={3} fill="var(--background)" />
            <Label x={291} y={54} weight={600}>
              ADC
            </Label>
            <Label x={291} y={71} size={12} muted>
              {bits} ビット
            </Label>

            <Label x={49} y={101}>{temp} °C</Label>
            <Label x={173} y={101}>×{sig(gain)}</Label>
            <Label x={291} y={101} color={clipped ? trace.power : undefined}>
              読み値 {code}
            </Label>
          </Schematic>
          <Plot
            height={200}
            x={{ min: 0, max: T_FULL, label: "温度 (°C)" }}
            y={{ min: 0, max: 4, label: "電圧 (V)" }}
            series={[
              { fn: () => VREF, label: "ADC の上限 3.3 V", color: trace.ref, dashed: true },
              { fn: (t) => t * SENSITIVITY, label: "センサ出力", color: trace.second, dashed: true },
              { fn: (t) => Math.min(VREF, t * SENSITIVITY * gain), label: "増幅後（ADC に入る）", color: trace.voltage },
            ]}
            markers={[{ x: temp, y: vAdc, label: formatSI(vAdc, "V"), color: clipped ? trace.power : trace.voltage }]}
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="温度" value={temp} onChange={setTemp} min={0} max={T_FULL} step={1} format={(v) => `${v} °C`} />
        <SliderField label="増幅率" value={gain} onChange={setGain} min={1} max={10} step={0.1} format={(v) => `${sig(v)} 倍`} color={trace.voltage} />
        <SliderField label="ADC のビット数" value={bits} onChange={setBits} min={8} max={16} step={2} format={(v) => `${v} ビット`} />
      </LabControls>
      <LabReadouts>
        <Readout label="センサ出力" value={formatSI(vSensor, "V")} color={trace.second} />
        <Readout label="増幅後" value={formatSI(vAdc, "V")} color={trace.voltage} sub={clipped ? "飽和中" : undefined} />
        <Readout label="ADC の読み値" value={String(code)} sub={`最大 ${levels - 1}`} />
        <Readout label="1 コード（1 LSB）が表す値" value={`${sig(degPerLsb, 2)} °C`} sub={<Tex>{String.raw`${tex.si(lsb, "V")} / ${tex.num(sig(SENSITIVITY * gain * 1000))}\,\mathrm{mV/{}^{\circ}C}`}</Tex>} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
