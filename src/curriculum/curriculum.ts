import type { LucideIcon } from "lucide-react"
import { Activity, AudioWaveform, BatteryCharging, Binary, CircuitBoard, Cpu, RadioTower, ScanSearch, Shapes, Thermometer, Triangle, Zap } from "lucide-react"

/*
 * The whole course in one place: stages → chapters → lessons, in learning
 * order. A lesson's text lives in src/content/<chapter id>/<lesson slug>.mdx;
 * everything the site needs to list, link and search it lives here.
 */

export type Level = "入門" | "基礎" | "応用"

export interface LessonMeta {
  slug: string
  title: string
  /** One sentence: what you will be able to do after this lesson. */
  summary: string
  level: Level
  /** Honest reading + playing time. */
  minutes: number
  /** Extra search terms: English names, abbreviations, part numbers. */
  keywords?: string[]
}

export interface Chapter {
  id: string
  title: string
  summary: string
  icon: LucideIcon
  lessons: LessonMeta[]
}

export interface Stage {
  id: string
  title: string
  summary: string
  chapters: Chapter[]
}

export const STAGES: Stage[] = [
  {
    id: "foundations",
    title: "第1段階 · 回路の基礎",
    summary: "ゼロから始めます。電気とは何か、回路をどう計算するか、いちばん身近な部品の使い方。",
    chapters: [
      {
        id: "basics",
        title: "電気の基礎",
        summary: "電圧・電流・抵抗と、それらを結びつけるいくつかの法則。",
        icon: Zap,
        lessons: [
          { slug: "voltage-current-resistance", title: "電圧・電流・抵抗", summary: "水の流れにたとえて、回路のもっとも基本的な3つの量を理解する。", level: "入門", minutes: 10, keywords: ["voltage", "current", "resistance", "ボルト", "アンペア", "オーム"] },
          { slug: "ohms-law", title: "オームの法則", summary: "2つの量がわかれば、残りの1つを計算できる。", level: "入門", minutes: 8, keywords: ["ohm's law", "V=IR", "電圧電流特性"] },
          { slug: "power-energy", title: "電力とエネルギー", summary: "部品がどれだけ発熱するか、電池がどれだけ持つかを計算する。", level: "入門", minutes: 8, keywords: ["power", "energy", "ワット", "ジュール", "mAh", "駆動時間"] },
          { slug: "series-parallel", title: "直列と並列", summary: "もっとも基本的な2つの接続方法を理解し、合成抵抗を計算する。", level: "入門", minutes: 10, keywords: ["series", "parallel", "合成抵抗"] },
          { slug: "voltage-divider", title: "分圧回路とキルヒホッフの法則", summary: "2本の抵抗で欲しい電圧を作り、回路の方程式を立てられるようになる。", level: "基礎", minutes: 12, keywords: ["voltage divider", "KVL", "KCL", "kirchhoff", "負荷効果"] },
        ],
      },
      {
        id: "components",
        title: "基本の部品",
        summary: "抵抗・コンデンサ・インダクタと各種スイッチ。見分け方と選び方。",
        icon: Shapes,
        lessons: [
          { slug: "resistors", title: "抵抗器", summary: "カラーコードを読み、パッケージを見分け、抵抗値と電力定格を選ぶ。", level: "入門", minutes: 10, keywords: ["resistor", "カラーコード", "E24", "0603", "チップ部品", "プルアップ"] },
          { slug: "capacitors", title: "コンデンサ", summary: "充放電と時定数を理解し、バイパスコンデンサがあちこちにある理由を知る。", level: "基礎", minutes: 12, keywords: ["capacitor", "RC", "時定数", "バイパス", "電解コンデンサ", "MLCC", "デカップリング"] },
          { slug: "inductors", title: "インダクタ", summary: "電流は急に変えられない：インダクタのエネルギー蓄積、フリーホイール、逆起電力。", level: "基礎", minutes: 10, keywords: ["inductor", "RL", "フライバックダイオード", "ビーズ", "トランス", "還流ダイオード"] },
          { slug: "switches-relays", title: "スイッチ・リレー・保護部品", summary: "タクトスイッチ、リレー、ヒューズ、TVS を知り、それぞれが何を防ぐのかを理解する。", level: "入門", minutes: 8, keywords: ["switch", "relay", "fuse", "TVS", "タクトスイッチ", "チャタリング", "リセッタブルヒューズ", "ポリスイッチ"] },
        ],
      },
      {
        id: "ac-signals",
        title: "交流と信号",
        summary: "電圧が時間とともに変化すると、回路に「周波数」という新しい軸が加わる。",
        icon: AudioWaveform,
        lessons: [
          { slug: "waveforms", title: "波形とそのパラメータ", summary: "振幅・周波数・位相・実効値・デューティ比を読み取る。", level: "基礎", minutes: 10, keywords: ["waveform", "sine", "RMS", "実効値", "ピークツーピーク", "周期", "位相"] },
          { slug: "impedance", title: "容量性リアクタンス・誘導性リアクタンス・インピーダンス", summary: "コンデンサとインダクタは、周波数によって「抵抗」の大きさが変わる。", level: "基礎", minutes: 12, keywords: ["impedance", "reactance", "フェーザ", "phasor"] },
          { slug: "rc-filters", title: "RC フィルタ", summary: "抵抗1本とコンデンサ1個で、欲しい周波数だけを残す。", level: "基礎", minutes: 12, keywords: ["low pass", "high pass", "カットオフ周波数", "ボード線図", "bode", "ローパス", "ハイパス"] },
          { slug: "resonance", title: "LC 共振", summary: "インダクタとコンデンサがエネルギーをやり取りし、ある周波数で「鳴る」。", level: "応用", minutes: 10, keywords: ["resonance", "RLC", "Q値", "品質係数", "バンドパス", "共振周波数"] },
          { slug: "spectrum", title: "スペクトルとデシベル", summary: "どんな波形も正弦波の重ね合わせ。大きさを dB で表す。", level: "応用", minutes: 12, keywords: ["spectrum", "fourier", "フーリエ", "高調波", "dB", "decibel", "FFT"] },
        ],
      },
    ],
  },
  {
    id: "analog",
    title: "第2段階 · 半導体とアナログ回路",
    summary: "回路に「制御」する力を与える：スイッチング、増幅、安定化。",
    chapters: [
      {
        id: "semiconductors",
        title: "半導体素子",
        summary: "ダイオード、トランジスタ、MOSFET の仕組みと、スイッチとしての使い方。",
        icon: Triangle,
        lessons: [
          { slug: "diodes", title: "ダイオード", summary: "電流の一方通行弁：電圧電流特性、順方向電圧、よくある使い方。", level: "基礎", minutes: 10, keywords: ["diode", "PN接合", "ショットキー", "schottky", "順方向電圧", "1N4148"] },
          { slug: "leds-zeners", title: "LED とツェナーダイオード", summary: "LED の電流制限抵抗を計算し、ツェナーダイオードで基準電圧を得る。", level: "基礎", minutes: 10, keywords: ["LED", "zener", "電流制限抵抗", "ツェナー", "TL431"] },
          { slug: "bjt", title: "バイポーラトランジスタ（BJT）", summary: "小さな電流で大きな電流を制御する：遮断・増幅・飽和の3つの状態。", level: "基礎", minutes: 14, keywords: ["BJT", "NPN", "PNP", "transistor", "β", "hFE", "飽和", "S8050"] },
          { slug: "mosfet", title: "MOSFET", summary: "電圧で制御するスイッチ：しきい値電圧、オン抵抗、駆動方法。", level: "基礎", minutes: 12, keywords: ["MOSFET", "NMOS", "PMOS", "Rds(on)", "Vgs", "ゲート", "ローサイドスイッチ", "ハイサイドスイッチ"] },
        ],
      },
      {
        id: "analog",
        title: "アナログ回路",
        summary: "オペアンプとトランジスタで組む、増幅器・コンパレータ・発振器。",
        icon: Activity,
        lessons: [
          { slug: "opamp-basics", title: "オペアンプ入門", summary: "2つの黄金則で、ほとんどのオペアンプ回路が読めるようになる。", level: "基礎", minutes: 12, keywords: ["op-amp", "オペアンプ", "仮想短絡", "イマジナリーショート", "コンパレータ", "comparator", "LM358"] },
          { slug: "opamp-circuits", title: "オペアンプの定番回路", summary: "反転・非反転・ボルテージフォロワ・加算：ゲインは2本の抵抗で決まる。", level: "応用", minutes: 14, keywords: ["inverting", "non-inverting", "follower", "ゲイン", "差動増幅", "クリッピング", "レールtoレール"] },
          { slug: "transistor-amplifier", title: "トランジスタ増幅回路", summary: "トランジスタの動作点を設定し、歪まずに増幅させる。", level: "応用", minutes: 14, keywords: ["common emitter", "エミッタ接地", "バイアス", "動作点", "Q点", "歪み"] },
          { slug: "oscillators-555", title: "発振器と 555 タイマ", summary: "回路が自分でリズムを作る仕組み：RC 発振、555、水晶発振子。", level: "応用", minutes: 12, keywords: ["555", "oscillator", "astable", "無安定マルチバイブレータ", "水晶", "crystal", "シュミットトリガ"] },
        ],
      },
      {
        id: "power",
        title: "電源",
        summary: "どの回路もまず給電から：整流、安定化、電池。",
        icon: BatteryCharging,
        lessons: [
          { slug: "rectifiers", title: "整流と平滑", summary: "交流を直流に変える：半波・全波・ブリッジと平滑コンデンサ。", level: "基礎", minutes: 12, keywords: ["rectifier", "bridge", "ブリッジダイオード", "リップル", "ripple", "平滑コンデンサ"] },
          { slug: "linear-regulators", title: "リニアレギュレータ", summary: "LDO の安定化の仕組み、熱くなる理由、使うべきでない場面。", level: "基礎", minutes: 10, keywords: ["LDO", "7805", "AMS1117", "ドロップアウト電圧", "dropout", "放熱"] },
          { slug: "switching-regulators", title: "スイッチング電源：Buck と Boost", summary: "インダクタと高速スイッチで、効率よく降圧・昇圧する。", level: "応用", minutes: 14, keywords: ["buck", "boost", "DC-DC", "デューティ比", "インダクタ電流", "同期整流", "効率"] },
          { slug: "batteries", title: "電池と充電", summary: "容量・放電曲線・リチウムイオン電池の充電過程を読み解く。", level: "基礎", minutes: 10, keywords: ["battery", "lithium", "リチウムイオン電池", "18650", "CC/CV", "内部抵抗", "保護回路", "TP4056"] },
        ],
      },
    ],
  },
  {
    id: "systems",
    title: "第3段階 · デジタル・マイコン・センサー",
    summary: "0 と 1 から、世界を感知するシステムまで。",
    chapters: [
      {
        id: "digital",
        title: "デジタル回路",
        summary: "論理ゲート、フリップフロップ、そしてアナログとデジタルをつなぐインターフェース。",
        icon: Binary,
        lessons: [
          { slug: "logic-gates", title: "論理レベルと論理ゲート", summary: "High と Low がどう 1 と 0 を表すか、7種類のゲートの役割。", level: "入門", minutes: 10, keywords: ["logic gate", "AND", "OR", "NOT", "NAND", "XOR", "真理値表", "TTL", "CMOS", "74HC"] },
          { slug: "combinational", title: "2進数と組み合わせ回路", summary: "ゲート回路で加算・デコード・選択を行う。", level: "基礎", minutes: 12, keywords: ["binary", "adder", "加算器", "decoder", "デコーダ", "mux", "16進数", "7セグメント"] },
          { slug: "sequential", title: "フリップフロップと順序回路", summary: "回路が記憶を持つ：フリップフロップ、カウンタ、シフトレジスタ。", level: "基礎", minutes: 12, keywords: ["flip-flop", "Dフリップフロップ", "counter", "shift register", "クロック", "74HC595", "レジスタ"] },
          { slug: "adc-dac", title: "ADC と DAC", summary: "サンプリング、量子化、分解能、そしてエイリアシングとは何か。", level: "基礎", minutes: 12, keywords: ["ADC", "DAC", "サンプリングレート", "分解能", "量子化", "aliasing", "ナイキスト", "基準電圧"] },
          { slug: "pwm", title: "PWM（パルス幅変調）", summary: "オンとオフだけで、中間の明るさや速度を得る。", level: "入門", minutes: 8, keywords: ["PWM", "duty cycle", "デューティ比", "調光", "サーボ", "モータ速度制御"] },
        ],
      },
      {
        id: "mcu",
        title: "マイコンと通信インターフェース",
        summary: "マイコンのピンの使い方と、チップ同士の会話のしかた。",
        icon: Cpu,
        lessons: [
          { slug: "gpio", title: "マイコンと GPIO", summary: "プッシュプル、オープンドレイン、プルアップ/プルダウン、ボタンと LED の接続。", level: "入門", minutes: 12, keywords: ["GPIO", "MCU", "プルアップ", "プルダウン", "pull-up", "オープンドレイン", "open drain", "プッシュプル", "チャタリング", "Arduino", "STM32", "ESP32"] },
          { slug: "uart", title: "UART シリアル通信", summary: "2本の線と、あらかじめ決めたボーレート：1フレームのデータはこうなっている。", level: "基礎", minutes: 10, keywords: ["UART", "serial", "ボーレート", "baud", "TX", "RX", "スタートビット", "RS-232", "USBシリアル変換"] },
          { slug: "i2c", title: "I²C バス", summary: "2本の線で多数のチップをつなぐ：アドレス、ACK、プルアップ抵抗。", level: "基礎", minutes: 12, keywords: ["I2C", "IIC", "SDA", "SCL", "ACK", "スレーブアドレス", "プルアップ抵抗"] },
          { slug: "spi", title: "SPI バス", summary: "4本線の高速同期通信：クロックの極性と位相。", level: "基礎", minutes: 10, keywords: ["SPI", "MOSI", "MISO", "SCK", "CS", "CPOL", "CPHA", "チップセレクト"] },
          { slug: "buses-overview", title: "CAN・RS-485・USB 概観", summary: "より遠くまで、よりノイズに強く届くバスと、インターフェースの選び方。", level: "応用", minutes: 10, keywords: ["CAN", "RS-485", "USB", "差動信号", "終端抵抗", "1-Wire", "I2S"] },
        ],
      },
      {
        id: "sensors",
        title: "センサー",
        summary: "温度・光・動き・力を電気信号に変え、マイコンに読み込む。",
        icon: Thermometer,
        lessons: [
          { slug: "sensor-basics", title: "センサーと信号調整", summary: "感度・レンジ・精度・分解能、そして信号を ADC に送る方法。", level: "基礎", minutes: 10, keywords: ["sensor", "感度", "精度", "分解能", "信号調整", "キャリブレーション", "フィルタ"] },
          { slug: "temperature", title: "温度センサー", summary: "サーミスタ、デジタル温度 IC、熱電対：それぞれの向き不向き。", level: "基礎", minutes: 10, keywords: ["NTC", "thermistor", "サーミスタ", "DS18B20", "熱電対", "PT100", "B定数"] },
          { slug: "light-distance", title: "光センサーと距離センサー", summary: "CdS、フォトダイオード、赤外線、超音波測距。", level: "基礎", minutes: 12, keywords: ["LDR", "photodiode", "CdS", "光センサー", "赤外線", "超音波", "HC-SR04", "ToF", "飛行時間"] },
          { slug: "motion", title: "動きと位置のセンサー", summary: "加速度センサー、ジャイロ、ホール素子、エンコーダ。", level: "応用", minutes: 12, keywords: ["IMU", "accelerometer", "gyroscope", "MPU6050", "ホール", "hall", "encoder", "エンコーダ", "地磁気センサー"] },
          { slug: "force-environment", title: "力・圧力・環境センサー", summary: "ひずみゲージとブリッジで重さを量る方法、湿度・気圧・ガスの測り方。", level: "応用", minutes: 12, keywords: ["strain gauge", "ひずみゲージ", "ホイートストンブリッジ", "HX711", "重量測定", "湿度", "気圧", "BME280", "ガス"] },
        ],
      },
    ],
  },
  {
    id: "practice",
    title: "第4段階 · 無線と設計の実践",
    summary: "RF の入門から、学んだことを回路図と基板にするところまで。",
    chapters: [
      {
        id: "rf",
        title: "RF と無線",
        summary: "信号が導線を離れたあと：電磁波、変調、アンテナ、整合。",
        icon: RadioTower,
        lessons: [
          { slug: "em-waves", title: "電磁波と電波スペクトル", summary: "周波数と波長、そして各周波数帯が何に使われているか。", level: "基礎", minutes: 10, keywords: ["RF", "wavelength", "波長", "周波数帯", "2.4G", "Sub-GHz", "ISM"] },
          { slug: "modulation", title: "変調：情報を搬送波にのせる", summary: "AM・FM・PM、そしてデジタル変調とコンスタレーション。", level: "応用", minutes: 14, keywords: ["modulation", "AM", "FM", "ASK", "FSK", "PSK", "QAM", "コンスタレーション", "帯域幅"] },
          { slug: "antennas", title: "アンテナ", summary: "アンテナはどうやって電流を電磁波に変えるのか：長さ、指向性、利得。", level: "応用", minutes: 12, keywords: ["antenna", "dipole", "ダイポール", "利得", "dBi", "指向性", "偏波", "基板アンテナ"] },
          { slug: "transmission-lines", title: "伝送線路とインピーダンス整合", summary: "なぜ 50 Ω なのか、整合していないと信号はどう反射するのか。", level: "応用", minutes: 14, keywords: ["transmission line", "50オーム", "反射", "定在波比", "VSWR", "リターンロス", "スミスチャート", "特性インピーダンス", "マイクロストリップ"] },
          { slug: "link-budget", title: "リンクバジェットと代表的な無線技術", summary: "電波がどこまで届くかを計算する。Wi-Fi・Bluetooth・LoRa・NFC の位置づけ。", level: "応用", minutes: 12, keywords: ["link budget", "dBm", "受信感度", "伝搬損失", "Wi-Fi", "BLE", "Bluetooth", "LoRa", "NFC", "Zigbee"] },
        ],
      },
      {
        id: "schematics",
        title: "回路図を読む",
        summary: "見慣れない回路図を、知っている小さなブロックに分解する。",
        icon: ScanSearch,
        lessons: [
          { slug: "symbols", title: "回路図記号", summary: "よく使う記号を覚え、JIS/IEC 式と ANSI 式の2つの描き方を見分ける。", level: "入門", minutes: 10, keywords: ["symbol", "記号", "リファレンス番号", "JIS", "IEC", "ANSI"] },
          { slug: "reading-schematics", title: "回路図の読み方", summary: "ネットラベル、電源記号、バス：信号の流れに沿って読む。", level: "基礎", minutes: 12, keywords: ["schematic", "net label", "ネットラベル", "電源記号", "ブロック図", "信号の流れ"] },
          { slug: "common-blocks", title: "よくある単位回路", summary: "デカップリング、リセット、水晶、レベル変換、逆接続保護：見ればわかるようになる。", level: "基礎", minutes: 14, keywords: ["decoupling", "デカップリング", "リセット回路", "レベル変換", "逆接続保護", "ESD", "インジケータ", "自動書き込み回路"] },
          { slug: "datasheets", title: "データシートを読む", summary: "絶対最大定格、標準値、グラフ：どこから読み始めるか。", level: "基礎", minutes: 10, keywords: ["datasheet", "データシート", "絶対最大定格", "標準値", "仕様書", "ピン配置"] },
        ],
      },
      {
        id: "design",
        title: "回路と PCB の設計",
        summary: "アイデアから動く基板まで、そしてデバッグの方法。",
        icon: CircuitBoard,
        lessons: [
          { slug: "design-flow", title: "要求から回路へ：設計の流れ", summary: "要求、ブロック図、部品選定、回路図、PCB、試作、デバッグまでの全工程。", level: "基礎", minutes: 10, keywords: ["design flow", "部品選定", "BOM", "ブロック図", "試作", "EDA", "KiCad", "立創EDA"] },
          { slug: "pcb-basics", title: "PCB の基礎", summary: "層、配線、ビア、フットプリント。配線幅はどれくらいにするか。", level: "基礎", minutes: 12, keywords: ["PCB", "配線", "ビア", "via", "銅厚", "配線幅", "フットプリント", "シルク", "レジスト", "4層基板"] },
          { slug: "layout-emc", title: "レイアウト・グランド・EMC", summary: "電流は必ず戻ってくる：リターン経路、デカップリングループ、ノイズ。", level: "応用", minutes: 14, keywords: ["layout", "grounding", "グランド", "リターン経路", "EMC", "EMI", "グランドプレーン", "クロストーク"] },
          { slug: "measurement", title: "測定器とデバッグ", summary: "テスタ、オシロスコープ、ロジックアナライザの使い方と、基板が動かないときにまず調べること。", level: "基礎", minutes: 12, keywords: ["multimeter", "oscilloscope", "テスタ", "マルチメータ", "オシロスコープ", "ロジックアナライザ", "トリガ", "プローブ", "デバッグ"] },
        ],
      },
    ],
  },
]

