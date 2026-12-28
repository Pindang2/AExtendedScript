/* Execute the actual C++-generated, resource-backed bootstrap without JSX files. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const script = fs.readFileSync(path.join(__dirname, '../out/test-output/dll-bootstrap.jsx'), 'utf8');

function environment(ready = true, previous) {
    const global = { appx: previous };
    const calls = [];
    let unloaded = 0;
    const dollar = {
        global,
        os: process.platform === 'darwin' ? 'Macintosh OS' : 'Windows/64',
        evalFile: () => { throw new Error('Embedded bootstrap must not read a JSX file'); }
    };
    Object.defineProperty(dollar, 'fileName', {
        get: () => { throw new Error('Embedded bootstrap must not depend on $.fileName'); }
    });
    const context = vm.createContext({
        $: dollar,
        JSON: undefined,
        File: function (name) { this.fsName = name; this.exists = true; },
        Folder: function (name) { this.fsName = name; this.exists = true; },
        ExternalObject: function (name) {
            calls.push(['load', name]);
            this.isReady = () => ready;
            this.unload = () => { unloaded++; };
            this.getCurrentCompView = full => { calls.push(['get', full]); return 'iVBORw0KGgoTEST'; };
            this.storeCurrentCompView = (target, full) => {
                calls.push(['store', target, full]);
                return '{"success":true,"path":"C:/capture.png","err":""}';
            };
        }
    });
    return { global, context, calls, unloaded: () => unloaded };
}

const first = environment();
assert.equal(vm.runInContext(script, first.context), 'AExtendedScript:ready:0.9.1');
assert.equal(first.global.appx.version, '0.9.1');
assert.equal(typeof first.global.appx.getCurrentCompView, 'function');
assert.equal(typeof first.global.appx.storeCurrentCompView, 'function');
assert.equal(typeof first.global.appx.appCommand.search, 'function');
assert.equal(typeof first.global.appx.appCommand.run, 'function');
assert.equal(typeof first.global.appx.comp.getMostRecentlyUsed, 'function');
assert.equal(typeof first.global.appx.comp.setShowBlendModes, 'function');
assert.equal(typeof first.global.appx.propertyManager.applyGradientPreset, 'function');
assert.equal(typeof first.global.appx.effectManager.inspect, 'function');
assert.equal(typeof first.global.appx.effectManager.curves.setKeyPoints, 'function');
assert.equal(typeof first.global.appx.effectManager.levels.setKeyValues, 'function');
assert.equal(typeof first.global.appx.effectManager.hueSaturation.setKeyValues, 'function');
assert.equal(first.global.appx.appCommand.search('split layer')[0].blockedBy, 'UNSUPPORTED_BUILD');
assert.equal(typeof first.context.aexCreateAppCommand, 'undefined');
assert.equal(first.calls.length, 1, 'registration must not capture a frame');
assert.match(first.calls[0][1].replace(/\\/g, '/'), process.platform === 'darwin'
    ? /^lib:\/.*\/single-file-한글\/renamed plugin\.plugin$/
    : /^lib:[A-Za-z]:\/.*\/single-file-한글\/renamed plugin\.aex$/);
assert.equal(first.global.appx.getCurrentCompView(true), 'iVBORw0KGgoTEST');
assert.deepEqual(first.calls.at(-1), ['get', true]);
assert.equal(first.global.appx.storeCurrentCompView('C:/capture.png').success, true);
assert.deepEqual(first.calls.at(-1), ['store', 'C:/capture.png', false]);
const api = first.global.appx;
assert.equal(vm.runInContext(script, first.context), 'AExtendedScript:ready:0.9.1');
assert.equal(first.global.appx, api, 'namespace registration must be idempotent');
assert.equal(first.unloaded(), 1, 'reinitialization must release the previous ExternalObject reference');

const legacy = { version: '0.1.1', sentinel: true };
const upgrade = environment(true, legacy);
vm.runInContext(script, upgrade.context);
assert.notEqual(upgrade.global.appx, legacy);
assert.equal(upgrade.global.appx.version, '0.9.1');

const beforeRelease = { ...api, version: '0.9.0' };
const upgradeRelease = environment(true, beforeRelease);
vm.runInContext(script, upgradeRelease.context);
assert.notEqual(upgradeRelease.global.appx, beforeRelease, '0.9.0 registration must upgrade to 0.9.1');
assert.equal(upgradeRelease.global.appx.version, '0.9.1');
assert.equal(typeof upgradeRelease.global.appx.propertyManager.applyGradientPreset, 'function');

const failed = environment(false, legacy);
assert.throws(() => vm.runInContext(script, failed.context), /AEGP is not initialized/);
assert.equal(failed.global.appx, legacy, 'failed bootstrap must restore the previous namespace');
assert.equal(failed.unloaded(), 1, 'failed bootstrap must release its native reference');
console.log('Embedded bootstrap: actual resource, no JSX/fileName dependency, APIs, lifecycle and rollback passed');
