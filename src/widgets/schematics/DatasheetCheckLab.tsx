import * as React from "react"
import { CircleCheck, CircleX, TriangleAlert } from "lucide-react"
import { cn } from "@/lib/utils"
import { ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Tex, fixed, formatSI, trace } from "@/lab"

/*
 * A made-up LDO for teaching, "OW1117-3.3". Its numbers are modelled on the
 * AMS1117 class of parts, but it is not a real product.
 */
const SPEC = {
  absVinMax: 15,
  absTjMax: 150,
  recVinMin: 4.75,
  recVinMax: 12,
  recIoutMax: 0.8,
  recTjMax: 125,
  vout: 3.3,
  /** Dropout at 100 mA and 800 mA: typical / maximum. Linear in between, flat outside. */
  dropout: { lowI: 0.1, highI: 0.8, typ: [1.0, 1.1], max: [1.15, 1.3] },
  iqTyp: 0.005,
  iqMax: 0.01,
  ilimMin: 0.9,
  ilimTyp: 1.2,
  thetaJA: 90,
}

type Basis = "max" | "typ"
type Status = "pass" | "warn" | "fail"

function dropoutAt(i: number, basis: Basis) {
  const { lowI, highI, typ, max } = SPEC.dropout
  const [a, b] = basis === "max" ? max : typ
  const t = Math.min(1, Math.max(0, (i - lowI) / (highI - lowI)))
  return a + (b - a) * t
}

function evaluate(vin: number, iout: number, ta: number, basis: Basis) {
  const vdo = dropoutAt(iout, basis)
  const iq = basis === "max" ? SPEC.iqMax : SPEC.iqTyp
  const headroom = vin - SPEC.vout - vdo
  const vout = Math.max(0, Math.min(SPEC.vout, vin - vdo))
  const p = Math.max(0, vin - vout) * iout + vin * iq
  const tj = ta + p * SPEC.thetaJA
  return { vdo, iq, headroom, vout, p, tj }
}

const ROW = "border-t first:border-t-0"

