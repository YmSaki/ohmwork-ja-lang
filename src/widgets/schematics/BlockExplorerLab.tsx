import * as React from "react"
import { Bjt, Capacitor, Chip, ControlField, Crystal, Diode, Ground, Inductor, Junction, Lab, LabControls, LabStage, Label, Mosfet, Port, Rail, Resistor, Schematic, Select, Switch, Tex, Wire, chipPins, type ChipSpec } from "@/lab"

/*
 * Eight building blocks that turn up on nearly every board. Each one is a small
 * static schematic plus: what it is for, what goes wrong without it, typical values.
 */

/* ---------- "a pull-up node feeding one chip pin": reset, button input, battery divider ----------
 * Canvas 320 × 172.
 *   rail at (80, 30); upper part (80, 30…90), text left ending at x 64 (resistor) ; junction (80, 90)
 *   lower part (80, 90…150) → ground (80, 150), text left
 *   parallel part (150, 90…150) → ground (150, 150), text right from x ≈ 170; junction (150, 90)
 *   wire (80, 90)–(216, 90) to the chip pin; chip box 230…310 × 65…115, its title above at (270, 56)
 */
const PIN_CHIP = (pin: string): ChipSpec => ({ x: 270, y: 90, w: 80, h: 50, left: [pin] })

function PinNode({ rail, pin, upper, lower, parallel, title }: { rail: string; pin: string; upper: React.ReactNode; lower: React.ReactNode; parallel: React.ReactNode; title: string }) {
  const spec = PIN_CHIP(pin)
  const p = chipPins(spec)[pin]
  return (
    <>
      <Rail x={80} y={30} label={rail} />
      {upper}
      <Junction x={80} y={90} />
      {lower}
      <Ground x={80} y={150} />
      <Junction x={150} y={90} />
      {parallel}
      <Ground x={150} y={150} />
      <Wire points={[[80, 90], p]} />
      <Chip {...spec} />
      <Label x={270} y={56}>
        {title}
      </Label>
    </>
  )
}

interface Block {
  value: string
  label: string
  /** What the drawing shows, for screen readers. */
  alt: string
  width: number
  height: number
  draw: React.ReactNode
  why: React.ReactNode
  without: string
  values: [string, React.ReactNode][]
}

