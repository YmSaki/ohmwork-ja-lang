import * as React from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button, ControlField, Lab, LabControls, LabStage } from "@/lab"

interface Stage {
  name: string
  /** What this stage hands to the next one. */
  output: string
  /** The same stage in the lesson's running project. */
  example: string
  /** The classic way to get it wrong. */
  mistake: string
}

const STAGES: Stage[] = [
  {
    name: "要件",
    output: "要件表 1 枚：機能、電源、サイズ、コスト、使用環境を、どの項目も数字で書く。",
    example: "1 分ごとに温湿度を記録する。CR2032 1 個で丸 1 年持たせる。基板は 40 × 30 mm 以内。部品代は 500 円以内。屋内で使う。",
    mistake: "要件が「温湿度計を作る」の一言だけ。設計の途中で電池持ちとサイズが決まっていないことに気づき、それまでの部品選定がすべて無駄になります。",
  },
  {
    name: "ブロック図",
    output: "システムのブロック図：1 つの箱が 1 つの機能で、線にインターフェースと電圧を書き込む。",
    example: "電池 → マイコン。マイコンと温湿度センサは I²C、フラッシュメモリとは SPI。書き込み用ポートとシリアルポートを引き出す。",
    mistake: "ブロック図を飛ばしていきなり回路図を描き、描き終えてからインターフェースが足りない、あるいは両側の電圧が合わないことに気づきます。",
  },
  {
    name: "部品選定",
    output: "主要部品のリスト：型番、パッケージ、単価、どこで買えるか。",
    example: "スリープ電流が 2 μA クラスの低消費電力マイコン。I²C インターフェースの温湿度センサ（SHT30 など）。CR2032 の電池ホルダ。",
    mistake: "入手できない、あるいはもうすぐ生産終了の型番を選ぶ。自分ではんだ付けできないパッケージ（BGA や 0.4 mm ピッチの QFN）を選ぶ。",
  },
  {
    name: "回路図",
    output: "完成した回路図：どの部品もデータシートの標準的な応用回路どおりにつなぐ。",
    example: "マイコンの最小構成、センサ、I²C の 2 本の 4.7 kΩ プルアップ、電池ホルダ、書き込みポート。",
    mistake: "記憶を頼りにピンを描く。参考設計を写すとき、データシートの注記で求められているコンデンサを 1 個書き漏らす。",
  },
  {
    name: "チェック",
    output: "項目ごとにチェックを入れる確認リスト。できれば別の人にもう一度見てもらう。",
    example: "電源ピンごとに 100 nF がある。I²C にプルアップがある。使わないピンはデータシートどおりに処理する。電源と I²C にテストポイントを残す。",
    mistake: "書き込みポートを引き出し忘れる。TX と RX を交差させていない。電源のプラスとマイナス、ダイオードの向きを逆に描く。",
  },
  {
    name: "PCB",
    output: "部品配置と配線が完了し、デザインルールチェック（DRC）のエラーがゼロの基板データ。",
    example: "バイパスコンデンサをチップの電源ピンのすぐそばに置く。センサは基板の端に置き、発熱する部品から離す。",
    mistake: "フットプリントが実物と合っていない（ピン順序、パッドの大きさ）。DRC のエラーを最後まで確認せずに発注する。",
  },
  {
    name: "試作・はんだ付け",
    output: "ガーバー、ドリルデータ、BOM を基板メーカーに渡す。数枚の基板を受け取り、1 枚目をはんだ付けする。",
    example: "試作基板を 5 枚つくり、最初は 1 枚だけはんだ付けする。残りは比較や手直しのために取っておく。",
    mistake: "BOM の型番とパッケージが合っていない。極性のある部品を逆につける。QFN の下がはんだ不良になる。",
  },
  {
    name: "通電・デバッグ",
    output: "テスト記録：各電源の電圧、動作電流、各機能が正常かどうか。",
    example: "可変電源を 50 mA の電流制限にして通電する。まず 3 V の電源を測る。次にスリープ電流が数 μA かどうか測る。",
    mistake: "はんだ付けしたらそのまま電池をつなぐ。電流制限がなく、どこかが短絡すると煙が出る。",
  },
  {
    name: "改版",
    output: "問題リスト、およびそれに合わせて直した回路図と基板（次の版）。",
    example: "第 1 版では、I²C の配線の逆つなぎをジャンパ線で直し、その修正を回路図に描き戻してから、第 2 版を出す。",
    mistake: "ジャンパ線で直して終わりにし、記録しない。第 2 版で同じ間違いをそのまま繰り返す。",
  },
]

/** Stepper through the design flow: what each stage produces, in the logger project, and how it usually goes wrong. */
export function DesignFlowLab() {
  const [step, setStep] = React.useState(0)
  const s = STAGES[step]
  return (
    <Lab title="設計の流れを通しで見る" hint="どれかのステップをクリックして、何を成果物として出すか、温湿度ロガーでは具体的にどうなるか、どこでいちばん間違えやすいかを見ます。" onReset={() => setStep(0)}>
      <LabStage>
        <ol className="flex flex-wrap gap-1.5">
          {STAGES.map((st, i) => (
            <li key={st.name}>
              <Button size="sm" variant={i === step ? "primary" : "secondary"} aria-pressed={i === step} onClick={() => setStep(i)}>
                <span className="tabular">{i + 1}</span>
                {st.name}
              </Button>
            </li>
          ))}
        </ol>
      </LabStage>
      <dl aria-live="polite" className="grid gap-x-8 gap-y-3 px-4 py-3 text-small @xl:grid-cols-3">
        <div>
          <dt className="text-caption text-faint-foreground">このステップの成果物</dt>
          <dd className="mt-0.5">{s.output}</dd>
        </div>
        <div>
          <dt className="text-caption text-faint-foreground">温湿度ロガーでは</dt>
          <dd className="mt-0.5">{s.example}</dd>
        </div>
        <div>
          <dt className="text-caption text-faint-foreground">よくある間違い</dt>
          <dd className="mt-0.5 text-warning">{s.mistake}</dd>
        </div>
      </dl>
      <LabControls>
        <ControlField label={`${STAGES.length} ステップ中 ${step + 1} ステップ目：${s.name}`}>
          <Button size="sm" disabled={step === 0} onClick={() => setStep((v) => Math.max(0, v - 1))}>
            <ChevronLeft aria-hidden />
            前へ
          </Button>
          <Button size="sm" disabled={step === STAGES.length - 1} onClick={() => setStep((v) => Math.min(STAGES.length - 1, v + 1))}>
            次へ
            <ChevronRight aria-hidden />
          </Button>
        </ControlField>
      </LabControls>
    </Lab>
  )
}
