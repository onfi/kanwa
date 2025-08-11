import { GoogleGenAI, Part, Content, Models } from '@google/genai';

import {
  KanwaOptions,
  Persistence,
  Memory,
  ConversationLog,
  UserInput,
  ApiResponse,
  Personality,
  Turn,
  Logger,
} from './types';

// デフォルトのインメモリ永続化ストア
class InMemoryPersistence implements Persistence {
  private store = new Map<string, any>();

  async get<T>(key: string): Promise<T | undefined> {
    return this.store.get(key);
  }

  async set<T>(key: string, value: T): Promise<void> {
    this.store.set(key, value);
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
  }
}

export class Kanwa {
  private options: KanwaOptions;
  private geminiModel: Models;
  private persistence: Persistence;
  private logger: Logger;
  private prevModelMessage: string | null = null; // 直前のAIの応答
  private prevUserMessage: string | null = null; // 直前のユーザーの入力

  constructor(options: KanwaOptions) {
    this.options = {
      ...options,
      model: options.model || 'gemini-2.5-flash', // デフォルトモデル
    };

    // 永続化ストアの初期化
    this.persistence = options.persistence || new InMemoryPersistence();

    // ロガーの初期化
    this.logger = options.logger || {
      debug: () => {}, 
      info: () => {}, 
      warn: () => {}, 
      error: () => {}, 
    };

    // Geminiクライアントの初期化
    try {
      const genAI = new GoogleGenAI({ apiKey: this.options.gemini_api_key });
      this.geminiModel = genAI.models;
      this.logger.debug('geminiModel object:', this.geminiModel);
    } catch (error) {
      this.logger.error('Error initializing Gemini client:', error);
      throw error;
    }
  }

  /**
   * @returns personality
   */
  public get personality(): Personality {
    return this.options.personality;
  }

  /**
   * ユーザーと対話し、応答を返す
   * @param input ユーザーからの入力
   * @returns AIからの応答
   */
  public async talk(input: UserInput): Promise<ApiResponse> {
    this.logger.debug('Starting talk method.');
    // 1. 記憶と会話ログをロード
    const memory = await this._loadMemory();
    const log = await this._loadConversationLog();


    // 2. プロンプトを生成
    const contents = this._buildPrompt(this.options.personality, memory, log, input);
    this.logger.debug('Generated prompt contents:', JSON.stringify(contents, null, 2));

    // 3. Gemini APIにリクエスト
    try {
      this.logger.debug('Sending request to Gemini API...');
      this.logger.debug('Contents being sent to Gemini API:', JSON.stringify(contents, null, 2));
      let result;
      try {
        result = await this.geminiModel.generateContent({
          model: 'gemini-2.5-flash',
          contents,
          config: {
            responseMimeType: 'application/json',
            responseSchema:  {
              "type": "object",
              "properties": {
                "text": {
                  "type": "string",
                  "description": "発話内容"
                },
                "emotion": {
                  "type": "string",
                  "enum": Object.keys(this.options.personality.non_verbal_emotions),
                  "description": "ノンバーバルな感情表現"
                },
                "current_topic": {
                  "type": "string",
                  "description": "現在の会話の話題。なるべく詳細に"
                },
                "internal_emotion": {
                  "type": "string",
                  "description": "AIの内部的な感情"
                },
                "knowledge": {
                  "type": "string",
                  "description": "AIの長期記憶のknowledge。ユーザーに関する重要な情報のみ最大800文字で保存し、長期記憶のknowledgeを整理しながら引き継ぐ"
                },
                "impression": {
                  "type": "string",
                  "description": "AIの長期記憶のimpression。長期記憶のimpressionを参考に、ユーザをMBTIなど性格を分析する"
                }
              },
              "required": [
                "current_topic",
                "internal_emotion",
                "knowledge",
                "impression"
              ]
            },
          },
        });
      } catch (innerError) {
        this.logger.error('Error during generateContent call:', innerError);
        this.logger.error('Full inner error object:', JSON.stringify(innerError, Object.getOwnPropertyNames(innerError), 2));
        throw innerError; // 外側の catch に再スロー
      }
      this.logger.debug('Received raw result object from Gemini API:', result);
      const responseText = result.text || ''
      this.logger.debug('Received response from Gemini API:', responseText);
      const apiResponse: ApiResponse = JSON.parse(responseText);

      // 4. 記憶と会話ログを更新・保存
      if(!input.system) {
        await this._updateAndSaveState(input, apiResponse, memory, log);
      }

      // 直前の会話を記録
      if (input.message) {
        this.prevUserMessage = input.message;
      }
      if (apiResponse.text) {
        this.prevModelMessage = apiResponse.text;
      }

      return apiResponse;
    } catch (error) {
      this.logger.error('Error during Gemini API call:', error);
      this.logger.error('Full error object:', JSON.stringify(error, Object.getOwnPropertyNames(error), 2));
      // TODO: より堅牢なエラーハンドリング
      throw new Error('Failed to get a response from the AI.');
    }
  }

