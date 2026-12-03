const test = require('node:test');
const assert = require('node:assert/strict');
const { createBrowser, flush } = require('./helpers/browser');

function setup() {
    const browser = createBrowser({
        scripts: ['reactive', 'component-lifecycle', 'virtual-dom', 'client-renderer', 'atomic']
    });
    return { browser, R: browser.run('AtomicRenderer') };
}

test('renderTemplate interpolates, escapes and evaluates expressions', () => {
    const { browser, R } = setup();
    const html = R.renderTemplate(
        '<div title="{{ state.title }}">{{ state.text }} {{ state.count % 2 === 0 ? "even" : "odd" }}</div>',
        { state: { title: '"<x>"', text: '<b>', count: 2 } }
    );
    assert.equal(html, '<div title="&quot;&lt;x&gt;&quot;">&lt;b&gt; even</div>');
    assert.equal(R.escapeHtml(null), '');
    assert.equal(R.escapeHtml("'&<>"), '&#039;&amp;&lt;&gt;');
    browser.close();
});

test('renderTemplate handles errors and missing templates', () => {
    const { browser, R } = setup();
    assert.equal(R.renderTemplate('<div>{{ state.missing.nope }}</div>', { state: {} }), '<div></div>');
    assert.equal(R.renderTemplate('', {}), '');
    assert.equal(R.renderComponent(null), '');
    assert.equal(R.renderComponent({ id: 'x', template: '' }), '');
    browser.close();
});

test('preprocessDirectives handles v-if, classes, attributes and v-model', () => {
    const { browser, R } = setup();
    const output = R.preprocessDirectives(
        '<input v-if="state.on" :class="{ active: state.on, off: !state.on }" :disabled="state.on" :title="state.title" v-model="state.name">'
    );
    assert.match(output, /data-atomic-if/);
    assert.match(output, /data-atomic-event/);
    assert.match(output, /data-event-handler="__atomic_update"/);
    assert.match(output, /data-event-params/);
    browser.close();
});

test('v-for renders arrays and objects with item scope and event args', () => {
    const { browser, R } = setup();
    const array = R.renderTemplate(
        '<ul><li v-for="item in state.items" :key="item.id" @click="pick(item.id)">{{ item.name }}</li></ul>',
        { state: { items: [{ id: 1, name: 'a' }, { id: 2, name: 'b' }] }, props: {}, methods: {}, computed: {} }
    );
    assert.match(array, /<li[^>]*data-event-args=.\[1\][^>]*>a<\/li>/);
    assert.match(array, /<li[^>]*data-event-args=.\[2\][^>]*>b<\/li>/);

    const object = R.renderTemplate(
        '<ul><li v-for="(value, key) in state.map">{{ key }}={{ value }}</li></ul>',
        { state: { map: { a: 1, b: 2 } }, props: {}, methods: {}, computed: {} }
    );
    assert.equal(object, '<ul><li>a=1</li><li>b=2</li></ul>');
    browser.close();
});

test('v-for handles invalid expressions and non-iterable values', () => {
    const { browser, R } = setup();
    assert.equal(R.renderTemplate('<ul><li v-for="bad">x</li></ul>', { state: {} }), '<ul><li v-for="bad">x</li></ul>');
    assert.equal(R.renderTemplate('<ul><li v-for="x in state.none">x</li></ul>', { state: {}, props: {}, methods: {}, computed: {} }), '<ul></ul>');
    assert.equal(R.renderTemplate('<ul><li v-for="x in state.num">x</li></ul>', { state: { num: 2 }, props: {}, methods: {}, computed: {} }), '<ul></ul>');
    browser.close();
});

