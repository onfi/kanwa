import { Kanwa } from '../src/index';
import { KanwaOptions, Personality, UserInput } from '../src/types';

// テスト用の最小限のオプション
const testOptions: KanwaOptions = {
  gemini_api_key: 'test-api-key',
  personality: {
    name: 'テスト',
    age: 0,
    character: '',
    likes: '',
    dislikes: '',
    favorite_responses: '',
    hated_responses: '',
    average_response_length: 10,
    non_verbal_emotions: {},
  },
};

describe('Kanwa', () => {
  it('Kanwaインスタンスが正常に生成されること', () => {
    // newでインスタンスが作れるかだけを確認
    expect(() => new Kanwa(testOptions)).not.toThrow();
  });

  it('talkメソッドがエラーなく応答を返すこと', async () => {
    const kanwa = new Kanwa(testOptions);
    const input: UserInput = { message: 'こんにちは' };

    // talkメソッドがエラーを投げずに、何らかの値を返すことだけを確認
    await expect(kanwa.talk(input)).resolves.toBeDefined();
  });
});
