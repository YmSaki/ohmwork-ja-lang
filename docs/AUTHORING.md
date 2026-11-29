# レッスン執筆ガイド

1 レッスン = MDX ファイル 1 つ + そこで使うインタラクティブなコンポーネント。読者は日本語の読者です。初心者がついていけて、経験者が復習に戻ったときに要点をさっと拾えるようにします。

> この文書は、元の中国語版の執筆ガイドを日本語に訳したものです。「文字数」「句読点」などの文体に関する規則は、日本語版に合わせて読み替えてあります。

まず、手本の 2 レッスンを読み、その構成と語り口に倣って書いてください。

- `src/content/basics/voltage-current-resistance.mdx` + `src/widgets/basics/WaterCircuitLab.tsx`
- `src/content/basics/ohms-law.mdx` + `src/widgets/basics/OhmsLawLab.tsx`

## ファイルの置き場所

| 内容 | 場所 |
| --- | --- |
| レッスンの本文 | `src/content/<章 id>/<レッスンの slug>.mdx` |
| その章のインタラクティブなコンポーネント | `src/widgets/<章 id>/<コンポーネント名>.tsx`。1 コンポーネント 1 ファイルで、名前付きエクスポート |
| 目次（タイトル、概要、難易度） | `src/curriculum/curriculum.ts`。タイトルと slug は決まっているので、変えないこと |
| インタラクティブ用のツール群 | `src/lab/`。`@/lab` からまとめて import する |

タイトル、難易度、所要時間は、ページが `curriculum.ts` から読んで表示します。**MDX には、見出し 1 とフロントマターを書かないでください。**

ツール群（`src/lab/`）、デザインシステムのコンポーネント（`src/components/ui/`）、サイトの外枠（`src/site/`）、`curriculum.ts` は共有のファイルです。レッスンを書くときは変更せず、足りない部品があれば、まず自分の章の `widgets` ディレクトリに作ってください。

## 1 レッスンの構成

```mdx
import { SomethingLab } from "@/widgets/<章 id>/SomethingLab"

冒頭の 1 段落：このレッスンで何が解決するか、なぜ学ぶ価値があるか。挨拶は不要。

## 最初の概念

本文。まず絵と直感を示し、そのあとで式を出す。

<SomethingLab />

実験のあとに、2、3 文で「いま何が見えたか」をはっきり言う。

<Quiz question="…" options={["…", "…", "…"]} answer={1} explain="…" />

## 実際の回路ではどう使うか

実在する部品の型番、代表的な値、よくある落とし穴。

## まとめ

- 3〜5 項目。1 項目は 1 文。
```

要件：

- 各レッスンに、少なくとも **`<Lab>` のインタラクティブなコンポーネントを 1 つ**（中心となる概念は、必ず手で動かして調整できること）、**`<Quiz>` を 2 つ以上**入れ、最後の節は `## まとめ` にします。
- 本文は 1,200〜2,400 字程度が目安です（元の中国語版は 700〜1300 漢字）。所要時間は `curriculum.ts` の `minutes` に合わせます。
- 直感が先、式はあと。式の後ろには、実際の数字を使った計算例を 1 つ付けます。
- 経験者が、小見出し、表、式、まとめだけで復習を済ませられるようにします。大事な結論は表とまとめに入れ、長い段落の途中に埋めないでください。
- 実用的に書きます。よく使う型番（AMS1117、S8050、MPU6050 など）、代表的な値（プルアップ 4.7 kΩ、バイパス 100 nF）、よくある間違いを挙げます。
- 安全に関わる場所（商用電源、リチウム電池、大電流、コンデンサに蓄えられたエネルギー）は、`<Warn>` ではっきり書きます。日本の商用電源は 100 V（東日本 50 Hz、西日本 60 Hz）なので、数字を書くときは日本の値を使います。
- 内容は正確であること。確信のない数値は書かないでください。式、単位、部品の仕様は、書く前に自分で確かめます。

### 語り口と書式

- 文体は「です・ます」で、率直に、短い文で書きます。「それでは見ていきましょう」「まず…次に…」「注目すべきは」のような決まり文句や、感嘆符は使いません。
- 用語は、初出で太字にして 1 文で説明し、以後は同じ呼び方に統一します。
- 日本語と英数字の間にはスペースを入れます。物理量の数字と単位の間にもスペースを入れます：`4.7 kΩ`、`100 nF`、`3.3 V`。パーセント記号と角度の記号には入れません：`50%`、`90°`。
- 句読点は「。」「、」、かぎ括弧は「」を使います。
- 絵文字は使いません。

