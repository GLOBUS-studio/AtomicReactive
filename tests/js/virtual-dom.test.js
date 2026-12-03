const test = require('node:test');
const assert = require('node:assert/strict');
const { createBrowser } = require('./helpers/browser');

function setup() {
    const browser = createBrowser({ scripts: ['virtual-dom'] });
    return { browser, V: browser.run('AtomicVDom') };
}

test('createVNode parses one root and rejects multiple roots', () => {
    const { browser, V } = setup();
    const vnode = V.createVNode('<div class="a"><span>text</span></div>');
    assert.equal(vnode.type, 'div');
    assert.equal(vnode.props.class, 'a');
    assert.equal(vnode.children[0].type, 'span');
    assert.equal(V.createVNode('   '), null);
    assert.throws(() => V.createVNode('<div></div><span></span>'), /exactly one root/);
    const raw = browser.document.createElement('div');
    assert.equal(V.createVNode(raw).type, 'div');
    assert.equal(V.domToVNode(null), null);
    assert.equal(V.domToVNode(browser.document.createComment('x')), null);
    browser.close();
});

test('domToVNode keeps text, attributes and key', () => {
    const { browser, V } = setup();
    const element = browser.document.createElement('div');
    element.setAttribute('key', 'k');
    element.setAttribute('data-x', '1');
    element.appendChild(browser.document.createTextNode('hello'));
    const vnode = V.domToVNode(element);
    assert.equal(vnode.key, 'k');
    assert.equal(vnode.props['data-x'], '1');
    assert.equal(vnode.children[0].type, 'text');
    browser.close();
});

test('createDOMElement builds HTML and SVG nodes', () => {
    const { browser, V } = setup();
    const clicks = [];
    const vnode = V.createVNode('<button disabled="true" value="x">go</button>');
    vnode.props.onclick = () => clicks.push('click');
    const button = V.createDOMElement(vnode);
    assert.equal(button.value, 'x');
    assert.equal(button.getAttribute('disabled'), '');
    button.disabled = false;
    button.click();
    assert.deepEqual(clicks, ['click']);
    button.remove();
    assert.equal(button.isConnected, false);

    const svg = V.createDOMElement(V.createVNode('<svg><path d="M0 0"/></svg>'));
    assert.equal(svg.namespaceURI, 'http://www.w3.org/2000/svg');
    assert.equal(svg.firstChild.namespaceURI, 'http://www.w3.org/2000/svg');
    browser.close();
});

test('updateDOM handles create, replace, text and removal', () => {
    const { browser, V } = setup();
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);

    const first = V.createVNode('<span>a</span>');
    const firstDom = V.updateDOM(parent, null, first, 0);
    assert.equal(firstDom.textContent, 'a');
    assert.equal(parent.firstChild, firstDom);

    const replaced = V.createVNode('<div>b</div>');
    const replacedDom = V.updateDOM(parent, first, replaced, 0);
    assert.equal(replacedDom.tagName, 'DIV');
    assert.equal(parent.firstChild, replacedDom);

    const text = { type: 'text', value: 'x', dom: replacedDom.firstChild || browser.document.createTextNode('x') };
    replacedDom.appendChild(text.dom);
    const nextText = { type: 'text', value: 'y' };
    V.updateDOM(replacedDom, text, nextText, 0);
    assert.equal(text.dom.nodeValue, 'y');

    V.updateDOM(parent, replaced, null, 0);
    assert.equal(parent.children.length, 0);
    browser.close();
});

test('updateDOM reconciles keyed children and removes stale nodes', () => {
    const { browser, V } = setup();
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);

    const oldTree = V.createVNode('<ul><li key="a">A</li><li key="b">B</li><li key="c">C</li></ul>');
    V.createDOMElement(oldTree);
    parent.appendChild(oldTree.dom);

    const newTree = V.createVNode('<ul><li key="b">B2</li><li key="a">A2</li><li key="d">D</li></ul>');
    V.updateDOM(parent, oldTree, newTree, 0);
    const items = Array.from(parent.querySelectorAll('li'));
    assert.deepEqual(items.map(item => item.textContent), ['B2', 'A2', 'D']);
    assert.deepEqual(Array.from(newTree.children, item => item.key), ['b', 'a', 'd']);
    browser.close();
});

