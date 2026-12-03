const test = require('node:test');
const assert = require('node:assert/strict');
const { createBrowser } = require('./helpers/browser');

function setup() {
    const browser = createBrowser({ scripts: ['i18n'] });
    return { browser, I: browser.run('AtomicI18n') };
}

test('translates messages, fallback and interpolation', async () => {
    const { browser, I } = setup();
    I.addLocaleMessages('en', {
        hello: 'Hello {name}',
        nested: { value: 'Nested' },
        list: ['a', 'b'],
        count: 'Count: {count}',
        date: 'Date: {value:date}',
        money: 'Money: {value:currency}',
        number: 'Number: {value:number}'
    });
    I.addLocaleMessages('ru', { hello: 'Привет {name}' });
    await I.setLocale('en');

    assert.equal(I.t('hello', { name: 'Bob' }), 'Hello Bob');
    assert.equal(I.t('missing'), 'missing');
    assert.equal(I.t('nested.value'), 'Nested');
    assert.equal(I.t('list'), 'a b');
    assert.equal(I.t('count', { count: 2 }), 'Count: 2');
    assert.equal(I.t('hello', {}), 'Hello {name}');
    assert.equal(I.translate('hello', { name: 'X' }), 'Hello X');
    assert.equal(I.getLocale(), 'en');
    browser.close();
});

test('fallback locale and missing locale handling', async () => {
    const { browser, I } = setup();
    I.addLocaleMessages('en', { hello: 'Hello' });
    I.addLocaleMessages('ru', { onlyRu: 'Только' });
    assert.equal(I.setFallbackLocale('en'), 'en');
    await I.setLocale('ru');
    assert.equal(I.t('hello'), 'Hello');
    assert.equal(I.t('onlyRu'), 'Только');
    const resolved = await I.loadLocaleMessages('xx');
    assert.equal(resolved, 'en');
    browser.close();
});

test('loads locale JSON and handles HTTP errors', async () => {
    const { browser, I } = setup();
    browser.run(`
        globalThis.fetch = (url) => Promise.resolve({
            ok: url.includes('en'),
            status: url.includes('en') ? 200 : 404,
            json: () => Promise.resolve({ hello: 'Hi' })
        });
    `);
    assert.equal(await I.loadLocaleMessages('en', '/locales'), 'en');
    assert.equal(I.t('hello'), 'Hi');
    assert.equal(await I.loadLocaleMessages('bad', '/locales'), 'en');

    browser.run('globalThis.fetch = () => Promise.reject(new Error("network"));');
    assert.equal(await I.loadLocaleMessages('de', '/locales'), 'en');
    browser.close();
});

test('deep merge merges nested objects and replaces arrays', () => {
    const { browser, I } = setup();
    I.addLocaleMessages('en', { nested: { a: 1, b: 2 }, list: [1] });
    I.addLocaleMessages('en', { nested: { b: 3, c: 4 }, list: [2] });
    assert.equal(I.t('nested.a'), '1');
    assert.equal(I.t('nested.b'), '3');
    assert.equal(I.t('nested.c'), '4');
    assert.equal(I.t('list'), '2');
    browser.close();
});

test('plural picks correct forms for Russian and English', async () => {
    const { browser, I } = setup();
    I.addLocaleMessages('ru', { items: ['{count} товар', '{count} товара', '{count} товаров'] });
    I.addLocaleMessages('en', { items: ['{count} item', '{count} items'] });
    await I.setLocale('ru');
    assert.equal(I.plural(1, 'items'), '1 товар');
    assert.equal(I.plural(2, 'items'), '2 товара');
    assert.equal(I.plural(5, 'items'), '5 товаров');
    assert.equal(I.plural(21, 'items'), '21 товар');
    assert.equal(I.plural(11, 'items'), '11 товаров');
    assert.equal(I.plural(1, 'missing'), 'missing');
    assert.equal(I.plural(1, 'list'), 'list');
    await I.setLocale('en');
    assert.equal(I.plural(1, 'items'), '1 item');
    assert.equal(I.plural(2, 'items'), '2 items');
    browser.close();
});

test('formatters produce values and handle invalid options', () => {
    const { browser, I } = setup();
    assert.equal(typeof I.formatDate(new Date(), { year: 'numeric' }), 'string');
    assert.equal(typeof I.formatNumber(2, { minimumFractionDigits: 1 }), 'string');
    assert.match(I.formatCurrency(2, 'USD'), /2/);
    assert.equal(typeof I.formatDate('bad', { timeZone: 'invalid' }), 'string');
    assert.equal(typeof I.formatCurrency(1, 'NOT_A_CURRENCY'), 'string');
    assert.equal(typeof I.formatNumber(1, { minimumFractionDigits: -1 }), 'string');
    browser.close();
});

test('setLocale calls callback with previous locale', async () => {
    const { browser, I } = setup();
    I.addLocaleMessages('ru', { hi: 'Привет' });
    let previous = null;
    let current = null;
    const result = await I.setLocale('ru', {
        callback(next, old) {
            current = next;
            previous = old;
        }
    });
    assert.equal(result, 'ru');
    assert.equal(current, 'ru');
    assert.equal(previous, 'en');
    browser.close();
});