export interface LessonRef {
  stage: Stage
  chapter: Chapter
  lesson: LessonMeta
  /** "basics/ohms-law": the lesson's id everywhere (URL, progress, content path). */
  key: string
  /** Position in the whole course, from 0. */
  index: number
}

export const CHAPTERS: Chapter[] = STAGES.flatMap((s) => s.chapters)

export const LESSONS: LessonRef[] = STAGES.flatMap((stage) =>
  stage.chapters.flatMap((chapter) => chapter.lessons.map((lesson) => ({ stage, chapter, lesson, key: `${chapter.id}/${lesson.slug}`, index: 0 }))),
).map((ref, index) => ({ ...ref, index }))

const byKey = new Map(LESSONS.map((l) => [l.key, l]))

export function findLesson(chapterId: string | undefined, slug: string | undefined): LessonRef | undefined {
  return byKey.get(`${chapterId}/${slug}`)
}

export function findChapter(chapterId: string | undefined): { stage: Stage; chapter: Chapter } | undefined {
  for (const stage of STAGES) {
    const chapter = stage.chapters.find((c) => c.id === chapterId)
    if (chapter) return { stage, chapter }
  }
  return undefined
}

export const lessonPath = (key: string) => `/learn/${key}`
export const chapterPath = (chapterId: string) => `/learn/${chapterId}`
