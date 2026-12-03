const test = require('node:test');
const assert = require('node:assert/strict');
const { createBrowser } = require('./helpers/browser');

function setup() {
    const browser = createBrowser({ scripts: ['reactive'] });
    return { browser, R: browser.run('AtomicReactive') };
}

test('reactive wraps objects and caches proxies', () => {
    const { browser, R } = setup();
    const raw = { nested: { value: 1 } };
    const state = R.reactive(raw);

    assert.equal(state.__isReactive, true);
    assert.equal(R.reactive(raw), state);
    assert.equal(state.nested, state.nested);
    assert.equal(state.nested.value, 1);
    assert.equal(R.reactive(1), 1);
    assert.equal(R.reactive(null), null);
    assert.equal(R.reactive(new Date()).getTime instanceof Function, true);
    const map = new Map();
    assert.equal(R.reactive(map), map);
    browser.close();
});

test('reactive tracks reads, writes, additions and deletions', () => {
    const { browser, R } = setup();
    const state = R.reactive({ count: 0, items: [1] });
    let runs = 0;
    const effect = R.effectWrap(() => {
        runs++;
        return state.count + state.items.length + Object.keys(state).length;
    });

    assert.equal(runs, 1);
    state.count = 1;
    assert.equal(runs, 2);
    state.count = 1;
    assert.equal(runs, 2);
    state.extra = true;
    assert.equal(runs, 3);
    delete state.extra;
    assert.equal(runs, 4);
    state.items.push(2);
    assert.equal(runs, 5);
    state.items[0] = 3;
    assert.equal(runs, 6);
    effect.stop();
    state.count = 9;
    assert.equal(runs, 6);
    browser.close();
});

test('reactive supports has and ownKeys tracking', () => {
    const { browser, R } = setup();
    const state = R.reactive({ a: 1 });
    let runs = 0;
    R.effectWrap(() => {
        runs++;
        return ('a' in state) + Object.keys(state).length;
    });
    assert.equal(runs, 1);
    state.b = 2;
    assert.equal(runs, 2);
    delete state.b;
    assert.equal(runs, 3);
    browser.close();
});

test('effectWrap supports lazy, scheduler and stop', () => {
    const { browser, R } = setup();
    let calls = 0;
    const lazy = R.effectWrap(() => calls++, { lazy: true });
    assert.equal(calls, 0);
    lazy();
    assert.equal(calls, 1);

    const scheduled = R.effectWrap(() => calls++, { scheduler: () => calls += 10 });
    assert.equal(scheduled.scheduler instanceof Function, true);
    scheduled.stop();
    assert.equal(scheduled.active, false);
    assert.equal(scheduled(), undefined);

    const state = R.reactive({ x: 0 });
    const effect = R.effectWrap(() => state.x, { scheduler: () => calls += 100 });
    state.x = 1;
    assert.ok(calls >= 102);
    effect.stop();
    const afterStop = calls;
    state.x = 2;
    assert.equal(calls, afterStop);
    browser.close();
});

test('computed caches, invalidates and tracks subscribers', () => {
    const { browser, R } = setup();
    const state = R.reactive({ count: 1 });
    let reads = 0;
    const double = R.computed(() => {
        reads++;
        return state.count * 2;
    });

    assert.equal(double.value, 2);
    assert.equal(double.value, 2);
    assert.equal(reads, 1);

    let observed = 0;
    R.effectWrap(() => {
        observed = double.value;
    });
    assert.equal(observed, 2);
    state.count = 2;
    assert.equal(double.value, 4);
    assert.equal(observed, 4);
    browser.close();
});

test('ref tracks reads and writes', () => {
    const { browser, R } = setup();
    const value = R.ref(1);
    let seen = 0;
    const effect = R.effectWrap(() => {
        seen = value.value;
    });
    assert.equal(seen, 1);
    value.value = 2;
    assert.equal(seen, 2);
    value.value = 2;
    assert.equal(seen, 2);
    effect.stop();
    value.value = 3;
    assert.equal(seen, 2);
    browser.close();
});

test('watch supports function and deep object sources', () => {
    const { browser, R } = setup();
    const state = R.reactive({ nested: { value: 1 }, list: [1] });
    const calls = [];
    let cleanupCalls = 0;

    const stop = R.watch(() => state.nested.value, (value, old, onCleanup) => {
        calls.push([value, old]);
        onCleanup(() => cleanupCalls++);
    });

    state.nested.value = 2;
    assert.deepEqual(calls, [[2, 1]]);
    state.nested.value = 3;
    assert.deepEqual(calls, [[2, 1], [3, 2]]);
    assert.equal(cleanupCalls, 1);
    stop();
    assert.equal(cleanupCalls, 2);

    stop();
    stop();
    state.nested.value = 4;
    assert.equal(calls.length, 2);

    const deepCalls = [];
    const stopDeep = R.watch(state, (value) => deepCalls.push(value.nested.value));
    state.nested.value = 5;
    assert.equal(deepCalls.length, 1);
    stopDeep();
    browser.close();
});

test('watch immediate runs callback and cleanup is called on stop', () => {
    const { browser, R } = setup();
    const state = R.reactive({ value: 1 });
    let immediate = 0;
    let cleaned = 0;

    const stop = R.watch(() => state.value, () => {
        immediate++;
    }, {
        immediate: true,
        onCleanup: () => {}
    });

    assert.equal(immediate, 1);
    stop();

    let cleanup = 0;
    const stop2 = R.watch(() => state.value, (value, old, onCleanup) => {
        onCleanup(() => cleanup++);
    });
    state.value = 2;
    stop2();
    assert.equal(cleanup, 1);
    browser.close();
});

test('watch traverses cyclic structures safely', () => {
    const { browser, R } = setup();
    const state = R.reactive({ value: 1 });
    state.self = state;
    let runs = 0;
    const stop = R.watch(state, () => runs++);
    state.value = 2;
    assert.equal(runs, 1);
    stop();
    browser.close();
});
