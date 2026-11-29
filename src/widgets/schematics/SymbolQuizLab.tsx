import * as React from "react"
import { Check, X as Cross } from "lucide-react"
import { cn } from "@/lib/utils"
import { Battery, Bjt, Button, Capacitor, Crystal, Diode, Fuse, Gate, Ground, Inductor, Lab, LabNote, LabStage, Led, Mosfet, OpAmp, Resistor, Schematic, Switch, Wire } from "@/lab"
import { shuffled } from "./kit"

/*
 * Canvas 200 × 100, every symbol centred on (100, 50). Transistors sit at x − 6 so the
 * body (gate / base lead to the right-hand leads) looks centred; the op-amp at x − 2.
 * No designators or values are drawn: they would give the answer away.
 */
const X = 100
const Y = 50

interface Question {
  /** The right name. */
  name: string
  /** Three wrong names that look plausible next to this symbol. */
  wrong: [string, string, string]
  why: string
  draw: React.ReactNode
}

const DIODES = ["ふつうのダイオード", "ツェナーダイオード", "ショットキーダイオード", "発光ダイオード"]
const TRANSISTORS = ["NPN トランジスタ", "PNP トランジスタ", "N チャネル MOSFET", "P チャネル MOSFET"]
const others = (all: string[], right: string) => all.filter((n) => n !== right) as [string, string, string]

const QUESTIONS: Question[] = [
  { name: "抵抗", wrong: ["インダクタ", "ヒューズ", "水晶振動子"], why: "ギザギザ線は ANSI（米国式）の抵抗の描き方です。参照記号は R。", draw: <Resistor x={X} y={Y} /> },
  { name: "抵抗", wrong: ["ヒューズ", "コンデンサ", "水晶振動子"], why: "JIS（現行）と IEC は、抵抗を白抜きの長方形で描きます。参照記号は R。ヒューズは、長方形の中を 1 本の線が貫いています。", draw: <Resistor x={X} y={Y} variant="iec" /> },
  { name: "電解コンデンサ", wrong: ["極性なしコンデンサ", "電池", "水晶振動子"], why: "同じ長さの 2 枚の極板に「+」記号：極性のある電解コンデンサで、参照記号は C。電池は 2 枚の板の長さが違います。", draw: <Capacitor x={X} y={Y} polarized /> },
  { name: "コンデンサ", wrong: ["電池", "水晶振動子", "スイッチ"], why: "平行な 2 枚の極板で「+」記号なし：極性のないコンデンサで、参照記号は C。", draw: <Capacitor x={X} y={Y} /> },
  { name: "インダクタ", wrong: ["抵抗", "ヒューズ", "水晶振動子"], why: "半円が並んでいるのはコイル：インダクタで、参照記号は L。", draw: <Inductor x={X} y={Y} /> },
  { name: "ふつうのダイオード", wrong: others(DIODES, "ふつうのダイオード"), why: "三角形と 1 本の縦線で、折れ曲がりも矢印もない：ふつうのダイオードで、参照記号は D。縦線の側がカソードです。", draw: <Diode x={X} y={Y} /> },
  { name: "ツェナーダイオード", wrong: others(DIODES, "ツェナーダイオード"), why: "縦線の両端が折れ曲がっている：ツェナーダイオード（定電圧ダイオード）で、逆向きにつないで使います。", draw: <Diode x={X} y={Y} variant="zener" /> },
  { name: "ショットキーダイオード", wrong: others(DIODES, "ショットキーダイオード"), why: "縦線の両端が S 字に曲がっている：ショットキーダイオードで、電圧降下が小さく、速く動作します。", draw: <Diode x={X} y={Y} variant="schottky" /> },
  { name: "発光ダイオード", wrong: others(DIODES, "発光ダイオード"), why: "外向きの 2 本の矢印は発光を表す：LED で、参照記号は D または LED。", draw: <Led x={X} y={Y + 4} /> },
  { name: "NPN トランジスタ", wrong: others(TRANSISTORS, "NPN トランジスタ"), why: "ベースは太い縦線で、エミッタの矢印が外向き：NPN トランジスタで、参照記号は Q。", draw: <Bjt x={X - 6} y={Y} /> },
  { name: "PNP トランジスタ", wrong: others(TRANSISTORS, "PNP トランジスタ"), why: "矢印が内向きでベースを指す：PNP トランジスタ。", draw: <Bjt x={X - 6} y={Y} type="pnp" /> },
  { name: "N チャネル MOSFET", wrong: others(TRANSISTORS, "N チャネル MOSFET"), why: "ゲートとチャネルの間にすき間があり（絶縁ゲート）、矢印がチャネルを指す：N チャネル MOSFET で、参照記号は Q。", draw: <Mosfet x={X - 6} y={Y} /> },
  { name: "P チャネル MOSFET", wrong: others(TRANSISTORS, "P チャネル MOSFET"), why: "絶縁ゲートで、矢印がチャネルから離れる向き：P チャネル MOSFET。", draw: <Mosfet x={X - 6} y={Y} type="p" /> },
  { name: "水晶振動子", wrong: ["コンデンサ", "ヒューズ", "電池"], why: "2 枚の極板の間に水晶片が挟まれている：水晶振動子で、参照記号は Y。", draw: <Crystal x={X} y={Y} /> },
  { name: "ヒューズ", wrong: ["抵抗", "水晶振動子", "インダクタ"], why: "長方形の中を 1 本の線が貫いている：ヒューズで、参照記号は F。", draw: <Fuse x={X} y={Y} /> },
  { name: "電池", wrong: ["電解コンデンサ", "コンデンサ", "水晶振動子"], why: "長い板と短い板の 2 枚で、長いほうがプラス：電池で、参照記号は BT。", draw: <Battery x={X} y={Y} /> },
  { name: "スイッチ", wrong: ["ヒューズ", "ダイオード", "コンデンサ"], why: "持ち上がったレバー：スイッチで、参照記号は SW。押し下げると両端がつながります。", draw: <Switch x={X} y={Y + 4} /> },
  { name: "オペアンプ", wrong: ["AND ゲート", "NOT ゲート", "ダイオード"], why: "三角形の左側に 2 つの入力があり、− と + が付いている：オペアンプで、参照記号は U。NOT ゲートは出力側に小さな丸があり、入力も 1 つだけです。", draw: <OpAmp x={X - 2} y={Y} /> },
  { name: "NOT ゲート", wrong: ["オペアンプ", "ダイオード", "AND ゲート"], why: "三角形に出力側の小さな丸：NOT ゲートで、出力は入力と逆になります。チップ全体の参照記号は U。", draw: <Gate x={X} y={Y} type="not" /> },
  {
    name: "グランド",
    wrong: ["電源", "アンテナ", "テストポイント"],
    why: "長いものから短いものへ並んだ数本の横線：グランド（GND）で、0 V の基準点です。これが描かれている場所は、すべてつながっています。",
    draw: (
      <>
        <Wire points={[[X, Y - 26], [X, Y - 6]]} />
        <Ground x={X} y={Y - 6} />
      </>
    ),
  },
]

