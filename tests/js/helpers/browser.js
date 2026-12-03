const { JSDOM } = require('jsdom');
const vm = require('vm');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..', '..');

function scriptPath(name) {
    return path.join(ROOT, 'js', name.endsWith('.js') ? name : `${name}.js`);
}

function loadScript(context, name) {
    const filename = scriptPath(name);
    vm.runInContext(fs.readFileSync(filename, 'utf8'), context, { filename });
    return context;
}

function createBrowser(options = {}) {
    const {
        html = '<!doctype html><html><head></head><body><div id="app"></div></body></html>',
        url = 'http://localhost/',
        scripts = ['reactive', 'component-lifecycle', 'virtual-dom', 'client-renderer', 'atomic']
    } = options;

    const dom = new JSDOM(html, {
        runScripts: 'outside-only',
        url,
        pretendToBeVisual: true
    });
    const context = dom.getInternalVMContext();

    scripts.forEach(script => loadScript(context, script));

    return {
        dom,
        window: dom.window,
        document: dom.window.document,
        context,
        load: (name) => loadScript(context, name),
        run: (code) => vm.runInContext(code, context),
        close: () => dom.window.close()
    };
}

async function flush() {
    await new Promise(resolve => setImmediate(resolve));
    await new Promise(resolve => setTimeout(resolve, 0));
}

module.exports = {
    ROOT,
    scriptPath,
    loadScript,
    createBrowser,
    flush
};
