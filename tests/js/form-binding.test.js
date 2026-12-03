const test = require('node:test');
const assert = require('node:assert/strict');
const { createBrowser } = require('./helpers/browser');

function setup() {
    const browser = createBrowser({ scripts: ['form-binding'] });
    return { browser, F: browser.run('AtomicForms') };
}

function formComponent(browser, html) {
    const element = browser.document.createElement('div');
    element.innerHTML = html;
    browser.document.body.appendChild(element);
    return { element, state: { name: 'Ann', age: 20, agree: true, color: 'red' } };
}

test('createBinding returns null when no form exists', () => {
    const { browser, F } = setup();
    assert.equal(F.createBinding({ element: null, state: {} }), null);
    browser.close();
});

test('createBinding initializes fields, updates state and resets', () => {
    const { browser, F } = setup();
    const component = formComponent(browser, `
        <form>
            <input name="name" type="text">
            <input name="age" type="number">
            <input name="agree" type="checkbox">
            <input name="color" type="radio" value="red">
            <input name="color" type="radio" value="blue">
            <input type="text">
        </form>
    `);
    const binding = F.createBinding(component);
    const form = component.element.querySelector('form');
    assert.equal(form.querySelector('[name="name"]').value, 'Ann');
    assert.equal(form.querySelector('[name="age"]').valueAsNumber, 20);
    assert.equal(form.querySelector('[name="agree"]').checked, true);
    assert.equal(form.querySelector('[name="color"]').checked, true);

    const name = form.querySelector('[name="name"]');
    name.value = 'Bob';
    name.dispatchEvent(new browser.window.Event('input', { bubbles: true }));
    assert.equal(component.state.name, 'Bob');

    const age = form.querySelector('[name="age"]');
    age.value = '21';
    age.dispatchEvent(new browser.window.Event('input', { bubbles: true }));
    assert.equal(component.state.age, 21);

    const agree = form.querySelector('[name="agree"]');
    agree.checked = false;
    agree.dispatchEvent(new browser.window.Event('change', { bubbles: true }));
    assert.equal(component.state.agree, false);

    const blue = form.querySelectorAll('[name="color"]')[1];
    blue.checked = true;
    blue.dispatchEvent(new browser.window.Event('change', { bubbles: true }));
    assert.equal(component.state.color, 'blue');
    const red = form.querySelectorAll('[name="color"]')[0];
    red.dispatchEvent(new browser.window.Event('change', { bubbles: true }));
    assert.equal(component.state.color, 'blue');

    const data = binding.getData();
    assert.equal(data.name, 'Bob');
    assert.equal(data.age, '21');
    assert.equal(data.agree, false);
    assert.equal(data.color, 'blue');
    binding.reset();
    assert.equal(component.state.name, 'Ann');
    browser.close();
});

test('createBinding accepts a form element and checkbox/radio data', () => {
    const { browser, F } = setup();
    const component = formComponent(browser, '<form><input id="name"><input id="agree" type="checkbox"></form>');
    const form = component.element.querySelector('form');
    const binding = F.createBinding(component, form);
    assert.equal(binding.getData().name, 'Ann');
    browser.close();
});

test('validateForm validates required, pattern, email, length and numbers', () => {
    const { browser, F } = setup();
    const component = formComponent(browser, `
        <form>
            <input name="required" required>
            <input name="pattern" pattern="^a+$" title="only a">
            <input name="email" type="email">
            <input name="min" minlength="3">
            <input name="max" maxlength="3">
            <input name="number" type="number" min="5" max="10">
            <input name="broken" pattern="[">
        </form>
    `);
    const form = component.element.querySelector('form');
    const result = F.validateForm(form, {
        required: '',
        pattern: 'b',
        email: 'bad',
        min: 'ab',
        max: 'abcd',
        number: 4,
        broken: 'x'
    });
    assert.equal(result.isValid, false);
    assert.equal(result.errors.required.length > 0, true);
    assert.equal(result.errors.pattern, 'only a');
    assert.match(result.errors.email, /email/);
    assert.match(result.errors.min, /Минимальная/);
    assert.match(result.errors.max, /Максимальная/);
    assert.match(result.errors.number, /Минимальное/);
    assert.equal(result.errors.broken, undefined);

    const high = F.validateForm(form, { number: 11 });
    assert.match(high.errors.number, /Максимальное/);
    browser.close();
});

test('validateForm supports custom data-validate and errors', () => {
    const { browser, F } = setup();
    const component = formComponent(browser, `
        <form>
            <input name="custom" data-validate="return value === 'ok'" data-error-message="bad value">
            <input name="throwing" data-validate="throw new Error('x')">
        </form>
    `);
    const form = component.element.querySelector('form');
    const result = F.validateForm(form, { custom: 'no', throwing: 'x' });
    assert.equal(result.errors.custom, 'bad value');
    assert.equal(result.errors.throwing, undefined);

    const good = F.validateForm(form, { custom: 'ok', throwing: 'x' });
    assert.equal(good.errors.custom, undefined);
    browser.close();
});

test('createForm submits valid data and displays custom errors', () => {
    const { browser, F } = setup();
    const component = formComponent(browser, '<form><input name="name" required></form>');
    const form = component.element.querySelector('form');
    let submitted = null;
    const controller = F.createForm(component, {
        formSelector: 'form',
        onSubmit(data) { submitted = data; },
        onValidate(data, errors) {
            if (data.name === 'bad') return { name: 'custom' };
            return null;
        }
    });
    assert.ok(controller);

    form.querySelector('[name="name"]').value = '';
    form.dispatchEvent(new browser.window.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(submitted, null);
    assert.equal(form.querySelector('.atomic-form-error') !== null, true);

    form.querySelector('[name="name"]').value = 'ok';
    form.dispatchEvent(new browser.window.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(submitted.name, 'ok');

    const validation = controller.validate();
    assert.equal(validation.isValid, true);

    form.querySelector('[name="name"]').value = 'bad';
    form.dispatchEvent(new browser.window.Event('submit', { bubbles: true, cancelable: true }));
    assert.equal(form.querySelector('.atomic-error-name').textContent, 'custom');

    const custom = controller.validate();
    assert.equal(custom.isValid, false);
    assert.equal(custom.errors.name, 'custom');
    controller.setErrors({ name: 'manual' });
    assert.equal(form.querySelector('.atomic-error-name').textContent, 'manual');
    controller.clearErrors();
    assert.equal(form.querySelector('.atomic-error-name').textContent, '');
    browser.close();
});

test('createForm returns null without form and handles custom validation errors', () => {
    const { browser, F } = setup();
    assert.equal(F.createForm({ element: null, state: {} }), null);

    const component = formComponent(browser, '<form><input name="name"></form>');
    const controller = F.createForm(component, {
        onValidate() { return { name: 'custom error' }; }
    });
    controller.validate();
    assert.equal(component.element.querySelector('.atomic-error-name').textContent, 'custom error');
    browser.close();
});
