import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, toCsv } from '../src/core/csv.ts';

function parsed(text: string) {
  const r = parseCsv(text);
  assert.ok(r.ok, r.ok ? '' : r.message);
  return r.value;
}

test('simple file', () => {
  const t = parsed('a,b\n1,2\n');
  assert.deepEqual(t.header, ['a', 'b']);
  assert.deepEqual(t.rows, [{ a: '1', b: '2' }]);
});

test('Review Focus 1: commas, doubled quotes and line breaks inside quoted cells', () => {
  const t = parsed('authors,title\n"Smith, J.; Lee, K.","A ""quoted"" title"\n');
  assert.equal(t.rows[0].authors, 'Smith, J.; Lee, K.');
  assert.equal(t.rows[0].title, 'A "quoted" title');
  const m = parsed('id,notes\ns1,"first line\nsecond line"\ns2,plain\n');
  assert.equal(m.rows.length, 2);
  assert.equal(m.rows[0].notes, 'first line\nsecond line');
  assert.equal(m.rows[1].id, 's2');
  assert.deepEqual(m.lines, [2, 4], 'a row after a two-line cell starts on line 4');
});

test('Review Focus 2: Excel-style file (BOM, CRLF, trailing empty line) parses identically', () => {
  const clean = 'authors,title\n"Smith, J.; Lee, K.","A ""quoted"" title"\n';
  const excel = '﻿' + clean.replace(/\n/g, '\r\n') + '\r\n';
  assert.deepEqual(parsed(excel), parsed(clean));
  assert.deepEqual(parsed(excel).lines, [2]);
});

test('Review Focus 2: non-ASCII text survives unchanged', () => {
  const t = parsed('x,y,z\nα″-Fe16N2,μB,Müller\n');
  assert.deepEqual(t.rows[0], { x: 'α″-Fe16N2', y: 'μB', z: 'Müller' });
});

test('empty cells stay empty strings (blank means not reported)', () => {
  const t = parsed('a,b,c\n1,,3\n');
  assert.deepEqual(t.rows[0], { a: '1', b: '', c: '3' });
});

test('rows with every cell empty are skipped (spreadsheet programs add them)', () => {
  const t = parsed('a,b,c\n1,,3\n,,\n4,5,6\n,,\n');
  assert.deepEqual(t.rows, [{ a: '1', b: '', c: '3' }, { a: '4', b: '5', c: '6' }]);
});

test('owner checkpoint: file saved by OnlyOffice parses to the two real rows', async () => {
  const { readFileSync } = await import('node:fs');
  const t = parsed(readFileSync(new URL('./fixtures/onlyoffice-saved.csv', import.meta.url), 'utf8'));
  assert.deepEqual(t.header, ['source_id', 'authors', 'title', 'notes']);
  assert.equal(t.rows.length, 2);
  assert.equal(t.rows[0].authors, 'Kim, T. K.; Takahashi, M.');
  assert.equal(t.rows[1].title, 'Spontaneous magnetization of α″-Fe16N2 precipitates in bulk Fe–N');
  assert.equal(t.rows[1].notes, 'A note with "quotes", a comma\nand a second line');
});

test('header-only file gives zero rows', () => {
  assert.deepEqual(parsed('a,b\n').rows, []);
});

test('too many or too few cells is an error naming the line', () => {
  const more = parseCsv('a,b\n1,2\n3,4,5\n');
  assert.equal(more.ok, false);
  if (!more.ok) assert.match(more.message, /line 3/i);
  const fewer = parseCsv('a,b\n1\n');
  assert.equal(fewer.ok, false);
  if (!fewer.ok) assert.match(fewer.message, /line 2/i);
});

test('an unclosed quote is an error naming the line where it opened', () => {
  const r = parseCsv('a,b\n1,2\n3,"never closed\n');
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.message, /line 3/i);
});

test('a semicolon-separated file (Excel in Danish and other locales) gets a clear message', () => {
  const r = parseCsv('a;b;c\n1;2;3\n');
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.message, /semicolon/i);
});

test('empty file is an error', () => {
  assert.equal(parseCsv('').ok, false);
});

test('round trip: parseCsv(toCsv(h, rows)) returns the input', () => {
  const header = ['authors', 'title', 'notes', 'x'];
  const rows = [
    { authors: 'Smith, J.; Lee, K.', title: 'A "quoted" title', notes: 'line 1\nline 2', x: '' },
    { authors: 'Müller', title: 'α″-Fe16N2', notes: 'plain', x: '3.0' },
  ];
  const text = toCsv(header, rows);
  assert.ok(!text.startsWith('﻿'));
  assert.ok(!text.includes('\r'));
  const back = parsed(text);
  assert.deepEqual({ header: back.header, rows: back.rows }, { header, rows });
});

test('toCsv quotes only cells that need it', () => {
  assert.equal(toCsv(['a', 'b'], [{ a: 'plain', b: 'has,comma' }]), 'a,b\nplain,"has,comma"\n');
});