/** Seed of the first round; each "もう一回" moves to the next seed, so every round has its own fixed order. */
const SEED = 2024

/** A symbol-naming game: one symbol, four names, a one-line explanation and a running score. */
export function SymbolQuizLab() {
  const [round, setRound] = React.useState(0)
  const [pos, setPos] = React.useState(0)
  const [picked, setPicked] = React.useState<string | null>(null)
  const [score, setScore] = React.useState(0)

  const order = React.useMemo(() => shuffled(QUESTIONS, SEED + round), [round])
  const q = order[Math.min(pos, order.length - 1)]
  const options = React.useMemo(() => shuffled([q.name, ...q.wrong], SEED * 31 + round * 101 + pos), [q, round, pos])
  const answered = picked != null
  const right = picked === q.name
  const last = pos === order.length - 1

  const pick = (name: string) => {
    if (answered) return
    setPicked(name)
    if (name === q.name) setScore((s) => s + 1)
  }
  const next = () => {
    if (!answered) return
    if (last) {
      setRound((r) => r + 1)
      setPos(0)
      setScore(0)
    } else {
      setPos((p) => p + 1)
    }
    setPicked(null)
  }
  const reset = () => {
    setRound(0)
    setPos(0)
    setPicked(null)
    setScore(0)
  }

  const done = pos + (answered ? 1 : 0)
  return (
    <Lab title="記号を見分ける" hint="図を見て名前を選びます。答えたあと、図からどう見分けるかが表示されるので、「次の問題」を押します。" onReset={reset}>
      <LabStage>
        <p className="mb-2 text-center text-small text-muted-foreground">
          <span className="tabular">{order.length}</span> 問中 <span className="tabular">{pos + 1}</span> 問目：これは何の記号？
        </p>
        <Schematic width={200} height={100} label="見分ける回路記号">
          {q.draw}
        </Schematic>
      </LabStage>
      <div className="grid gap-2 px-4 py-3 @md:grid-cols-2" role="group" aria-label="選択肢">
        {options.map((name) => {
          const isRight = answered && name === q.name
          const isWrong = answered && name === picked && !right
          return (
            <Button
              key={name}
              disabled={answered && !isRight && !isWrong}
              onClick={() => pick(name)}
              aria-pressed={name === picked}
              className={cn("justify-start", isRight && "border-success bg-success-subtle hover:bg-success-subtle", isWrong && "border-destructive bg-destructive-subtle hover:bg-destructive-subtle")}
            >
              {isRight ? <Check aria-hidden className="text-success" /> : isWrong ? <Cross aria-hidden className="text-destructive" /> : null}
              {name}
            </Button>
          )
        })}
      </div>
      <LabNote tone={!answered ? "neutral" : right ? "good" : "bad"}>
        {!answered ? "名前を 1 つ選んでください。" : `${right ? "正解です。" : `不正解です。これは${q.name}です。`}${q.why}`}
      </LabNote>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <p className="text-small text-muted-foreground">
          スコア <span className="tabular font-medium text-foreground">{score}</span> / <span className="tabular">{done}</span>
          {answered && last && `。この回は終了です${score === order.length ? "。全問正解" : ""}`}
        </p>
        <Button size="sm" variant={answered ? "primary" : "secondary"} disabled={!answered} onClick={next}>
          {last ? "もう一回" : "次の問題"}
        </Button>
      </div>
    </Lab>
  )
}
