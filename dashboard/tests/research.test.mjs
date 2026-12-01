import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyPressure } from '../src/research.js';

const state = overrides => ({ innings: 1, runs: 100, wickets: 0, used: 60, target: 161, ...overrides });
const result = overrides => classifyPressure(state(overrides));

test('the third wicket changes only the delivery after it', () => {
  assert.equal(result({ runs: 22, wickets: 2, used: 22 }).label, 'Ordinary');
  assert.equal(result({ runs: 22, wickets: 3, used: 23 }).label, 'Wicket squeeze');
});

test('wicket squeeze respects the change at 60 and the end after 89', () => {
  for (const [used, wickets, expected] of [
    [59, 2, 'Ordinary'], [59, 3, 'Wicket squeeze'],
    [60, 3, 'Ordinary'], [60, 5, 'Wicket squeeze'],
    [89, 4, 'Ordinary'], [89, 5, 'Wicket squeeze'], [90, 5, 'Ordinary']
  ]) assert.equal(result({ runs: 150, used, wickets }).label, expected);
});

test('late target-setting uses an eight-run deficit or seven wickets', () => {
  for (const [used, runs, wickets, expected] of [
    [89, 100, 1, 'Ordinary'], [90, 113, 6, 'Ordinary'],
    [90, 112, 6, 'Setting a target'], [90, 130, 7, 'Setting a target'],
    [91, 114, 6, 'Ordinary'], [91, 113, 6, 'Setting a target']
  ]) assert.equal(result({ used, runs, wickets }).label, expected);
  assert.equal(result({ used: 90, runs: 112 }).deficit, 8);
});

test('a chase squeeze includes required rates of 4 and 18 and rejects values outside', () => {
  // With 60 balls left each additional run raises the required rate by 0.1.
  for (const [needed, expected] of [[39,'Ordinary'], [40,'Wicket squeeze'], [180,'Wicket squeeze'], [181,'Ordinary']]) {
    assert.equal(result({ innings: 2, wickets: 5, used: 60, target: 100 + needed }).label, expected);
  }
});

test('chase-rate starts at 48 balls and includes exactly 9 and 16', () => {
  for (const [used, needed, expected] of [
    [47, 120, 'Ordinary'], [48, 107, 'Ordinary'], [48, 108, 'Chase rate'],
    [48, 192, 'Chase rate'], [48, 193, 'Ordinary']
  ]) assert.equal(result({ innings: 2, used, target: 100 + needed }).label, expected);
});

test('close finish starts with 24 balls left and includes a rate of five', () => {
  for (const [used, needed, expected] of [
    [95, 25, 'Ordinary'], [96, 19, 'Ordinary'], [96, 20, 'Close finish'],
    [96, 35, 'Close finish'], [96, 65, 'Ordinary']
  ]) assert.equal(result({ innings: 2, used, target: 100 + needed }).label, expected);
  const edge = result({ innings: 2, used: 96, target: 164 });
  assert.equal(edge.left, 24);
  assert.equal(edge.required, 16);
  assert.deepEqual(edge.matches, ['Chase rate', 'Close finish']);
  assert.equal(edge.label, 'Chase rate');
});

test('squeeze takes precedence when a chase also meets the rate trigger', () => {
  const overlap = result({ innings: 2, used: 60, wickets: 5, target: 200 });
  assert.deepEqual(overlap.matches, ['Wicket squeeze', 'Chase rate']);
  assert.equal(overlap.label, overlap.matches[0]);
});

test('completed innings have no next ball even when a threshold would apply', () => {
  for (const values of [{ wickets: 10 }, { used: 120 }, { innings: 2, target: 100 }, { innings: 2, target: 97 }]) {
    assert.equal(result(values).label, 'Innings complete');
    assert.deepEqual(result(values).matches, []);
  }
  assert.equal(result({ innings: 2, used: 119, wickets: 9, target: 101 }).label, 'Close finish');
});

test('invalid entries produce an explanation and ordinary empty first innings is allowed', () => {
  for (const values of [
    { innings: 3 }, { runs: NaN }, { wickets: -1 }, { wickets: 11 }, { used: 121 },
    { used: 1.5 }, { used: -1 }, { runs: -1 }, { innings: 2, target: 0 }, { innings: 2, target: NaN }
  ]) assert.equal(result(values).label, 'Check the inputs');
  assert.equal(result({ runs: 0, wickets: 0, used: 0, target: NaN }).label, 'Ordinary');
});
