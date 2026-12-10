const test = require('node:test');
const assert = require('node:assert/strict');
const W = require('../washout.js');

const SEMAGLUTIDE = 168;
const TIRZEPATIDE = 120;

test('one half-life leaves 50%', () => {
    assert.equal(W.percentRemaining(SEMAGLUTIDE, SEMAGLUTIDE), 50);
    assert.equal(W.percentRemaining(TIRZEPATIDE, TIRZEPATIDE), 50);
});

test('the dose moment is 100% and five half-lives is about 3.1%', () => {
    assert.equal(W.percentRemaining(0, SEMAGLUTIDE), 100);
    assert.ok(Math.abs(W.percentRemaining(5 * SEMAGLUTIDE, SEMAGLUTIDE) - 3.125) < 1e-9);
});

test('a time before the dose or a bad half-life gives no estimate', () => {
    assert.equal(W.percentRemaining(-1, SEMAGLUTIDE), null);
    assert.equal(W.percentRemaining(10, 0), null);
    assert.equal(W.percentRemaining(NaN, SEMAGLUTIDE), null);
});

test('semaglutide is clear five weeks after the last dose, matching the Ozempic label', () => {
    const last = new Date('2026-12-01T09:00:00Z');
    assert.equal(W.clearByDate(last, SEMAGLUTIDE).toISOString(), '2027-01-05T09:00:00.000Z');
});

test('tirzepatide is clear after 25 days at 5 days and 30 days at 6 days', () => {
    const last = new Date('2026-12-01T09:00:00Z');
    assert.equal(W.clearByDate(last, TIRZEPATIDE).toISOString(), '2026-12-26T09:00:00.000Z');
    assert.equal(W.clearByDate(last, 144).toISOString(), '2026-12-31T09:00:00.000Z');
});

test('weekly table matches the values printed on the pages', () => {
    const sema = W.weeklyTable(SEMAGLUTIDE, 7).map(r => W.formatPercent(r.percent));
    assert.deepEqual(sema, ['50%', '25%', '13%', '6.3%', '3.1%', '1.6%', '<1%']);
    const tirz5 = W.weeklyTable(TIRZEPATIDE, 5).map(r => W.formatPercent(r.percent));
    assert.deepEqual(tirz5, ['38%', '14%', '5.4%', '2.1%', '<1%']);
    const tirz6 = W.weeklyTable(144, 5).map(r => W.formatPercent(r.percent));
    assert.deepEqual(tirz6, ['45%', '20%', '8.8%', '3.9%', '1.8%']);
});

test('half-lives elapsed', () => {
    assert.equal(W.halfLivesElapsed(336, SEMAGLUTIDE), 2);
    assert.equal(W.halfLivesElapsed(-5, SEMAGLUTIDE), null);
});
