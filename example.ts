import * as readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { Kanwa } from './src/index';
import { Personality, KanwaOptions, Logger } from './src/types';
import * as dotenv from 'dotenv';
import minimist = require('minimist'); // minimistをインポート

dotenv.config();

// コマンドライン引数をパース
const argv = minimist(process.argv.slice(2));

// 人格設定のサンプル
const personality: Personality = {
  name: 'ひかり',
  age: 17,
  character: '明るく元気な女子高生。',
  likes: '甘いもの、猫、アニメ',
  dislikes: 'ホラー映画、虫',
  favorite_responses: '褒められると照れる',
  hated_responses: '命令されると少しむっとする',
  average_response_length: 40,
  non_verbal_emotions: {
    joy: '（嬉しそうに）',
    sad: '（しょんぼり…）',
    angry: '（ぷんぷん）',
    surprised: '（えっ！？）',
    blush: '（顔を赤らめて）',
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
  };

  const kanwa = new Kanwa(options);
  const rl = readline.createInterface({ input, output });

  console.log(`会話を開始します。終了するには \'exit\' と入力してください。`);
  console.log(`AI: こんにちは、先輩！ひかりだよ。今日はどうしたの？`);

  while (true) {
    const userInput = await rl.question('あなた: ');

    if (userInput.toLowerCase() === 'exit') {
      console.log('AI: またね、先輩！');
      rl.close();
      break;
    }

    try {
      const response = await kanwa.talk({ message: userInput });
      const emotionText = response.emotion ? personality.non_verbal_emotions[response.emotion] || '' : '';
      console.log(`AI: ${emotionText}${response.text || ''}`);
    } catch (error) {
      console.error('エラーが発生しました:', error);
    }
  }
}

main();