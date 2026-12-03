const test = require('node:test');
const assert = require('node:assert/strict');

function freshSSR() {
    delete globalThis.AtomicRenderer;
    delete globalThis.AtomicHydration;
    delete require.cache[require.resolve('../../js/server-side-rendering.js')];
    delete require.cache[require.resolve('../../js/client-renderer.js')];
    delete require.cache[require.resolve('../../js/hydration.js')];
    return require('../../js/server-side-rendering.js');
}

test('renderToString renders templates and state', () => {
    const ssr = freshSSR();
    const result = ssr.renderToString({
        template: '<div><h1>{{ state.title }}</h1><p v-if="state.ok">yes</p></div>',
        state: { title: '<Title>', ok: true },
        props: { id: 1 }
    });
    assert.match(result.html, /&lt;Title&gt;/);
    assert.match(result.html, /data-atomic-state/);
    assert.equal(result.state.title, '<Title>');

    const plain = ssr.renderToString({ template: '<div>{{ state.x }}</div>', state: { x: 1 } }, { hydrate: false });
    assert.equal(plain.html, '<div>1</div>');
    assert.throws(() => ssr.renderToString(null), /template/);
});

test('renderToString rejects invalid components', () => {
    const ssr = freshSSR();
    assert.throws(() => ssr.renderToString(null), /template/);
    assert.throws(() => ssr.renderToString({}), /template/);
});

test('renderer and hydration loaders report missing modules', () => {
    const ssr = freshSSR();
    assert.throws(() => ssr.getRenderer(() => { throw new Error('missing'); }), /not loaded/);
    assert.throws(() => ssr.getRenderer(false), /not loaded/);
    assert.equal(ssr.getHydration(() => { throw new Error('missing'); }), null);
    assert.equal(ssr.getHydration(false), null);
    assert.equal(ssr.getHydration(null), require('../../js/hydration.js'));
});

test('renderAppToString supports render functions and html', () => {
    const ssr = freshSSR();
    assert.equal(ssr.renderAppToString({ render: () => '<main></main>' }), '<main></main>');
    assert.equal(ssr.renderAppToString({ html: '<main></main>' }), '<main></main>');
    assert.throws(() => ssr.renderAppToString(null), /app/);
});

test('expressMiddleware sends rendered HTML and handles errors', () => {
    const ssr = freshSSR();
    const middleware = ssr.expressMiddleware();
    let nextCalled = 0;
    const req = {};
    const res = {
        send(value) { this.sent = value; }
    };
    middleware(req, res, () => nextCalled++);
    assert.equal(nextCalled, 1);

    res.renderAtomic({ template: '<div>{{ state.x }}</div>', state: { x: 1 } });
    assert.equal(res.sent, '<div>1</div><script type="application/json" data-atomic-state>{"x":1}</script>');

    res.renderAtomic({ template: '<div>{{ state.x }}</div>', state: { x: 2 } }, { document: '<html><!--atomic--></html>' });
    assert.match(res.sent, /<html><div>2<\/div>/);

    let error = null;
    const failingRes = { send() {} };
    const failingMiddleware = ssr.expressMiddleware();
    failingMiddleware({}, failingRes, (value) => { error = value; });
    failingRes.renderAtomic(null);
    assert.ok(error instanceof Error);
});