import * as React from "react"
import { Capacitor, Ground, Junction, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Led, Plot, Port, Readout, Resistor, Schematic, SliderField, SwitchField, Tex, Wire, fixed, formatSI, prefersReducedMotion, trace, useTime } from "@/lab"

/** High level of the PWM pin. */
const VH = 5
/** The LED branch: 330 Ω in series, about 2 V across a red LED. */
const I_LED = (VH - 2) / 330
/** The filter: 10 kΩ and 1 μF, a 10 ms time constant (cut-off about 16 Hz). */
const TAU_RC = 10e3 * 1e-6
/** Below this the eye sees the LED switching rather than dimming. */
const FLICKER_HZ = 50

const INITIAL = { duty: 30, f: 1000, rc: false }

/** The time window, like a scope's timebase: the next 1-2-5 value that fits at least four periods. */
function timebase(period: number) {
  const want = period * 4
  const decade = 10 ** Math.floor(Math.log10(want))
  const m = want / decade
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * decade
}

/**
 * The LED on the schematic. Fast PWM shows as steady, dimmed light; below the
 * flicker threshold it really blinks, in step with a clock that only this
 * small component re-renders on.
 */
function PwmLed({ duty, f }: { duty: number; f: number }) {
  const blink = f < FLICKER_HZ && duty > 0 && duty < 1 && !prefersReducedMotion()
  const t = useTime(blink)
  const brightness = blink ? ((t * f) % 1 < duty ? 1 : 0) : duty
  return <Led x={180} y={40} color="red" brightness={brightness} label="LED" labelSide="bottom" />
}

/**
 * PWM on a scope: duty cycle sets the average, frequency sets how fast it
 * repeats. An LED shows the average as brightness; an optional RC low-pass
 * turns it into a real (rippling) analog voltage.
 */
