/* Run from a blank project with the F5 build. Follow the NEXT line in gradient-host.txt. */
(function () {
    if ($.global.aexPhaseF5Step) { $.global.aexPhaseF5Step(); return; }
    if (!app.project || app.project.file || app.project.numItems) { throw Error("Use a blank unsaved project"); }
    var pm = appx.propertyManager;
    if (typeof pm.applyGradientPreset !== "function") { throw Error("Load the F5 development build"); }
    var root = new File($.fileName).parent.parent;
    var out = new Folder(root.fsName + "/out/phase-f5");
    if (!out.exists && !out.create()) { throw Error("Cannot create F5 evidence directory"); }
    var log = new File(out.fsName + "/gradient-host.txt");
    var cases = ["fill", "stroke"];
    var steps = [];
    var next = 0;
    var seedProject = app.project;
    var rootName = "ADBE Root Vectors Group";
    var groupName = "ADBE Vector Group";
    var contentsName = "ADBE Vectors Group";
    var colorsName = "ADBE Vector Grad Colors";

    function note(message, mode) {
        log.encoding = "UTF-8";
        if (!log.open(mode || "a")) { throw Error("Cannot write F5 report"); }
        try { log.writeln(message); } finally { log.close(); }
    }
    function check(ok, message) { if (!ok) { throw Error(message); } }
    function rejects(code, action) {
        try { action(); } catch (error) { check(error.code === code, code + " expected, got " + error.code + " " + error.message); return; }
        throw Error("Expected " + code);
    }
    function paintName(id) { return "ADBE Vector Graphic - G-" + (id === "fill" ? "Fill" : "Stroke"); }
    function grad(base, count, alphaCount, opaque) {
        var colors = [];
        var alpha = [];
        for (var i = 0; i < count; i++) {
            var t = i / (count - 1);
            colors.push({ position: t, midpoint: 0.45, color: [base[0], base[1] * (1 - 0.6 * t), base[2]] });
        }
        for (var a = 0; a < alphaCount; a++) {
            var pos = a / (alphaCount - 1);
            alpha.push({ position: pos, midpoint: 0.55, opacity: opaque ? 1 : 0.35 + 0.6 * pos });
        }
        return { colorStops: colors, alphaStops: alpha };
    }
    var decoy = grad([0.22, 0.26, 0.86], 2, 2, true);
    var staticValue = grad([0.92, 0.24, 0.09], 12, 3, false);
    var firstValue = grad([0.09, 0.8, 0.18], 3, 4, false);
    var secondValue = grad([0.95, 0.75, 0.05], 5, 2, true);
    var editedValue = grad([0.74, 0.09, 0.93], 12, 13, false);

    function fixture() {
        var project = app.project;
        check(project && (project.file ? project.file.parent.fsName === out.fsName &&
            /^f5-/.test(project.file.name) : project === seedProject), "Expected the isolated F5 project");
        return project;
    }
    function compFor(id) {
        var project = fixture();
        for (var i = 1; i <= project.numItems; i++) {
            if (project.item(i).name === "F5 verification " + id) { return project.item(i); }
        }
        throw Error("Missing fixture " + id);
    }
    function layerShape(layer, id, simple) {
        var root = layer.property(rootName);
        if (simple) {
            root.addProperty("ADBE Vector Shape - Rect");
            root.addProperty(paintName(id));
            root.property(1).property("ADBE Vector Rect Size").setValue([235, 120]);
            root.property(2).property("ADBE Vector Grad Start Pt").setValue([-100, 0]);
            root.property(2).property("ADBE Vector Grad End Pt").setValue([100, 0]);
            return;
        }
        root.addProperty(groupName);
        root.addProperty(groupName);
        var main = root.property(2);
        main.name = "Nested";
        var children = main.property(contentsName);
        children.addProperty(groupName);
        children.addProperty(groupName);
        for (var i = 1; i <= 2; i++) {
            var child = children.property(i);
            child.name = "Same name";
            child.property("ADBE Vector Transform Group").property("ADBE Vector Position").setValue([i === 1 ? -61 : 61, 0]);
            var contents = child.property(contentsName);
            contents.addProperty("ADBE Vector Shape - Rect");
            contents.addProperty(paintName(id));
            contents.addProperty(paintName(id));
            contents.property(1).property("ADBE Vector Rect Size").setValue([88, 85]);
            contents.property(2).enabled = false;
            var paint = contents.property(3);
            paint.property("ADBE Vector Grad Start Pt").setValue([-44, 0]);
            paint.property("ADBE Vector Grad End Pt").setValue([44, 0]);
            if (id === "stroke") {
                paint.property("ADBE Vector Stroke Width").setValue(14);
                paint.property("ADBE Vector Grad Type").setValue(2);
            }
        }
    }
    function paintAt(comp, child, paint) {
        return comp.layer(1).property(rootName).property(2).property(contentsName)
            .property(child).property(contentsName).property(paint);
    }
    function target(comp) { return paintAt(comp, 2, 3).property(colorsName); }
    function left(comp) { return paintAt(comp, 1, 3).property(colorsName); }
    function other(comp) { return comp.layer(2).property(rootName).property(2).property(colorsName); }
    function open(id, time) {
        var comp = compFor(id);
        comp.openInViewer().setActive();
        if (comp.time !== time) { comp.time = time; }
        return comp;
    }
    function keys(property, expected) {
        var bridge = pm.probeGradient(property);
        check(property.numKeys === expected.length && bridge.keyCountError === 0 &&
            bridge.keyCount === expected.length && bridge.keys.length === expected.length, "Gradient key count");
        for (var i = 0; i < expected.length; i++) {
            var time = bridge.keys[i];
            check(time.timeError === 0 && Math.abs(time.timeValue / time.timeScale - expected[i]) < 0.0000001 &&
                Math.abs(property.keyTime(i + 1) - expected[i]) < 0.0000001, "Gradient key times");
        }
    }
    function fingerprint(comp) {
        var paint = paintAt(comp, 2, 3);
        var sibling = paintAt(comp, 2, 2);
        return [comp.numLayers, comp.layer(2).enabled, comp.layer(1).property(rootName).numProperties, paint.name,
            paint.parentProperty.numProperties, paint.enabled, sibling.enabled, paint.property("ADBE Vector Grad Type").value,
            paint.property("ADBE Vector Grad Start Pt").value.join(","), paint.property("ADBE Vector Grad End Pt").value.join(","),
            paint.property("ADBE Vector Fill Opacity") ? paint.property("ADBE Vector Fill Opacity").value :
                paint.property("ADBE Vector Stroke Width").value].join("|");
    }
    function capture(comp, id, label) {
        check(app.project.activeItem === comp, "Activate the tested composition before capture");
        var result = appx.storeCurrentCompView(out.fsName + "/f5-" + id + "-" + label + ".png", true);
        check(result.success, result.err || "Capture failed");
    }
    function history(id, label, times, at) {
        var comp = compFor(id);
        check(comp.time === at, "Unexpected history CTI " + comp.time + " vs " + at);
        keys(target(comp), times);
        keys(left(comp), []);
        keys(other(comp), []);
        capture(comp, id, label);
    }
    function save(label) {
        var file = new File(out.fsName + "/f5-" + label + ".aep");
        fixture().save(file);
        check(file.exists && !app.project.dirty, "Cannot save the fixture");
    }
    function reopen(label) {
        var current = fixture();
        check(current.file && !current.dirty, "Expected saved F5 fixture");
        current.close(CloseOptions.DO_NOT_SAVE_CHANGES);
        app.open(new File(out.fsName + "/f5-" + label + ".aep"));
    }
    function set(comp, property, value, mode, time) {
        var options = { allowPreset: true, mode: mode };
        if (mode !== "static") { options.time = time; }
        var savedTime = comp.time;
        var properties = comp.selectedProperties;
        var layers = comp.selectedLayers;
        var structure = fingerprint(comp);
        var result = pm.applyGradientPreset(property, value, options);
        check(result.backend === "ffx" && result.operation === mode && result.valueVerification === "snapshotRequired" &&
            result.time === (mode === "static" ? null : time) && result.keyCount === property.numKeys &&
            result.keyIndex === (mode === "static" ? 0 : property.nearestKeyIndex(time)), "Preset result schema");
        check(comp.time === savedTime, "Preset changed CTI");
        check(comp.selectedLayers.length === layers.length && comp.selectedProperties.length === properties.length &&
            fingerprint(comp) === structure, "Preset changed selection or paint structure");
        for (var l = 0; l < layers.length; l++) { check(comp.selectedLayers[l] === layers[l], "Layer selection changed"); }
        for (var p = 0; p < properties.length; p++) {
            check(comp.selectedProperties[p] == properties[p], "Property selection changed");
        }
        return result;
    }
    function selectDecoys(comp) {
        comp.layer(1).selected = true;
        left(comp).selected = true;
        comp.layer(2).selected = true;
        other(comp).selected = true;
        check(comp.selectedLayers.length === 2 && comp.selectedProperties.length === 2, "Fixture selection");
    }
    function metadata(property) {
        var incoming = property.keyInTemporalEase(2)[0];
        var outgoing = property.keyOutTemporalEase(2)[0];
        return [property.keyInInterpolationType(2), property.keyOutInterpolationType(2),
            incoming.speed, incoming.influence, outgoing.speed, outgoing.influence,
            property.keyTemporalContinuous(2), property.keyTemporalAutoBezier(2), property.keyLabel(2)].join("|");
    }
    function step(label, action) { steps.push({ label: label, action: action }); }

    note([app.version, app.isoLanguage, $.engineName, $.os, appx.version].join(" | "), "w");
    step("prepare nested targets and decoys", function () {
        seedProject.workingSpace = "";
        seedProject.bitsPerChannel = 8;
        for (var i = 0; i < cases.length; i++) {
            var id = cases[i];
            var comp = seedProject.items.addComp("F5 verification " + id, 280, 170, 1, 3, 24);
            var backgroundDecoy = comp.layers.addShape();
            backgroundDecoy.name = "Other layer";
            layerShape(backgroundDecoy, id, true);
            backgroundDecoy.enabled = false;
            var primary = comp.layers.addShape();
            primary.name = "Target and sibling";
            layerShape(primary, id, false);
            open(id, 0);
            set(comp, other(comp), decoy, "static");
            set(comp, left(comp), decoy, "static");
            selectDecoys(comp);
            keys(target(comp), []);
            capture(comp, id, "before");
        }
        save("before");
    });

    function staticSteps(id) {
        step(id + " static write and rejection checks", function () {
            var comp = open(id, 0);
            var property = target(comp);
            selectDecoys(comp);
            var options = { allowPreset: true, mode: "static" };
            rejects("INVALID_ARGUMENT", function () { pm.applyGradientPreset(property, staticValue, {mode: "static"}); });
            rejects("INVALID_ARGUMENT", function () { pm.applyGradientPreset(property, {alphaStops: [], colorStops: []}, options); });
            rejects("UNSUPPORTED_PROPERTY", function () {
                pm.applyGradientPreset(property.parentProperty.property("ADBE Vector Grad End Pt"), staticValue, options);
            });
            comp.layer(1).locked = true;
            try { rejects("PRECONDITION_FAILED", function () { pm.applyGradientPreset(property, staticValue, options); }); }
            finally { comp.layer(1).locked = false; }
            selectDecoys(comp);
            set(comp, property, staticValue, "static");
            history(id, "static", [], 0);
        });
        step(id + " static Undo", function () { history(id, "static-undo", [], 0); });
        step(id + " static Redo", function () { history(id, "static-redo", [], 0); });
    }
    function keySteps(id) {
        var expectedMetadata;
        step(id + " create first key", function () {
            var comp = open(id, 0.25);
            set(comp, target(comp), firstValue, "insert", 0);
            keys(target(comp), [0]);
            check(comp.time === 0.25, "CTI retarget test");
            history(id, "first", [0], 0.25);
        });
        step(id + " first key Undo", function () { history(id, "first-undo", [], 0.25); });
        step(id + " first key Redo", function () { history(id, "first-redo", [0], 0.25); });
        step(id + " insert second key", function () {
            var comp = open(id, 1);
            set(comp, target(comp), secondValue, "insert", 1);
            history(id, "second", [0, 1], 1);
        });
        step(id + " second key Undo", function () { history(id, "second-undo", [0], 1); });
        step(id + " second key Redo", function () { history(id, "second-redo", [0, 1], 1); });
        step(id + " edit existing key with metadata and rejection checks", function () {
            var comp = open(id, 1);
            var property = target(comp);
            save(id + "-preedit");
            rejects("KEY_ALREADY_EXISTS", function () { pm.applyGradientPreset(property, editedValue, {allowPreset: true, mode: "insert", time: 1}); });
            rejects("KEY_NOT_FOUND", function () { pm.applyGradientPreset(property, editedValue, {allowPreset: true, mode: "update", time: 0.5}); });
            rejects("INVALID_ARGUMENT", function () { pm.applyGradientPreset(property, editedValue, {allowPreset: true, mode: "insert", time: 0.123}); });
            rejects("PRECONDITION_FAILED", function () { pm.applyGradientPreset(property, staticValue, {allowPreset: true, mode: "static"}); });
            var type = id === "fill" ? KeyframeInterpolationType.HOLD : KeyframeInterpolationType.BEZIER;
            property.setInterpolationTypeAtKey(2, type, type);
            if (id === "stroke") {
                property.setTemporalAutoBezierAtKey(2, false);
                property.setTemporalEaseAtKey(2, [new KeyframeEase(0, 62)], [new KeyframeEase(0, 71)]);
            }
            property.setLabelAtKey(2, 5);
            property.selected = true;
            property.setSelectedAtKey(1, true);
            property.setSelectedAtKey(2, false);
            var selectedKeys = property.selectedKeys.join(",");
            check(selectedKeys === "1", "Expected only the first key selected, got " + selectedKeys);
            expectedMetadata = metadata(property);
            set(comp, property, editedValue, "update", 1);
            check(metadata(property) === expectedMetadata, "Edited key metadata changed from " + expectedMetadata + " to " + metadata(property));
            check(property.selectedKeys.join(",") === selectedKeys, "Edited key selection changed to " + property.selectedKeys.join(","));
            history(id, "edit", [0, 1], 1);
            return "key metadata " + expectedMetadata;
        });
        step(id + " key edit Undo", function () {
            history(id, "edit-undo", [0, 1], 1);
            check(metadata(target(compFor(id))) === expectedMetadata, "Undo key metadata");
        });
        step(id + " key edit Redo", function () {
            history(id, "edit-redo", [0, 1], 1);
            check(metadata(target(compFor(id))) === expectedMetadata, "Redo key metadata");
            save(id + "-edited");
        });
    }

    for (var s = 0; s < cases.length; s++) { staticSteps(cases[s]); }
    step("save static AEP", function () { save("static"); });
    for (var k = 0; k < cases.length; k++) { keySteps(cases[k]); }
    step("save keyed AEP and first-key samples", function () {
        for (var i = 0; i < cases.length; i++) { capture(open(cases[i], 0), cases[i], "first-final"); }
        save("keyed");
    });
    step("reopen static AEP", function () { reopen("static"); });
    step("capture reopened static", function () {
        for (var i = 0; i < cases.length; i++) { open(cases[i], 0); history(cases[i], "static-reopen", [], 0); }
        save("static-reopened");
    });
    step("reopen keyed AEP", function () { reopen("keyed"); });
    step("capture reopened keys", function () {
        for (var i = 0; i < cases.length; i++) {
            var id = cases[i];
            open(id, 0);
            history(id, "first-reopen", [0, 1], 0);
            open(id, 1);
            history(id, "edit-reopen", [0, 1], 1);
            check(target(compFor(id)).keyLabel(2) === 5, "Reopened key label");
        }
        save("keyed-reopened");
    });

    $.global.aexPhaseF5Step = function () {
        var task = steps[next++];
        try {
            var detail = task.action();
            note("PASS " + task.label + (detail ? " | " + detail : ""));
            if (next < steps.length) { note("NEXT " + steps[next].label); }
            else { note("SUMMARY " + next + " passed, 0 failed"); delete $.global.aexPhaseF5Step; }
        } catch (error) {
            note("FAIL " + task.label + " | " + (error.code || "-") + " | " + error.message + " | line " + error.line);
            note("SUMMARY " + (next - 1) + " passed, 1 failed");
            delete $.global.aexPhaseF5Step;
        }
    };
    $.global.aexPhaseF5Step();
}());
