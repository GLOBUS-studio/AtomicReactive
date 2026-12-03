const test = require('node:test');
const assert = require('node:assert/strict');
const { createBrowser } = require('./helpers/browser');

function setup() {
    const browser = createBrowser({ scripts: ['styles'] });
    return { browser, S: browser.run('AtomicStyles') };
}

test('objectToCss converts flat and nested objects', () => {
    const { browser, S } = setup();
    assert.equal(S.objectToCss(null), '');
    assert.equal(S.objectToCss({ color: 'red' }), '');
    assert.equal(S.objectToCss({ backgroundColor: 'red', fontSize: '12px' }, '.a'), '.a { background-color: red; font-size: 12px; }');
    assert.match(S.objectToCss({ '.b': { color: 'blue' } }, '.a'), /\.a \.b \{ color: blue; \}/);
    assert.match(S.objectToCss({ '&:hover': { color: 'red' } }, '.a'), /\.a:hover \{ color: red; \}/);
    assert.match(S.objectToCss({ '@media (max-width: 1px)': { '.a': { color: 'red' } } }), /@media/);
    assert.match(S.objectToCss({ '.a': { color: 'red' }, color: 'blue' }), /color: blue/);
    browser.close();
});

test('createStyles scopes CSS and generates class names', () => {
    const { browser, S } = setup();
    const result = S.createStyles('box', '.box { color: red; } @media (x) { .box { color: blue; } }');
    assert.equal(result.styleElement.getAttribute('data-atomic-component'), 'box');
    assert.match(result.styleElement.textContent, /\[data-atomic-component="box"\] \.box/);
    assert.match(result.getClassName('item'), /atomic-box-item/);
    assert.match(result.getClassName(), /atomic-box-\d+/);
    assert.match(S.generateClassName('x'), /atomic-x-\d+/);
    browser.close();
});

test('createStyles replaces existing styles and removeStyles is safe', () => {
    const { browser, S } = setup();
    const first = S.createStyles('box', '.a { color: red; }');
    const second = S.createStyles('box', { '.a': { color: 'blue' } });
    assert.equal(first.styleElement.parentNode, null);
    assert.notEqual(second.styleElement.parentNode, null);
    S.removeStyles('box');
    assert.equal(second.styleElement.parentNode, null);
    S.removeStyles('missing');
    browser.close();
});

test('applyStyles, css, global styles, inline styles and merge', () => {
    const { browser, S } = setup();
    const element = browser.document.createElement('div');
    S.applyStyles(element, 'c');
    assert.equal(element.getAttribute('data-atomic-component'), 'c');
    S.applyStyles(null, 'c');

    assert.equal(S.css`a${1}b${2}c`, 'a1b2c');
    const global = S.addGlobalStyles({ body: { margin: 0 } });
    assert.equal(global.getAttribute('data-atomic-global'), '');
    assert.match(global.textContent, /margin: 0/);

    assert.equal(S.style(null), '');
    assert.equal(S.style({ backgroundColor: 'red', marginTop: '1px' }), 'background-color: red; margin-top: 1px;');
    const merged = S.mergeStyles({ a: 1 }, { b: 2 });
    assert.equal(merged.a, 1);
    assert.equal(merged.b, 2);
    browser.close();
});
