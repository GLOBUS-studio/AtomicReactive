const test = require('node:test');
const assert = require('node:assert/strict');
const { createBrowser, flush } = require('./helpers/browser');

function setup() {
    const browser = createBrowser({ scripts: ['reactive', 'component-lifecycle'] });
    return { browser, L: browser.run('AtomicLifecycle') };
}

function component(overrides = {}) {
    return {
        id: 'c1',
        state: { count: 0 },
        computedFactories: {},
        lifecycle: {},
        computed: {},
        element: null,
        ...overrides
    };
}

test('createLifecycle keeps only functions', () => {
    const { browser, L } = setup();
    const fn = () => {};
    const lifecycle = L.createLifecycle({ mounted: fn, created: 'no' });
    assert.equal(lifecycle.mounted, fn);
    assert.equal(lifecycle.created, null);
    assert.equal(L.createLifecycle().beforeCreate, null);
    browser.close();
});

test('initComponent creates reactive state and computed values', async () => {
    const { browser, L } = setup();
    const calls = [];
    const c = component({
        lifecycle: {
            beforeCreate() { calls.push('beforeCreate'); },
            created() { calls.push('created'); }
        },
        computedFactories: {
            double() { return this.state.count * 2; }
        }
    });

    L.initComponent(c);
    assert.deepEqual(calls, ['beforeCreate', 'created']);
    assert.equal(c.state.__isReactive, true);
    assert.equal(c.computed.double, 0);
    c.state.count = 2;
    assert.equal(c.computed.double, 4);

    c.render = () => calls.push('render');
    await flush();
    assert.ok(calls.includes('render'));
    browser.close();
});

test('scheduleRender batches updates and calls lifecycle hooks', async () => {
    const { browser, L } = setup();
    const calls = [];
    const c = component({
        lifecycle: {
            beforeUpdate() { calls.push('beforeUpdate'); },
            updated() { calls.push('updated'); }
        }
    });
    c.render = () => calls.push('render');

    L.scheduleRender(c);
    L.scheduleRender(c);
    await flush();
    assert.deepEqual(calls, ['beforeUpdate', 'render', 'updated']);

    L.scheduleRender(c);
    c._destroyed = true;
    await flush();
    assert.deepEqual(calls, ['beforeUpdate', 'render', 'updated']);
    browser.close();
});

test('destroyComponent tears down watchers, DOM and registry', async () => {
    const { browser, L } = setup();
    const parent = browser.document.createElement('div');
    const element = browser.document.createElement('span');
    parent.appendChild(element);
    browser.document.body.appendChild(parent);

    const calls = [];
    let unwatched = 0;
    let unsubscribed = 0;

    const c = component({
        element,
        lifecycle: {
            beforeDestroy() { calls.push('beforeDestroy'); },
            destroyed() { calls.push('destroyed'); }
        }
    });
    c._stateUnwatch = () => unwatched++;
    c._storeUnsubscribe = () => unsubscribed++;
    browser.run('AtomicReact = { components: {} }');
    browser.run('AtomicReact.components.c1 = null');

    L.destroyComponent(c);
    assert.equal(c._destroyed, true);
    assert.equal(c.element, null);
    assert.equal(c._vNode, null);
    assert.equal(unwatched, 1);
    assert.equal(unsubscribed, 1);
    assert.deepEqual(calls, ['beforeDestroy', 'destroyed']);
    assert.equal(browser.run('AtomicReact.components.c1'), undefined);

    assert.equal(L.destroyComponent(c), null);
    browser.close();
});

test('destroyComponent works without optional hooks and references', () => {
    const { browser, L } = setup();
    const c = component();
    assert.equal(L.destroyComponent(c), null);
    assert.equal(c._destroyed, true);
    browser.close();
});

test('scheduleRender ignores destroyed component', async () => {
    const { browser, L } = setup();
    let rendered = 0;
    const c = component({ _destroyed: true });
    c.render = () => rendered++;
    L.scheduleRender(c);
    await flush();
    assert.equal(rendered, 0);
    browser.close();
});
