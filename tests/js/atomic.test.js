const test = require('node:test');
const assert = require('node:assert/strict');
const { createBrowser, flush } = require('./helpers/browser');

function setup(extraScripts = []) {
    const browser = createBrowser({
        scripts: ['reactive', 'component-lifecycle', 'virtual-dom', 'client-renderer', 'atomic', ...extraScripts]
    });
    return { browser, A: browser.run('AtomicReact') };
}

test('defineComponent mounts, renders and updates state', async () => {
    const { browser, A } = setup();
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);
    const calls = [];

    const component = A.defineComponent({
        id: 'counter',
        template: '<div>{{ state.count }}</div>',
        data: () => ({ count: 0 }),
        lifecycle: {
            beforeMount() { calls.push('beforeMount'); },
            mounted() { calls.push('mounted'); },
            beforeUpdate() { calls.push('beforeUpdate'); },
            updated() { calls.push('updated'); }
        }
    });

    component.mount(parent);
    assert.equal(component.element.textContent, '0');
    assert.deepEqual(calls, ['beforeMount', 'mounted']);

    component.setState({ count: 1 });
    await flush();
    assert.equal(component.element.textContent, '1');
    assert.deepEqual(calls, ['beforeMount', 'mounted', 'beforeUpdate', 'updated']);
    browser.close();
});

test('mount reports missing targets and moves an existing element', () => {
    const { browser, A } = setup();
    const first = browser.document.createElement('div');
    const second = browser.document.createElement('div');
    browser.document.body.append(first, second);
    const component = A.defineComponent({ id: 'c', template: '<b>x</b>' });

    assert.equal(component.mount('#missing'), component);
    component.mount(first);
    const element = component.element;
    component.mount(second);
    assert.equal(component.element, element);
    assert.equal(second.contains(element), true);
    browser.close();
});

test('createComponent supports legacy DOM and new template APIs', () => {
    const { browser, A } = setup();
    const legacy = browser.document.createElement('div');
    legacy.id = 'legacy';
    legacy.innerHTML = '<span>{{ state.x }}</span>';
    browser.document.body.appendChild(legacy);

    const component = A.createComponent('legacy', { x: 1 }, {});
    assert.equal(component.element, legacy);
    assert.equal(A.getComponent('legacy'), component);
    assert.equal(A.getComponents().legacy, component);

    assert.equal(A.createComponent('missing', {}), null);

    const modern = A.createComponent('modern', '<div>{{ state.y }}</div>', { y: 2 }, {});
    assert.equal(modern.template, '<div>{{ state.y }}</div>');
    assert.equal(A.getComponent('modern'), modern);

    const existing = browser.document.createElement('div');
    existing.id = 'existing';
    existing.innerHTML = '<span>server</span>';
    browser.document.body.appendChild(existing);
    const hydrated = A.createComponent('existing', '<span>server</span>', {}, {});
    assert.equal(hydrated.element, existing);
    assert.equal(hydrated._vNode.type, 'div');
    browser.close();
});

test('mount by id and missing component', () => {
    const { browser, A } = setup();
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);
    A.defineComponent({ id: 'by-id', template: '<div>x</div>' });
    assert.equal(A.mount('by-id', parent).id, 'by-id');
    assert.equal(A.mount('missing', parent), null);
    browser.close();
});

test('destroy removes component and runs hooks', () => {
    const { browser, A } = setup();
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);
    let destroyed = 0;
    const component = A.defineComponent({
        id: 'destroy',
        template: '<div>x</div>',
        lifecycle: { destroyed() { destroyed++; } }
    });
    component.mount(parent);
    component.destroy();
    assert.equal(parent.children.length, 0);
    assert.equal(A.getComponent('destroy'), null);
    assert.equal(destroyed, 1);
    assert.equal(component.render(), component);
    component.setState({ x: 1 });
    browser.close();
});

test('store and router APIs report missing modules and connect components', () => {
    const { browser, A } = setup();
    assert.equal(A.createStore({}), null);
    assert.equal(A.createRouter({}), null);
    assert.equal(A.getStore(), null);
    assert.equal(A.getRouter(), null);

    const store = { getState: () => ({ x: 1 }), subscribe: () => () => {}, commit() {} };
    assert.equal(A.setStore(store), A);
    assert.equal(A.getStore(), store);

    const router = { push() {} };
    assert.equal(A.setRouter(router), A);
    assert.equal(A.getRouter(), router);

    const component = A.defineComponent({ id: 'connected', template: '<div></div>', data: { x: 0 } });
    assert.equal(component.connectToStore((state) => ({ x: state.x }), () => ({ go() {} })), component);
    assert.equal(component.state.x, 1);
    assert.equal(typeof component.methods.go, 'function');
    browser.close();
});

test('connectToStore reports missing store', () => {
    const { browser, A } = setup();
    const component = A.defineComponent({ id: 'none', template: '<div></div>' });
    assert.equal(component.connectToStore(), component);
    browser.close();
});