/** Three design conditions against a teaching datasheet: absolute maximum, recommended range, dropout, current and junction temperature. */
export function DatasheetCheckLab() {
  const [vin, setVin] = React.useState(5)
  const [iout, setIout] = React.useState(0.5)
  const [ta, setTa] = React.useState(40)
  const [basis, setBasis] = React.useState<Basis>("max")

  const r = evaluate(vin, iout, ta, basis)
  const worst = evaluate(vin, iout, ta, "max")

  const checks: { title: string; status: Status; detail: React.ReactNode }[] = [
    {
      title: "入力電圧 ≤ 絶対最大定格 15 V",
      status: vin > SPEC.absVinMax ? "fail" : "pass",
      detail: vin > SPEC.absVinMax ? `入力 ${fixed(vin, 1)} V は絶対最大定格 15 V を超えており、チップがその場で壊れるおそれがあります。` : `入力 ${fixed(vin, 1)} V で、絶対最大定格まであと ${fixed(SPEC.absVinMax - vin, 1)} V あります。`,
    },
    {
      title: "入力電圧が推奨範囲 4.75〜12 V 内",
      status: vin < SPEC.recVinMin || vin > SPEC.recVinMax ? "warn" : "pass",
      detail:
        vin > SPEC.recVinMax
          ? "推奨範囲外：チップが必ず壊れるわけではありませんが、データシートは各特性を保証しません。"
          : vin < SPEC.recVinMin
            ? "推奨の下限を下回っています：データシートは、出力が 3.3 V で安定することを保証しません。"
            : "推奨範囲内で、電気的特性表の数値はすべて有効です。",
    },
    {
      title: `ドロップアウト電圧は足りるか（${basis === "max" ? "最大値" : "代表値"}で評価）`,
      status: r.headroom >= 0 ? "pass" : "fail",
      detail:
        r.headroom >= 0
          ? `入力は 3.3 V より ${fixed(vin - SPEC.vout, 2)} V 高く、${basis === "max" ? "最悪" : "代表"}ドロップアウト電圧は ${fixed(r.vdo, 2)} V で、${fixed(r.headroom, 2)} V の余裕があります。`
          : `入力は少なくとも ${fixed(SPEC.vout + r.vdo, 2)} V 必要で、出力は約 ${fixed(r.vout, 2)} V までしか追従できません。`,
    },
    {
      title: "出力電流 ≤ 推奨の 800 mA",
      status: iout >= SPEC.ilimMin ? "fail" : iout > SPEC.recIoutMax ? "warn" : "pass",
      detail:
        iout >= SPEC.ilimMin
          ? `${formatSI(iout, "A")} は電流制限の最小値 0.9 A に達しています。チップによっては電流制限が働き、出力電圧が下がります。代表値の 1.2 A で設計するのは運任せです。`
          : iout > SPEC.recIoutMax
            ? `${formatSI(iout, "A")} は推奨範囲を超えていますが、電流制限の最小値 0.9 A にはまだ達していません。`
            : `${formatSI(iout, "A")} で、推奨範囲内です。`,
    },
    {
      title: "接合部温度 ≤ 推奨の 125 °C",
      status: r.tj > SPEC.absTjMax ? "fail" : r.tj > SPEC.recTjMax ? "warn" : "pass",
      detail: (
        <>
          <Tex>{String.raw`T_J = ${fixed(ta, 0)}\,{}^{\circ}\mathrm{C} + ${fixed(r.p, 2)}\,\mathrm{W} \times 90\,{}^{\circ}\mathrm{C/W} \approx ${fixed(r.tj, 0)}\,{}^{\circ}\mathrm{C}`}</Tex>。
          {r.tj > SPEC.absTjMax ? "絶対最大定格の 150 °C を超えています：過熱保護が働くか、最悪の場合は壊れます。" : r.tj > SPEC.recTjMax ? "推奨範囲を超えていて、寿命が縮み、限界に近づいています。" : `余裕は ${fixed(SPEC.recTjMax - r.tj, 0)} °C です。`}
        </>
      ),
    },
  ]

  const fails = checks.filter((c) => c.status === "fail").length
  const warns = checks.filter((c) => c.status === "warn").length
  const hidden = basis === "typ" && (worst.headroom < 0 || worst.tj > SPEC.recTjMax) && r.headroom >= 0 && r.tj <= SPEC.recTjMax
  const tone = fails ? "bad" : warns || hidden ? "warn" : "good"
  const note = hidden
    ? "代表値で計算すると、ドロップアウト電圧も接合部温度も足りているように見えます。しかし代表値は保証されません。「最大値」に切り替えると、同じ条件では足りなくなります。設計は最悪の場合で行います。"
    : fails
      ? `${fails} 項目が不合格${warns ? `、${warns} 項目が要注意` : ""}です。この設計は使えません。入力電圧を下げる、電流を減らす、またはもっと適したレギュレータに替えてください。`
      : warns
        ? `致命的な問題はありませんが、${warns} 項目が推奨範囲を超えています。データシートは推奨範囲内でしか性能を保証しないので、量産前に余裕を持たせます。`
        : basis === "max"
          ? `最悪の場合で計算しても、すべて合格です${r.tj > SPEC.recTjMax - 10 ? `。ただし接合部温度の余裕は ${fixed(SPEC.recTjMax - r.tj, 0)} °C しかなく、夏場の筐体内ではもっと熱くなります` : ""}。`
          : "代表値で計算すると、すべて合格です。「最大値」に切り替えて、もう一度確認するのがおすすめです。"

  return (
    <Lab
      title="データシートと突き合わせて設計を確認する"
      hint="設計条件を動かすと、下の 5 項目のチェックがリアルタイムで更新されます。さらに「どの値で設計するか」を代表値に切り替えて、比べてみましょう。"
      onReset={() => {
        setVin(5)
        setIout(0.5)
        setTa(40)
        setBasis("max")
      }}
    >
      <LabStage>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="text-body font-semibold">OW1117-3.3 低ドロップアウトリニアレギュレータ</p>
          <p className="text-caption text-muted-foreground">教材用の架空の部品で、特性は AMS1117 のようなチップを参考にしています</p>
        </div>
        <div className="grid gap-4 text-small @xl:grid-cols-2">
          <SpecTable
            title="絶対最大定格（超えると壊れるおそれ）"
            head={["パラメータ", "最小", "最大"]}
            rows={[
              ["入力電圧 VIN", "", "15 V"],
              ["接合部温度 TJ", "", "150 °C"],
              ["保存温度", "−65 °C", "150 °C"],
            ]}
            cols="minmax(0,1fr) auto auto"
          />
          <SpecTable
            title="推奨動作条件"
            head={["パラメータ", "最小", "最大"]}
            rows={[
              ["入力電圧 VIN", "4.75 V", "12 V"],
              ["出力電流 IOUT", "0", "800 mA"],
              ["接合部温度 TJ", "−40 °C", "125 °C"],
            ]}
            cols="minmax(0,1fr) auto auto"
          />
          <SpecTable
            title="電気的特性（TJ = 25 °C）"
            head={["パラメータ（条件）", "最小", "代表", "最大"]}
            rows={[
              ["出力電圧（10 mA）", "3.267 V", "3.300 V", "3.333 V"],
              ["ドロップアウト電圧（100 mA）", "", "1.00 V", "1.15 V"],
              ["ドロップアウト電圧（800 mA）", "", "1.10 V", "1.30 V"],
              ["静止電流", "", "5 mA", "10 mA"],
              ["電流制限", "0.9 A", "1.2 A", ""],
            ]}
            cols="minmax(0,1fr) auto auto auto"
          />
          <SpecTable title="熱特性" head={["パラメータ（条件）", "代表"]} rows={[["熱抵抗 θJA（SOT-223、標準テスト基板）", "90 °C/W"]]} cols="minmax(0,1fr) auto" />
        </div>
      </LabStage>
      <LabControls>
        <SliderField label="入力電圧 VIN" value={vin} onChange={setVin} min={3} max={18} step={0.1} unit="V" color={trace.voltage} />
        <SliderField label="負荷電流 IOUT" value={iout} onChange={setIout} min={0} max={1.2} step={0.01} unit="A" color={trace.current} />
        <SliderField label="周囲温度 TA" value={ta} onChange={setTa} min={-40} max={85} step={1} format={(v) => `${fixed(v, 0)} °C`} />
        <ControlField label="どの値で設計するか">
          <Segmented<Basis>
            aria-label="どの値で設計するか"
            size="sm"
            value={basis}
            onValueChange={setBasis}
            options={[
              { value: "max", label: "最大値（最悪の場合）" },
              { value: "typ", label: "代表値" },
            ]}
          />
        </ControlField>
      </LabControls>
      <ul aria-live="polite" className="px-4 py-1">
        {checks.map((c) => (
          <li key={c.title} className={cn("flex gap-2.5 py-2", ROW)}>
            <StatusIcon status={c.status} />
            <div className="min-w-0 text-small">
              <p className="font-medium">
                {c.title}
                <span className={cn("ml-2 text-caption font-medium", STATUS[c.status].text)}>{STATUS[c.status].label}</span>
              </p>
              <p className="text-muted-foreground">{c.detail}</p>
            </div>
          </li>
        ))}
      </ul>
      <LabReadouts>
        <Readout label="レギュレータの発熱 P" value={formatSI(r.p, "W")} color={trace.power} sub={<Tex>{String.raw`(V_{\mathrm{IN}} - V_{\mathrm{OUT}}) \times I_{\mathrm{OUT}} + V_{\mathrm{IN}} \times I_Q`}</Tex>} />
        <Readout label="接合部温度 TJ" value={`${fixed(r.tj, 0)} °C`} color={trace.power} />
        <Readout label="ドロップアウト電圧の余裕" value={`${fixed(r.headroom, 2)} V`} sub={`ドロップアウト電圧は ${fixed(r.vdo, 2)} V で計算`} />
      </LabReadouts>
      <LabNote tone={tone}>{note}</LabNote>
    </Lab>
  )
}

