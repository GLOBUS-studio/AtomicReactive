const test = require('node:test');
const assert = require('node:assert/strict');
const { createBrowser, flush } = require('./helpers/browser');

function setup(options = {}) {
    const browser = createBrowser({
        url: options.url || 'http://localhost/',
        scripts: ['reactive', 'component-lifecycle', 'virtual-dom', 'client-renderer', 'atomic', 'router']
    });
    return { browser, A: browser.run('AtomicReact'), R: browser.run('AtomicRouter') };
}

test('hash router resolves params, query, redirects and notifies subscribers', async () => {
    const { browser, A, R } = setup({ url: 'http://localhost/#/users/42?tab=info' });
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);
    const seen = [];

    const router = R.createRouter({
        mode: 'hash',
        routes: [
            { path: '/', redirect: '/users/1' },
            { path: '/users/:id', component: (route) => seen.push(route) },
            { path: '*', component: () => seen.push('not-found') }
        ]
    });
    router.start(parent);
    assert.equal(router.getCurrentPath(), '/users/42');
    assert.equal(seen[0].params.id, '42');
    assert.equal(seen[0].query.tab, 'info');

    const unsubscribe = router.subscribe((route) => seen.push(route.params.id));
    router.navigate('/users/7');
    await flush();
    assert.equal(seen[seen.length - 1], '7');
    unsubscribe();

    router.replace('/users/8');
    await flush();
    assert.equal(router.currentRoute.params.id, '8');
    router.stop();
    browser.close();
});

test('history router handles base, link clicks and popstate', async () => {
    const { browser, A, R } = setup({ url: 'http://localhost/app/users/1' });
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);
    const seen = [];

    A.defineComponent({ id: 'page', template: '<div>page</div>' });
    const router = R.createRouter({
        mode: 'history',
        base: '/app',
        routes: [{ path: '/users/:id', component: 'page' }]
    });
    router.start(parent);
    assert.equal(router.currentRoute.params.id, '1');
    assert.notEqual(parent.querySelector('#page'), null);

    const link = browser.document.createElement('a');
    link.href = '/users/2';
    browser.document.body.appendChild(link);
    link.dispatchEvent(new browser.window.MouseEvent('click', { bubbles: true, cancelable: true }));
    await flush();
    assert.equal(router.currentRoute.params.id, '2');

    const external = browser.document.createElement('a');
    external.href = 'https://example.com';
    external.dispatchEvent(new browser.window.MouseEvent('click', { bubbles: true, cancelable: true }));
    assert.equal(router.currentRoute.params.id, '2');

    const noHref = browser.document.createElement('a');
    noHref.dispatchEvent(new browser.window.MouseEvent('click', { bubbles: true, cancelable: true }));

    browser.window.dispatchEvent(new browser.window.PopStateEvent('popstate'));
    await flush();
    router.stop();
    browser.close();
});

test('router mounts string and object components and handles missing routes', async () => {
    const { browser, A, R } = setup();
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);
    const component = A.defineComponent({ id: 'target', template: '<div>target</div>' });

    const router = R.createRouter({
        mode: 'hash',
        routes: [
            { path: '/target', component: component },
            { path: '/missing', component: () => {} },
            { path: '*' }
        ]
    });
    router.start(parent);
    router.push('/target');
    await flush();
    assert.equal(router.currentRoute.path, '/target');
    assert.equal(router.currentRoute.route.component, component);

    assert.equal(router._findRoute('/nope').route.path, '*');
    assert.equal(router._updateContent({ route: { component: 'unknown' } }), undefined);
    const empty = R.createRouter({ routes: [{ path: '/only', component: () => {} }] });
    assert.equal(empty._handleRouteChange('/nope'), null);
    assert.equal(empty._findRoute('/nope'), null);

    const noContainer = R.createRouter({ routes: [{ path: '/', component: 'target' }] });
    noContainer.start();
    noContainer.push('#/');
    noContainer.stop();
    browser.close();
});

test('router navigation methods are chainable', () => {
    const { browser, R } = setup();
    const router = R.createRouter({ mode: 'history', routes: [{ path: '/', component: () => {} }] });
    assert.equal(router.push('/'), router);
    assert.equal(router.navigate('/'), router);
    assert.equal(router.replace('/'), router);
    assert.equal(router.back(), router);
    assert.equal(router.forward(), router);
    assert.equal(router.go(0), router);
    browser.close();
});

test('router supports redirects and navigation guards', async () => {
    const { browser, R } = setup({ url: 'http://localhost/#/' });
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);
    let before = 0;
    let after = 0;
    const router = R.createRouter({
        mode: 'hash',
        routes: [
            { path: '/', redirect: '/go' },
            { path: '/go', component: () => {} }
        ],
        beforeEach(to, from, next) {
            before++;
            next();
        },
        afterEach() {
            after++;
        }
    });
    router.start(parent);
    await flush();
    assert.equal(router.currentRoute.path, '/go');
    assert.equal(before, 1);
    assert.equal(after, 1);
    browser.close();
});
