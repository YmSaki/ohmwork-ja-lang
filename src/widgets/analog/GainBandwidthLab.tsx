import * as React from "react"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Tex, dbV, fixed, formatSI, sig, tex, trace } from "@/lab"

const A0 = 1e5 // open-loop gain at DC: 100 dB, typical for all three parts

const PARTS = {
  LM358: 1e6,
  TL072: 3e6,
  NE5532: 10e6,
} as const
type Part = keyof typeof PARTS

/**
 * Gain–bandwidth trade-off of a non-inverting amplifier built on a one-pole op-amp:
 * A(f) = A0 / (1 + j·f/fp), fp = GBW / A0, closed loop = A / (1 + A/G).
 */
export function GainBandwidthLab() {
  const [gain, setGain] = React.useState(100)
  const [part, setPart] = React.useState<Part>("LM358")

  const gbw = PARTS[part]
  const fp = gbw / A0
  const dc = A0 / (1 + A0 / gain) // a hair under the set gain, because A0 is finite
  const fc = fp * (1 + A0 / gain) // −3 dB point ≈ GBW / gain
  const openLoop = (f: number) => dbV(A0 / Math.hypot(1, f / fp))
  const closedLoop = (f: number) => dbV(dc / Math.hypot(1, f / fc))
  const at20k = dc / Math.hypot(1, 20e3 / fc)
  const audioOk = fc >= 20e3

  return (
    <Lab
      title="ゲインが高いほど、帯域幅は狭くなる"
      hint="ゲインを上げて、平らな区間がどう短くなるか見ます。次に、もっと速いオペアンプに替えてみましょう。"
      onReset={() => {
        setGain(100)
        setPart("LM358")
      }}
    >
      <LabStage>
        <Plot
          height={250}
          x={{ min: 10, max: 1e8, log: true, label: "周波数 (Hz)" }}
          y={{ min: -20, max: 120, label: "ゲイン (dB)", ticks: [-20, 0, 20, 40, 60, 80, 100, 120] }}
          series={[
            { fn: openLoop, label: "オペアンプ自体の開ループゲイン", color: trace.ref, dashed: true },
            { fn: closedLoop, label: "増幅回路にしたときのゲイン", color: trace.voltage },
          ]}
          // the dot is the −3 dB point; its value is in the readout (a label here would sit on the open-loop line)
          markers={[{ x: fc, y: dbV(dc) - 3, color: trace.voltage }]}
          lines={[{ x: 20e3, label: "20 kHz" }]}
        />
      </LabStage>
      <LabControls>
        <SliderField label="設定したゲイン" value={gain} onChange={setGain} min={1} max={1000} log format={(v) => `${sig(v)} 倍`} color={trace.voltage} />
        <ControlField label="オペアンプの型番">
          <Segmented
            aria-label="オペアンプの型番"
            value={part}
            onValueChange={setPart}
            options={[
              { value: "LM358", label: "LM358" },
              { value: "TL072", label: "TL072" },
              { value: "NE5532", label: "NE5532" },
            ]}
          />
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="ゲイン帯域幅積 GBW" value={formatSI(gbw, "Hz")} sub={part} />
        <Readout label="設定したゲイン" value={`${sig(gain)} 倍`} sub={`${fixed(dbV(gain), 1)} dB`} />
        <Readout label="帯域幅（−3 dB）" value={formatSI(fc, "Hz")} color={trace.voltage} sub="≈ GBW ÷ ゲイン" />
        <Readout label="20 kHz での実際のゲイン" value={`${sig(at20k)} 倍`} />
      </LabReadouts>
      <LabNote tone={audioOk ? "neutral" : "warn"}>
        {audioOk ? (
          <>
            <Tex>{String.raw`${tex.num(sig(gain))} \times ${tex.si(fc, "Hz")} \approx ${tex.si(gbw, "Hz")}`}</Tex>
            ：ゲインと帯域幅の積はほぼ一定です。帯域内ではゲインは平らで、帯域を超えると開ループゲインの線に沿って下がります。
          </>
        ) : (
          `帯域幅は ${formatSI(fc, "Hz")} しかなく、20 kHz に届きません。オーディオの高音域はここで ${sig(at20k)} 倍にしか増幅されず、${sig(gain)} 倍にはなりません。GBW のより高いオペアンプに替えるか、2 段に分けて増幅してください。`
        )}
      </LabNote>
    </Lab>
  )
}