### MDX でそのまま使えるコンポーネント

| コンポーネント | 用途 |
| --- | --- |
| `<Note title="…">` | 補足の知識、たとえ話、なぜそうなるか |
| `<Tip title="…">` | 経験値、暗算のコツ、部品選びのアドバイス |
| `<Warn title="…">` | よくある間違い、安全上の問題 |
| `<Figure caption="…">` | 静止した図（中に `<Schematic>` を 1 つ置く） |
| `<Quiz question options answer explain />` | 択一問題。`answer` は正解の選択肢の添字（0 始まり） |

数式は KaTeX を使います。行内は `$I = V / R$`、独立した行は `$$ … $$`（`$$` はそれぞれ別の行に置く）。表は GFM の記法です。

MDX の落とし穴：

- 本文中の `{`、`}`、`<` はコードとして解釈されます。これらの文字を書くときは、インラインコードか数式にするか、`{"<"}` と書いてください。「5 V 未満」は「< 5 V」より安全です。
- 数式の中の波括弧は問題ありません（`$V_{out}$` は使えます）。
- コンポーネントのタグは、開きと閉じをそれぞれ別の行にします。間の Markdown とタグの間に空行は要りませんが、タグはインデントしないでください。
- 表のセル内に縦線は使わないでください。

## インタラクティブなコンポーネントの書き方

コンポーネントは普通の React の関数コンポーネント（TypeScript）です。状態には `useState` を使い、部品はすべて `@/lab` から import します。

```tsx
import * as React from "react"
import { Battery, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Resistor, Schematic, SliderField, Wire, formatSI, trace } from "@/lab"

export function OhmsLawLab() {
  const [v, setV] = React.useState(6)
  const [r, setR] = React.useState(330)
  const i = v / r
  return (
    <Lab title="オームの法則の実験台" hint="スライダを動かして、電流がどう変わるか見ます。" onReset={() => { setV(6); setR(330) }}>
      <LabStage>{/* 図：Schematic、Plot、またはその両方を並べる */}</LabStage>
      <LabControls>
        <SliderField label="電圧 V" value={v} onChange={setV} min={0} max={12} step={0.1} unit="V" color={trace.voltage} />
        <SliderField label="抵抗 R" value={r} onChange={setR} min={100} max={10000} log snap="E12" unit="Ω" />
      </LabControls>
      <LabReadouts>
        <Readout label="電流" value={formatSI(i, "A")} color={trace.current} />
      </LabReadouts>
      <LabNote>状態に応じて変わる、平易な 1 文。</LabNote>
    </Lab>
  )
}
```

よいインタラクティブなコンポーネントの条件：

- **1 つのコンポーネントで、1 つのことを教える。** スライダは 2、3 個で、ドラッグすればすぐ、そのレッスンの核となる法則が見えるようにします。
- **モデルは本物にする。** 数値は式や数値積分で計算し、見せかけのアニメーションにはしません。読み値は、本文の式と合っている必要があります。
- **初期値の時点で見ごたえがあり**、現実によくある値にします。範囲は「小さすぎる、ちょうどよい、大きすぎる」をカバーし、問題が起きるところまで動かせるようにします。
- **`<LabNote>` で、現在の状態を平易な言葉で説明します。** 限界を超えたら `tone="warn"` か `"bad"` に切り替えます（「電流が 80 mA で、LED の上限 20 mA を超えています。焼損します」）。
- どのスライダを両端まで動かしても、どのスイッチをどこに切り替えても、`NaN`、`undefined`、ゼロ除算、図が画面の外へ飛び出す、といったことが起きてはいけません。境界の値を自分で代入して計算してください。

### 枠

| 部品 | 説明 |
| --- | --- |
| `<Lab title hint? onReset? actions?>` | 枠。`title` は名詞句、`hint` は何を動かして何を見るかを 1 文で示す。`onReset` を渡すと「初期値に戻す」ボタンが付く |
| `<LabStage>` | 図を置く領域（くぼんだ背景色）。`plain` で背景色をなくす |
| `<LabControls columns={1\|2\|3}>` | コントロールのグリッド |
| `<LabReadouts>` + `<Readout label value color? sub?>` | リアルタイムの読み値の列。`value` には整形済みの文字列を渡す |
| `<LabNote tone="neutral\|good\|warn\|bad">` | 状態に応じて変わる説明の 1 文 |