const BLOCKS: Block[] = [
  {
    value: "decouple",
    label: "バイパスコンデンサ",
    alt: "チップの VDD ピンを 3.3 V につなぎ、そのそばに 100 nF と 10 μF の 2 個のコンデンサをグランドへ並列につなぐ",
    width: 330,
    height: 170,
    /*
     * rail (40, 40); bus (40, 40)–(280, 40)–(280, 56) to VDD; junctions (100, 40), (170, 40)
     * C2 10 μF at (100, 70) → ground (100, 100), text left ending at 80; C1 100 nF at (170, 70) → ground, text right from 190
     * chip box 240…320 × 70…130: VDD (280, 56), GND (280, 144) → ground
     */
    draw: (
      <>
        <Rail x={40} y={40} label="3V3" />
        <Wire points={[[40, 40], [280, 40], [280, 56]]} />
        <Junction x={100} y={40} />
        <Junction x={170} y={40} />
        <Capacitor x={100} y={70} rot={90} label="C2" value="10 μF" labelSide="left" />
        <Ground x={100} y={100} />
        <Capacitor x={170} y={70} rot={90} label="C1" value="100 nF" />
        <Ground x={170} y={100} />
        <Chip x={280} y={100} w={80} h={60} top={["VDD"]} bottom={["GND"]} label="U1" sub="チップ" />
        <Ground x={280} y={144} />
      </>
    ),
    why: "チップの内部でスイッチングが起きると、数 ns のうちに大きな電流が引き出され、遠くのレギュレータは間に合いません。電源ピンのすぐそばに付けたコンデンサが先に電荷を補います。",
    without: "電源ピンにグリッチや電圧降下が出て、プログラムの暴走、原因不明のリセット、ADC の読み値の乱れが起きます。",
    values: [
      ["小容量", "電源ピンごとに 100 nF を 1 個、ピンのすぐそばに"],
      ["大容量", "電源 1 系統ごとに 10 μF 前後を 1 個"],
      ["種類", "X7R または X5R のセラミックコンデンサ"],
    ],
  },
  {
    value: "reset",
    label: "リセット回路",
    alt: "3.3 V を 10 kΩ の抵抗でマイコンの NRST ピンにつなぎ、NRST とグランドの間に 100 nF のコンデンサを入れ、コンデンサの両端にリセットボタンを並列につなぐ",
    width: 320,
    height: 172,
    draw: (
      <PinNode
        rail="3V3"
        pin="NRST"
        title="U1 マイコン"
        upper={<Resistor x={80} y={60} rot={90} label="R1" value="10 kΩ" labelSide="left" />}
        lower={<Capacitor x={80} y={120} rot={90} label="C1" value="100 nF" labelSide="left" />}
        parallel={<Switch x={150} y={120} rot={90} label="SW1" value="リセットボタン" />}
      />
    ),
    why: (
      <>
        電源投入時にコンデンサが 0 V から充電されるので、NRST はしばらく Low のままです（<Tex>{String.raw`\tau = RC = 1\,\mathrm{ms}`}</Tex>）。電源が安定してからリセットが解除されます。ボタンを押すとコンデンサが短絡され、手動リセットになります。
      </>
    ),
    without: "電源の立ち上がりが遅いと、電圧が足りないうちにチップが動き出して、ときどき電源投入時に起動しないことがあります。",
    values: [
      ["R", "10 kΩ（多くのマイコンは内部にプルアップがあるので、省略できます）"],
      ["C", "100 nF"],
      ["注意", "8051 系のマイコンは High でリセットがかかります。コンデンサを電源側に、抵抗をグランド側につなぎます"],
    ],
  },
  {
    value: "crystal",
    label: "水晶発振回路",
    alt: "8 MHz の水晶振動子をマイコンの OSC_IN と OSC_OUT の間につなぎ、両端にそれぞれ 20 pF のコンデンサをグランドへつなぐ",
    width: 320,
    height: 196,
    /*
     * chip box 80…240 × 30…70, pins OSC_IN (120, 84) and OSC_OUT (200, 84); title (160, 22)
     * crystal (160, 110): (130…190); wires pin → (x, 110) → crystal; junctions (120, 110), (200, 110)
     * C1 (120, 110…170) text left ending at 100; C2 (200, 110…170) text right from 220; grounds at y 170
     * crystal text below it (y 139 / 154), between the two capacitors
     */
    draw: (
      <>
        <Chip x={160} y={50} w={160} h={40} bottom={["OSC_IN", "OSC_OUT"]} pitch={80} />
        <Label x={160} y={22}>
          U1 マイコン
        </Label>
        <Wire points={[[120, 84], [120, 110], [130, 110]]} />
        <Wire points={[[200, 84], [200, 110], [190, 110]]} />
        <Junction x={120} y={110} />
        <Junction x={200} y={110} />
        <Crystal x={160} y={110} label="Y1" value="8 MHz" labelSide="bottom" />
        <Capacitor x={120} y={140} rot={90} label="C1" value="20 pF" labelSide="left" />
        <Capacitor x={200} y={140} rot={90} label="C2" value="20 pF" />
        <Ground x={120} y={170} />
        <Ground x={200} y={170} />
      </>
    ),
    why: "水晶振動子とチップ内のインバータアンプが一緒に発振回路を作り、2 個の負荷容量がそれを公称周波数で安定して発振させます。",
    without: "負荷容量が合っていないと、周波数がずれ、発振の立ち上がりが遅くなったり、発振しなくなったりします。外付けの水晶がなくてもチップ内蔵の RC 発振器は使えますが、精度は通常 1% 程度しかなく、USB や正確な計時には足りません。",
    values: [
      ["水晶", "8 MHz、12 MHz がよく使われ、32.768 kHz はリアルタイムクロック用"],
      [
        "負荷容量",
        <>
          <Tex>{String.raw`C \approx 2 \times (C_L - C_s)`}</Tex>、よく使う値は 10〜22 pF
        </>,
      ],
      ["レイアウト", "水晶とコンデンサはチップのすぐそばに置き、下には他の配線を通さない"],
    ],
  },
  {
    value: "button",
    label: "ボタン入力",
    alt: "3.3 V を 10 kΩ のプルアップ抵抗でマイコンの PA0 ピンにつなぎ、PA0 をボタン経由でグランドにつなぐ。ボタンの両端には、お好みで 100 nF のコンデンサを並列に入れる",
    width: 320,
    height: 172,
    draw: (
      <PinNode
        rail="3V3"
        pin="PA0"
        title="U1 マイコン"
        upper={<Resistor x={80} y={60} rot={90} label="R1" value="10 kΩ" labelSide="left" />}
        lower={<Switch x={80} y={120} rot={90} label="SW1" labelSide="left" />}
        parallel={<Capacitor x={150} y={120} rot={90} label="C1" value="100 nF（任意）" />}
      />
    ),
    why: "プルアップ抵抗がピンに既定の High を与え、ボタンを押すとピンがグランドにつながって Low になります。",
    without: "ピンが浮いてしまい、読み値がノイズで乱れます。",
    values: [
      ["プルアップ", "10 kΩ、またはチップ内蔵のプルアップを有効にする"],
      ["チャタリング防止コンデンサ", "任意で 100 nF。ソフトウェアでもチャタリング除去が必要"],
      ["読み値", "離すと 1、押すと 0"],
    ],
  },
  {
    value: "reverse",
    label: "逆接続保護",
    alt: "2 通りの逆接続保護：上は入力と出力の間にショットキーダイオードを直列に入れる。下は P チャネル MOSFET を直列に入れ、ドレインを入力に、ソースを出力に、ゲートをグランドにつなぎ、ボディダイオードは入力から出力へ向く",
    width: 340,
    height: 222,
    /*
     * Option 1 (y 40): port VIN (30, 40) – D1 (130…190) – port VOUT (300, 40); D1 text below (y 66 / 81)
     * Option 2 (line y 150): MOSFET at (160, 164) rot 270: drain (130, 150), source (190, 150), gate (160, 194) → ground
     *   body diode drawn at (160, 120): anode (130, 120), cathode (190, 120), joined by (130, 150)–(130, 120) and (190, 120)–(190, 150)
     *   junctions (130, 150), (190, 150); Q1 text at x 205 (y 172 / 187), below the output wire
     * captions at (10, 16) and (10, 112)
     */
    draw: (
      <>
        <Label x={10} y={16} anchor="start" size={12} muted>
          方式 1：ショットキーダイオードを直列に
        </Label>
        <Port x={30} y={40} label="VIN" side="top" />
        <Wire points={[[30, 40], [130, 40]]} />
        <Diode x={160} y={40} variant="schottky" label="D1" value="SS34" labelSide="bottom" />
        <Wire points={[[190, 40], [300, 40]]} />
        <Port x={300} y={40} label="VOUT" side="top" />

        <Label x={10} y={112} anchor="start" size={12} muted>
          方式 2：P-MOS
        </Label>
        <Port x={30} y={150} label="VIN" side="top" />
        <Wire points={[[30, 150], [130, 150]]} />
        <Mosfet x={160} y={164} rot={270} type="p" />
        <Diode x={160} y={120} label="ボディダイオード" />
        <Wire points={[[130, 150], [130, 120]]} />
        <Wire points={[[190, 120], [190, 150]]} />
        <Junction x={130} y={150} />
        <Junction x={190} y={150} />
        <Wire points={[[190, 150], [300, 150]]} />
        <Port x={300} y={150} label="VOUT" side="top" />
        <Ground x={160} y={194} />
        <Label x={205} y={172} anchor="start">
          Q1
        </Label>
        <Label x={205} y={187} anchor="start" muted>
          AO3401
        </Label>
      </>
    ),
    why: (
      <>
        電源が逆につながれたときに、後ろの回路を切り離します。ダイオードを直列に入れるのが最も簡単です。P-MOS は、正しくつないだとき最初にボディダイオードが導通し、すぐにゲート・ソース間電圧がトランジスタをオンにするので、電圧降下は <Tex>{String.raw`I \times R_{DS(on)}`}</Tex>だけになります。逆につなぐとトランジスタもボディダイオードも導通しません。
      </>
    ),
    without: "電池や AC アダプタを逆に挿すと、チップと電解コンデンサがそのまま壊れます。",
    values: [
      ["ダイオード", "SS34 ショットキー、電圧降下 0.3〜0.5 V"],
      ["P-MOS", "AO3401、1 A で電圧降下は約 0.05 V"],
      ["ゲート", "入力がゲート耐圧（AO3401 は 12 V）を超えるときは、ゲートにツェナーダイオードと抵抗を加える"],
    ],
  },
  {
    value: "level",
    label: "レベル変換",
    alt: "BSS138 による双方向レベル変換：ソースを 3.3 V 側の信号につなぎ、10 kΩ で 3.3 V にプルアップする。ドレインを 5 V 側の信号につなぎ、10 kΩ で 5 V にプルアップする。ゲートは 3.3 V につなぐ",
    width: 330,
    height: 156,
    /*
     * MOSFET at (170, 106) rot 90: gate (170, 76) up to the 3V3 rail at (170, 56); source (140, 120); drain (200, 120)
     * R1 (100, 60…120) from the 3V3 rail at (100, 60), text left ending at 84; R2 (240, 60…120) from the 5V rail, text right from 256
     * signal line y 120: port LV (40, 120) … (140, 120) and (200, 120) … port HV (300, 120); junctions (100, 120), (240, 120)
     * "Q1 BSS138" under the line at (170, 146)
     */
    draw: (
      <>
        <Rail x={100} y={60} label="3V3" />
        <Resistor x={100} y={90} rot={90} label="R1" value="10 kΩ" labelSide="left" />
        <Rail x={170} y={56} label="3V3" />
        <Wire points={[[170, 56], [170, 76]]} />
        <Mosfet x={170} y={106} rot={90} />
        <Rail x={240} y={60} label="5V" />
        <Resistor x={240} y={90} rot={90} label="R2" value="10 kΩ" />
        <Port x={40} y={120} label="LV" side="left" />
        <Wire points={[[40, 120], [140, 120]]} />
        <Junction x={100} y={120} />
        <Wire points={[[200, 120], [300, 120]]} />
        <Junction x={240} y={120} />
        <Port x={300} y={120} label="HV" side="right" />
        <Label x={170} y={146} muted>
          Q1 BSS138
        </Label>
      </>
    ),
    why: "両側にそれぞれプルアップがあります。3.3 V 側が Low になるとトランジスタが導通し、5 V 側も Low に引かれます。5 V 側が Low になると、まずボディダイオードが 3.3 V 側を約 0.7 V まで引き下げ、すぐにトランジスタが導通します。どちらも引かないときは、それぞれ自分の電圧にプルアップされます。",
    without: "5 V デバイスの High をそのまま 3.3 V のピンに入れると、ピンが壊れるおそれがあります。逆に 3.3 V の High は、5 V デバイスが High と認識するには足りないことがあります。",
    values: [
      ["MOSFET", "BSS138 または 2N7002"],
      ["プルアップ", "両側にそれぞれ 4.7〜10 kΩ"],
      ["用途", "I²C のようなオープンドレインの双方向信号で、数百 kHz まで"],
    ],
  },
  {
    value: "divider",
    label: "電池電圧の測定",
    alt: "電池電圧を 2 個の 100 kΩ の抵抗で分圧してマイコンの ADC ピンにつなぎ、ADC ピンとグランドの間に 100 nF のコンデンサを並列に入れる",
    width: 320,
    height: 172,
    draw: (
      <PinNode
        rail="VBAT"
        pin="ADC"
        title="U1 マイコン"
        upper={<Resistor x={80} y={60} rot={90} label="R1" value="100 kΩ" labelSide="left" />}
        lower={<Resistor x={80} y={120} rot={90} label="R2" value="100 kΩ" labelSide="left" />}
        parallel={<Capacitor x={150} y={120} rot={90} label="C1" value="100 nF" />}
      />
    ),
    why: "マイコンの ADC は 3.3 V までしか測れず、4.2 V のリチウム電池は測れません。同じ抵抗 2 個で半分に分圧すると、電池電圧は読み値の 2 倍になります。",
    without: "直接つなぐと、測定範囲を超えた部分は読めず、ピンが壊れるおそれもあります。",
    values: [
      [
        "抵抗",
        <>
          100 kΩ を 2 個。常に電流が流れます：<Tex>{String.raw`4.2\,\mathrm{V} / 200\,\mathrm{k\Omega} = 21\,\mathrm{\mu A}`}</Tex>
        </>,
      ],
      ["コンデンサ", "100 nF。ADC のサンプリング時に、近くから電荷を供給する"],
      ["換算", <Tex>{String.raw`V_{\mathrm{BAT}} = V_{\mathrm{ADC}} \times \frac{R_1 + R_2}{R_2}`}</Tex>],
    ],
  },
  {
    value: "relay",
    label: "リレー駆動",
    alt: "マイコンのピンが 1 kΩ の抵抗を介して S8050 トランジスタを駆動し、トランジスタをリレーコイルとグランドの間につなぎ、コイルの両端にフライバックダイオードを逆向きに並列につなぐ",
    width: 280,
    height: 226,
    /*
     * rail 5V (160, 40); coil (160, 50…110) text right from 175; diode (100, 50…110) rot 270, cathode on top, text left ending at 83
     * wires (100, 50)–(160, 50), (100, 110)–(160, 110), (160, 110)–(160, 130); junctions (160, 50), (160, 110)
     * transistor at (146, 160): base (116, 160), collector (160, 130), emitter (160, 190) → ground (160, 200)
     * base resistor (56…116, y 160), text above; port GPIO (50, 160)
     */
    draw: (
      <>
        <Rail x={160} y={40} label="5V" />
        <Wire points={[[160, 40], [160, 50]]} />
        <Wire points={[[100, 50], [160, 50]]} />
        <Wire points={[[100, 110], [160, 110]]} />
        <Wire points={[[160, 110], [160, 130]]} />
        <Wire points={[[160, 190], [160, 200]]} />
        <Wire points={[[50, 160], [56, 160]]} />
        <Junction x={160} y={50} />
        <Junction x={160} y={110} />
        <Inductor x={160} y={80} rot={90} label="K1" value="リレーコイル" />
        <Diode x={100} y={80} rot={270} label="D1" value="1N4148" labelSide="left" />
        <Bjt x={146} y={160} label="Q1" value="S8050" />
        <Resistor x={86} y={160} label="R1" value="1 kΩ" />
        <Port x={50} y={160} label="GPIO" side="left" />
        <Ground x={160} y={200} />
      </>
    ),
    why: "ピンが出せる電流は数 mA ですが、リレーのコイルには数十 mA 必要です。ピンが抵抗を介してトランジスタを駆動し、トランジスタがコイルをオン・オフします。",
    without: "ピンをコイルに直接つなぐと駆動できず、焼損するおそれもあります。フライバックダイオードがないと、オフの瞬間にコイルが作る逆向きの高電圧がトランジスタを破壊します。",
    values: [
      ["トランジスタ", "S8050、または AO3400 のような MOSFET"],
      ["ベース抵抗", "1 kΩ"],
      ["フライバックダイオード", "1N4148 または 1N4007。カソードを電源側につなぐ"],
    ],
  },
]

