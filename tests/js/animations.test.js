const test = require('node:test');
const assert = require('node:assert/strict');
const { createBrowser } = require('./helpers/browser');

function setup() {
    const browser = createBrowser({ scripts: ['animations'] });
    browser.run(`
        globalThis.requestAnimationFrame = (callback) => { callback(); return 1; };
        globalThis.setTimeout = (callback) => { callback(); return 1; };
    `);
    return { browser, A: browser.run('AtomicAnimate') };
}

function transition(element) {
    element.dispatchEvent(new element.ownerDocument.defaultView.Event('transitionend'));
}

test('preset animations enter and leave', () => {
    const { browser, A } = setup();
    const names = Object.keys(A.animations);
    assert.deepEqual(Array.from(names), ['fade', 'slide', 'zoom', 'bounceIn']);

    names.forEach(name => {
        const enter = browser.document.createElement('div');
        let entered = false;
        A.enter(enter, name, () => { entered = true; });
        transition(enter);
        assert.equal(entered, true);

        const leave = browser.document.createElement('div');
        let left = false;
        A.leave(leave, name, () => { left = true; });
        transition(leave);
        assert.equal(left, true);
    });
    browser.close();
});

test('enter and leave support objects, functions and unknown names', () => {
    const { browser, A } = setup();
    const element = browser.document.createElement('div');
    let called = 0;
    A.enter(element, { enter(el, done) { done(); } }, () => called++);
    A.leave(element, { leave(el, done) { done(); } }, () => called++);
    A.enter(element, (el, done) => done(), () => called++);
    A.leave(element, (el, done) => done(), () => called++);
    A.enter(element, 'unknown', () => called++);
    A.leave(element, 'unknown', () => called++);
    A.enter(element, null, () => called++);
    A.leave(element, null, () => called++);
    assert.equal(called, 8);
    browser.close();
});

test('createTransition runs hooks', () => {
    const { browser, A } = setup();
    const element = browser.document.createElement('div');
    const calls = [];
    const transition = A.createTransition({
        name: 'fade',
        beforeEnter: () => calls.push('beforeEnter'),
        afterEnter: () => calls.push('afterEnter'),
        beforeLeave: () => calls.push('beforeLeave'),
        afterLeave: () => calls.push('afterLeave')
    });
    transition.beforeEnter(element);
    transition.enter(element, () => calls.push('doneEnter'));
    element.dispatchEvent(new browser.window.Event('transitionend'));
    transition.beforeLeave(element);
    transition.leave(element, () => calls.push('doneLeave'));
    element.dispatchEvent(new browser.window.Event('transitionend'));
    assert.deepEqual(calls, ['beforeEnter', 'afterEnter', 'doneEnter', 'beforeLeave', 'afterLeave', 'doneLeave']);
    browser.close();
});

test('animateSwitch handles missing and existing old elements', () => {
    const { browser, A } = setup();
    const container = browser.document.createElement('div');
    const first = browser.document.createElement('span');
    const second = browser.document.createElement('span');
    let done = 0;
    A.animateSwitch(null, first, 'fade', container, () => done++);
    first.dispatchEvent(new browser.window.Event('transitionend'));
    assert.equal(container.contains(first), true);
    assert.equal(done, 1);

    A.animateSwitch(first, second, 'fade', container, () => done++);
    first.dispatchEvent(new browser.window.Event('transitionend'));
    second.dispatchEvent(new browser.window.Event('transitionend'));
    assert.equal(container.contains(first), false);
    assert.equal(container.contains(second), true);
    assert.equal(done, 2);
    browser.close();
});

test('registerAnimation adds custom animations', () => {
    const { browser, A } = setup();
    A.registerAnimation('custom', (el, done) => done(), (el, done) => done());
    assert.equal(typeof A.animations.custom.enter, 'function');
    let called = 0;
    A.enter(browser.document.createElement('div'), 'custom', () => called++);
    A.leave(browser.document.createElement('div'), 'custom', () => called++);
    assert.equal(called, 2);
    browser.close();
});

test('animateList updates, enters and leaves keyed elements', () => {
    const { browser, A } = setup();
    const container = browser.document.createElement('div');
    container.innerHTML = '<div data-key="1">old</div><div data-key="2">remove</div>';
    browser.document.body.appendChild(container);

    A.animateList(container, [{ id: 1, text: 'new' }, { id: 3, text: 'add' }], (item) => {
        if (item.id === 1) {
            const node = browser.document.createElement('i');
            node.textContent = 'new';
            return node;
        }
        return '<b>add</b>';
    }, 'fade', (item) => item.id);

    assert.equal(container.querySelector('[data-key="1"]').innerHTML, '<i>new</i>');
    assert.equal(container.querySelector('[data-key="3"]').innerHTML, '<b>add</b>');

    A.animateList(container, [{ id: 1 }, { id: 4 }], (item) => {
        if (item.id === 1) return '<u>one</u>';
        const node = browser.document.createElement('em');
        node.textContent = 'four';
        return node;
    }, 'fade', (item) => item.id);
    assert.equal(container.querySelector('[data-key="1"]').innerHTML, '<u>one</u>');
    assert.equal(container.querySelector('[data-key="4"]').innerHTML, '<em>four</em>');

    A.animateList(container, [{ id: 5 }], () => '<span>five</span>');
    assert.equal(container.querySelector('[data-key="5"]').innerHTML, '<span>five</span>');
    container.querySelector('[data-key="2"]').dispatchEvent(new browser.window.Event('transitionend'));
    assert.equal(container.querySelector('[data-key="2"]'), null);
    container.querySelector('[data-key="3"]').dispatchEvent(new browser.window.Event('transitionend'));
    browser.close();
});
