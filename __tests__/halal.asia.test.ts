import { halalOf } from '../src/halal/verdict';
import { ruleFor } from '../src/halal/rules';
import { parseIngredientText } from '../src/ingredients/parse';

const verdict = (text: string) => halalOf({ id: 'x', at: 0, v: 2, kind: 'manual', barcode: null, name: 'T', brand: null, imageUrl: null, category: null, community: [], boycott: null, list: parseIngredientText(text), checks: [], labels: [], countries: [], source: null } as any).verdict;
const one = (text: string) => ruleFor({ text, eNumber: null });

describe('Asian labels', () => {
  test('Japanese: list comma splits; pork, alcohol not halal; gelatin doubtful', () => {
    expect(parseIngredientText('砂糖、ゼラチン、香料').nodes.length).toBe(3);
    expect(verdict('小麦粉、砂糖、豚脂、食塩')).toBe('not-halal');
    expect(verdict('砂糖、ゼラチン、酸味料')).toBe('doubtful');
    expect(verdict('米、本みりん、しょうゆ')).toBe('not-halal');
    expect(one('醸造酢')).toBeNull(); // vinegar
    expect(one('酒石酸')).toBeNull(); // tartaric acid, not alcohol
    expect(one('ベーコン風味')?.status).toBe('MUSHBOOH'); // flavour named after it
  });
  test('Chinese: pork and cooking wine not halal; cinnamon and avocado are not meat', () => {
    expect(one('猪肉')?.status).toBe('HARAM');
    expect(one('料酒')?.status).toBe('HARAM');
    expect(one('肉桂')).toBeNull();
    expect(one('牛油果')).toBeNull();
    expect(one('明胶')?.rule).toBe('origin');
    expect(one('鱼明胶')).toBeNull(); // fish gelatin
    expect(one('清真牛肉')).toBeNull(); // halal stated
  });
  test('Korean: 주정 (ethanol) not halal; fish is not meat; facility note is doubtful', () => {
    expect(one('주정')?.status).toBe('HARAM');
    expect(one('돼지고기')?.status).toBe('HARAM');
    expect(one('물고기')).toBeNull();
    expect(one('소고기')?.rule).toBe('slaughter');
    expect(one('식초')).toBeNull();
    const f = one('이 제품은 돼지고기를 사용한 제품과 같은 제조시설에서 제조하고 있습니다');
    expect(f).toMatchObject({ status: 'MUSHBOOH', rule: 'facility' });
  });
  test('Thai: pork not halal; fermented (หมัก) is not pork', () => {
    expect(one('เนื้อหมู')?.status).toBe('HARAM');
    expect(one('ซีอิ๊วหมัก')).toBeNull();
    expect(one('ไข่ไก่')).toBeNull(); // chicken egg
    expect(one('ไก่')?.rule).toBe('slaughter');
    expect(one('เจลาตินจากพืช')).toBeNull();
  });
  test('English "may contain" and shared-factory notes are doubtful, not haram', () => {
    expect(one('may contain traces of pork')).toMatchObject({ status: 'MUSHBOOH', rule: 'facility' });
    expect(one('pork')?.status).toBe('HARAM');
  });
});