test('renderComponent mounts, updates and binds events', async () => {
    const { browser, R } = setup();
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);

    const component = browser.run(`AtomicReact.defineComponent({
        id: 'counter',
        template: '<div class="counter"><h2>{{ state.count }}</h2><button @click="increment">+</button><input v-model="state.name"></div>',
        data: { count: 0, name: 'n' },
        methods: { increment() { this.state.count++; } }
    })`);
    component.mount(parent);

    const button = parent.querySelector('button');
    button.click();
    await flush();
    assert.equal(parent.querySelector('h2').textContent, '1');
    assert.equal(component.state.count, 1);

    const input = parent.querySelector('input');
    input.value = 'hello';
    input.dispatchEvent(new browser.window.Event('input', { bubbles: true }));
    await flush();
    assert.equal(component.state.name, 'hello');
    browser.close();
});

test('renderComponent replaces the root when the tag changes', () => {
    const { browser } = setup();
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);
    const component = browser.run('AtomicReact.defineComponent({ id: "root", template: "<span>a</span>" })');
    component.mount(parent);
    assert.equal(component.element.tagName, 'SPAN');
    component.template = '<section>b</section>';
    component.render();
    assert.equal(component.element.tagName, 'SECTION');
    assert.equal(parent.firstElementChild.tagName, 'SECTION');
    browser.close();
});

test('renderComponent falls back to innerHTML without virtual DOM', () => {
    const browser = createBrowser({ scripts: ['reactive', 'component-lifecycle', 'client-renderer'] });
    const R = browser.run('AtomicRenderer');
    const element = browser.document.createElement('div');
    const component = { id: 'plain', template: '<b>{{ state.value }}</b>', state: { value: 'x' }, props: {}, methods: {}, computed: {}, element };
    R.renderComponent(component);
    assert.equal(element.innerHTML, '<b>x</b>');
    browser.close();
});

test('renderComponent reports invalid markup and runs render hooks', () => {
    const { browser } = setup();
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);
    let before = 0;
    let after = 0;
    const component = browser.run(`AtomicReact.defineComponent({
        id: 'hooks',
        template: '<div>x</div><span>y</span>',
        lifecycle: { beforeRender() { window.__before = (window.__before || 0) + 1; }, afterRender() { window.__after = (window.__after || 0) + 1; } }
    })`);
    component.mount(parent);
    before = browser.run('window.__before');
    after = browser.run('window.__after');
    assert.equal(before, 1);
    assert.equal(after, 1);
    assert.equal(component.element.innerHTML, '');
    browser.close();
});

test('createTemplateFunction caches compiled templates', () => {
    const { browser, R } = setup();
    const first = R.createTemplateFunction('<div>{{ state.x }}</div>', ['state']);
    const second = R.createTemplateFunction('<div>{{ state.x }}</div>', ['state']);
    assert.equal(first, second);
    assert.equal(first.call({ state: { x: 1 } }), '<div>1</div>');
    browser.close();
});

test('renderer handles invalid input, computed context and empty output', () => {
    const { browser, R } = setup();
    assert.equal(R.preprocessDirectives(null), '');
    assert.equal(R.renderTemplate('<div>`</div>', {}), '');
    assert.equal(R.renderTemplate('<div>', new Proxy({}, { ownKeys() { throw new Error('bad'); } })), '');
    assert.equal(R.renderTemplate('{{ state.missing }}', { state: {} }), '');

    const component = browser.run(`AtomicReact.defineComponent({
        id: 'computed',
        template: '<div>{{ double }}</div>',
        data: { count: 2 },
        computed: { double() { return this.state.count * 2; } },
        lifecycle: { afterRender() { window.__computedAfter = 1; } }
    })`);
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);
    component.mount(parent);
    assert.equal(component.element.textContent, '4');

    const empty = browser.run('AtomicReact.defineComponent({ id: "empty", template: "{{ state.none }}", lifecycle: { afterRender() { window.__emptyAfter = 1; } } })');
    empty.state.none = undefined;
    empty.element = browser.document.createElement('div');
    empty.render();
    assert.equal(empty.element.innerHTML, '');
    browser.close();
});

test('client renderer is available through CommonJS', () => {
    const module = require('../../js/client-renderer.js');
    assert.equal(typeof module.renderTemplate, 'function');
    assert.equal(typeof module.escapeHtml, 'function');
});