  private _buildPrompt(personality: Personality, memory: Memory, log: ConversationLog, input: UserInput): Content[] {
    const systemAndContextParts: string[] = [];

    // 1. システムプロンプト
    systemAndContextParts.push(personality.prompt);
    systemAndContextParts.push('\n# 人格設定');
    systemAndContextParts.push(`- 名前: ${personality.name}`);
    systemAndContextParts.push(`- 年齢: ${personality.age}`);
    systemAndContextParts.push(`- 性格: ${personality.character}`);
    systemAndContextParts.push(`- 好きなもの: ${personality.likes}`);
    systemAndContextParts.push(`- 嫌いなもの: ${personality.dislikes}`);
    systemAndContextParts.push(`- 会話で好きな受け答え: ${personality.favorite_responses}`);
    systemAndContextParts.push(`- 会話で嫌いな受け答え: ${personality.hated_responses}`);
    // systemAndContextParts.push('\n# 行動指針');
    // systemAndContextParts.push('- 現在の話題に沿ってユーザーとの対話を対話をしてください。');
    // systemAndContextParts.push('- 現在の話題は会話の流れにそって更新してください。現在の話題が何回続いたかも含め、4回以上続いた場合は、話題を変えることも検討してください');
    // systemAndContextParts.push('- すべての応答は、指定されたJSONスキーマに従って構造化して出力する必要があります。');
    // systemAndContextParts.push('- 短期記憶は頻繁に更新します。');
    // systemAndContextParts.push('- 長期記憶は非常に印象に残る出来事やユーザーのパーソナリティ情報など、特に重要な情報があった場合のみ更新します。なるべく整理した不必要と思われる情報を整理し、800文字程度までに収めてください。');
    // systemAndContextParts.push('- 好感度は20未満は初対面が20、50が通常の友人、60以上がそれより親密な状態。～50までは会話をしていくうちに徐々に上がるが、それ以上は上がったり下がったりする');

    // 2. コンテキスト情報
    systemAndContextParts.push('\n# 現在の記憶');
    systemAndContextParts.push('## 短期記憶');
    systemAndContextParts.push(`- 直前の話題: ${memory.short_term.current_topic}`);
    systemAndContextParts.push(`- 直前の感情: ${memory.short_term.internal_emotion}`);
    systemAndContextParts.push('## 長期記憶');
    systemAndContextParts.push(`### knowledge\n${memory.long_term.knowledge}\n`);
    systemAndContextParts.push(`### impression\n${memory.long_term.impression}\n`);

    const history: Content[] = [];

    // // 3. 会話履歴
    // // ConversationLogからTurnの配列を時系列順に並べる
    // const turns = Object.values(log).flat().sort((a, b) => a.timestamp - b.timestamp);

    // if (turns.length > 0) {
    //     systemAndContextParts.push('\n# 会話履歴');
    //     for (const turn of turns) {
    //         // ユーザーの発言を履歴に追加
    //         const userHistoryParts: Part[] = [{ text: turn.user.message }];
    //         if (turn.user.media_file) {
    //             // TODO: 履歴内のメディアファイルの扱いを検討
    //         }
    //         history.push({ role: 'user', parts: userHistoryParts });

    //         // AIの応答を履歴に追加 (JSON形式で表現)
    //         history.push({ role: 'model', parts: [{ text: JSON.stringify(turn.model) }] });
    //     }
    // }

    // 4. ユーザーの新しい入力
    const userParts: Part[] = [];
    if(input.message) {
      userParts.push({ text: input.message });
    }
    if (input.media_file) {
        // Base64エンコードされたデータとMIMEタイプを抽出
        const match = input.media_file.content.match(/^data:(.+);base64,(.+)$/);
        if (match) {
            userParts.push({
                inlineData: {
                    mimeType: match[1],
                    data: match[2],
                },
            });
        } else {
            console.warn('Unsupported media_file content format. Only data URI is supported.');
        }
    }

    // 5. 全てを結合
    const finalContents: Content[] = [
        { role: 'user', parts: [{ text: systemAndContextParts.join('\n') }] }
    ];
    if (this.prevUserMessage) {
      finalContents.push({ role: 'user', parts: [{ text: this.prevUserMessage }] });
    }
    if (this.prevModelMessage) {
      finalContents.push({ role: 'model', parts: [{ text: this.prevModelMessage}] });
    }
    if(userParts.length > 0) {
      finalContents.push({ role: 'user', parts: userParts });
    };

    return finalContents;
  }

