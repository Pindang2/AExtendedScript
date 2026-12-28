// Verify the host smoke's assertions and cleanup without starting AE.
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const smoke = readFileSync(path.join(__dirname, "macos_ae_capture_smoke.jsx"), "utf8");

function pngHeader(width, height) {
    const header = Buffer.alloc(40);
    header.write("89504e470d0a1a0a0000000d49484452", "hex");
    header.writeUInt32BE(width, 16);
    header.writeUInt32BE(height, 20);
    header[24] = 8;
    header[25] = 6;
    return header.toString("base64");
}

function exercise({ saved = false, wrongSize = false, cannotActivate = false } = {}) {
    const messages = [];
    const frames = [];
    const removed = [];
    const items = [];
    let undo = 0;
    const project = {
        file: saved ? {} : null, dirty: false, bitsPerChannel: 16, renderQueue: { numItems: 0 },
        get numItems() { return items.length; },
        item: i => items[i - 1],
        items: { addComp() {
            const addItem = name => {
                const item = { remove() { removed.push(name); items.splice(items.indexOf(item), 1); } };
                items.push(item);
                return item;
            };
            const comp = addItem("comp");
            comp.openInViewer = () => ({ setActive: () => !cannotActivate });
            comp.layers = { addSolid: () => addItem("solid") };
            return comp;
        }},
    };
    const app = { project, beginUndoGroup: () => undo++, endUndoGroup: () => undo-- };
    const appx = {
        version: "0.9.1",
        getCurrentCompView(full) {
            frames.push([project.bitsPerChannel, full]);
            return full ? pngHeader(128, 64) : pngHeader(wrongSize ? 128 : 32, 16);
        },
    };
    vm.runInNewContext(smoke, { app, $: { global: { appx } }, alert: message => messages.push(message) });
    assert.equal(project.bitsPerChannel, 16);
    assert.equal(project.numItems, 0);
    assert.equal(undo, 0);
    assert.equal(messages.length, 1);
    return { message: messages[0], frames, removed };
}

const ok = exercise();
assert.match(ok.message, /^PASS\n8bpc:.*\n16bpc:.*\n32bpc:/);
assert.deepEqual(ok.frames, [[8, false], [8, true], [16, false], [16, true], [32, false], [32, true]]);
assert.deepEqual(ok.removed, ["solid", "comp"]);
assert.match(exercise({ wrongSize: true }).message, /FAIL\n8bpc:.*Expected 32x16, got 128x16/);
const noViewer = exercise({ cannotActivate: true });
assert.match(noViewer.message, /^FAIL/);
assert.deepEqual(noViewer.removed, ["solid", "comp"]);
const skip = exercise({ saved: true });
assert.match(skip.message, /^SKIPPED/);
assert.deepEqual(skip.removed, []);
assert.deepEqual(skip.frames, []);
console.log("macOS capture smoke assertions passed (mock AE)");
