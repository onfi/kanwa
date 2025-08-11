import * as readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { Kanwa } from './src/index';
import { Personality, KanwaOptions, Logger, Persistence } from './src/types';
import * as dotenv from 'dotenv';
import minimist = require('minimist'); // minimistをインポート

// デフォルトのインメモリ永続化ストア
class JsonPersistence implements Persistence {
  private store = new Map<string, any>();
  private readonly filePath = 'log.json';

  constructor() {
    try {
      const data = require('fs').readFileSync(this.filePath, 'utf8');
      const jsonData = JSON.parse(data);
      this.store = new Map(Object.entries(jsonData));
    } catch (error) {
      // File doesn't exist or is invalid, create new file
      require('fs').writeFileSync(this.filePath, '{}', 'utf8');
    }
  }

  private saveStore(): void {
    const jsonData = Object.fromEntries(this.store);
    require('fs').writeFileSync(this.filePath, JSON.stringify(jsonData, null, 2), 'utf8');
  }

  async get<T>(key: string): Promise<T | undefined> {
    return this.store.get(key);
  }

  async set<T>(key: string, value: T): Promise<void> {
    this.store.set(key, value);
    this.saveStore();
  }

  async delete(key: string): Promise<void> {
    this.store.delete(key);
    this.saveStore();
  }
}

dotenv.config();

// コマンドライン引数をパース
const argv = minimist(process.argv.slice(2));

// 人格設定のサンプル
const personality: Personality = {
  prompt: `
- 自然に会話してください。1回の返答はワンセンテンスにしてください
- 現在の話題がない場合、ユーザーに話題を聞き出すか、今自身で興味がある話題を振ってください
- ユーザーに興味を持ち、名前や好きなことなどを聞いてください。教えてもらえるとうれしいです`,
  name: 'ひかり',
  age: 17,
  character: '明るく元気な女子高生。 ',
  likes: '甘いもの、猫、アニメ',
  dislikes: 'ホラー映画、虫',
  favorite_responses: '褒められると照れる',
  hated_responses: '聞いたことにをはぐらかされるとムッとする',
  non_verbal_emotions: {
    nothing: '',
    joy: 'うれしい',
    sad: '悲しい',
    angry: '起こった',
    surprised: '驚いた',
    blush: '照れた',
  },
};

async function main() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error('エラー: 環境変数 GEMINI_API_KEY が設定されていません。');
    process.exit(1);
  }

  let logger: Logger | undefined;
  if (argv.v) { // -v オプションが指定された場合
    logger = {
      debug: (message, ...args) => console.debug(`[DEBUG] ${message}`, ...args),
      info: (message, ...args) => console.info(`[INFO] ${message}`, ...args),
      warn: (message, ...args) => console.warn(`[WARN] ${message}`, ...args),
      error: (message, ...args) => console.error(`[ERROR] ${message}`, ...args),
    };
    console.log('デバッグログが有効になりました。');
  }

  const options: KanwaOptions = {
    gemini_api_key: apiKey,
    personality: personality,
    logger: logger, // ロガーを渡す
    persistence: new JsonPersistence(), // 永続化ストアを指定
  };

  const kanwa = new Kanwa(options);
  const rl = readline.createInterface({ input, output });

  console.log(`会話を開始します。終了するには \'exit\' と入力してください。`);
  const response = await kanwa.talk({ message: '(出会った)', system: true });
  const emotionText = response.emotion ? personality.non_verbal_emotions[response.emotion] || '' : '';
  console.log(`${kanwa.personality.name}: ${response.text || ''}`);

  while (true) {
    const userInput = await rl.question('あなた: ');

    if (userInput.toLowerCase() === 'exit') {
      rl.close();
      break;
    }

    try {
      const response = await kanwa.talk({ message: userInput });
      const emotionText = response.emotion ? personality.non_verbal_emotions[response.emotion] || '' : '';
      console.log(`${kanwa.personality.name}${emotionText ? '(' + emotionText + ')' : ''}: ${response.text || ''}`);
    } catch (error) {
      console.error('エラーが発生しました:', error);
    }
  }
}

main();