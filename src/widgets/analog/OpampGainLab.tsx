import * as React from "react"
import { ControlField, Ground, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, OpAmp, Plot, Port, Readout, Resistor, Schematic, Segmented, SliderField, TAU, Tex, Wire, clamp, dbV, fixed, formatSI, sig, tex, trace } from "@/lab"

const RAIL = 5 // ±5 V supply, output swings rail to rail
const WINDOW = 2 // ms: two periods of a 1 kHz sine
const SAMPLES = 400

type Mode = "inv" | "non" | "fol"

/** Inverting / non-inverting / follower: gain set by two resistors, output clipped at the supply rails. */
export function OpampGainLab() {
  const [mode, setMode] = React.useState<Mode>("inv")
  const [rf, setRf] = React.useState(47e3)
  const [rin, setRin] = React.useState(10e3)
  const [amp, setAmp] = React.useState(0.5)

  const gain = mode === "inv" ? -rf / rin : mode === "non" ? 1 + rf / rin : 1
  const ideal = Math.abs(gain) * amp
  const clipping = ideal > RAIL + 1e-9
  const peak = Math.min(ideal, RAIL)

  const { input, wanted, output } = React.useMemo(() => {
    const input: [number, number][] = []
    const wanted: [number, number][] = []
    const output: [number, number][] = []
    for (let k = 0; k <= SAMPLES; k++) {
      const t = (WINDOW * k) / SAMPLES
      const vi = amp * Math.sin(TAU * t)
      input.push([t, vi])
      wanted.push([t, gain * vi])
      output.push([t, clamp(gain * vi, -RAIL, RAIL)])
    }
    return { input, wanted, output }
  }, [gain, amp])

  let tone: "neutral" | "bad" = "neutral"
  let note: React.ReactNode
  if (clipping) {
    tone = "bad"
    note = `出力は本来 ±${formatSI(ideal, "V")} まで振れるはずですが、電源は ±5 V しかなく、超えた部分が削られます（クリッピングひずみ）。入力振幅を小さくするか、ゲインを下げてください。`
  } else if (mode === "inv") {
    note =
      rf < rin ? (
        <>
          ゲイン <Tex>{String.raw`= -\frac{R_f}{R_{\mathrm{in}}} = ${tex.num(sig(gain))}`}</Tex>：Rf が Rin より小さいので、出力は入力より小さくなります。反転増幅回路は減衰器としても使えます。
        </>
      ) : (
        <>
          ゲイン <Tex>{String.raw`= -\frac{R_f}{R_{\mathrm{in}}} = -\frac{${tex.si(rf, "Ω")}}{${tex.si(rin, "Ω")}} = ${tex.num(sig(gain))}`}</Tex>：出力は入力の {sig(-gain)} 倍で、上下が反転します。
        </>
      )
  } else if (mode === "non") {
    note = (
      <>
        ゲイン <Tex>{String.raw`= 1 + \frac{R_f}{R_{\mathrm{in}}} = 1 + \frac{${tex.si(rf, "Ω")}}{${tex.si(rin, "Ω")}} = ${tex.num(sig(gain))}`}</Tex>：出力は入力と同相で、ゲインは最小でも 1 です。
      </>
    )
  } else {
    note = "出力は入力にそのまま追従します。ゲインは 1 で、電圧は増幅せず、信号源の代わりに電流を出すだけです。この回路では Rf と Rin は使いません。"
  }

  const rfText = formatSI(rf, "Ω")
  const rinText = formatSI(rin, "Ω")

  return (
    <Lab
      title="オペアンプ増幅回路の実験台"
      hint="回路を切り替え、Rf と Rin を調整してゲインを変えます。さらに入力振幅を大きくして、出力が電源レールに突き当たるまで試しましょう。"
      onReset={() => {
        setMode("inv")
        setRf(47e3)
        setRin(10e3)
        setAmp(0.5)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
           * Op-amp centre (180, 110), − on top: − (140, 96), + (140, 124), output (224, 110).
           * Feedback path leaves the output at (234, 110), runs along y = 50 and comes down to the − node (130, 96).
           * Rin (90, 96): ends (60, 96) and (120, 96). Rf (180, 50): ends (150, 50) and (210, 50).
           * The two modes swap what sits on Rin's left end (40, 96) and on the + input (≈ 100–110, 124).
           */}
          <Schematic width={300} height={170} label={mode === "inv" ? "反転増幅回路" : mode === "non" ? "非反転増幅回路" : "ボルテージフォロワ"}>
            <OpAmp x={180} y={110} />
            <Wire points={[[224, 110], [256, 110]]} />
            <Junction x={234} y={110} />
            <Port x={256} y={110} label="Vout" color={trace.voltage} />
            {mode === "fol" ? (
              <Wire points={[[140, 96], [130, 96], [130, 50], [234, 50], [234, 110]]} />
            ) : (
              <>
                <Wire points={[[120, 96], [140, 96]]} />
                <Wire points={[[130, 96], [130, 50], [150, 50]]} />
                <Wire points={[[210, 50], [234, 50], [234, 110]]} />
                <Junction x={130} y={96} />
                <Resistor x={180} y={50} label="Rf" value={rfText} />
                <Resistor x={90} y={96} label="Rin" value={rinText} />
              </>
            )}
            {mode === "inv" ? (
              <>
                <Wire points={[[40, 96], [60, 96]]} />
                <Port x={40} y={96} label="Vin" side="top" color={trace.second} />
                <Wire points={[[140, 124], [110, 124], [110, 134]]} />
                <Ground x={110} y={134} />
                <Label x={138} y={116} anchor="end" muted>
                  仮想接地
                </Label>
              </>
            ) : (
              <>
                <Wire points={[[100, 124], [140, 124]]} />
                <Port x={100} y={124} label="Vin" side="left" color={trace.second} />
              </>
            )}
            {mode === "non" && (
              <>
                <Wire points={[[60, 96], [40, 96], [40, 106]]} />
                <Ground x={40} y={106} />
              </>
            )}
          </Schematic>
          <Plot
            height={230}
            x={{ min: 0, max: WINDOW, label: "時間 (ms)" }}
            y={{ min: -7.5, max: 7.5, label: "電圧 (V)", ticks: [-5, -2.5, 0, 2.5, 5] }}
            series={[
              { points: input, label: "入力 Vin", color: trace.second, dashed: true },
              { points: output, label: "出力 Vout", color: trace.voltage },
              ...(clipping ? [{ points: wanted, label: "本来あるべき出力", color: trace.voltage, dashed: true, width: 1.25 }] : []),
              {
                points: [
                  [0, RAIL],
                  [WINDOW, RAIL],
                ],
                label: "電源レール ±5 V",
                color: trace.ref,
                dashed: true,
                width: 1.25,
              },
              {
                points: [
                  [0, -RAIL],
                  [WINDOW, -RAIL],
                ],
                color: trace.ref,
                dashed: true,
                width: 1.25,
              },
            ]}
          />
        </div>
      </LabStage>
      <LabControls>
        <ControlField label="回路">
          <Segmented
            aria-label="回路の種類"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "inv", label: "反転" },
              { value: "non", label: "非反転" },
              { value: "fol", label: "フォロワ" },
            ]}
          />
        </ControlField>
        <SliderField label="入力振幅（ピーク）" value={amp} onChange={setAmp} min={0.1} max={3} step={0.1} unit="V" color={trace.second} />
        <SliderField label="帰還抵抗 Rf" value={rf} onChange={setRf} min={1e3} max={1e6} log snap="E12" unit="Ω" disabled={mode === "fol"} />
        <SliderField label="入力抵抗 Rin" value={rin} onChange={setRin} min={1e3} max={100e3} log snap="E12" unit="Ω" disabled={mode === "fol"} />
      </LabControls>
      <LabReadouts>
        <Readout label="電圧ゲイン" value={`${sig(gain)} 倍`} sub={`${fixed(dbV(Math.abs(gain)), 1)} dB${gain < 0 ? "、反転" : ""}`} />
        <Readout label="出力のピーク" value={formatSI(peak, "V")} color={trace.voltage} sub={clipping ? `本来は ${formatSI(ideal, "V")}` : undefined} />
        <Readout label="入力インピーダンス" value={mode === "inv" ? rinText : "非常に高い"} sub={mode === "inv" ? "信号源が Rin を駆動する" : "信号が非反転入力に直接入る"} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}