`<Lab>` の各部分の間には、自動で区切り線が入ります。その中に枠線付きのカードを入れ子にしないでください。

### コントロール

| 部品 | 説明 |
| --- | --- |
| `<SliderField label value onChange min max step? unit? log? snap? color? format?>` | 主力のコントロール。`log` は桁をまたぐ量（抵抗、周波数、容量）に使う。`snap="E12"` は標準の抵抗値に吸着する。`unit` が V、A、Ω、F、H、W、Hz、s のときは SI 接頭辞が自動で付く。`format` で表示を自由に指定できる |
| `<SwitchField label checked onChange hint?>` | スイッチ |
| `<ControlField label>` の中に `<Segmented value onValueChange options={[{value, label}]} />` | 2〜4 個の排他的なモード（半波 / 全波 / ブリッジ） |
| `<ControlField label>` の中に `<Select options value onValueChange />` | 5〜8 個の選択肢 |
| `<ControlField label>` の中に `<Button onClick>` | 1 回の動作を起こす（「ボタンを押す」「1 フレーム送る」）。ボタンの文言は、目的語 + 動詞 |
| `<ControlField label>` の中に `<Input value onChange aria-label>` | 短い文字列の入力（送る文字、16 進のバイト）。入力は検証し、不正なときは既定値にして、モデルに `NaN` を計算させない |
| `<PlayButton playback={playback} />` | `<Lab actions>` に入れ、`usePlayback()` と組み合わせる |

### グラフを描く：`<Plot>`

```tsx
<Plot
  height={220}
  x={{ min: 10, max: 1e6, log: true, label: "周波数 (Hz)" }}
  y={{ min: -60, max: 5, label: "ゲイン (dB)" }}
  series={[
    { fn: (f) => gainDb(f), label: "出力", color: trace.voltage },
    { points: samples, label: "入力", color: trace.ref, dashed: true },
  ]}
  markers={[{ x: fc, y: -3, label: "−3 dB", color: trace.voltage }]}
  lines={[{ x: fc, label: "カットオフ周波数" }, { y: 0 }]}
/>
```

- 曲線は `fn`（自動でサンプリング）か `points`（`[x, y][]`、x は昇順）で与えます。`step: true` で階段状（デジタル信号）、`area: true` で 0 までの塗りつぶしになります。
- どの曲線にも `label`（凡例）を付けます。色だけを区別の手がかりにしてはいけません。
- 軸のタイトルは「量 (単位)」の形で書きます。範囲は自分で固定し、データに合わせて自動で伸縮させないでください。軸が動かないから、曲線の変化が見えるのです。
- 幅はコンテナいっぱいに自動で広がり、マウスを重ねると各曲線の値が表示されます。
- 時間領域の波形は、時間窓の中のデータを `points` に計算して渡します。動かしたいときは `useTime()` で窓を時間に合わせて動かします。

### タイミング図を描く：`<Timing>`

デジタル信号（シリアルのフレーム、I²C、SPI、クロックとフリップフロップ）にはこれを使い、`<Plot>` で無理に作らないでください。時間軸を等幅の「マス」に区切り、信号ごとに各マスのレベルを与えます。

```tsx
<Timing
  signals={[
    { label: "SCL", values: [1, 1, 0, 1, 0, 1, 0, 1] },
    { label: "SDA", values: [1, 0, 0, 1, 1, 0, 0, "z"], color: trace.second },
  ]}
  spans={[{ from: 0, to: 2, label: "スタート" }, { from: 2, to: 4, label: "A6", highlight: true }]}
  marks={[{ at: 3.5, label: "サンプリング" }]}
  cursor={t * 4}
/>
```

- レベルは `0`、`1`、`"z"`（解放 / ハイインピーダンス、破線で描く）、`"x"`（不定）です。すべての信号の `values` は同じ長さにします。
- `spans` は、上にいくつかのマスの範囲に名前を付け（スタートビット、D0、ACK）、`highlight` でその範囲に背景色を付けます。名前は短くします。
- `marks` は縦の破線（サンプリング点、クロックのエッジ）で、位置は小数でも構いません（`2.5` は 2 マス目のちょうど真ん中）。
- `cursor` は「いま」の位置で、それより前は実線、後ろは薄くなります。`useTime()` と組み合わせると、1 フレームのデータが 1 ビットずつ送り出されるアニメーションになります。
- 時間の分解能をもっと細かくしたいとき（クロックの半周期など）は、1 ビットを 2 マスに分けます。マスが多すぎると、自動で横にスクロールします。