test('updateComponent and updateComponentHTML update registered components', () => {
    const { browser, A } = setup();
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);
    const component = A.defineComponent({ id: 'update', template: '<div>{{ state.x }}</div>', data: { x: 0 } });
    component.mount(parent);
    A.updateComponent('update', { x: 2 });
    component.render();
    assert.equal(component.element.textContent, '2');
    assert.equal(A.updateComponent('missing', {}), undefined);

    A.updateComponentHTML('update', '<span>{{ state.x }}</span>');
    assert.equal(component.element.tagName, 'SPAN');
    A.updateComponentHTML('update', '');
    assert.equal(component.element.innerHTML, '');
    assert.equal(A.updateComponentHTML('missing', '<div></div>'), undefined);
    browser.close();
});

test('updateComponentHTML falls back without virtual DOM', () => {
    const browser = createBrowser({ scripts: ['reactive', 'component-lifecycle', 'atomic'] });
    const A = browser.run('AtomicReact');
    const element = browser.document.createElement('div');
    const component = A.defineComponent({ id: 'html', template: '<div>x</div>' });
    component.element = element;
    A.updateComponentHTML('html', '<b>y</b>');
    assert.equal(element.innerHTML, '<b>y</b>');
    browser.close();
});

test('event binding supports args, expressions, modifiers and v-model', () => {
    const { browser, A } = setup();
    const log = [];
    const component = A.defineComponent({
        id: 'events',
        template: '<div></div>',
        data: { value: 'a', nested: { value: 'b' } },
        methods: {
            plain(event) { log.push(['plain', event.type]); },
            args(a, b, event) { log.push(['args', a, b, event.type]); },
            expression(value) { log.push(['expr', value]); },
            stop() { log.push(['stop']); },
            prevent() { log.push(['prevent']); return false; }
        }
    });
    const element = browser.document.createElement('div');
    element.innerHTML = `
        <button id="plain" data-atomic-event data-event-type="click" data-event-handler="plain"></button>
        <button id="args" data-atomic-event data-event-type="click" data-event-handler="args" data-event-args="[1, true]"></button>
        <button id="expr" data-atomic-event data-event-type="click" data-event-handler="expression" data-event-args-expr="state.value"></button>
        <button id="stop" data-atomic-event data-event-type="click" data-event-handler="stop" data-event-modifiers="stop"></button>
        <button id="prevent" data-atomic-event data-event-type="click" data-event-handler="prevent" data-event-modifiers="prevent"></button>
        <input id="model" data-atomic-event data-event-type="input" data-event-handler="__atomic_update" data-event-params='{"prop":"nested.value"}'>
        <button id="raw" @click="plain"></button>
        <button id="bad" data-atomic-event data-event-handler="missing" data-event-params="{" data-event-args="{"></button>
        <button id="noattr" data-atomic-event></button>
    `;
    component.element = element;
    A.components.events = component;
    A.bindEvents('events');

    element.querySelector('#plain').click();
    element.querySelector('#args').click();
    element.querySelector('#expr').click();
    element.querySelector('#stop').click();
    element.querySelector('#prevent').click();
    const model = element.querySelector('#model');
    model.value = 'changed';
    model.dispatchEvent(new browser.window.Event('input', { bubbles: true }));
    element.querySelector('#raw').click();
    element.querySelector('#noattr').click();
    element.querySelector('#bad').click();

    assert.equal(log[0][0], 'plain');
    assert.deepEqual(log[1], ['args', 1, true, 'click']);
    assert.deepEqual(log[2], ['expr', 'a']);
    assert.ok(log.some(item => item[0] === 'stop'));
    assert.ok(log.some(item => item[0] === 'prevent'));
    assert.equal(component.state.nested.value, 'changed');
    browser.close();
});

test('event binding reports bad argument expressions', () => {
    const { browser, A } = setup();
    const component = A.defineComponent({
        id: 'bad-expr',
        template: '<div></div>',
        methods: { run() {} }
    });
    const element = browser.document.createElement('div');
    element.innerHTML = '<button data-atomic-event data-event-type="click" data-event-handler="run" data-event-args-expr="throw new Error(1)"></button>';
    component.element = element;
    A.components['bad-expr'] = component;
    A.bindEvents('bad-expr');
    element.querySelector('button').click();
    browser.close();
});

