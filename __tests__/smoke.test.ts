import { levelInfo } from '../src/game';
test('test runner works', () => {
  expect(levelInfo(0).level).toBeGreaterThanOrEqual(1);
});
