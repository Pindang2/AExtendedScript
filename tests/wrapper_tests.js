/* Tests execute the actual ES3 wrapper with a mocked ExtendScript host. */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync(path.join(__dirname, '../scripts/AExtendedScript.jsx'), 'utf8');
const calls = [];
let ready = true;
let capture = 'iVBORw0KGgoTEST';
let stored = JSON.stringify({ success: true, path: 'C:\\한글\\a.png', err: '' });
let unloaded = 0;
let exists = true;
const global = {};
class CompItem {
    constructor(id) { this.id = id; }
}
const comp = new CompItem(42);
class Property {
    matchName = 'ADBE CurvesCustom-0001';
    propertyValueType = 1;
    propertyGroup() { return this.owner || effect; }
}
const arbProperty = new Property();
const scalarProperty = new Property();
scalarProperty.matchName = 'ADBE Checkbox Control-0001';
scalarProperty.propertyValueType = 2;
scalarProperty.propertyDepth = 3;
scalarProperty.propertyGroup = () => layer;
scalarProperty.valueAtTime = (time, preExpression) => {
    calls.push(['jsx', time, preExpression]);
    return 1;
};
comp.time = 0.75;
const layer = { id: 77, containingComp: comp };
const parade = { matchName: 'ADBE Effect Parade', propertyGroup: () => layer };
const effect = { isEffect: true, parentProperty: parade, propertyIndex: 2, matchName: 'ADBE CurvesCustom' };
scalarProperty.parentProperty = { ...effect, propertyIndex: 5, matchName: 'ADBE Checkbox Control' };
const hueProperty = new Property();
hueProperty.matchName = 'ADBE HUE SATURATION-0003';
hueProperty.owner = { ...effect, propertyIndex: 3, matchName: 'ADBE HUE SATURATION' };
const levelsProperty = new Property();
levelsProperty.matchName = 'ADBE Easy Levels2-0002';
levelsProperty.owner = { ...effect, propertyIndex: 4, matchName: 'ADBE Easy Levels2' };
const arbBytes = Buffer.alloc(1644);
arbBytes.set([1, 0, 1, 0]);
const host = {
    version: '26.5x89',
    isoLanguage: 'en_US',
    project: {
        renderQueue: { rendering: false },
        itemByID: id => id === comp.id ? comp : null,
        layerByID: id => id === layer.id ? layer : null
    }
};
let recentId = '0';
let timelineResult = 'false';
let curvesResult = '2|2|1|1|0,0;128,64;255,255|0,0;255,255|0,0;255,255|0,0;255,255|0,0;255,255';
let hueResult = '2|2|1|1|-35,0,0|340,355,5,20,-60,0,15|15,45,75,105,0,0,0|75,105,135,165,0,0,0|' +
    '135,165,195,225,0,0,0|195,225,255,285,0,0,0|255,285,315,345,0,0,0';