test('sendToServer and sendBatchToServer send CSRF tokens and handle responses', async () => {
    const { browser, A } = setup();
    const calls = [];
    browser.run(`
        globalThis.fetch = function(url, options) {
            globalThis.__calls.push([url, options]);
            return Promise.resolve({ ok: true, json: () => Promise.resolve({ ok: true }) });
        };
        globalThis.__calls = [];
    `);

    const meta = browser.document.createElement('meta');
    meta.name = 'csrf-token';
    meta.content = 'meta-token';
    browser.document.head.appendChild(meta);

    const serverResult = await A.sendToServer('c', 'getState', {});
    const batchResult = await A.sendBatchToServer([{ id: 'c' }]);
    assert.equal(serverResult.ok, true);
    assert.equal(batchResult.ok, true);
    calls.push(...browser.run('globalThis.__calls'));
    assert.equal(calls[0][0], 'atomic_handler.php');
    assert.equal(calls[0][1].headers['X-CSRF-Token'], 'meta-token');
    assert.equal(calls[1][0], 'batch_handler.php');

    browser.run(`globalThis.fetch = function() { return Promise.resolve({ ok: false, status: 500 }); };`);
    await assert.rejects(() => A.sendToServer('c', 'x', {}), /HTTP 500/);
    await assert.rejects(() => A.sendBatchToServer([]), /HTTP 500/);
    browser.close();
});

test('getCsrfToken reads inputs and handles absence', () => {
    const { browser, A } = setup();
    assert.equal(A.getCsrfToken(), null);
    const input = browser.document.createElement('input');
    input.name = 'csrf_token';
    input.value = 'input-token';
    browser.document.body.appendChild(input);
    assert.equal(A.getCsrfToken(), 'input-token');
    browser.close();
});

test('fallback reactivity works without optional modules', async () => {
    const browser = createBrowser({ scripts: ['reactive', 'atomic'] });
    const A = browser.run('AtomicReact');
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);
    let hooks = 0;
    const component = A.defineComponent({
        id: 'fallback',
        template: '<div>{{ state.value }}</div>{{ state.nope.x }}',
        data: { value: 1 },
        lifecycle: {
            beforeRender() { hooks++; },
            afterRender() { hooks++; },
            beforeDestroy() { hooks++; },
            destroyed() { hooks++; }
        }
    });
    component.mount(parent);
    assert.equal(component.element.textContent, '1');
    assert.equal(hooks, 2);
    component.setState({ value: 2 });
    await flush();
    assert.equal(component.element.textContent, '2');
    const beforeDestroy = hooks;
    component.destroy();
    assert.equal(parent.children.length, 0);
    assert.equal(A.getComponent('fallback'), null);
    assert.equal(hooks, beforeDestroy + 2);
    browser.close();
});

test('store and router integrations work when modules are loaded', () => {
    const { browser, A } = setup(['state-management', 'router']);
    const store = A.createStore({
        state: { count: 1 },
        mutations: { inc(state) { state.count++; } }
    });
    assert.equal(A.getStore(), store);
    store.commit('inc');
    assert.equal(store.getState().count, 2);

    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);
    const component = A.defineComponent({ id: 'stored', template: '<div></div>', data: { count: 0 } });
    component.connectToStore((state) => ({ count: state.count }));
    assert.equal(component.state.count, 2);

    const router = A.createRouter({ routes: [{ path: '/', component: component }] });
    assert.equal(A.getRouter(), router);
    assert.equal(router.start(parent), router);
    assert.equal(parent.children.length, 1);
    browser.close();
});

test('bindEvents can be called twice without duplicating handlers', () => {
    const { browser, A } = setup();
    let clicks = 0;
    const component = A.defineComponent({
        id: 'twice',
        template: '<div></div>',
        methods: { click() { clicks++; } }
    });
    const element = browser.document.createElement('div');
    element.innerHTML = '<button data-atomic-event data-event-type="click" data-event-handler="click"></button>';
    component.element = element;
    A.components.twice = component;
    A.bindEvents('twice');
    A.bindEvents('twice');
    element.querySelector('button').click();
    assert.equal(clicks, 1);
    browser.close();
});

test('component methods support getters and setters', () => {
    const { browser, A } = setup();
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);
    const component = A.defineComponent({
        id: 'getter',
        template: '<div>{{ total }}</div>',
        data: { value: 1 },
        methods: {
            get total() {
                return this.state.value + 1;
            },
            set total(value) {
                this.state.value = value - 1;
            }
        }
    });
    component.mount(parent);
    assert.equal(component.element.textContent, '2');
    component.methods.total = 10;
    assert.equal(component.state.value, 9);
    browser.close();
});

test('directives API and plugins', () => {
    const { browser, A } = setup();
    const directive = { mounted() {} };
    assert.equal(A.directives.add('v-test', directive), A.directives);
    assert.equal(A.directives.get('v-test'), directive);
    assert.equal(A.directives.get('missing'), undefined);

    const plugin = { install(instance) { instance.__installed = true; } };
    assert.equal(A.use(plugin), A);
    assert.equal(A.__installed, true);
    const fnPlugin = (instance) => { instance.__fn = true; };
    A.use(fnPlugin);
    assert.equal(A.__fn, true);
    assert.equal(A.use(null), A);
    assert.equal(A.createTemplate('<div></div>'), '<div></div>');
    assert.deepEqual(A.defineProps({ a: 1 }), { a: 1 });
    browser.close();
});