test('updateDOM handles unkeyed and type mismatches', () => {
    const { browser, V } = setup();
    const parent = browser.document.createElement('div');
    browser.document.body.appendChild(parent);

    const oldTree = V.createVNode('<div><span>old</span><b>bold</b></div>');
    V.createDOMElement(oldTree);
    parent.appendChild(oldTree.dom);

    const newTree = V.createVNode('<div><i>new</i><b>bold2</b><em>extra</em></div>');
    V.updateDOM(parent, oldTree, newTree, 0);
    assert.equal(parent.querySelector('div').innerHTML, '<i>new</i><b>bold2</b><em>extra</em>');
    browser.close();
});

test('updateAttributes removes listeners and attributes', () => {
    const { browser, V } = setup();
    const button = browser.document.createElement('button');
    let clicks = 0;
    const oldProps = {
        onclick: () => clicks++,
        title: 'old',
        disabled: true,
        'xlink:href': '#x'
    };
    V.updateDOM(button.parentNode || browser.document.body, null, V.createVNode('<button></button>'), 0);
    V.updateDOM(browser.document.body, { type: 'button', props: oldProps, children: [], dom: button }, {
        type: 'button',
        props: { onclick: () => clicks += 10, title: 'new' },
        children: []
    }, 0);
    button.click();
    assert.equal(clicks, 10);
    assert.equal(button.getAttribute('title'), 'new');
    assert.equal(button.hasAttribute('disabled'), false);
    browser.close();
});

test('attributes handle boolean, checked, selected and xlink values', () => {
    const { browser, V } = setup();
    const input = browser.document.createElement('input');
    V.updateDOM(browser.document.body, null, V.createVNode('<input>'), 0);
    V.updateDOM(browser.document.body, { type: 'input', props: {}, children: [], dom: input }, {
        type: 'input',
        props: { checked: true, required: true, title: null, value: 'v' },
        children: []
    }, 0);
    assert.equal(input.checked, true);
    const option = browser.document.createElement('option');
    V.updateDOM(browser.document.body, { type: 'option', props: {}, children: [], dom: option }, { type: 'option', props: { selected: true }, children: [] }, 0);
    assert.equal(option.selected, true);
    assert.equal(input.getAttribute('required'), '');
    assert.equal(input.hasAttribute('title'), false);
    assert.equal(input.value, 'v');

    const svg = browser.document.createElementNS('http://www.w3.org/2000/svg', 'use');
    V.updateDOM(browser.document.body, { type: 'use', props: {}, children: [], dom: svg }, {
        type: 'use',
        props: { 'xlink:href': '#icon' },
        children: []
    }, 0, true);
    assert.equal(svg.getAttributeNS('http://www.w3.org/1999/xlink', 'href'), '#icon');

    const removed = browser.document.createElement('button');
    let removedClicks = 0;
    const oldHandler = () => removedClicks++;
    removed.addEventListener('click', oldHandler);
    V.updateDOM(browser.document.body, { type: 'button', props: { onclick: oldHandler }, children: [], dom: removed }, {
        type: 'button',
        props: {},
        children: []
    }, 0);
    removed.click();
    assert.equal(removedClicks, 0);

    const svgUse = browser.document.createElementNS('http://www.w3.org/2000/svg', 'use');
    svgUse.setAttributeNS('http://www.w3.org/1999/xlink', 'href', '#old');
    V.updateDOM(browser.document.body, { type: 'use', props: { 'xlink:href': '#old' }, children: [], dom: svgUse }, {
        type: 'use',
        props: {},
        children: []
    }, 0, true);
    assert.equal(svgUse.hasAttributeNS('http://www.w3.org/1999/xlink', 'href'), false);
    browser.close();
});