const levelsResult = '0|0|0|1|0,1,2,0,1|0,1,1,0,1|0,1,1,0,1|0,1,1,0,1|0,1,1,0,1';
let inspectorResult = '1|2|2|2|11|1644|010001000000000000000000|' + arbBytes.toString('base64');
let parameterResult = '2|4|5';
let resolvedId = '77';
const context = vm.createContext({
    $: { global, fileName: 'C:/plugins/AExtendedScript.jsx', os: 'Windows/64 10.0' },
    app: host,
    CompItem,
    Property,
    PropertyValueType: { CUSTOM_VALUE: 1, OneD: 2 },
    isValid: item => [comp, arbProperty, hueProperty, levelsProperty, scalarProperty].includes(item),
    JSON: undefined,
    File: function (name) { this.exists = exists; this.fsName = name; this.parent = { fsName: 'C:/plugins' }; },
    ExternalObject: function (name) {
        calls.push(['load', name]);
        this.isReady = () => ready;
        this.unload = () => { unloaded++; };
        this.getCurrentCompView = full => { calls.push(['get', full]); return capture; };
        this.getLastError = () => 'No active composition';
        this.storeCurrentCompView = (target, full) => { calls.push(['store', target, full]); return stored; };
        this.getMostRecentlyUsedCompId = () => recentId;
        this.getLayerIdByIndex = (...args) => { calls.push(['resolve', ...args]); return resolvedId; };
        this.compTimelineDisplay = (...args) => { calls.push(['timeline', ...args]); return timelineResult; };
        this.inspectCustomValue = (...args) => { calls.push(['inspect', ...args]); return inspectorResult; };
        this.inspectEffectParameter = (...args) => { calls.push(['metadata', ...args]); return parameterResult; };
        this.accessCurves = (...args) => { calls.push(['curves', ...args]); return curvesResult; };
        this.accessHueSaturation = (...args) => { calls.push(['hue', ...args]); return hueResult; };
        this.accessLevels = (...args) => { calls.push(['levels', ...args]); return levelsResult; };
    }
});
vm.runInContext(source, context);
const appx = global.appx;
assert.equal(calls.length, 0, 'loading JSX should be lazy');
assert.equal(appx.getCurrentCompView(), capture);
assert.deepEqual(calls[0], ['load', 'lib:C:/plugins/AExtendedScript.aex']);
assert.deepEqual(calls[1], ['get', false]);
assert.equal(appx.getCurrentCompView(true), capture);
assert.deepEqual(calls.at(-1), ['get', true]);
for (const invalid of [0, 1, '', 'true', null, {}, []]) {
    assert.throws(() => appx.getCurrentCompView(invalid), /full must be a boolean/);
    assert.equal(appx.storeCurrentCompView('C:/tmp', invalid).success, false);
}
assert.throws(() => appx.getCurrentCompView(false, true), /at most one/);
for (const invalid of ['', null, undefined, 42, 'a\x00b']) {
    const result = appx.storeCurrentCompView(invalid);
    assert.equal(result.success, false);
    assert.equal(result.path, '');
}
const decoded = appx.storeCurrentCompView('C:/한글', true);
assert.equal(decoded.success, true);
assert.equal(decoded.path, 'C:\\한글\\a.png');
assert.equal(decoded.err, '');
assert.deepEqual(calls.at(-1), ['store', 'C:/한글', true]);
stored = '{"success":false,"path":"","err":"quote \\" slash \\\\ newline \\n tab \\t control \\u0001"}';
assert.equal(appx.storeCurrentCompView('C:/tmp').err, 'quote " slash \\ newline \n tab \t control \x01');
for (const invalid of [
    '{"success":true,"path":"x","err":""}; injected = true',
    '{"success":true,"path":"\\x41","err":""}',
    '{"success":true,"path":"line\nfeed","err":""}',
    '{"success":"yes","path":"x","err":""}'
]) {
    stored = invalid;
    assert.match(appx.storeCurrentCompView('C:/tmp').err, /Invalid result/);
}
capture = '';
assert.throws(() => appx.getCurrentCompView(), /No active composition/);
capture = 'iVBORw0KGgoTEST';
const loadsBefore = calls.filter(call => call[0] === 'load').length;
vm.runInContext(source, context);
assert.equal(global.appx, appx, 're-evaluating wrapper should preserve the native reference');
assert.equal(calls.filter(call => call[0] === 'load').length, loadsBefore);
ready = false;
assert.throws(() => appx.init('C:/different.aex'), /AEGP is not initialized/);
assert.equal(unloaded, 1, 'failed candidate should unload');
assert.equal(appx.getCurrentCompView(), capture, 'failed reinitialization should preserve the working bridge');
ready = true;
appx.init('C:/installed/AExtendedScript.aex');
assert.equal(unloaded, 2, 'successful reinitialization should unload the previous reference');
exists = false;
assert.throws(() => appx.init('missing.aex'), /not found/);
assert.throws(() => appx.init(''), /non-empty string/);
assert.throws(() => appx.init(12), /non-empty string/);

