/**
 * @description データ永続化のためのKey-Valueストアインターフェース。利用者はこのインターフェースを実装することで、任意のストレージ（ファイル、DB、Redisなど）をバックエンドとして利用できる。
 */
export interface Persistence {
  /**
   * @description 指定されたキーに対応する値を取得する
   * @param key 取得する値のキー
   * @returns 取得した値、または存在しない場合はundefined
   */
  get<T>(key: string): Promise<T | undefined>;

  /**
   * @description 指定されたキーに値を保存する
   * @param key 保存する値のキー
   * @param value 保存する値
   */
  set<T>(key: string, value: T): Promise<void>;

  /**
   * @description 指定されたキーの値を削除する
   * @param key 削除する値のキー
   */
  delete(key: string): Promise<void>;
}

/**
 * @description ノンバーバルで表現できる感情の種類を定義するオブジェクト。
 * @property {string} key - 感情を一意に識別するID（例: "joy"）。
 * @property {string} value - 感情の具体的な説明（例: "喜び"）。
 * @example { joy: '喜び', anger: '怒り' }
 */
export type NonVerbalEmotions = {
  [key: string]: string;
};

/**
 * @description AIの人格を定義するスキーマ
 */
export interface Personality {
  /**
   * @description システムプロンプト
   */
  prompt: string;
  /**
   * @description AIの名前
   */
  name: string;
  /**
   * @description AIの年齢
   */
  age: number;
  /**
   * @description AIの性格（自由記述）
   * @example "明るく元気で、少しおっちょこちょい"
   */
  character: string;
  /**
   * @description AIが好むもの（自由記述）
   */
  likes: string;
  /**
   * @description AIが嫌うもの（自由記述）
   */
  dislikes: string;
  /**
   * @description AIが会話で好む受け答えの傾向（自由記述）
   */
  favorite_responses: string;
  /**
   * @description AIが会話で嫌う受け答えの傾向（自由記述）
   */
  hated_responses: string;
  /**
   * @description AIがノンバーバルに表現できる感情の種類
   */
  non_verbal_emotions: NonVerbalEmotions;
}

/**
 * @description 現在の会話コンテキストにおける短期的な記憶
 */
export interface ShortTermMemory {
  /**
   * @description 現在の会話の主要な話題
   */
  current_topic: string;
  /**
   * @description 現在の会話におけるAIの内部的な感情
   */
  internal_emotion: string;
}

/**
 * @description 会話を通じて蓄積される長期的な記憶
 */
export interface LongTermMemory {
  /**
   * @description ユーザーに関する情報や過去の重要な出来事など、AIが記憶している知識ベース。Markdown形式で記述される。
   */
  knowledge: string;
  /**
   * @description ユーザーに対するAIの印象
   */
  impression: string;
}

/**
 * @description 短期記憶と長期記憶をまとめた、AIの記憶全体を表すオブジェクト
 */
export interface Memory {
  short_term: ShortTermMemory;
  long_term: LongTermMemory;
}

/**
 * @description 会話の1ターン（ユーザーの発話とAIの応答）を表すオブジェクト
 */
export interface Turn {
  /**
   * @description ユーザーからの入力情報
   */
  user: UserInput;
  /**
   * @description AIからの応答
   */
  model: ApiResponse;
  /**
   * @description このターンが発生した日時のタイムスタンプ
   */
  timestamp: number;
}

/**
 * @description 会話の全履歴。日付 (YYYY-MM-DD) をキーとし、その日の会話ターンの配列を値として持つ。
 */
export type ConversationLog = {
  [date: string]: Turn[];
};

/**
 * @description ユーザーからの入力を表すオブジェクト
 */
export interface UserInput {
  /**
   * @description ユーザーからのテキストメッセージ
   */
  message?: string;
  /**
   * @description ユーザーから任意で送信されるメディアファイル
   */
  media_file?: MediaFile;
  /**
   * @description システムプロンプトかどうか
   */
  system?: boolean;
}

/**
 * @description ユーザーから送信されるメディアファイルの詳細
 */
export interface MediaFile {
  /**
   * @description ファイルのMIMEタイプ
   * @example "image/jpeg"
   */
  type: string;
  /**
   * @description ファイルの本体。Base64エンコードされた文字列、またはファイルへのURL。
   */
  content: string;
}

/**
 * @description Gemini APIからの構造化された応答
 */
export interface ApiResponse {
  /**
   * @description AIからの返答メッセージ（発話内容）
   */
  text?: string;
  /**
   * @description AIが示すノンバーバルな感情表現。`Personality.non_verbal_emotions` で定義されたキーが入る。
   */
  emotion?: string;
  /**
   * @description この応答によって更新された、現在の会話の話題
   */
  current_topic: string;
  /**
   * @description この応答によって更新された、AIの内部的な感情
   */
  internal_emotion: string;
  /**
   * @description この応答によって更新または追加された、AIの長期記憶
   */
  knowledge: string;
  /**
   * @description この応答によって更新された、ユーザーに対する長期的な印象
   */
  impression: string;
}

/**
 * @description ロギングのためのインターフェース。
 */
export interface Logger {
  debug(message: string, ...args: any[]): void;
  info(message: string, ...args: any[]): void;
  warn(message: string, ...args: any[]): void;
  error(message: string, ...args: any[]): void;
}

/**
 * @description `Kanwa`モジュールのコンストラクタに渡す初期設定オプション
 */
export interface KanwaOptions {
  /**
   * @description Gemini APIを利用するためのAPIキー
   */
  gemini_api_key: string;
  /**
   * @description AIの人格設定
   */
  personality: Personality;
  /**
   * @description 使用するGeminiモデルの名前
   * @default "gemini-2.5-flash"
   * @example "gemini-1.5-pro-latest"
   */
  model?: string;
  /**
   * @description 記憶や会話ログを永続化するためのストレージ実装。指定されない場合はインメモリで動作する。
   */
  persistence?: Persistence;
  /**
   * @description ロガーオブジェクト。指定されない場合はログ出力を行わない。
   */
  logger?: Logger;
}
