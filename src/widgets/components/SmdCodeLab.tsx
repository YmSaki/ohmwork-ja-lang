import * as React from "react"
import { Button, ControlField, Input, Lab, LabControls, LabNote, LabReadouts, LabStage, Label, Readout, Schematic, Tex, formatSI, tex } from "@/lab"

/* A chip resistor seen from above: black body, white print, tinned end caps. Real-part colours, so they are data. */
const CHIP = {
  body: "#232323", // design-allow: チップ抵抗の本体の実物の色
  mark: "#f2f2f2", // design-allow: チップ抵抗の表示の実物の色
  cap: "#c4c7ca", // design-allow: チップ抵抗の電極部の実物の色
}

const PRESETS = ["103", "472", "100", "4R7", "1002", "000"]

type Parsed = { ok: true; value: number; style: string; tolerance: string; explain: React.ReactNode; caution?: boolean } | { ok: false; explain: string }

/** Decode a chip-resistor marking: three or four digits, or an R standing in for the decimal point. Never returns NaN. */
function parseSmd(raw: string): Parsed {
  const s = raw.trim().toUpperCase()
  const jumper: Parsed = { ok: true, value: 0, style: "0 Ω ジャンパ", tolerance: "—", explain: "有効数字が 0 です。これは 0 Ω の抵抗で、ジャンパ線として配線をまたいだり、オプション用に確保したりするために使います。" }
  if (/^0{1,4}$/.test(s)) return jumper

  const withR = /^(\d*)R(\d*)$/.exec(s)
  if (withR && (s.length === 3 || s.length === 4)) {
    const value = Number(`${withR[1] || "0"}.${withR[2] || "0"}`)
    if (value === 0) return jumper
    return {
      ok: true,
      value,
      style: "R が小数点",
      tolerance: s.length === 3 ? "通常 ±5%" : "通常 ±1%",
      explain: `R は小数点の位置を表します：${s} は ${withR[1] || "0"}.${withR[2] || "0"} Ω と読みます。小数を含む小さな抵抗値は「ゼロをいくつ付けるか」で表せないので、この書き方をします。`,
    }
  }

  if (/^\d{3,4}$/.test(s)) {
    const nSig = s.length - 1
    const sig = Number(s.slice(0, nSig))
    const zeros = Number(s[nSig])
    if (sig === 0) return jumper
    const value = sig * 10 ** zeros
    const head = `最初の ${nSig} 桁 ${s.slice(0, nSig)} が有効数字で、最後の桁 ${zeros} は `
    return {
      ok: true,
      value,
      style: nSig === 2 ? "3 桁の数字" : "4 桁の数字",
      tolerance: nSig === 2 ? "通常 ±5%" : "通常 ±1%",
      caution: zeros === 0,
      explain:
        zeros === 0
          ? `${head}後ろにゼロを付けないという意味です。${s} は ${formatSI(value, "Ω")} であって、${s} Ω ではありません。いちばん読み間違えやすいパターンです。`
          : (
              <>
                {head}後ろにゼロを {zeros} 個付けるという意味です：<Tex>{String.raw`${sig} \times 10^{${zeros}}\,\Omega = ${tex.si(value, "Ω")}`}</Tex>。
              </>
            ),
    }
  }

  return { ok: false, explain: "この表示は読み取れません。ここでは 3 桁または 4 桁の数字と、R を小数点にした書き方（103、1002、4R7 など）に対応しています。" }
}

/** Type a chip-resistor marking (103, 4R7, 1002 …) and see the value it stands for. */
export function SmdCodeLab() {
  const [text, setText] = React.useState("103")
  const parsed = parseSmd(text)
  const shown = text.trim().toUpperCase().slice(0, 4) || "?"
  return (
    <Lab title="チップ抵抗の表示リーダー" hint="抵抗に印字された 3 桁または 4 桁のコードを入力するか、下の例をクリックしてください。" onReset={() => setText("103")}>
      <LabStage>
        <Schematic width={300} height={112} label={`${shown} と印字されたチップ抵抗`}>
          <rect x={78} y={24} width={144} height={60} rx={3} fill={CHIP.cap} />
          <rect x={102} y={24} width={96} height={60} fill={CHIP.body} />
          <Label x={150} y={64} size={28} weight={600} color={CHIP.mark}>
            {shown}
          </Label>
          <Label x={150} y={104} muted>
            0603 サイズの実物は 1.6 mm × 0.8 mm しかありません
          </Label>
        </Schematic>
      </LabStage>
      <LabControls>
        <ControlField label="表示">
          <Input className="w-28" value={text} maxLength={4} onChange={(e) => setText(e.target.value.slice(0, 4))} aria-label="チップ抵抗の表示" spellCheck={false} autoComplete="off" />
        </ControlField>
        <ControlField label="次の例を試す">
          {PRESETS.map((code) => (
            <Button key={code} size="sm" className="tabular" aria-label={`${code} を入力`} onClick={() => setText(code)}>
              {code}
            </Button>
          ))}
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="抵抗値" value={parsed.ok ? formatSI(parsed.value, "Ω") : "—"} />
        <Readout label="表記法" value={parsed.ok ? parsed.style : "—"} />
        <Readout label="許容差" value={parsed.ok ? parsed.tolerance : "—"} />
      </LabReadouts>
      <LabNote tone={!parsed.ok || parsed.caution ? "warn" : "neutral"}>{parsed.explain}</LabNote>
    </Lab>
  )
}