### 回路を描く：`<Schematic>`

座標系は 1 単位 = 1 px で、原点は左上、20 のグリッドに沿って配置します。幅はできるだけ 340 を超えないようにし（スマートフォンの 1 画面に収まる）、最大でも 520 までです。

2 端子の部品の長さは 60 です。`rot={0}` のとき、端子 A は `(x−30, y)`、B は `(x+30, y)` にあります。`rot={90}` は時計回りに回転し、A は `(x, y−30)`、B は `(x, y+30)` になります。極性のある部品は、プラス / アノードが A です。

```tsx
<Schematic width={250} height={180} label="電池と抵抗をつないだ回路">
  <Wire points={[[40, 60], [40, 30], [210, 30], [210, 60]]} current={i} scale={0.05} />
  <Wire points={[[210, 120], [210, 150], [40, 150], [40, 120]]} current={i} scale={0.05} />
  <Battery x={40} y={90} rot={90} label="電池" value="6 V" />
  <Resistor x={210} y={90} rot={90} label="R1" value="330 Ω" labelSide="left" />
</Schematic>
```

| 部品 | 説明 |
| --- | --- |
| `Resistor`（`variant="iec"`、`variable`）、`Potentiometer`、`Capacitor`（`polarized`）、`Inductor`（`core`）、`Crystal`、`Fuse` | 受動部品 |
| `Battery`、`Source kind="dc\|ac\|current"` | 電源 |
| `Diode variant="diode\|zener\|schottky\|photo"`、`Led color brightness={0–1}`、`Lamp brightness` | ダイオードと、光るもの |
| `Bjt type="npn\|pnp"`、`Mosfet type="n\|p"` | ベース / ゲートは `(x−30, y)`、コレクタ / ドレインは `(x+14, y−30)`、エミッタ / ソースは `(x+14, y+30)`。`flip` で上下を入れ替える |
| `OpAmp` | 上の入力は `(x−40, y−14)`、下の入力は `(x−40, y+14)`、出力は `(x+44, y)`。既定では反転入力（−）が上で、`plusOnTop` で入れ替える |
| `Gate type="and\|or\|not\|nand\|nor\|xor\|xnor\|buf" a b out` | 入力は `(x−30, y∓8)`（入力が 1 つのときは `(x−30, y)`）、出力は `(x+30, y)`。`a / b / out` が真のとき、その引き出し線が強調される |
| `Switch closed onClick?`、`Meter letter="V"` | スイッチ、メータ、モータ（`letter="M"`） |
| `Chip` + `chipPins(spec)` | チップの四角い枠。`chipPins` は各ピンの先端の座標を返し、配線に使う |
| `Ground x y`、`Rail x y label`、`Junction x y`、`Port x y label side`、`Antenna x y` | グランド（`(x, y)` から下に垂れる）、電源レール（`(x, y)` の上）、接続点、ポート、アンテナ |
| `Wire points current? scale? color? dashed?` | 配線。`current`（A、点の順に沿った向きが正）を渡すと、青い点が流れる。`scale` は、このコンポーネントで出てくる大きいほうの電流を渡す |
| `Label x y anchor? color? muted?`、`Arrow from to label?` | 文字の注釈と矢印 |

どの部品にも `label`（参照記号 / 名前）、`value`（値）、`labelSide`、`color`、`dim`（導通していない枝を薄くする）があります。

配置するときは、座標を自分で確かめてください。配線の端点が、部品の端子にぴったり重なること、文字が配線や別の文字に重ならないことが必要です。描く前に、紙の上（またはコメント）に、各部品の中心と端子の座標を書き出します。

ツール群にない図形は、`<Schematic>` の中に SVG（`<path>`、`<circle>`、`<rect>`）を直接書きます。既定では前景色の線で、塗りはありません。

### アニメーション

- `const t = useTime(running)`：ストップウォッチで、コンポーネントが画面に表示されているときだけ進みます。`const playback = usePlayback()` と `<PlayButton>` を組み合わせて、一時停止できるようにします（システムで「視差効果を減らす」がオンのときは、既定で停止します）。
- `useFrame((dt) => …, active)`：フレームごとに状態を進める必要があるシミュレーションに使います。
- まず `React.useMemo` で波形全体を計算してから描くほうが、フレームごとに積分するより安定します。
- アニメーションは物理的な過程（電流、波形、充放電）を表すためだけに使い、装飾には使いません。

