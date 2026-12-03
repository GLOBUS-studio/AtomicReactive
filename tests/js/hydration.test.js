const test = require('node:test');
const assert = require('node:assert/strict');
const { createBrowser } = require('./helpers/browser');

function setup() {
    const browser = createBrowser({
        scripts: ['reactive', 'component-lifecycle', 'virtual-dom', 'client-renderer', 'atomic', 'hydration']
    });
    return { browser, H: browser.run('AtomicHydration') };
}

test('serializeState escapes script-closing sequences and handles circular data', () => {
    const { browser, H } = setup();
    const html = H.serializeState({ text: '</script><b>&' });
    assert.match(html, /u003c/);
    assert.match(html, /data-atomic-state/);
    const circular = {};
    circular.self = circular;
    assert.equal(H.serializeState(circular), '');
    browser.close();
});

test('deserializeState reads and removes state script', () => {
    const { browser, H } = setup();
    const element = browser.document.createElement('div');
    element.innerHTML = '<span>x</span>' + H.serializeState({ value: 1 });
    assert.equal(H.deserializeState(element).value, 1);
    assert.equal(element.querySelector('script[data-atomic-state]'), null);
    assert.equal(H.deserializeState(element), null);

    const invalid = browser.document.createElement('div');
    invalid.innerHTML = '<script type="application/json" data-atomic-state>{bad}</script>';
    assert.equal(H.deserializeState(invalid), null);
    browser.close();
});

test('hydrateComponent skips missing and already hydrated components', () => {
    const { browser, H } = setup();
    assert.equal(H.hydrateComponent('missing'), null);

    const element = browser.document.createElement('div');
    element.id = 'hydrated';
    element.setAttribute('data-atomic-component', '');
    element.innerHTML = '<b>server</b>' + H.serializeState({ value: 2 });
    browser.document.body.appendChild(element);

    let mounted = 0;
    const component = H.hydrateComponent('hydrated', {
        methods: { go() {} },
        lifecycle: { mounted() { mounted++; } }
    });
    assert.equal(component.id, 'hydrated');
    assert.equal(component.state.value, 2);
    assert.equal(component.element, element);
    assert.equal(mounted, 1);
    assert.equal(H.hydrateComponent('hydrated'), null);
    browser.close();
});

test('hydrateAll hydrates every component element', () => {
    const { browser, H } = setup();
    for (const id of ['a', 'b']) {
        const element = browser.document.createElement('div');
        element.id = id;
        element.setAttribute('data-atomic-component', '');
        element.innerHTML = '<span>server</span>' + H.serializeState({ id });
        browser.document.body.appendChild(element);
    }
    const components = H.hydrateAll();
    assert.equal(components.length, 2);
    assert.equal(components[0].id, 'a');
    browser.close();
});

test('hydration is available through CommonJS', () => {
    const module = require('../../js/hydration.js');
    assert.equal(typeof module.serializeState, 'function');
});