const compApi = appx.comp;
assert.equal(compApi.getMostRecentlyUsed(), null);
recentId = '42';
assert.equal(compApi.getMostRecentlyUsed(), comp);
recentId = '24';
assert.throws(() => compApi.getMostRecentlyUsed(), { code: 'COMP_NOT_FOUND' });
assert.equal(compApi.getShowLayerNames(comp), false);
assert.deepEqual(calls.at(-1), ['timeline', '42', 'layerNames']);
timelineResult = 'true';
assert.equal(compApi.setShowBlendModes(comp, true), true);
assert.deepEqual(calls.at(-1), ['timeline', '42', 'blendModes', true]);
timelineResult = '';
assert.throws(() => compApi.getShowBlendModes(comp), { code: 'NATIVE_OPERATION_FAILED', message: 'No active composition' });
const previousProjectComp = new CompItem(comp.id);
const deletedComp = new Proxy({}, {
    getPrototypeOf() { throw new ReferenceError('Object is invalid'); }
});
for (const invalid of [previousProjectComp, deletedComp]) {
    assert.throws(() => compApi.getShowBlendModes(invalid), { code: 'COMP_NOT_FOUND' });
}
assert.throws(() => compApi.setShowLayerNames(comp, 'false'), { code: 'INVALID_ARGUMENT' });
assert.throws(() => compApi.getShowLayerNames(42), { code: 'INVALID_ARGUMENT' });
host.project.renderQueue.rendering = true;
assert.throws(() => compApi.getShowBlendModes(comp), { code: 'PRECONDITION_FAILED' });
host.project.renderQueue.rendering = false;
host.version = '26.5x90';
assert.throws(() => compApi.getMostRecentlyUsed(), { code: 'UNSUPPORTED_BUILD' });
host.version = '26.5x89';
host.isoLanguage = 'ko_KR';
assert.throws(() => compApi.getMostRecentlyUsed(), { code: 'UNSUPPORTED_LANGUAGE' });
host.isoLanguage = 'en_US';
const curves = appx.effectManager.curves;
const storedKey = curves.getKey(arbProperty, 2);
assert.deepEqual(calls.at(-1), ['curves', '42', '77', '1', '1', '2', '', '']);
assert.equal(storedKey.keyIndex, 2);
assert.equal(storedKey.keyCount, 2);
assert.deepEqual(Array.from(storedKey.channels.rgb[1]), [128, 64]);
curves.addKey(arbProperty, 1, 'green', [[1, 2], [255, 240]]);
assert.deepEqual(calls.at(-1), ['curves', '42', '77', '1', '3', '100000', '2', '1,2;255,240']);
assert.throws(() => curves.getKey(arbProperty, NaN), { code: 'INVALID_ARGUMENT' });
assert.throws(() => curves.setPoints(arbProperty, 'rgb', [[4, 8], [4, 120]]), { code: 'INVALID_ARGUMENT' });
curvesResult = '!KEY_ALREADY_EXISTS|test collision';
assert.throws(() => curves.addKey(arbProperty, 1, 'rgb', [[0, 0], [255, 240]]),
    { code: 'KEY_ALREADY_EXISTS', message: 'test collision' });
