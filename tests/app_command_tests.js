const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../scripts/AppCommand.jsx'), 'utf8');
const Interpolation = { BEZIER: 1, HOLD: 2 };
const Viewer = { VIEWER_COMPOSITION: 1, VIEWER_FOOTAGE: 2 };
const Property = { PROPERTY: 1 };
class CompItem {
    workAreaDuration = 4;
    duration = 4;
    frameDuration = 1 / 24;
    time = 1.5;
    selectedLayers = [];
}
class AVLayer {
    locked = false;
    inPoint = 0;
    outPoint = 4;
    selectedProperties = [];
}
class TextLayer extends AVLayer {}
class FootageItem {}
const factory = vm.runInNewContext(source + '\naexCreateAppCommand', {
    CompItem, AVLayer, TextLayer, FootageItem,
    KeyframeInterpolationType: Interpolation, ViewerType: Viewer, PropertyType: Property
});

function fixture(options = {}, os = 'Windows/64 10.0') {
    const executed = [];
    const comp = new CompItem();
    const host = {
        version: '26.5x89',
        isoLanguage: 'en_US',
        project: { activeItem: comp, renderQueue: { rendering: false } },
        activeViewer: { active: true, type: Viewer.VIEWER_COMPOSITION },
        executeCommand(id) { executed.push(id); },
        findMenuCommandId() { throw new Error('Runtime name lookup is unsupported'); },
        ...options
    };
    return { host, comp, executed, api: factory(host, os, (code, message) => Object.assign(new Error(message), { code })) };
}

function refuses(code, action, alias) {
    assert.throws(action, error => {
        assert.equal(error.name, 'Error');
        assert.equal(error.code, code);
        assert.ok(error.message);
        assert.equal(error.alias, alias);
        return true;
    });
}

const { api, comp, host, executed } = fixture();
const entries = api.search(' \t ');
assert.equal(entries.length, 22);
assert.equal(new Set(entries.map(entry => entry.alias)).size, entries.length);
assert.equal(new Set(entries.map(entry => entry.id)).size, entries.length);
for (const entry of entries) {
    assert.match(entry.alias, /^[a-z]+\.[a-zA-Z]+$/);
    assert.ok(Number.isInteger(entry.id) && entry.id > 0);
    assert.equal(entry.backend, 'app.executeCommand');
    assert.equal(entry.build, '26.5x89');
    assert.equal(entry.language, 'en_US');
    assert.equal(entry.platform, 'Windows x64');
    assert.ok(entry.evidence && entry.prerequisite);
}
assert.equal(api.search('WORK  area trim')[0].alias, 'comp.trimToWorkArea');
assert.equal(api.search('keyframe.easyEase').length, 3);
assert.equal(api.search('zzz').length, 0);
assert.equal(api.search('\uac80\uc0c9').length, 0);
entries[0].id = -1;
assert.equal(api.search('render queue')[0].id, 2161);
assert.equal(executed.length, 0, 'search must be read-only');
refuses('INVALID_ARGUMENT', () => api.search());
refuses('INVALID_ARGUMENT', () => api.run(' '));
refuses('UNKNOWN_COMMAND', () => api.run('Split Layer'), 'Split Layer');
refuses('UNKNOWN_COMMAND', () => api.run('__proto__'), '__proto__');

const split = 'layer.split';
assert.equal(api.search('split layer')[0].blockedBy, 'PRECONDITION_FAILED');
refuses('PRECONDITION_FAILED', () => api.run(split), split);
const layer = new AVLayer();
comp.selectedLayers = [layer];
host.activeViewer.type = Viewer.VIEWER_FOOTAGE;
refuses('PRECONDITION_FAILED', () => api.run(split), split);
host.activeViewer.type = Viewer.VIEWER_COMPOSITION;
host.activeViewer.active = false;
refuses('PRECONDITION_FAILED', () => api.run(split), split);
host.activeViewer.active = true;
host.project.renderQueue.rendering = true;
refuses('PRECONDITION_FAILED', () => api.run(split), split);
host.project.renderQueue.rendering = false;
layer.locked = true;
refuses('PRECONDITION_FAILED', () => api.run(split), split);
layer.locked = false;
comp.selectedLayers.push(new AVLayer());
refuses('PRECONDITION_FAILED', () => api.run(split), split);
comp.selectedLayers.pop();
comp.time = layer.outPoint;
refuses('PRECONDITION_FAILED', () => api.run(split), split);
assert.equal(executed.length, 0);
comp.time = 1.5;
assert.equal(api.search('split layer')[0].available, true);
assert.deepEqual({ ...api.run(split) }, { alias: split, id: 2158, backend: 'app.executeCommand', status: 'dispatched' });
assert.deepEqual(executed, [2158]);

const ease = 'keyframe.easyEase';
refuses('PRECONDITION_FAILED', () => api.run(ease), ease);
layer.selectedProperties = [{
    propertyType: Property.PROPERTY,
    numKeys: 2,
    selectedKeys: [1, 2],
    isInterpolationTypeValid: type => type === Interpolation.BEZIER
}];
assert.equal(api.run(ease).status, 'dispatched');
refuses('PRECONDITION_FAILED', () => api.run('keyframe.toggleHold'), 'keyframe.toggleHold');

for (const [options, platform, code] of [
    [{ version: '26.5x90' }, undefined, 'UNSUPPORTED_BUILD'],
    [{}, 'Macintosh OS', 'UNSUPPORTED_BUILD'],
    [{ isRenderEngine: true }, undefined, 'UNSUPPORTED_BUILD'],
    [{ isoLanguage: 'ko_KR' }, undefined, 'UNSUPPORTED_LANGUAGE']
]) {
    const different = fixture(options, platform);
    const item = different.api.search('shape layer')[0];
    assert.equal(item.available, false);
    assert.equal(item.blockedBy, code);
    refuses(code, () => different.api.run('layer.newShape'), 'layer.newShape');
    assert.equal(different.executed.length, 0);
}
host.executeCommand = () => { throw new Error('Host dispatch failure'); };
refuses('COMMAND_EXECUTION_FAILED', () => api.run(split), split);
const legacy = fixture({ version: '16.1.3x5', findMenuCommandId: name => name === 'Split Layer' ? 2158 : 0 });
legacy.comp.selectedLayers = [new AVLayer()];
assert.equal(legacy.api.search('split layer')[0].available, true);
assert.equal(legacy.api.run(split).id, 2158);
legacy.host.findMenuCommandId = () => 999;
assert.equal(legacy.api.search('split layer')[0].blockedBy, 'COMMAND_ID_MISMATCH');
refuses('COMMAND_ID_MISMATCH', () => legacy.api.run(split), split);
delete legacy.host.findMenuCommandId;
refuses('COMMAND_ID_MISMATCH', () => legacy.api.run(split), split);
assert.deepEqual(legacy.executed, [2158]);
console.log('App command: catalog, search, environment, selection guards and dispatch contract passed');