### 数値ツール

`formatSI(0.0047, "A")` → `4.7 mA`。`sig(x, 3)`、`fixed(x, 2)`、`percent(0.25)`。`clamp`、`lerp`、`linspace`、`logspace`、`parallel(r1, r2)`、`dbV(ratio)`、`dbP(ratio)`、`nearestE(value, "E12")`、`rk4(f, t, y, h)`、`diodeCurrent(v)`、`solveDiodeLoop(vs, r)`、`TAU`。

### 数式：`<Tex>`

コンポーネントの中の数式も、本文と同じく KaTeX で組みます。「I = V ÷ R」のようなプレーンテキストでは書きません。

```tsx
<LabNote>
  <Tex>{`I = \\frac{V}{R} = \\frac{${tex.si(v, "V")}}{${tex.si(r, "Ω")}} = ${tex.si(i, "A")}`}</Tex>
</LabNote>
<Readout label={<>電流 <Tex>{"I = V/R"}</Tex></>} value={formatSI(i, "A")} />
```

- `tex.si(value, unit)` は、リアルタイムの数値を、式の中の「4.17 mA」の形にします。μ、Ω、° も処理済みです。
- `LabNote` では `\frac` を使います。`Readout` のラベルと補足は場所が狭いので、スラッシュ `V/R` を使います。
- 日本語は数式の外に出します。記号がなく文字だけのもの（「電池持ち = 容量 ÷ 電流」）は、そのままプレーンテキストで書きます。
- SVG の中（`Plot` や `Schematic` のラベル）では使えません。KaTeX は HTML だからです。
- レッスンのスモークテストが、各レッスンに `.katex-error` がないか検査します。

### 色

色には決まった意味があり、サイト全体で一貫させます。

| 意味 | 値 |
| --- | --- |
| 電圧、High レベル | `trace.voltage`（オレンジ） |
| 電流 | `trace.current`（青） |
| 電力、発熱、損失 | `trace.power`（赤） |
| 2、3、4 番目の信号 | `trace.second`、`trace.third`、`trace.fourth` |
| 許容範囲内、目標値 | `trace.good`（緑） |
| 基準線、理想の曲線 | `trace.ref`（グレー） |
| LED の発光色 | `<Led color="red\|green\|blue\|amber\|orange\|white">` |

ほかのデータの色が必要なときは、`catVar("teal")`（`@/lib/categorical`、9 種類：gray red orange amber green teal blue purple pink）を使います。

## レッスン前の解説アニメーション

レッスンの冒頭に、1 分ほどのナレーション付きアニメーションを置いて、そのレッスンの要点を先に説明できます。これは動画ファイルではなく Web のアニメーションです。画面はリアルタイムに描かれ、音声に合わせて進みます。音声は再生を押したときに初めてダウンロードされます（1 分で約 470 KB）。例は `src/films/basics/ohms-law/` にあります。

1 本のアニメーションは、ディレクトリ `src/films/<章 id>/<レッスンの slug>/` 1 つです。そこに置くと、レッスンのページに自動で表示されます。

| ファイル | 誰が書くか | 内容 |
| --- | --- | --- |
| `film.json` | 人 | ナレーションの声と速さ、各文のナレーション、文の中で画面と合わせたい語（beats）、効果音 |
| `audio.mp3`、`timing.json` | スクリプトが生成 | ナレーションと効果音。各文、各 beat、各字幕の時刻 |
| `Film.tsx` | 人 | 画面：`Stage` コンポーネント。時刻 `t` に応じて、その瞬間の絵を描く |

`film.json` を変更したら再生成します（生成済みの文はキャッシュされ、重複して課金されません）。

```bash
set -a; source ~/.config/letpot-film/minimax.env; set +a
python3 scripts/films/build.py src/films/basics/ohms-law
```