/** Pick a common building block: see its schematic, why it is there, what breaks without it, and typical values. */
export function BlockExplorerLab() {
  const [value, setValue] = React.useState(BLOCKS[0].value)
  const block = BLOCKS.find((b) => b.value === value) ?? BLOCKS[0]
  return (
    <Lab title="基本回路ずかん" hint="プルダウンから基本回路を 1 つ選んで、どんな形か、なぜ必要か、ふつうどんな値にするかを見ます。" onReset={() => setValue(BLOCKS[0].value)}>
      <LabControls columns={1}>
        <ControlField label="基本回路">
          <Select aria-label="基本回路" className="w-full max-w-64" value={value} onValueChange={setValue} options={BLOCKS.map((b) => ({ value: b.value, label: b.label }))} />
        </ControlField>
      </LabControls>
      <LabStage>
        <Schematic width={block.width} height={block.height} label={block.alt}>
          {block.draw}
        </Schematic>
      </LabStage>
      <div aria-live="polite" className="grid gap-x-8 gap-y-3 px-4 py-3 text-small @xl:grid-cols-2">
        <dl className="flex flex-col gap-3">
          <div>
            <dt className="text-caption text-faint-foreground">なぜ必要か</dt>
            <dd className="mt-0.5">{block.why}</dd>
          </div>
          <div>
            <dt className="text-caption text-faint-foreground">なければどうなるか</dt>
            <dd className="mt-0.5 text-warning">{block.without}</dd>
          </div>
        </dl>
        <div>
          <p className="text-caption text-faint-foreground">代表的な値</p>
          <dl className="mt-1 divide-y">
            {block.values.map(([k, v]) => (
              <div key={k} className="flex gap-3 py-1.5">
                <dt className="w-20 shrink-0 text-muted-foreground">{k}</dt>
                <dd className="min-w-0">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </Lab>
  )
}