  private async _loadMemory(): Promise<Memory> {
    this.logger.debug('Loading memory from persistence...');
    const memory = (await this.persistence.get<Memory>('memory')) || {
      short_term: { current_topic: '', internal_emotion: '' },
      long_term: { knowledge: '', impression: '' },
    };
    memory.short_term = { current_topic: '', internal_emotion: '' };
    this.logger.debug('Memory loaded:', memory);
    return memory;
  }

  private async _saveMemory(memory: Memory): Promise<void> {
    this.logger.debug('Saving memory to persistence:', memory);
    await this.persistence.set('memory', memory);
    this.logger.debug('Memory saved.');
  }

  private _getCurrentLogKey(): string {
      // JSTで朝5時に日付を切り替えるロジック
      const now = new Date();
      const jstOffset = 9 * 60 * 60 * 1000; // 9時間
      const jstNow = new Date(now.getTime() + jstOffset);
      // 朝5時を基準にするため、5時間引く
      jstNow.setHours(jstNow.getHours() - 5);
      return `log_${jstNow.toISOString().split('T')[0]}`;
  }

  private async _loadConversationLog(): Promise<ConversationLog> {
    this.logger.debug('Loading conversation log from persistence...');
    const key = this._getCurrentLogKey();
    const turns = (await this.persistence.get<Turn[]>(key)) || [];
    const log: ConversationLog = {};
    if (turns.length > 0) {
        log[key.replace('log_', '')] = turns;
    }
    this.logger.debug('Conversation log loaded:', log);
    return log;
  }

  private async _saveConversationLog(log: ConversationLog): Promise<void> {
    this.logger.debug('Saving conversation log to persistence:', log);
    const key = this._getCurrentLogKey();
    const dateKey = key.replace('log_', '');
    const turnsToSave = log[dateKey] || [];
    await this.persistence.set(key, turnsToSave);
    this.logger.debug('Conversation log saved.');
  }

  private async _updateAndSaveState(input: UserInput, apiResponse: ApiResponse, memory: Memory, log: ConversationLog): Promise<void> {
      // 記憶の更新
      const newMemory: Memory = {
          short_term: {
              current_topic: '',
              internal_emotion: '',
          },
          long_term: {
              knowledge: apiResponse.knowledge,
              impression: apiResponse.impression,
          }
      };
      this.logger.debug('Updating memory to:', JSON.stringify(newMemory));
      await this._saveMemory(newMemory);

      // // 会話ログの更新
      // const key = this._getCurrentLogKey().replace('log_', '');
      // const newTurn: Turn = {
      //     user: input,
      //     model: apiResponse,
      //     timestamp: Date.now(),
      // };
      // const turns = log[key] || [];
      // turns.push(newTurn);
      // log[key] = turns;
      // this.logger.debug('Updating conversation log to:', JSON.stringify(log));
      // await this._saveConversationLog(log);
  }
}