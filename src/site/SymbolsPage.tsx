import type * as React from "react"
import { Link } from "react-router-dom"
import { Page, PageHeader, Section } from "@/components/ui/page"
import { Antenna, Battery, Bjt, Capacitor, Chip, Crystal, Diode, Fuse, Gate, Ground, Inductor, Junction, Lamp, Led, Meter, Mosfet, OpAmp, Port, Potentiometer, Rail, Resistor, Schematic, Source, Switch, Wire } from "@/lab"

interface SymbolItem {
  name: string
  /** Reference designator prefix on real schematics. */
  designator?: string
  note: string
  draw: React.ReactNode
}

// Each picture is 150 × 90 with the part centred at (75, 48).
const X = 75
const Y = 48

const GROUPS: { title: string; lesson?: { to: string; label: string }; items: SymbolItem[] }[] = [
  {
    title: "抵抗・コンデンサ・インダクタ",
    lesson: { to: "/learn/components", label: "基本の部品" },
    items: [
      { name: "抵抗", designator: "R", note: "電流制限、分圧、プルアップに使う。ジグザグ線は ANSI（米国式）の描き方。", draw: <Resistor x={X} y={Y} /> },
      { name: "抵抗（JIS / IEC）", designator: "R", note: "JIS と IEC では長方形で描く。意味はジグザグ線と同じ。", draw: <Resistor x={X} y={Y} variant="iec" /> },
      { name: "可変抵抗", designator: "RV", note: "斜めの矢印は抵抗値を調整できることを表す。", draw: <Resistor x={X} y={Y} variable /> },
      { name: "ポテンショメータ", designator: "RP", note: "足は3本。両端が抵抗全体で、中央の矢印が摺動接点。", draw: <Potentiometer x={X} y={Y + 6} /> },
      { name: "コンデンサ", designator: "C", note: "2枚の平行な電極板。極性なし。", draw: <Capacitor x={X} y={Y} /> },
      { name: "電解コンデンサ", designator: "C", note: "極性あり。「+」側を高電位につなぐ。逆につなぐと壊れる。", draw: <Capacitor x={X} y={Y} polarized /> },
      { name: "インダクタ", designator: "L", note: "コイルが連なった形。", draw: <Inductor x={X} y={Y} /> },
      { name: "コア付きインダクタ", designator: "L", note: "2本の線は鉄心またはフェライトコアを表す。", draw: <Inductor x={X} y={Y} core /> },
      { name: "水晶発振子", designator: "Y", note: "2枚の電極板に挟まれた水晶片。正確なクロック周波数を生み出す。", draw: <Crystal x={X} y={Y} /> },
      { name: "ヒューズ", designator: "F", note: "過大な電流で溶断し、後ろの回路を守る。", draw: <Fuse x={X} y={Y} /> },
    ],
  },
  {
    title: "電源とグランド",
    lesson: { to: "/learn/schematics/reading-schematics", label: "回路図の読み方" },
    items: [
      { name: "電池", designator: "BT", note: "長い線が正極、短く太い線が負極。", draw: <Battery x={X} y={Y} /> },
      { name: "直流電圧源", designator: "V", note: "理想的な電圧源。正負が表記される。", draw: <Source x={X} y={Y} /> },
      { name: "交流電源", designator: "V", note: "円の中に正弦波。", draw: <Source x={X} y={Y} kind="ac" /> },
      { name: "電流源", designator: "I", note: "矢印は電流の向き。", draw: <Source x={X} y={Y} kind="current" /> },
      {
        name: "グランド",
        designator: "GND",
        note: "0 V の基準点。この記号が描かれた場所はすべてつながっている。",
        draw: (
          <>
            <Wire points={[[X, Y - 22], [X, Y - 6]]} />
            <Ground x={X} y={Y - 6} />
          </>
        ),
      },
      {
        name: "電源レール",
        designator: "VCC",
        note: "短い横線に名前を添える。同じ名前の電源記号はすべてつながっている。",
        draw: (
          <>
            <Rail x={X} y={Y + 6} label="3V3" />
            <Wire points={[[X, Y + 6], [X, Y + 24]]} />
          </>
        ),
      },
    ],
  },
  {
    title: "ダイオード",
    lesson: { to: "/learn/semiconductors/diodes", label: "ダイオード" },
    items: [
      { name: "ダイオード", designator: "D", note: "三角形が電流の流れる向きを指す。縦線側がカソード（負極）。", draw: <Diode x={X} y={Y} /> },
      { name: "ツェナーダイオード", designator: "D / ZD", note: "縦線の両端が折れ曲がる。逆方向で動作し、電圧が規定値に保たれる。", draw: <Diode x={X} y={Y} variant="zener" /> },
      { name: "ショットキーダイオード", designator: "D", note: "縦線の両端が S 字に曲がる。順方向電圧が低く、高速。", draw: <Diode x={X} y={Y} variant="schottky" /> },
      { name: "発光ダイオード", designator: "D / LED", note: "外向きの2本の矢印は発光を表す。", draw: <Led x={X} y={Y + 4} brightness={0.9} /> },
      { name: "フォトダイオード", designator: "D", note: "内向きの2本の矢印は光を受けることを表す。", draw: <Diode x={X} y={Y + 4} variant="photo" /> },
    ],
  },
  {
    title: "トランジスタ",
    lesson: { to: "/learn/semiconductors/bjt", label: "バイポーラトランジスタ（BJT）" },
    items: [
      { name: "NPN トランジスタ", designator: "Q", note: "矢印はエミッタ側で外向き。左がベース、上がコレクタ。", draw: <Bjt x={X - 6} y={Y - 3} /> },
      { name: "PNP トランジスタ", designator: "Q", note: "矢印は内向きで、ベースを指す。", draw: <Bjt x={X - 6} y={Y - 3} type="pnp" /> },
      { name: "N チャネル MOSFET", designator: "Q", note: "左がゲート、上がドレイン、下がソース。矢印はチャネルを指す。", draw: <Mosfet x={X - 6} y={Y - 3} /> },
      { name: "P チャネル MOSFET", designator: "Q", note: "矢印はチャネルから離れる向き。", draw: <Mosfet x={X - 6} y={Y - 3} type="p" /> },
    ],
  },
  {
    title: "IC と論理ゲート",
    lesson: { to: "/learn/digital/logic-gates", label: "論理レベルと論理ゲート" },
    items: [
      { name: "オペアンプ", designator: "U", note: "三角形。左に2つの入力（−、+）、右に出力。", draw: <OpAmp x={X - 2} y={Y - 3} /> },
      { name: "IC", designator: "U", note: "その他の IC は四角で描き、ピンの横に名前を書く。", draw: <Chip x={X} y={Y - 3} w={100} h={50} label="U1" left={["VCC", "IN"]} right={["OUT", "GND"]} /> },
      { name: "AND ゲート", designator: "AND", note: "入力がすべて 1 のときだけ、出力が 1 になる。", draw: <Gate x={X} y={Y - 4} type="and" /> },
      { name: "OR ゲート", designator: "OR", note: "どれか1つでも入力が 1 なら、出力は 1 になる。", draw: <Gate x={X} y={Y - 4} type="or" /> },
      { name: "NOT ゲート", designator: "NOT", note: "出力は入力と逆になる。小さな丸は反転を表す。", draw: <Gate x={X} y={Y - 4} type="not" /> },
      { name: "NAND ゲート", designator: "NAND", note: "AND ゲートの出力側に反転の小さな丸を付けた形。", draw: <Gate x={X} y={Y - 4} type="nand" /> },
      { name: "NOR ゲート", designator: "NOR", note: "OR ゲートの出力側に反転を付けた形。", draw: <Gate x={X} y={Y - 4} type="nor" /> },
      { name: "XOR ゲート", designator: "XOR", note: "2つの入力が異なるときだけ、出力が 1 になる。", draw: <Gate x={X} y={Y - 4} type="xor" /> },
    ],
  },
  {
    title: "スイッチ・表示・接続",
    lesson: { to: "/learn/schematics/symbols", label: "回路図記号" },
    items: [
      { name: "スイッチ", designator: "SW", note: "レバーが上がっていれば開（オフ）、水平なら閉（オン）。", draw: <Switch x={X} y={Y + 4} /> },
      { name: "ランプ", designator: "HL", note: "円の中に×印。", draw: <Lamp x={X} y={Y} brightness={0.7} /> },
      { name: "電圧計", designator: "V", note: "測りたい部品の両端に並列につなぐ。", draw: <Meter x={X} y={Y} letter="V" /> },
      { name: "電流計", designator: "A", note: "測りたい枝に直列につなぐ。", draw: <Meter x={X} y={Y} letter="A" /> },
      { name: "モータ", designator: "M", note: "円の中に M。", draw: <Meter x={X} y={Y} letter="M" /> },
      { name: "アンテナ", designator: "ANT", note: "RF 信号がここから出入りする。", draw: <Antenna x={X} y={Y + 22} /> },
      {
        name: "接続点",
        note: "交差部に黒丸があれば、導線がつながっていることを表す。",
        draw: (
          <>
            <Wire points={[[X - 34, Y], [X + 34, Y]]} />
            <Wire points={[[X, Y - 26], [X, Y + 26]]} />
            <Junction x={X} y={Y} />
          </>
        ),
      },
      {
        name: "交差（非接続）",
        note: "黒丸のない交差は、2本の線がただ通り過ぎるだけで、つながっていない。",
        draw: (
          <>
            <Wire points={[[X - 34, Y], [X + 34, Y]]} />
            <Wire points={[[X, Y - 26], [X, Y + 26]]} />
          </>
        ),
      },
      {
        name: "ポート / テストポイント",
        designator: "TP",
        note: "白丸に名前を添える。信号の出入り口、またはプローブを当てる測定点。",
        draw: (
          <>
            <Wire points={[[X - 34, Y], [X - 4, Y]]} />
            <Port x={X} y={Y} label="OUT" />
          </>
        ),
      },
    ],
  },
]

