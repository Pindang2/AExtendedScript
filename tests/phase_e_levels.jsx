/* Run in a disposable AE project. Set aexPhaseELevelsMode for later checks. */
(function (mode) {
    var root = new File($.fileName).parent.parent;
    var out = new Folder(root.fsName + "/out/phase-e-levels");
    if (!out.exists && !out.create()) throw Error("Cannot create the Levels test directory");
    var log = new File(out.fsName + "/" + mode + "-" + new Date().getTime() + ".txt");
    var compName = "AEX E Levels Fixture";
    var match = "ADBE Easy Levels2";
    var propertyMatch = match + "-0002";
    var project = app.project;
    var api = appx.effectManager.levels;
    var comp, layer, effect, prop, duplicate;
    var passed = 0, failed = 0;

    function write(file, value, mode) {
        file.encoding = "UTF-8";
        if (!file.open(mode)) throw Error("Cannot open " + file.fsName);
        try { file.write(value); } finally { file.close(); }
    }
    function record(line) { write(log, line + "\n", "a"); }
    function require(ok, message) { if (!ok) throw Error(message); }
    function equal(actual, expected, message) {
        require(actual === expected, message + " | expected " + expected + ", got " + actual);
    }
    function check(name, run) {
        try {
            record("PASS " + name + " | " + run());
            passed++;
        } catch (error) {
            record("FAIL " + name + " | " + (error.code || "-") + " | " + error.toString());
            failed++;
        }
    }
    function rejects(code, run) {
        try { run(); } catch (error) { equal(error.code, code, error.toString()); return; }
        throw Error("Expected " + code);
    }
    function raw(property, time) { return appx.effectManager.inspect(property, time).base64; }
    function dump(name, property, time) {
        write(new File(out.fsName + "/" + name + ".b64"), raw(property, time), "w");
    }
    function snap(name, time) {
        if (comp.time !== time) comp.time = time;
        dump(name, prop, time);
        var result = appx.storeCurrentCompView(out.fsName + "/" + name + ".png", true);
        require(result.success, result.err);
        return result.path;
    }
    function stored(index, time, gamma) {
        var value = api.getKey(prop, index);
        equal(value.keyIndex, index, "Key index");
        require(Math.abs(value.time - time) < 0.00001, "Key time " + value.time);
        equal(value.channels.rgb.gamma, gamma, "Stored Gamma");
        equal(value.channels.red.outputWhite, 0.5, "Stored Red");
        return value;
    }
    function scalarSummary() {
        var fields = [];
        for (var i = 3; i <= 7; ++i) {
            fields.push(effect.property(match + "-000" + i).value);
        }
        return fields.join(",");
    }

    record("AE " + app.version + " | " + app.isoLanguage + " | " + $.os + " | appx " + appx.version + " | " + mode);
    require(api && project && project.renderQueue.numItems === 0, "Use the Levels test environment");
    if (mode === "static") {
        require(!project.file && project.numItems === 0, "Start in a blank project");
        project.workingSpace = "";
        project.bitsPerChannel = 8;
        comp = project.items.addComp(compName, 160, 96, 1, 4, 24);
        layer = comp.layers.addSolid([128 / 255, 128 / 255, 128 / 255], "AEX E Gray", 160, 96, 1, 4);
        var parade = layer.property("ADBE Effect Parade");
        parade.addProperty(match);
        parade.addProperty(match);
        comp.openInViewer().setActive();
        layer.selected = true;
        project.save(new File(out.fsName + "/levels-before-" + new Date().getTime() + ".aep"));
    } else {
        require(project.file && project.file.parent.fsName === out.fsName, "Open the saved Levels fixture");
        for (var item = 1; item <= project.numItems; ++item) {
            if (project.item(item).name === compName) comp = project.item(item);
        }
        require(comp && comp.numLayers === 1, "Unexpected Levels fixture");
        layer = comp.layer(1);
    }
    effect = layer.property("ADBE Effect Parade").property(1);
    prop = effect.property(propertyMatch);
    duplicate = layer.property("ADBE Effect Parade").property(2).property(propertyMatch);

    if (mode === "static") {
        check("baseline", function () {
            var initial = api.get(prop);
            equal(initial.channels.rgb.inputWhite, 1, "Default white");
            equal(initial.channels.rgb.gamma, 1, "Default gamma");
            dump("duplicate-before", duplicate, 0);
            return snap("before", 0);
        });
        check("change RGB Gamma and check untouched channels", function () {
            var before = raw(prop, 0);
            var noOp = api.setValues(prop, "rgb", {gamma: 1});
            equal(raw(prop, 0), before, "No-op changed ARB");
            equal(noOp.keyIndex, null, "Static key index");
            require(project.dirty === false, "No-op dirtied the project");
            var value = api.setValues(prop, "rgb", {gamma: 2});
            equal(value.keyCount, 0, "Static write added keys");
            equal(api.get(prop).channels.rgb.gamma, 2, "Static Gamma");
            equal(value.channels.red.outputWhite, 1, "RGB changed Red");
            return snap("static-gamma", 0) + " | scalars " + scalarSummary();
        });
        check("change Red output white", function () {
            var after = api.setValues(prop, "red", {outputWhite: 0.5});
            equal(after.channels.red.outputWhite, 0.5, "Red output white");
            equal(after.channels.rgb.gamma, 2, "Red changed RGB");
            dump("duplicate-after", duplicate, 0);
            return snap("static-red", 0) + " | scalars " + scalarSummary();
        });
    } else if (mode === "static-undo" || mode === "static-redo") {
        check(mode, function () {
            equal(prop.numKeys, 0, "Unexpected keys");
            equal(api.get(prop).channels.rgb.gamma, 2, "RGB Gamma lost");
            equal(api.get(prop).channels.red.outputWhite, mode === "static-undo" ? 1 : 0.5, "Red Undo/Redo");
            return scalarSummary();
        });
    } else if (mode === "static-save") {
        check("save non-default static Levels", function () {
            equal(prop.numKeys, 0, "Expected a static fixture");
            api.setValues(prop, "rgb", {gamma: 2});
            api.setValues(prop, "red", {outputWhite: 0.5});
            var file = new File(out.fsName + "/levels-static-" + new Date().getTime() + ".aep");
            project.save(file);
            require(file.exists && !project.dirty, "Cannot save static fixture");
            return file.name;
        });
    } else if (mode === "static-reopened") {
        check("exact static settings and render after reopen", function () {
            require(!project.dirty && prop.numKeys === 0, "Unexpected reopened static fixture");
            var saved = api.get(prop);
            equal(saved.channels.rgb.gamma, 2, "Reopened static RGB Gamma");
            equal(saved.channels.red.outputWhite, 0.5, "Reopened static Red output white");
            dump("reopened-static-duplicate", duplicate, 0);
            var image = snap("reopened-static", 0);
            require(!project.dirty, "Reading static Levels dirtied the reopened project");
            return image;
        });
    } else if (mode === "keys") {
        check("add first key", function () {
            equal(api.addKey(prop, 0, "rgb", {gamma: 1}).keyIndex, 1, "First key index");
            stored(1, 0, 1);
            return snap("first", 0);
        });
        check("add second key", function () {
            equal(api.addKey(prop, 1, "rgb", {gamma: 0.5}).keyIndex, 2, "Second key index");
            equal(prop.numKeys, 2, "Expected two keys");
            stored(1, 0, 1);
            stored(2, 1, 0.5);
            return snap("second", 1) + " | scalars " + scalarSummary();
        });
    } else if (mode === "create-undo" || mode === "create-redo") {
        check(mode, function () {
            equal(prop.numKeys, mode === "create-undo" ? 1 : 2, "Key count");
            stored(1, 0, 1);
            if (prop.numKeys === 2) stored(2, 1, 0.5);
            return "keys=" + prop.numKeys;
        });
    } else if (mode === "modify") {
        check("reject invalid state and settings", function () {
            var before = raw(prop, 1);
            rejects("KEY_ALREADY_EXISTS", function () { api.addKey(prop, 1, "rgb", {gamma: 2}); });
            rejects("PRECONDITION_FAILED", function () { api.setValues(prop, "rgb", {gamma: 2}); });
            rejects("KEY_NOT_FOUND", function () { api.setKeyValues(prop, 3, "rgb", {gamma: 2}); });
            rejects("INVALID_ARGUMENT", function () { api.setKeyValues(prop, 1, "rgb", {gamma: 5.001}); });
            rejects("INVALID_ARGUMENT", function () { api.setKeyValues(prop, 1, "rgb", {inputBlack: Infinity}); });
            rejects("INVALID_ARGUMENT", function () { api.addKey(prop, comp.duration, "rgb", {gamma: 2}); });
            layer.locked = true;
            try { rejects("PRECONDITION_FAILED", function () { api.setKeyValues(prop, 1, "rgb", {gamma: 2}); }); }
            finally { layer.locked = false; }
            equal(raw(prop, 1), before, "Rejected writes changed the ARB");
            return "overlap, animated/static, missing key, range, boundary, locked layer";
        });
        check("edit only second key", function () {
            var before = raw(prop, 0);
            var incoming = prop.keyInInterpolationType(2);
            var outgoing = prop.keyOutInterpolationType(2);
            equal(api.setKeyValues(prop, 2, "rgb", {gamma: 4}).keyCount, 2, "Edited key count");
            stored(1, 0, 1);
            stored(2, 1, 4);
            equal(prop.keyInInterpolationType(2), incoming, "Incoming interpolation changed");
            equal(prop.keyOutInterpolationType(2), outgoing, "Outgoing interpolation changed");
            equal(raw(prop, 0), before, "Neighboring key changed");
            return snap("edited", 1) + " | scalars " + scalarSummary();
        });
    } else if (mode === "key-undo" || mode === "key-redo") {
        check(mode, function () {
            stored(1, 0, 1);
            stored(2, 1, mode === "key-undo" ? 0.5 : 4);
            return "keys=" + prop.numKeys;
        });
    } else if (mode === "save") {
        check("save coherent Levels", function () {
            stored(1, 0, 1);
            stored(2, 1, 4);
            var file = new File(out.fsName + "/levels-edited-" + new Date().getTime() + ".aep");
            project.save(file);
            require(file.exists && !project.dirty, "Cannot save fixture");
            return file.name;
        });
    } else if (mode === "reopened") {
        check("exact keys and renders after reopen", function () {
            require(!project.dirty && prop.numKeys === 2, "Unexpected reopened project");
            stored(1, 0, 1);
            stored(2, 1, 4);
            equal(api.get(duplicate).channels.rgb.gamma, 1, "Duplicate effect changed");
            snap("reopened-first", 0);
            snap("reopened-edited", 1);
            require(!project.dirty, "Read dirtied the reopened project");
            return "two stored keys; scalars " + scalarSummary();
        });
    } else if (mode === "between") {
        check("insert between existing keys", function () {
            var time = 13 * comp.frameDuration;
            var first = raw(prop, 0);
            var last = raw(prop, 1);
            var evaluated = appx.effectManager.inspect(prop, time);
            record("EVALUATED " + evaluated.prefixHex);
            var key = api.addKey(prop, time, "blue", {gamma: 3});
            equal(key.keyIndex, 2, "Middle key index");
            equal(key.keyCount, 3, "Inserted key count");
            require(Math.abs(key.time - time) < 0.00001, "Middle key time");
            equal(api.getKey(prop, 2).channels.blue.gamma, 3, "Middle Blue Gamma");
            equal(key.channels.rgb.gamma, 1, "Middle key did not copy the preceding RGB Gamma");
            equal(key.channels.red.outputWhite, 0.5, "Middle key lost the preceding Red setting");
            equal(raw(prop, 0), first, "First key changed");
            equal(raw(prop, 1), last, "Last key changed");
            return "time=" + key.time + " | " + snap("between", time);
        });
    }
    record("SUMMARY " + passed + " passed; " + failed + " failed");
})(typeof aexPhaseELevelsMode === "string" ? aexPhaseELevelsMode : "static");