export function PwmLab() {
  const [dutyPct, setDutyPct] = React.useState(INITIAL.duty)
  const [f, setF] = React.useState(INITIAL.f)
  const [rc, setRc] = React.useState(INITIAL.rc)

  const duty = dutyPct / 100
  const period = 1 / f
  const tOn = duty * period
  const vAvg = duty * VH
  const span = timebase(period)

  // steady state of the RC filter: it climbs towards VH while the pin is high and decays towards 0 while it is low
  const a = tOn / TAU_RC
  const b = (period - tOn) / TAU_RC
  const vMax = duty <= 0 ? 0 : duty >= 1 ? VH : (VH * Math.expm1(-a)) / Math.expm1(-(a + b))
  const vMin = vMax * Math.exp(-b)
  const ripple = vMax - vMin

  const waves = React.useMemo(() => {
    const cycles = Math.ceil(span / period - 1e-9)
    const square: [number, number][] = []
    const filtered: [number, number][] = []
    if (duty <= 0 || duty >= 1) {
      square.push([0, vAvg], [span, vAvg])
      filtered.push([0, vAvg], [span, vAvg])
      return { square, filtered }
    }
    const STEPS = 16
    for (let k = 0; k < cycles; k++) {
      const t0 = k * period
      square.push([t0, VH], [t0 + tOn, 0])
      for (let i = 0; i < STEPS; i++) {
        const dt = (tOn * i) / STEPS
        filtered.push([t0 + dt, VH + (vMin - VH) * Math.exp(-dt / TAU_RC)])
      }
      for (let i = 0; i < STEPS; i++) {
        const dt = ((period - tOn) * i) / STEPS
        filtered.push([t0 + tOn + dt, vMax * Math.exp(-dt / TAU_RC)])
      }
    }
    square.push([cycles * period, VH])
    filtered.push([cycles * period, vMin])
    return { square, filtered }
  }, [span, period, duty, tOn, vAvg, vMin, vMax])

  const flicker = f < FLICKER_HZ && duty > 0 && duty < 1
  const iLed = duty * I_LED

  return (
    <Lab
      title="PWM オシロスコープ"
      hint="デューティ比を動かして、平均電圧と LED の明るさを見ます。周波数を数十ヘルツ以下に下げると、LED は実際に点滅します。さらに RC フィルタをオンにして、矩形波がリップルつきの直流にならされる様子を見ましょう。"
      onReset={() => {
        setDutyPct(INITIAL.duty)
        setF(INITIAL.f)
        setRc(INITIAL.rc)
      }}
    >
      <LabStage>
        <div className="grid items-center gap-x-6 gap-y-4 @xl:grid-cols-[auto_minmax(0,1fr)]">
          {/*
            PWM pin (20, 40) → 330 Ω (70…130, 40) → LED (150…210, 40) → ground at (236, 56).
            Filter branch from (44, 40): down to 10 kΩ (70…130, 110) → output node (160, 110) → 1 μF down to ground at (160, 170).
          */}
          <Schematic width={260} height={192} label="マイコンの PWM ピンが電流制限抵抗を通して LED を点灯させ、別の経路が RC ローパスフィルタを通して平均電圧を出力する図">
            <Label x={12} y={26} anchor="start" muted>
              PWM ピン
            </Label>
            <Wire points={[[20, 40], [70, 40]]} current={iLed} scale={0.01} />
            <Wire points={[[130, 40], [150, 40]]} current={iLed} scale={0.01} />
            <Wire points={[[210, 40], [236, 40], [236, 56]]} current={iLed} scale={0.01} />
            <Resistor x={100} y={40} value="330 Ω" />
            <PwmLed duty={duty} f={f} />
            <Ground x={236} y={56} />
            <g opacity={rc ? 1 : 0.3}>
              <Wire points={[[44, 40], [44, 110], [70, 110]]} />
              <Wire points={[[130, 110], [200, 110]]} />
              <Junction x={44} y={40} />
              <Junction x={160} y={110} />
              <Resistor x={100} y={110} value="10 kΩ" />
              <Capacitor x={160} y={140} rot={90} value="1 μF" />
              <Ground x={160} y={170} />
              <Port x={200} y={110} label="出力" color={rc ? trace.second : undefined} />
            </g>
            <Port x={20} y={40} color={trace.voltage} />
          </Schematic>
          <Plot
            height={240}
            x={{ min: 0, max: span, label: "時間（自動レンジ）", format: (v) => formatSI(v, "s") }}
            y={{ min: 0, max: 5.5, label: "電圧 (V)", ticks: [0, 1, 2, 3, 4, 5] }}
            series={[
              { points: waves.square, label: "PWM ピン", color: trace.voltage, step: true },
              {
                points: [
                  [0, vAvg],
                  [span, vAvg],
                ],
                label: "平均電圧",
                color: trace.good,
                dashed: true,
              },
              ...(rc ? [{ points: waves.filtered, label: "RC フィルタ後", color: trace.second }] : []),
            ]}
            ariaLabel="PWM の矩形波、その平均電圧、RC フィルタを通したあとの電圧"
          />
        </div>
      </LabStage>
      <LabControls columns={3}>
        <SliderField label="デューティ比" value={dutyPct} onChange={setDutyPct} min={0} max={100} step={1} unit="%" color={trace.voltage} />
        <SliderField label="PWM 周波数" value={f} onChange={setF} min={1} max={50000} log unit="Hz" />
        <SwitchField label="RC ローパスフィルタを付ける" checked={rc} onChange={setRc} hint="10 kΩ + 1 μF、時定数 10 ms" />
      </LabControls>
      <LabReadouts>
        <Readout label="平均電圧" value={`${fixed(vAvg, 2)} V`} sub={<Tex>{String.raw`${dutyPct}\% \times ${VH}\,\mathrm{V}`}</Tex>} color={trace.good} />
        <Readout label="周期" value={formatSI(period, "s")} />
        <Readout label="High の時間" value={formatSI(tOn, "s")} color={trace.voltage} />
        {rc && <Readout label="フィルタ後のリップル" value={formatSI(ripple, "V")} sub="ピーク間電圧" color={trace.second} />}
      </LabReadouts>
      <LabNote tone={flicker || (rc && ripple > 0.5) ? "warn" : rc && duty > 0 && duty < 1 ? "good" : "neutral"}>
        {flicker
          ? `${formatSI(f, "Hz")} は遅すぎます。毎回 ${formatSI(tOn, "s")} 点灯して ${formatSI(period - tOn, "s")} 消灯するので、LED の点滅が目に見えます。調光には少なくとも数百ヘルツが必要です。`
          : duty <= 0
            ? "デューティ比 0%：ピンは常に Low で、LED は点灯せず、平均電圧は 0 V です。"
            : duty >= 1
              ? `デューティ比 100%：ピンは常に High で、${VH} V に直接つないだのと同じです。`
              : rc
                ? ripple > 0.5
                  ? `フィルタの時定数は 10 ms で、PWM の周期は ${formatSI(period, "s")} あります。コンデンサが矩形波をならしきれず、リップルが ${formatSI(ripple, "V")} 残ります。周波数を上げてみましょう。`
                  : `フィルタ後は ${fixed(vAvg, 2)} V 付近で安定し、リップルは ${formatSI(ripple, "V")} だけになります。周波数が高いほどリップルは小さくなります。PWM に RC を加えれば、簡易的な DAC になります。`
                : `1 周期ごとに ${formatSI(tOn, "s")} 点灯、${formatSI(period - tOn, "s")} 消灯し、切り替えが十分速いので、目には ${dutyPct}% の平均の明るさとして見えます。`}
      </LabNote>
    </Lab>
  )
}
