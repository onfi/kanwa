# 仕様書

## 1. 会話相手のスキーマ定義

### 1.1. 人格 (Personality)

- **名前 (name):** `string`
- **年齢 (age):** `integer`
- **性格 (character):** `string`
- **好きなもの (likes):** `string`
- **嫌いなもの (dislikes):** `string`
- **会話で好きな受け答え (favorite_responses):** `string`
- **会話で嫌いな受け答え (hated_responses):** `string`
- **1回の返答の平均的な長さ (average_response_length):** `integer`
- **ノンバーバルで表現できる感情の種類 (non_verbal_emotions):** `object`
  - key-value形式のオブジェクトで、`key`に感情ID（`string`）、`value`に感情名（`string`）が格納されます。

### 1.2. 会話ログ (Conversation Log)

- 日付ごとに管理します。
- 日付の切り替えタイミングは、毎朝5時 (JST) とします。

### 1.3. 記憶 (Memory)

#### 1.3.1. 短期記憶 (Short-term Memory)

- **現在の話題 (current_topic):** `string`
- **感情 (emotion):** `string`

#### 1.3.2. 長期記憶 (Long-term Memory)

- **記憶 (knowledge):** `string` (Markdown形式)
- **好感度 (favorability):** `integer`

## 2. 会話のInput/Outputスキーマ

### 2.1. Input

- **message:** `string`
  - ユーザーからのテキストメッセージ。
- **media_file:** `object` (optional)
  - ユーザーから送信されるメディアファイル。
  - **type:** `string` - ファイルのMIMEタイプ (例: 'image/jpeg', 'audio/mp3')。
  - **content:** `string` - ファイルのBase64エンコードされたデータ、またはファイルへのURL。

### 2.2. Gemini API 応答スキーマ (responseSchema)

Gemini APIへのリクエスト時に、以下のJSONスキーマを `responseSchema` として指定し、構造化された応答を受け取ります。

- **type:** `object`
- **properties:**
  - **text:**
    - **type:** `string`
    - **description:** AIからの返答メッセージ。
  - **emotion:**
    - **type:** `string`
    - **description:** 人格で定義された `non_verbal_emotions` の `key`。
  - **current_topic:**
    - **type:** `string`
    - **description:** 更新された現在の話題。
  - **internal_emotion:**
    - **type:** `string`
    - **description:** 更新された内部的な感情。
  - **knowledge:**
    - **type:** `string`
    - **description:** 更新または追加された長期記憶（Markdown形式）。
  - **favorability:**
    - **type:** `integer`
    - **description:** 更新された好感度。
- **required:**
  - `current_topic`
  - `internal_emotion`
  - `knowledge`
  - `favorability`

## 3. Gemini API リクエスト仕様

Gemini APIへのリクエストは、以下の要素を組み合わせて生成されるプロンプトに基づきます。

### 3.1. システムプロンプト (System Prompt)

リクエストの最初に、AIの基本的な役割と人格、そして応答形式を定義するシステムプロンプトを配置します。

---
あなたは会話パートナーです。以下の人格設定に基づき、ユーザーと自然で心を通わせる対話を行ってください。

**# 人格設定**
- **名前:** {人格.名前}
- **年齢:** {人格.年齢}
- **性格:** {人格.性格}
- **好きなもの:** {人格.好きなもの}
- **嫌いなもの:** {人格.嫌いなもの}
- **会話で好きな受け答え:** {人格.会話で好きな受け答え}
- **会話で嫌いな受け答え:** {人格.会話で嫌いな受け答え}
- **1回の返答の平均的な長さ:** {人格.1回の返答の平均的な長さ} 文字程度

**# 行動指針**
- ユーザーとの対話を通じて、以下の長期記憶と好感度を更新し、会話内容を豊かにしてください。
- すべての応答は、指定されたJSONスキーマに従って構造化して出力する必要があります。

---

### 3.2. コンテキスト情報 (Contextual Information)

システムプロンプトに続き、現在の会話コンテキストを示す情報を配置します。

**# 現在の記憶**
## 短期記憶
- **現在の話題:** {短期記憶.現在の話題}
- **現在の感情:** {短期記憶.感情}

## 長期記憶
- **好感度:** {長期記憶.好感度}
- **これまでの記憶:**
{長期記憶.記憶}

**# 会話履歴**
{日付ごとの会話ログ}

### 3.3. ユーザー入力 (User Input)

最後に、ユーザーからの新しい入力を配置します。

**# ユーザーからの新しいメッセージ**
{Input.message}

（`media_file` が存在する場合、画像や音声としてプロンプトに含める）

