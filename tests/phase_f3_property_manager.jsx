/* Start in a blank AE project, then run the same script to advance each stage.
   Before an Undo or Redo check, execute the corresponding AE Edit menu command. */
(function () {
    if (typeof $.global.aexPhaseF3Step === "function") {
        $.global.aexPhaseF3Step();
        return;
    }
    var project = app.project;
    if (!project || project.file || project.numItems !== 0) { throw Error("Use a blank unsaved project"); }
    var pm = appx.propertyManager;
    if (!pm || typeof pm.apply !== "function") { throw Error("Expected the F3 development build"); }
    var parent = new File($.fileName).parent.parent;
    var out = new Folder(parent.fsName + "/out/phase-f3");
    if (!out.exists && !out.create()) { throw Error("Cannot create the F3 output directory"); }
    var report = new File(out.fsName + "/property-host.txt");
    var staticProject = new File(out.fsName + "/static.aep");
    var keyedProject = new File(out.fsName + "/keyed.aep");
    var steps = [], next = 0, passed = 0;
    var effects = [
        {name: "curves", match: "ADBE CurvesCustom", param: "ADBE CurvesCustom-0001", direct: appx.effectManager.curves},
        {name: "levels", match: "ADBE Easy Levels2", param: "ADBE Easy Levels2-0002", direct: appx.effectManager.levels},
        {name: "hue", match: "ADBE HUE SATURATION", param: "ADBE HUE SATURATION-0003", direct: appx.effectManager.hueSaturation}
    ];

    function write(message, mode) {
        report.encoding = "UTF-8";
        if (!report.open(mode)) { throw Error("Cannot write the F3 report"); }
        try { report.writeln(message); } finally { report.close(); }
    }
    function require(ok, label) { if (!ok) { throw Error(label); } }
    function equal(actual, expected, label) {
        if (expected && typeof expected === "object") {
            require(actual && typeof actual === "object", label);
            for (var key in expected) {
                if (Object.prototype.hasOwnProperty.call(expected, key)) {
                    equal(actual[key], expected[key], label + "." + key);
                }
            }
            for (var other in actual) {
                if (Object.prototype.hasOwnProperty.call(actual, other)) {
                    require(Object.prototype.hasOwnProperty.call(expected, other), label + "." + other);
                }
            }
        } else {
            var longValue = typeof expected === "string" && expected.length > 128;
            require(actual === expected, longValue ? label + " | bytes differ" :
                label + " | actual " + actual + " | expected " + expected);
        }
    }
    function rejects(code, action) {
        try { action(); } catch (error) { equal(error.code, code, error.message); return; }
        throw Error("Expected " + code);
    }
    function step(label, run) { steps.push({label: label, run: run}); }

    function compFor(spec) {
        var current = app.project;
        for (var i = 1; i <= current.numItems; i++) {
            if (current.item(i).name === "AEX F3 " + spec.name) { return current.item(i); }
        }
        throw Error("Missing F3 comp for " + spec.name);
    }
    function propFor(spec, duplicate) {
        return compFor(spec).layer(1).property("ADBE Effect Parade").property(duplicate ? 2 : 1).property(spec.param);
    }
    function raw(property, time) { return appx.effectManager.inspect(property, time).base64; }
    function payload(spec, value) {
        if (spec.name === "hue") { return {master: value.master, ranges: value.ranges}; }
        return {channels: value.channels};
    }
    function variant(spec, record, stage) {
        var edited = pm.decode(record);
        if (spec.name === "curves") {
            edited.value.channels.rgb = [[0, 0], [128, [72, 195, 110][stage]], [255, 255]];
            edited.value.channels.red = [[0, 0], [128, [180, 105, 235][stage]], [255, 255]];
        } else if (spec.name === "levels") {
            edited.value.channels.rgb.gamma = [2, 0.5, 4][stage];
            edited.value.channels.red.outputWhite = [0.75, 0.5, 0.875][stage];
        } else {
            edited.value.master.hue = [30, -35, 80][stage];
            edited.value.ranges.reds.hue = [-60, 55, 110][stage];
            edited.value.ranges.reds.window = [340, 355, 5, 20];
        }
        return edited;
    }
    function checkValue(spec, property, expected, index) {
        var routed = index ? pm.getValueAtKey(property, index) : pm.getValue(property);
        var direct = index ? spec.direct.getKey(property, index) : spec.direct.get(property);
        equal(routed, direct, "Unified and existing results");
        equal(payload(spec, routed), expected.value, "Full logical value");
        equal(routed.layout, expected.layout, "Layout");
        equal(routed.keyIndex, index || null, "Key index");
        return routed;
    }
    function render(spec, name, time) {
        var comp = compFor(spec);
        if (!/(?:undo|redo)$/.test(name)) {
            comp.openInViewer().setActive();
            if (comp.time !== time) { comp.time = time; }
        }
        equal(comp.time, time, "Active fixture time for " + name);
        var expected = new File(out.fsName + "/" + spec.name + "-" + name + ".png");
        var result = appx.storeCurrentCompView(expected.fsName, true);
        require(result.success && expected.exists, result.err || "Missing fixture render");
    }
    function checkDuplicate(spec) {
        equal(raw(propFor(spec, true), 0), spec.duplicate, "Duplicate instance");
    }

    write([app.version, app.isoLanguage, $.engineName, $.os, appx.version].join(" | "), "w");
    var installed = Folder.appPackage.fsName + "/Plug-ins/AExtendedScript.aex";
    var lib = new ExternalObject("lib:" + installed);
    try { write(lib.getStartupStatus(), "a"); } finally { lib.unload(); }

    step("setup and typed JSX apply", function () {
        project.workingSpace = "";
        project.bitsPerChannel = 8;
        for (var i = 0; i < effects.length; i++) {
            var spec = effects[i];
            var comp = project.items.addComp("AEX F3 " + spec.name, 96, 64, 1, 3, 24);
            var layer = comp.layers.addSolid([0.65, 0.28, 0.15], "F3 color", 96, 64, 1, 3);
            var parade = layer.property("ADBE Effect Parade");
            parade.addProperty(spec.match);
            parade.addProperty(spec.match).enabled = false;
        }

        var guards = project.items.addComp("AEX F3 guards", 48, 48, 1, 3, 24);
        var guardLayer = guards.layers.addNull();
        var fx = guardLayer.property("ADBE Effect Parade");
        fx.addProperty("ADBE Checkbox Control");
        fx.addProperty("ADBE Angle Control");
        fx.addProperty("ADBE Gaussian Blur 2");
        fx.addProperty("ADBE Dropdown Control");
        fx.addProperty("ADBE Dropdown Control");
        var control = fx.property(1).property(1);
        var angle = fx.property(2).property(1);
        var blurCheckbox = fx.property(3).property("ADBE Gaussian Blur 2-0003");
        pm.setValue(control, true);
        var checkbox = pm.encode(control);
        equal(pm.apply(blurCheckbox, checkbox), 1, "Compatible Checkbox PF type in another effect");
        rejects("TYPE_MISMATCH", function () { pm.apply(angle, checkbox); });
        var opacity = guardLayer.property("ADBE Transform Group").property("ADBE Opacity");
        var record = pm.encode(opacity);
        record.value = 101;
        rejects("INVALID_ARGUMENT", function () { pm.apply(opacity, record); });
        record.value = 51;
        equal(pm.apply(opacity, record, {time: 0.5, keyMode: "insert"}), 51, "JSX record key insertion");
        equal(pm.encode(opacity, {sample: "key", index: 1}).sample, {kind: "key", time: 0.5, index: 1}, "JSX stored record");
        var dropdown = fx.property(4).property(1);
        var selection = pm.encode(dropdown);
        equal(pm.apply(fx.property(5).property(1), selection), selection.value, "Compatible menu selection");
        var different = pm.setMenuItems(fx.property(5).property(1), ["Other", "Different"], {selection: 2});
        rejects("TYPE_MISMATCH", function () { pm.apply(different, selection); });
        equal(pm.getValue(different), 2, "Preserved mismatched menu selection");
        fx.addProperty("APC Colorama");
        var unknownEffect = fx.property(6);
        for (var j = 1; j <= unknownEffect.numProperties; j++) {
            var candidate = unknownEffect.property(j);
            if (candidate instanceof Property && candidate.propertyValueType === PropertyValueType.CUSTOM_VALUE) {
                rejects("UNSUPPORTED_PROPERTY", function () { pm.setValue(candidate, {}); });
                return "Checkbox type match/mismatch, opacity limits/key, popup items, unregistered Colorama ARB";
            }
        }
        throw Error("Colorama did not expose an unregistered ARB");
    });

    function staticSteps(spec) {
        step(spec.name + " static record and atomic write", function () {
            var prop = propFor(spec);
            render(spec, "before", 0);
            spec.original = raw(prop, 0);
            spec.duplicate = raw(propFor(spec, true), 0);
            var info = pm.describe(prop);
            require(info.capabilities.apply === "supported", "Custom Value capability");
            equal(info.paramType, 11, "Original SDK ARB type");
            var record = pm.encode(prop, {sample: "static"});
            equal(pm.decode(record), record, "Portable record round-trip");
            equal(record.sample.kind, "static", "Static sample type");
            checkValue(spec, prop, record);
            rejects("UNSUPPORTED_PROPERTY", function () { pm.getValueAtTime(prop, 0, {preExpression: false}); });
            spec.initial = variant(spec, record, 0);
            spec.second = variant(spec, record, 1);
            spec.edited = variant(spec, record, 2);

            var wrong = pm.decode(spec.initial);
            wrong.layout = "unregistered";
            rejects("INVALID_RECORD", function () { pm.apply(prop, wrong); });
            var other = effects[spec.name === "curves" ? 1 : 0];
            rejects("TYPE_MISMATCH", function () { pm.apply(propFor(other), spec.initial); });
            var invalid = pm.decode(spec.initial);
            if (spec.name === "curves") { invalid.value.channels.alpha = [[128, 0], [127, 255]]; }
            else if (spec.name === "levels") { invalid.value.channels.alpha.gamma = 6; }
            else { invalid.value.ranges.magentas.window = [0, 0, 0, 0]; }
            rejects("INVALID_RECORD", function () { pm.apply(prop, invalid); });
            equal(raw(prop, 0), spec.original, "Invalid record left all target bytes unchanged");
            equal(payload(spec, pm.apply(prop, spec.initial)), spec.initial.value, "Static apply return");
            checkValue(spec, prop, spec.initial);
            checkDuplicate(spec);
            spec.staticBytes = raw(prop, 0);
            require(spec.staticBytes !== spec.original, "Static value did not change");
            render(spec, "static", 0);
            return spec.initial.codec + " | two groups changed in one apply";
        });
        step(spec.name + " static Undo", function () {
            equal(raw(propFor(spec), 0), spec.original, "One Undo restored all static bytes");
            render(spec, "static-undo", 0);
        });
        step(spec.name + " static Redo", function () {
            equal(raw(propFor(spec), 0), spec.staticBytes, "One Redo restored all static bytes");
            render(spec, "static-redo", 0);
        });
    }

    function keySteps(spec) {
        step(spec.name + " first key", function () {
            var prop = propFor(spec);
            equal(pm.setValueAtTime(prop, 0, spec.initial.value, {keyMode: "insert"}).keyIndex, 1, "Inserted first key");
            checkValue(spec, prop, spec.initial, 1);
            spec.firstBytes = raw(prop, 0);
            render(spec, "first-key", 0);
            compFor(spec).time = 1;
        });
        step(spec.name + " second key", function () {
            var prop = propFor(spec);
            equal(pm.apply(prop, spec.second, {time: 1, keyMode: "upsert"}).keyIndex, 2, "Upsert inserted second key");
            var key = checkValue(spec, prop, spec.second, 2);
            equal(key.keyCount, 2, "Key count");
            equal(key.time, 1, "Key time");
            spec.secondBytes = raw(prop, 1);
            equal(raw(prop, 0), spec.firstBytes, "First key bytes");
            render(spec, "second-key", 1);
        });
        step(spec.name + " key insertion Undo", function () {
            var prop = propFor(spec);
            equal(prop.numKeys, 1, "One Undo removed added key");
            checkValue(spec, prop, spec.initial, 1);
            render(spec, "insert-undo", 1);
        });
        step(spec.name + " key insertion Redo", function () {
            var prop = propFor(spec);
            equal(prop.numKeys, 2, "One Redo restored added key");
            equal(raw(prop, 1), spec.secondBytes, "Restored insertion bytes");
            render(spec, "insert-redo", 1);
        });
        step(spec.name + " key edit and rejection paths", function () {
            var prop = propFor(spec);
            var keyRecord = pm.encode(prop, {sample: "key", index: 2});
            equal(keyRecord.sample, {kind: "key", index: 2, time: 1}, "Stored key record");
            equal(keyRecord.value, spec.second.value, "Stored record fields");
            rejects("KEY_ALREADY_EXISTS", function () {
                pm.setValueAtTime(prop, 1, spec.edited.value, {keyMode: "insert"});
            });
            rejects("KEY_NOT_FOUND", function () {
                pm.setValueAtTime(prop, 0.5, spec.edited.value, {keyMode: "update"});
            });
            rejects("KEY_NOT_FOUND", function () { pm.getValueAtKey(prop, 3); });
            rejects("PRECONDITION_FAILED", function () { pm.apply(prop, keyRecord); });
            equal(raw(prop, 1), spec.secondBytes, "Rejected writes preserved the target");
            var incoming = prop.keyInInterpolationType(2), outgoing = prop.keyOutInterpolationType(2);
            if (spec.name === "curves") { pm.apply(prop, spec.edited, {keyIndex: 2}); }
            else if (spec.name === "levels") { pm.apply(prop, spec.edited, {time: 1, keyMode: "update"}); }
            else { pm.setValueAtKey(prop, 2, spec.edited.value); }
            require(prop.keyInInterpolationType(2) === incoming && prop.keyOutInterpolationType(2) === outgoing,
                "Key interpolation changed");
            var key = checkValue(spec, prop, spec.edited, 2);
            equal(key.time, 1, "Edited stored key time");
            equal(key.keyCount, 2, "Edited stored key count");
            equal(pm.getValueAtTime(prop, 1), spec.direct.get(prop, 1), "Timed sample matches legacy API");
            spec.editedBytes = raw(prop, 1);
            equal(raw(prop, 0), spec.firstBytes, "Unrequested first key");
            checkDuplicate(spec);
            render(spec, "edited-key", 1);
        });
        step(spec.name + " key edit Undo", function () {
            equal(raw(propFor(spec), 1), spec.secondBytes, "One Undo restored all prior key bytes");
            render(spec, "edit-undo", 1);
        });
        step(spec.name + " key edit Redo", function () {
            equal(raw(propFor(spec), 1), spec.editedBytes, "One Redo restored all edited key bytes");
            render(spec, "edit-redo", 1);
        });
    }

    for (var s = 0; s < effects.length; s++) { staticSteps(effects[s]); }
    step("save static AEP", function () {
        app.project.save(staticProject);
        require(staticProject.exists && !app.project.dirty, "Could not save the static fixture");
    });
    for (var k = 0; k < effects.length; k++) { keySteps(effects[k]); }
    step("save keyed AEP", function () {
        app.project.save(keyedProject);
        require(keyedProject.exists && !app.project.dirty, "Could not save the keyed fixture");
    });

    function reopen(saved) {
        var active = app.project;
        require(active.file && active.file.parent.fsName === out.fsName && !active.dirty, "Expected saved F3 fixture");
        active.close(CloseOptions.DO_NOT_SAVE_CHANGES);
        app.open(saved);
    }
    step("open static AEP", function () { reopen(staticProject); });
    step("static values and pixels after reopen", function () {
        for (var i = 0; i < effects.length; i++) {
            var spec = effects[i], prop = propFor(spec);
            equal(prop.numKeys, 0, "Static key count");
            checkValue(spec, prop, spec.initial);
            equal(raw(prop, 0), spec.staticBytes, "Persisted static bytes");
            checkDuplicate(spec);
            render(spec, "static-reopened", 0);
        }
        require(!app.project.dirty, "Reading reopened fixture changed the project");
    });
    step("open keyed AEP", function () { reopen(keyedProject); });
    step("stored keys and pixels after reopen", function () {
        for (var i = 0; i < effects.length; i++) {
            var spec = effects[i], prop = propFor(spec);
            equal(prop.numKeys, 2, "Persisted key count");
            checkValue(spec, prop, spec.initial, 1);
            checkValue(spec, prop, spec.edited, 2);
            equal(raw(prop, 0), spec.firstBytes, "Persisted first key bytes");
            equal(raw(prop, 1), spec.editedBytes, "Persisted edited bytes");
            checkDuplicate(spec);
            render(spec, "first-reopened", 0);
            render(spec, "edited-reopened", 1);
        }
        require(!app.project.dirty, "Reading reopened fixture changed the project");
    });

    $.global.aexPhaseF3Step = function () {
        var task = steps[next++];
        try {
            var detail = task.run();
            write("PASS " + task.label + (detail ? " | " + detail : ""), "a");
            passed++;
            if (next < steps.length) {
                write("NEXT " + steps[next].label, "a");
            } else {
                write("SUMMARY " + passed + " passed, 0 failed", "a");
                delete $.global.aexPhaseF3Step;
            }
        } catch (error) {
            write("FAIL " + task.label + " | " + (error.code || "-") + " | " + error.message + " | line " + error.line, "a");
            write("SUMMARY " + passed + " passed, 1 failed", "a");
            delete $.global.aexPhaseF3Step;
        }
    };
    $.global.aexPhaseF3Step();
}());
