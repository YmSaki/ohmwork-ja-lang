import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, TAU, Tex, clamp, formatSI, sig, trace } from "@/lab"

const VREF = 3.3
/** The input: a sine centred in the ADC's range, 0.15 V … 3.15 V. */
const OFFSET = 1.65
const AMPLITUDE = 1.5
/** Time on screen, seconds. Fixed, so a faster signal simply shows more cycles. */
const SPAN = 0.01

const INITIAL = { bits: 4, fs: 4000, fin: 300 }

/**
 * Sampling and quantising a sine: the sample rate sets how wide the steps are,
 * the resolution how tall. Push the input past half the sample rate and the
 * samples trace out a slower sine that was never there.
 */
export function AdcLab() {
  const [bits, setBits] = React.useState(INITIAL.bits)
  const [fs, setFs] = React.useState(INITIAL.fs)
  const [fin, setFin] = React.useState(INITIAL.fin)

  const levels = 2 ** bits
  const lsb = VREF / levels
  // always in millivolts, so 12 bits reads 0.806 mV like the lesson's worked example
  const lsbText = `${sig(lsb * 1000, 3)} mV`
  const nyquist = fs / 2
  const perCycle = fs / fin
  const aliasing = fin >= nyquist
  // the samples of a sine at fin are the same as those of a sine at fin − k·fs
  const fAlias = fin - Math.round(fin / fs) * fs

  const model = React.useMemo(() => {
    const vin = (t: number) => OFFSET + AMPLITUDE * Math.sin(TAU * fin * t)
    const quantise = (v: number) => clamp(Math.round(v / lsb), 0, levels - 1) * lsb
    const ms = (t: number) => t * 1000
    const input: [number, number][] = Array.from({ length: 801 }, (_, i) => {
      const t = (SPAN * i) / 800
      return [ms(t), vin(t)]
    })
    const count = Math.floor(SPAN * fs + 1e-9)
    const instants = Array.from({ length: count + 1 }, (_, n) => n / fs)
    // sample and hold: each reading stays until the next sample
    const held: [number, number][] = instants.map((t) => [ms(t), quantise(vin(t))])
    held.push([ms(SPAN), held[held.length - 1][1]])
    const dots = instants.length <= 21 ? instants.map((t) => ({ x: ms(t), y: vin(t), color: trace.second })) : []
    const alias: [number, number][] = Array.from({ length: 201 }, (_, i) => {
      const t = (SPAN * i) / 200
      return [ms(t), OFFSET + AMPLITUDE * Math.sin(TAU * fAlias * t)]
    })
    return { input, held, dots, alias }
  }, [fin, fs, lsb, levels, fAlias])

  // with few bits, draw every level the ADC can report
  const rungs = bits <= 4 ? Array.from({ length: levels - 1 }, (_, k) => ({ y: (k + 1) * lsb, color: "var(--border)" })) : []

  return (
    <Lab
      title="サンプリングと量子化"
      hint="細い線が実際のアナログ入力で、階段が ADC の読み取り値です。ビット数とサンプリングレートを下げ、さらに入力周波数をサンプリングレートの半分より上へ押し上げてみましょう。"
      onReset={() => {
        setBits(INITIAL.bits)
        setFs(INITIAL.fs)
        setFin(INITIAL.fin)
      }}
    >
      <LabStage>
        <Plot
          height={260}
          x={{ min: 0, max: SPAN * 1000, label: "時間 (ms)" }}
          y={{ min: 0, max: VREF, label: "電圧 (V)", ticks: [0, 1, 2, 3] }}
          series={[
            { points: model.input, label: "アナログ入力", color: trace.voltage, width: 1.25 },
            { points: model.held, label: `ADC の読み取り値（${bits} ビット）`, color: trace.second, step: true },
            ...(aliasing ? [{ points: model.alias, label: "サンプル点をつなぐとこう見える（エイリアシング）", color: trace.third, dashed: true }] : []),
          ]}
          markers={model.dots}
          lines={rungs}
          ariaLabel="アナログ入力の正弦波と、ADC がサンプルホールドして量子化した階段波"
        />
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="分解能" value={bits} onChange={(v) => setBits(Math.round(v))} min={2} max={12} step={1} format={(v) => `${v} ビット`} />
        <SliderField label="サンプリングレート" value={fs} onChange={setFs} min={500} max={20000} log unit="Hz" color={trace.second} />
        <SliderField label="入力信号の周波数" value={fin} onChange={setFin} min={100} max={3000} log unit="Hz" color={trace.voltage} />
      </LabControls>
      <LabReadouts>
        <Readout label="段数" value={levels} sub={`2 の ${bits} 乗`} />
        <Readout label="1 段あたり（LSB）" value={lsbText} sub={<Tex>{String.raw`${VREF}\,\mathrm{V} / ${levels}`}</Tex>} />
        <Readout label="ナイキスト周波数" value={formatSI(nyquist, "Hz")} sub="サンプリングレートの半分" />
        <Readout label="1 周期あたりのサンプル数" value={`${sig(perCycle, 3)} 点`} />
      </LabReadouts>
      <LabNote tone={aliasing ? "bad" : perCycle < 5 ? "warn" : "neutral"}>
        {aliasing
          ? Math.abs(fAlias) < 1e-9
            ? `入力 ${formatSI(fin, "Hz")} はサンプリングレートのちょうど整数倍です。毎回、波形の同じ位置でサンプルするので、読み取り値は一直線になり、直流に見えます。これはエイリアシングの最も極端な姿です。`
            : `入力 ${formatSI(fin, "Hz")} はナイキスト周波数 ${formatSI(nyquist, "Hz")} 以上です。サンプル点をつなぐと ${formatSI(Math.abs(fAlias), "Hz")} の信号（破線）に見えます。これがエイリアシングで、サンプルしたあとでは本物と偽物を区別できません。`
          : perCycle < 5
            ? `1 周期あたり ${sig(perCycle, 2)} 点しかサンプルできません。周波数はまだ判別できますが、波形はもう崩れています。実際の設計では、サンプリングレートを信号の最高周波数の 5〜10 倍にするのが普通です。`
            : `1 周期あたり ${sig(perCycle, 3)} 点をサンプルし、1 段は ${lsbText} です。サンプリングレートが階段の幅を、ビット数が階段の高さを決めます。`}
      </LabNote>
    </Lab>
  )
}
