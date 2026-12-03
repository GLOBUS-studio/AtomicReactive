const test = require('node:test');
const assert = require('node:assert/strict');
const { createBrowser } = require('./helpers/browser');

function setup() {
    const browser = createBrowser({ scripts: ['state-management'] });
    return { browser, S: browser.run('AtomicStore') };
}

test('store commits mutations and notifies subscribers', () => {
    const { browser, S } = setup();
    const seen = [];
    const store = S.createStore({
        state: { count: 0, nested: { value: 1 } },
        mutations: {
            inc(state, payload) { state.count += payload || 1; }
        }
    });
    const unsubscribe = store.subscribe((state) => seen.push(state.count));

    store.commit('inc', 2);
    assert.equal(store.getState().count, 2);
    assert.deepEqual(seen, [2]);
    unsubscribe();
    store.commit('inc');
    assert.deepEqual(seen, [2]);
    browser.close();
});

test('store rejects unknown mutations and actions', async () => {
    const { browser, S } = setup();
    const store = S.createStore({ state: {} });
    assert.throws(() => store.commit('missing'), /Unknown mutation/);
    await assert.rejects(() => store.dispatch('missing'), /Unknown action/);
    browser.close();
});

test('store dispatches actions with context', async () => {
    const { browser, S } = setup();
    const store = S.createStore({
        state: { value: 0 },
        mutations: { set(state, value) { state.value = value; } },
        actions: {
            async run({ commit, state, dispatch }, value) {
                commit('set', value);
                return state.value;
            }
        }
    });
    const result = await store.dispatch('run', 5);
    assert.equal(result, 5);
    assert.equal(store.getState().value, 5);
    browser.close();
});

test('replaceState clones and notifies', () => {
    const { browser, S } = setup();
    const store = S.createStore({ state: { a: 1 } });
    let seen = null;
    store.subscribe((state) => { seen = state.a; });
    const next = { a: 2 };
    store.replaceState(next);
    next.a = 3;
    assert.equal(store.getState().a, 2);
    assert.equal(seen, 2);
    browser.close();
});

test('connectStore maps state and actions', () => {
    const { browser, S } = setup();
    const store = S.createStore({
        state: { value: 1 },
        mutations: { set(state, value) { state.value = value; } },
        actions: { set({ commit }, value) { commit('set', value); } }
    });
    const component = { state: { value: 0 }, methods: {} };
    const connected = S.connectStore(
        component,
        store,
        (state) => ({ value: state.value }),
        (instance) => ({ setValue: (value) => instance.commit('set', value) })
    );
    assert.equal(connected, component);
    assert.equal(component.state.value, 1);
    component.methods.setValue(9);
    assert.equal(component.state.value, 9);
    assert.equal(typeof component._storeUnsubscribe, 'function');
    component._storeUnsubscribe();
    browser.close();
});

test('store falls back to JSON cloning when structuredClone is unavailable', () => {
    const { browser, S } = setup();
    browser.run('globalThis.structuredClone = () => { throw new Error("unavailable"); };');
    const store = S.createStore({ state: { nested: { value: 1 } } });
    assert.equal(store.getState().nested.value, 1);
    browser.close();
});