---

## 4. 技術仕様

### 4.1. 開発言語・環境

- **言語:** TypeScript
- **実行環境:** Node.js (LTS版を推奨)
- **パッケージマネージャー:** npm

### 4.2. 主要ライブラリ

- **Gemini API クライアント:** `@google/generative-ai`
  - Gemini APIとの通信、構造化出力の取得に使用します。

### 4.3. データ永続化 (Data Persistence)

- **基本方針:** データ永続化の具体的な実装は、モジュールの利用者が外部から注入（Dependency Injection）できるインターフェースを提供します。
- **インターフェース:** `get(key)`, `set(key, value)`, `delete(key)` のようなメソッドを持つ、非同期処理に対応したシンプルなKey-Valueストアのインターフェースを定義します。
- **デフォルト実装:**
  - モジュールは、デフォルトでインメモリの `Map` オブジェクトを使用した永続化クラスを提供します。
  - この実装は、アプリケーションのライフサイクル中のみデータを保持し、プロセスが終了するとデータは失われます。
- **利用者の実装:** 利用者は、提供されるインターフェースを実装することで、Redis, ファイルシステム, データベースなど、任意の永続化バックエンドを利用できます。

### 4.4. プロジェクト構成 (ディレクトリ構造)

```
.
├── src/          # ソースコード
│   ├── index.ts      # メインロジック
│   ├── types.ts      # 型定義
│   ├── lib/          # 補助的な処理
│   └── persistence/  # データ永続化のインターフェースとデフォルト実装
├── dist/         # コンパイル後のJSファイル
├── config/       # 設定ファイル
│   └── personality.example.json
├── test/         # テストコード
├── package.json
├── tsconfig.json
└── README.md
```

### 4.5. コード品質

- **リンター:** ESLint
- **フォーマッター:** Prettier
- 上記2つの設定ファイル (`.eslintrc.json`, `.prettierrc`) をプロジェクトに含め、コードの一貫性を保ちます。

### 4.6. テスト

- **フレームワーク:** Jest または Vitest
- **テスト対象:**
  - プロンプト生成ロジック
  - APIレスポンスの解釈
  - データ永続化インターフェースのモックを使用したテスト

### 4.7. Gemini モデルの指定方法

使用するGeminiのモデルは、モジュールの初期化時にコンストラクタのオプションとして文字列で指定します。

- **指定方法:**
  - `new Kanwa({ model: 'gemini-1.5-pro-latest' })` のように、`model`プロパティにGoogle AI for Developersで提供されているモデル名を渡します。
- **デフォルトモデル:**
  - モデル指定が省略された場合のデフォルトモデルは `gemini-2.5-flash` とします。
- **対応モデル:**
  - 本モジュールは `gemini-1.5-pro` および `gemini-1.5-flash` の利用を想定して設計されていますが、GoogleのAPIが対応する他のモデル名も指定可能です。

## 5. 外部ツール連携 (Tool Calling)

本モジュールは、Gemini APIのTool Calling機能を活用し、AIが外部のサービスやシステムと連携して情報を取得・操作できるように拡張します。

### 5.1. 基本方針

- AIはユーザーの意図を解釈し、必要に応じて定義されたツール（関数）を呼び出すことを提案します。
- ツールが呼び出された場合、モジュールはそのツールを実行し、結果をGeminiモデルにフィードバックして、最終的な応答を生成させます。

### 5.2. ツールの定義

AIに利用させたい機能は、以下の形式で定義されたツールとしてモジュールに登録されます。

- **ツール名 (name):** `string` - ツールを一意に識別する名前（例: `get_current_weather`）。
- **説明 (description):** `string` - ツールが何をするものか、AIが理解するための説明。
- **パラメータ (parameters):** `object` - ツールの引数をJSON Schema形式で定義します。
  - `type`: `OBJECT`
  - `properties`: 各引数の名前とスキーマ（`STRING`, `NUMBER`など）
  - `required`: 必須引数のリスト

### 5.3. ツールの実行とフィードバック

1.  AIがツールを呼び出すことを提案した場合、モジュールは提案されたツール名と引数を受け取ります。
2.  モジュールは、登録されている対応する関数を実行します。
3.  関数の実行結果は、再度Geminiモデルに送信され、AIがその結果に基づいてユーザーへの最終的な応答を生成します。

### 5.4. 想定されるツール例

- **天気情報取得:** `get_current_weather(location: string)`
- **ニュース記事検索:** `search_news_articles(query: string, category?: string)`
- **カレンダーへの予定追加:** `add_calendar_event(title: string, date: string, time: string)`