const levels = appx.effectManager.levels;
assert.equal(levels.setValues(levelsProperty, 'rgb', { gamma: 2 }).channels.rgb.gamma, 2);
assert.deepEqual(calls.at(-1), ['levels', '42', '77', '3', '2', '', '0', ',,2,,']);
const hue = appx.effectManager.hueSaturation;
const hueKey = hue.setKeyValues(hueProperty, 2, 'reds', { hue: -60, window: [340, 355, 5, 20] });
assert.deepEqual(calls.at(-1), ['hue', '42', '77', '2', '4', '2', '1', '-60,,,340,355,5,20']);
assert.equal(hueKey.keyIndex, 2);
assert.equal(hueKey.master.hue, -35);
assert.equal(hueKey.ranges.reds.lightness, 15);
assert.deepEqual(Array.from(hueKey.ranges.reds.window), [340, 355, 5, 20]);
assert.throws(() => hue.setValues(hueProperty, 'master', { window: [340, 355, 5, 20] }), { code: 'INVALID_ARGUMENT' });
assert.throws(() => hue.setValues(hueProperty, 'reds', { saturation: 1.5 }), { code: 'INVALID_ARGUMENT' });
assert.throws(() => hue.get(arbProperty), { code: 'UNSUPPORTED_PROPERTY' });
hueResult = '!KEY_ALREADY_EXISTS|test collision';
assert.throws(() => hue.addKey(hueProperty, 1, 'magentas', { hue: 5 }), { code: 'KEY_ALREADY_EXISTS' });
const inspector = appx.effectManager;
const inspection = inspector.inspect(arbProperty, 0.5);
assert.deepEqual(calls.at(-1), ['inspect', '42', '77', '1', 'ADBE CurvesCustom', 'ADBE CurvesCustom-0001', '50000']);
assert.equal(inspection.paramIndex, 2);
assert.equal(inspection.time, 0.5);
assert.equal(inspection.layout, 'curves.points.le');
assert.equal(inspection.keyCount, 2);
inspectorResult = inspectorResult.replace('01000100', '01000000');
assert.equal(inspector.inspect(arbProperty).layout, null);
assert.equal(calls.at(-1).at(-1), '');
inspectorResult = inspectorResult.slice(0, -4);
assert.throws(() => inspector.inspect(arbProperty), { code: 'NATIVE_OPERATION_FAILED' });
assert.throws(() => inspector.inspect(arbProperty, Infinity), { code: 'INVALID_ARGUMENT' });
assert.throws(() => inspector.inspect(), { code: 'INVALID_ARGUMENT' });
assert.throws(() => inspector.inspect(new Property()), { code: 'PROPERTY_NOT_FOUND' });
arbProperty.matchName = 'ADBE CurvesCustom-unknown';
assert.throws(() => inspector.inspect(arbProperty), { code: 'UNSUPPORTED_PROPERTY' });

function testInstalledDiscovery(installed) {
    const startupGlobal = {};
    const loaded = [];
    const startupContext = vm.createContext({
        $: { global: startupGlobal, fileName: 'C:/AE/Scripts/Startup/AExtendedScript.jsx' },
        Folder: { appPackage: { fsName: 'C:/AE' } },
        JSON: undefined,
        File: function (name) {
            this.fsName = name;
            this.parent = { fsName: 'C:/AE/Scripts/Startup' };
            this.exists = name === installed;
        },
        ExternalObject: function (name) {
            loaded.push(name);
            this.isReady = () => true;
            this.getCurrentCompView = () => 'iVBORw0KGgoTEST';
        }
    });
    vm.runInContext(source, startupContext);
    assert.equal(typeof startupGlobal.appx.getCurrentCompView, 'function');
    assert.equal(loaded.length, 0, 'startup should declare appx without capturing or loading native code');
    assert.equal(startupGlobal.appx.getCurrentCompView(), 'iVBORw0KGgoTEST');
    assert.equal(loaded[0], 'lib:' + installed);
}
testInstalledDiscovery('C:/AE/Plug-ins/AExtendedScript.aex');
testInstalledDiscovery('C:/AE/Plug-ins/AExtendedScript/AExtendedScript.aex');
const propertyManager = appx.propertyManager;
let before = calls.length;
assert.equal(propertyManager.getValue(scalarProperty), 1);
assert.deepEqual(calls.slice(before), [['jsx', 0.75, true]], 'Ordinary reads must bypass the native bridge');
before = calls.length;
const propertyInfo = propertyManager.describe(scalarProperty);
assert.deepEqual(calls.slice(before), [['metadata', '42', '77', '4', 'ADBE Checkbox Control', 'ADBE Checkbox Control-0001']]);
assert.equal(propertyInfo.paramType, 4);
assert.equal(propertyInfo.paramIndex, 2);
assert.equal(propertyInfo.streamTypeName, 'OneD');
const record = propertyManager.encode(scalarProperty);
assert.equal(record.value, true);
assert.equal(record.codec, 'pf.checkbox.v1');
before = calls.length;
assert.deepEqual(propertyManager.decode(JSON.parse(JSON.stringify(record))), record);
assert.equal(calls.length, before, 'Pure decode must do no host work');
assert.throws(() => propertyManager.decode({ ...record, value: 1 }), { code: 'INVALID_RECORD' });
assert.throws(() => propertyManager.decode({ ...record, schemaVersion: 2 }), { code: 'INVALID_RECORD' });
assert.throws(() => propertyManager.decode({ ...record, codec: 'pf.angle.v1' }), { code: 'INVALID_RECORD' });
parameterResult = '';
assert.equal(propertyManager.describe(scalarProperty).paramTypeStatus, 'unknown');
assert.throws(() => propertyManager.encode(scalarProperty), { code: 'TYPE_UNVERIFIED' });
assert.throws(() => propertyManager.describe(new Property()), { code: 'PROPERTY_NOT_FOUND' });