/** The symbols drawn by the same kit the lessons use, so what you learn here is what you see there. */
export function SymbolsPage() {
  return (
    <Page width="wide">
      <PageHeader title="記号早見表" info="回路図でよく見る記号の形、部品番号に使う文字、読み方。" />
      {GROUPS.map((group) => (
        <Section
          key={group.title}
          title={group.title}
          actions={
            group.lesson && (
              <Link to={group.lesson.to} className="text-small text-muted-foreground underline decoration-input underline-offset-4 hover:text-foreground">
                関連レッスン：{group.lesson.label}
              </Link>
            )
          }
        >
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {group.items.map((item) => (
              <li key={item.name} className="overflow-hidden rounded-lg border">
                <div className="bg-sunken px-2 py-1">
                  <Schematic width={150} height={90} minScale={0.6} label={item.name}>
                    {item.draw}
                  </Schematic>
                </div>
                <div className="border-t px-3 py-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-body font-medium">{item.name}</span>
                    {item.designator && <span className="tabular shrink-0 text-caption text-faint-foreground">{item.designator}</span>}
                  </div>
                  <p className="mt-0.5 text-small text-muted-foreground">{item.note}</p>
                </div>
              </li>
            ))}
          </ul>
        </Section>
      ))}
    </Page>
  )
}