- ナレーションは話し言葉で書きます。数字は、読み上げる形の漢字で書きます（元の中国語版の例：「五伏」「一八二七年」）。画面に 5 V、1827 年と表示したい文には、別に `caption` を書きます。
- `beats` は、文中の語で画面のタイミングを決めます。`"lawR": "电阻"` は、「电阻」と読み上げる瞬間です（同じ語が 2 回出てくるときは、順番に後ろへ探します）。画面では `b.lawR` と書き、効果音も `"at": "lawR"` に付けるので、ナレーションを変えると両方がいっしょに動きます。
- 画面は `t` の関数だけにします。state もタイマーも使わないので、シークバーをドラッグしても、一時停止しても、最初から再生しても正しく動きます。道具は `src/films/kit.tsx` にあります。`enter` / `span` / `glide` が時間を扱い、`T` が文字を置き、`Svg` + `Draw` が線を描き、`V` / `M` / `Frac` が数式を組みます（レッスン本文の KaTeX と同じフォントです）。座標はステージ幅に対する百分率です（100 × 56.25）。
- 色はレッスンと同じです。電圧はオレンジ、電流は青です。1 画面で 1 つのことだけを扱い、古いものを退場させてから、新しいものを出します。
- 効果音は `scripts/films/sfx.py` から選びます（`glass` が落ち着く、`knock` が現れる、`air` が場面転換、`thump` がオープニング）。beats より少なくし、声の下に軽く入れます。
- 回路記号は、レッスンの `src/lab/schematic.tsx`（`Resistor`、`Battery`、`Led`…）を使い、`<Sym x y scale>` で包んでステージに置きます。線の太さはステージに合わせて自動で調整されます。記号には `label` / `value` が付かないので、文字は `<T>` で別に置きます。
- `src/tests/films.test.tsx` は、`timing.json` が最新の `film.json` から生成されたものか、どのフレームにも `NaN` がないか、画面が未定義の beat を使っていないかを検査します。

### 画面を見る

`npm run dev` を起動した状態で、1 本のアニメーションの画面を 1 枚のコンタクトシート（2 秒ごとに 1 フレーム）に撮り、文字がステージの外に出ていないか、ほかの文字に重なっていないかを検査します。

```bash
node scripts/films/frames.mjs basics/ohms-law                 # .cache/films/frames/basics-ohms-law.png
node scripts/films/frames.mjs basics/ohms-law --t 21,22.5 --w 960 --cols 2   # 数フレームを拡大して見る
node scripts/films/frames.mjs basics/ohms-law --dark
```

1 フレームずつ見て、合格にする基準は次のとおりです。

- ナレーションが話しているあいだ、画面が 1.5 秒を超えて空になってはいけません。話題になったものは、画面にも出ている必要があります。
- どのフレームも、下の行の字幕と同じことを言っていること。画面は語に合わせて現れ、早すぎも遅すぎもしません。
- 文字が文字や線に重ならず、ステージの外に出ない。下には 3 単位の余白を残します。
- 1 画面に 1 つの要点で、要素は 6〜8 個以内。ステージの左右を使い、真ん中の小さな範囲に寄せません。
- ライトとダークの両方を見ます（`--dark`）。

## デザインのルール（自動チェックあり）

このサイトは jim-uiux デザインシステムを使っています。`docs/DESIGN.md` を参照してください。コンポーネントを書くときは次を守ります。

- 色の値は書きません。hex、`rgb()`、`bg-white`、`text-gray-500` のようなものは使わず、意味を表すクラス名（`text-foreground`、`text-muted-foreground`、`text-faint-foreground`、`bg-background`、`bg-sunken`、`bg-muted`、`border`）と、上の色の変数だけを使います。
- 文字サイズは `text-caption`（12）、`text-small`（13）、`text-body`（14）、`text-heading`（16）だけを使います。`text-[11px]` や `text-xs` は書きません。SVG の中の文字には `<Label>`（最小 12）を使います。
- 字の太さは 400、500、600（`font-medium`、`font-semibold`）だけを使います。
- 影は使わず、`<Lab>` の中にカードを入れ子にせず、絵文字も使いません（アイコンは `lucide-react`）。
- コンポーネントの内部で横に並べるときは、ウィンドウのブレークポイントではなくコンテナクエリを使います：`@xl:grid-cols-2`、`@md:flex-row`（`<Lab>` 自体がコンテナです）。スマートフォン（幅およそ 310 px）では、自動で 1 列に積み重なる必要があります。
- 数字には `tabular` クラスを付けます。

## 提出前のチェック

```bash
npx tsc --noEmit
npx vitest run src/tests/lessons.test.tsx -t "<章 id>/"
npx vitest run src/tests/design
```

2 つ目は、その章の各レッスンを描画し、どのスライダも両端まで動かし、どのスイッチとボタンも 1 回ずつ押して、エラーと `NaN` がないか検査します。3 つとも通る必要があります。