const keys = [];
let checkboxValue = 1;
let undoDepth = 0;
comp.duration = 3;
host.beginUndoGroup = () => { undoDepth++; };
host.endUndoGroup = () => { undoDepth--; };
Object.assign(scalarProperty, {
    canVaryOverTime: true,
    canSetExpression: true,
    expression: '',
    expressionEnabled: false,
    expressionError: '',
    valueAtTime: (time, preExpression) => preExpression ? checkboxValue : 0,
    setValue: value => { checkboxValue = value; },
    setValueAtTime: (time, value) => { keys.push({ time, value }); },
    nearestKeyIndex: () => 1,
    keyValue: index => keys[index - 1].value,
    keyTime: index => keys[index - 1].time,
    setValueAtKey: (index, value) => { keys[index - 1].value = value; }
});
Object.defineProperty(scalarProperty, 'numKeys', { get: () => keys.length });
before = calls.length;
assert.equal(propertyManager.setValue(scalarProperty, false), 0);
assert.equal(propertyManager.setValueAtTime(scalarProperty, 1, true, { keyMode: 'insert' }), 1);
assert.throws(() => propertyManager.setValueAtTime(scalarProperty, 1, 0, { keyMode: 'insert' }),
    { code: 'KEY_ALREADY_EXISTS' });
assert.throws(() => propertyManager.setValueAtTime(scalarProperty, 2, 0, { keyMode: 'update' }),
    { code: 'KEY_NOT_FOUND' });
assert.equal(propertyManager.setValueAtTime(scalarProperty, 1, false, { keyMode: 'update' }), 0);
assert.equal(propertyManager.setValueAtKey(scalarProperty, 1, 1), 1);
assert.equal(propertyManager.getValueAtKey(scalarProperty, 1), 1);
assert.equal(scalarProperty.numKeys, 1);
assert.equal(propertyManager.setExpression(scalarProperty, '0').enabled, true);
assert.equal(propertyManager.getExpression(scalarProperty).text, '0');
assert.equal(propertyManager.getValueAtTime(scalarProperty, 1, { preExpression: false }), 0);
assert.throws(() => propertyManager.setValueAtKey(scalarProperty, 1, 0), { code: 'PRECONDITION_FAILED' });
assert.equal(propertyManager.setExpression(scalarProperty, '').enabled, false);
assert.equal(calls.length, before, 'Ordinary writes, keyframes and expressions must bypass the native bridge');
assert.equal(undoDepth, 0, 'Write groups must be balanced');

