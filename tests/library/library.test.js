// The Library (js/library.js): what is worked out from a shared item, and the record Drumsheet shares.
// The record must have the shape Practime's firestore.rules accept (libContentOk there).
import { describe, expect, it } from 'vitest';
import {
  barsOf,
  isDrumGroove,
  byBest,
  isFill,
  isHidden,
  isProven,
  inEnglish,
  levelOf,
  previewQuery,
  recordFor,
  scoreOf,
  tagsFrom,
  voteDelta,
} from '../../js/library.js';

const Q =
  'TimeSig=4/4&Div=16&Tempo=104&Measures=2&H=|x-x-x-x-x-x-x-x-|x-x-x-x-x-x-x-x-|&S=|----o-------o---|----o-------oooo|&K=|o-------o-------|o-------o-------|';

describe('Library: shared items', () => {
  it('keeps only drum grooves Drumsheet can load', () => {
    expect(isDrumGroove({ type: 'item', kind: 'groove', item: { groove: Q } })).toBe(true);
    expect(isDrumGroove({ type: 'item', kind: 'rudiment', item: { rud: 'paradiddle' } })).toBe(
      false
    );
    expect(isDrumGroove({ type: 'theory', theory: { text: 'x' } })).toBe(false);
    expect(isDrumGroove({ type: 'item', item: { groove: 'not a groove' } })).toBe(false);
  });
  it('Proven by a curator or by a score (👍 − 👎) of 5', () => {
    expect(isProven({ shelf: 'proven', helped: 0 })).toBe(true);
    expect(isProven({ shelf: 'new', helped: 5 })).toBe(true);
    expect(isProven({ shelf: 'new', helped: 7, down: 3 })).toBe(false);
    expect(scoreOf({ helped: 7, down: 3 })).toBe(4);
    expect(scoreOf({ helped: 2 })).toBe(2);
  });
  it('the preview shows at most the first 2 bars', () => {
    const q4 =
      'TimeSig=4/4&Div=8&Measures=4&H=|xxxxxxxx|xxxxxxxx|xxxxxxxx|xxxxxxxx|&S=|--o---o-|--o---o-|--o---o-|--oooooo|';
    expect(barsOf(previewQuery(q4))).toBe(2);
    expect(previewQuery(q4)).toContain('S=|--o---o-|--o---o-|');
    expect(previewQuery('?' + Q)).toBe(Q.replace(/^\?/, ''));
  });
  it('shows the English title and text when there are some', () => {
    const x = {
      title: 'Basdrum op de en',
      desc: 'Traag tellen',
      i18n: { en: { title: 'Kick on the and', desc: 'Count slowly' } },
    };
    expect(inEnglish(x)).toMatchObject({ title: 'Kick on the and', desc: 'Count slowly' });
    expect(inEnglish({ title: 'Rock', desc: '' })).toEqual({ title: 'Rock', desc: '' });
    expect(inEnglish({ title: 'Rock', desc: 'x', i18n: { fr: { title: 'Roc' } } }).title).toBe(
      'Rock'
    );
  });
  it('the list: Proven first, then the best score, then the newest', () => {
    const items = [
      { id: 'low', helped: 1, down: 3, created: 9 },
      { id: 'new', helped: 2, created: 8 },
      { id: 'old', helped: 2, created: 1 },
      { id: 'proven', shelf: 'proven', helped: 0, created: 0 },
    ];
    expect(items.sort(byBest).map((x) => x.id)).toEqual(['proven', 'new', 'old', 'low']);
  });
  it('a vote moves the counters by exactly what changed', () => {
    expect(voteDelta(null, 'up')).toEqual({ helped: 1, down: 0 });
    expect(voteDelta('up', 'down')).toEqual({ helped: -1, down: 1 });
    expect(voteDelta('down', null)).toEqual({ helped: 0, down: -1 });
  });
  it('hidden by the flag or by 3 reports', () => {
    expect(isHidden({ hidden: true, reports: 0 })).toBe(true);
    expect(isHidden({ hidden: false, reports: 3 })).toBe(true);
    expect(isHidden({ hidden: false, reports: 2 })).toBe(false);
  });
  it('the level follows the answers once 5 people answered', () => {
    expect(levelOf({ level: 'medium', fit: { easy: 3, right: 1, hard: 0 } })).toBe('medium');
    expect(levelOf({ level: 'medium', fit: { easy: 4, right: 1, hard: 0 } })).toBe('easy');
    expect(levelOf({ level: 'hard', fit: { easy: 0, right: 0, hard: 6 } })).toBe('hard');
  });
  it('bars and fill', () => {
    expect(barsOf(Q)).toBe(2);
    expect(barsOf('H=|x|')).toBe(1);
    expect(isFill({ tags: ['fill', 'rock'] })).toBe(true);
    expect(isFill({ tags: ['groove'] })).toBe(false);
  });
  it('tags: lower case, no #, no doubles, at most 6', () => {
    expect(tagsFrom('#Rock, funk;rock\n a,b,c,d,e', 'fill')).toEqual([
      'fill',
      'rock',
      'funk',
      'a',
      'b',
      'c',
    ]);
  });
});

describe('Library: the record Drumsheet shares', () => {
  const rec = recordFor('?' + Q, {
    title: '  Rock with a fill ',
    fill: true,
    level: 'easy',
    desc: 'Count out loud',
    tags: 'rock, groove',
    author: 'Ben',
  });
  it('is a drums groove item with the groove link and tempo', () => {
    expect(rec).toMatchObject({
      type: 'item',
      kind: 'groove',
      instrument: 'drums',
      title: 'Rock with a fill',
      level: 'easy',
      shelf: 'new',
    });
    expect(rec.item).toEqual({ kind: 'groove', name: 'Rock with a fill', groove: Q, bpm: 104 });
  });
  it('starts its tags with groove or fill, only once', () => {
    expect(rec.tags).toEqual(['fill', 'rock']);
    expect(recordFor(Q, { title: 'abc', fill: false, tags: 'fill' }).tags).toEqual(['groove']);
  });
  it('stays within what the rules accept', () => {
    const big = recordFor(Q, {
      title: 'x'.repeat(200),
      desc: 'y'.repeat(2000),
      author: 'z'.repeat(99),
      level: 'insane',
      tags: '1,2,3,4,5,6,7,8',
    });
    expect(big.title.length).toBe(80);
    expect(big.desc.length).toBe(1000);
    expect(big.author.length).toBe(40);
    expect(big.level).toBe('medium');
    expect(big.tags.length).toBeLessThanOrEqual(6);
    expect(Object.keys(big).sort()).toEqual([
      'author',
      'desc',
      'instrument',
      'item',
      'kind',
      'level',
      'shelf',
      'tags',
      'title',
      'type',
    ]);
  });
});