const STATUS: Record<Status, { label: string; text: string }> = {
  pass: { label: "合格", text: "text-success" },
  warn: { label: "要注意", text: "text-warning" },
  fail: { label: "不合格", text: "text-destructive" },
}

function StatusIcon({ status }: { status: Status }) {
  const cls = cn("mt-0.5 size-4 shrink-0", STATUS[status].text)
  if (status === "pass") return <CircleCheck aria-hidden className={cls} />
  if (status === "warn") return <TriangleAlert aria-hidden className={cls} />
  return <CircleX aria-hidden className={cls} />
}

/** One block of the datasheet: a title and a small table whose first column wraps. */
function SpecTable({ title, head, rows, cols }: { title: string; head: string[]; rows: string[][]; cols: string }) {
  return (
    <section className="min-w-0">
      <p className="mb-1 text-caption font-medium text-muted-foreground">{title}</p>
      <div className="grid gap-x-3 rounded-md border bg-background px-2.5 py-1" style={{ gridTemplateColumns: cols }}>
        {head.map((h, i) => (
          <span key={`h${i}`} className={cn("py-1 text-caption text-faint-foreground", i > 0 && "text-right")}>
            {h}
          </span>
        ))}
        {rows.flatMap((row, ri) =>
          row.map((cell, ci) => (
            <span key={`${ri}-${ci}`} className={cn("tabular border-t py-1", ci > 0 && "text-right whitespace-nowrap")}>
              {cell}
            </span>
          )),
        )}
      </div>
    </section>
  )
}