arbProperty.matchName = 'ADBE CurvesCustom-0001';
arbProperty.parentProperty = effect;
arbProperty.propertyDepth = 3;
arbProperty.propertyGroup = depth => depth === 1 ? effect : layer;
parameterResult = '2|11|7';
curvesResult = '2|2|1|1|0,0;128,64;255,255|0,0;255,240|0,0;255,255|0,0;255,255|0,0;255,255';
before = calls.length;
assert.equal(propertyManager.getValueAtKey(arbProperty, 2).layout, 'curves.points.le');
assert.deepEqual(calls.slice(before), [['curves', '42', '77', '1', '1', '2', '', '']]);
const curveRecord = propertyManager.encode(arbProperty, {sample: 'key', index: 2});
assert.equal(curveRecord.backend, 'aegp');
assert.equal(curveRecord.sample.index, 2);
before = calls.length;
const portableCurve = propertyManager.decode(JSON.parse(JSON.stringify({...curveRecord, backend: 'ignored'})));
assert.equal(JSON.stringify(portableCurve), JSON.stringify(curveRecord));
assert.equal(calls.length, before, 'Custom Value decode must be a pure data operation');
assert.throws(() => propertyManager.decode({...curveRecord, layout: 'opaque'}), {code: 'INVALID_RECORD'});
assert.throws(() => propertyManager.getValueAtTime(arbProperty, 1, {preExpression: false}),
    {code: 'UNSUPPORTED_PROPERTY'});
before = calls.length;
propertyManager.apply(arbProperty, portableCurve, {time: 1, keyMode: 'upsert'});
assert.deepEqual(calls.slice(before), [
    ['metadata', '42', '77', '1', 'ADBE CurvesCustom', 'ADBE CurvesCustom-0001'],
    ['curves', '42', '77', '1', '6', '100000', 'all',
        '0,0;128,64;255,255/0,0;255,240/0,0;255,255/0,0;255,255/0,0;255,255']
]);
curvesResult = '!WRITE_NOT_CONFIRMED|Read back before retrying';
before = calls.length;
assert.throws(() => propertyManager.apply(arbProperty, portableCurve, {keyIndex: 2}),
    {code: 'WRITE_NOT_CONFIRMED'});
assert.equal(calls.slice(before).filter(call => call[0] === 'curves').length, 1,
    'Unconfirmed writes must not be repeated');
// CC 2019 has Item.id, but neither Layer.id nor Project.layerByID.
delete host.project.layerByID;
delete layer.id;
comp.numLayers = 2;
layer.index = 2;
comp.layer = index => index === layer.index ? layer : null;
recentId = '42';
for (const version of ['16.0', '16.0.1x48', '16.1.3x5']) {
    host.version = version;
    assert.equal(compApi.getMostRecentlyUsed(), comp);
}
before = calls.length;
assert.equal(propertyManager.getValue(scalarProperty), checkboxValue);
assert.equal(calls.length, before, 'Ordinary CC 2019 reads remain JSX-only');
assert.equal(propertyManager.describe(arbProperty).paramTypeStatus, 'verified');
assert.deepEqual(calls.slice(before), [
    ['resolve', '42', '2'], ['metadata', '42', '77', '1', 'ADBE CurvesCustom', 'ADBE CurvesCustom-0001']
]);
layer.index = 1;
curvesResult = '0|0|0|1|0,0;255,255|0,0;255,255|0,0;255,255|0,0;255,255|0,0;255,255';
curves.setPoints(arbProperty, 'rgb', [[0, 0], [255, 255]]);
assert.deepEqual(calls.at(-2), ['resolve', '42', '1']);
assert.deepEqual(calls.at(-1), ['curves', '42', '77', '1', '2', '', '0', '0,0;255,255']);
for (resolvedId of ['', '0', '2147483648', '77x']) {
    assert.throws(() => curves.get(arbProperty), { code: 'NATIVE_OPERATION_FAILED' });
    assert.equal(calls.at(-1)[0], 'resolve');
}
comp.layer = () => ({});
assert.throws(() => curves.get(arbProperty), { code: 'PROPERTY_NOT_FOUND' });
for (const version of ['15.1x1', '16.invalid', '17.0x1']) {
    host.version = version;
    assert.throws(() => compApi.getMostRecentlyUsed(), { code: 'UNSUPPORTED_BUILD' });
}
console.log('JSX source: validation, lifecycle, CC 2019 layer identity and version guards passed');
