/* Run in a blank project with the updated wrapper, then follow NEXT in out/gradient-undo/host.txt. */
(function () {
    if ($.global.aexGradientUndoStep) { $.global.aexGradientUndoStep(); return; }
    var project = app.project;
    if (!project || project.file || project.numItems) { throw Error("Use an empty disposable project"); }
    var out = new Folder(new File($.fileName).parent.parent.fsName + "/out/gradient-undo");
    if (!out.exists && !out.create()) { throw Error("Cannot create test folder"); }
    var log = new File(out.fsName + "/host.txt");
    var pm = appx.propertyManager;
    var comp = project.items.addComp("Gradient Undo QA", 240, 120, 1, 3, 24);
    var next = 0;

    function check(ok, message) { if (!ok) { throw Error(message); } }
    function note(value, mode) {
        if (!log.open(mode || "a")) { throw Error("Cannot write Gradient Undo log"); }
        try { log.writeln(value); } finally { log.close(); }
    }

    function shape(kind, x) {
        var layer = comp.layers.addShape();
        layer.property("ADBE Transform Group").property("ADBE Position").setValue([x, 60]);
        var root = layer.property("ADBE Root Vectors Group");
        root.addProperty("ADBE Vector Group");
        var contents = root.property(1).property("ADBE Vectors Group");
        contents.addProperty("ADBE Vector Shape - Rect");
        contents.addProperty("ADBE Vector Graphic - G-" + kind);
        contents.property(1).property("ADBE Vector Rect Size").setValue([80, 70]);
        var paint = contents.property(2);
        paint.property("ADBE Vector Grad Start Pt").setValue([-40, 0]);
        paint.property("ADBE Vector Grad End Pt").setValue([40, 0]);
        if (kind === "Stroke") { paint.property("ADBE Vector Stroke Width").setValue(12); }
        return paint.property("ADBE Vector Grad Colors");
    }

    function stops(rgb) {
        return {
            colorStops: [{position: 0, midpoint: 0.5, color: rgb}, {position: 1, midpoint: 0.5, color: [0, 0, 0]}],
            alphaStops: [{position: 0, midpoint: 0.5, opacity: 1}, {position: 1, midpoint: 0.5, opacity: 0.8}]
        };
    }

    var fill = shape("Fill", 60);
    var stroke = shape("Stroke", 180);
    var fillLayer = fill.propertyGroup(fill.propertyDepth);
    var opacity = fillLayer.property("ADBE Transform Group").property("ADBE Opacity");
    comp.openInViewer().setActive();
    comp.time = 0.25;
    fillLayer.selected = true;
    opacity.selected = true;

    function capture(label, count, opacityValue) {
        check(comp.time === 0.25 && stroke.numKeys === count && opacity.value === opacityValue, "Unexpected CTI, keys or opacity");
        check(pm.probeGradient(stroke).keyCount === count, "Unexpected AEGP key count");
        var rendered = appx.storeCurrentCompView(out.fsName + "/" + label + ".png", true);
        check(rendered.success, rendered.err || "Capture failed");
    }

    var stages = [
        ["baseline", function () { capture("baseline", 0, 100); }],
        ["default write", function () {
            pm.applyGradientPreset(fill, stops([0.8, 0.1, 0.1]), {allowPreset: true, mode: "static"});
            capture("default", 0, 100);
        }],
        ["default Undo", function () { capture("default-undo", 0, 100); }],
        ["default Redo", function () { capture("default-redo", 0, 100); }],
        ["caller batch", function () {
            try {
                pm.applyGradientPreset(fill, stops([1, 0, 0]), {allowPreset: true, mode: "static", undoGroup: "false"});
                throw Error("Expected invalid undoGroup to be rejected");
            } catch (error) { check(error.code === "INVALID_ARGUMENT", error.message); }

            var before = comp.selectedProperties;
            app.beginUndoGroup("AEX Caller Gradient Batch");
            try {
                pm.applyGradientPreset(fill, stops([0.2, 0.85, 0.1]), {allowPreset: true, mode: "static", undoGroup: false});
                pm.applyGradientPreset(stroke, stops([0.1, 0.25, 0.95]), {allowPreset: true, mode: "insert", time: 0, undoGroup: false});
                pm.applyGradientPreset(stroke, stops([0.9, 0.5, 0.1]), {allowPreset: true, mode: "insert", time: 1, undoGroup: false});
                pm.applyGradientPreset(stroke, stops([0.9, 0.2, 0.9]), {allowPreset: true, mode: "update", time: 1, undoGroup: false});
                opacity.setValue(75);
            } finally { app.endUndoGroup(); }
            check(stroke.keyTime(1) === 0 && stroke.keyTime(2) === 1, "Incorrect key timing");
            check(comp.selectedProperties.length === before.length && comp.selectedProperties[0] == before[0],
                "Gradient write changed the previous property selection");
            capture("batch", 2, 75);
        }],
        ["caller Undo", function () { capture("batch-undo", 0, 100); }],
        ["caller Redo", function () { capture("batch-redo", 2, 75); }],
        ["standalone opt-out", function () {
            pm.applyGradientPreset(fill, stops([0.1, 0.8, 0.8]), {allowPreset: true, mode: "static", undoGroup: false});
            capture("standalone", 2, 75);
        }],
        ["standalone Undo", function () { capture("standalone-undo", 2, 75); }],
        ["standalone Redo", function () { capture("standalone-redo", 2, 75); }]
    ];

    note([app.version, app.isoLanguage, $.engineName, appx.version].join(" | "), "w");
    $.global.aexGradientUndoStep = function () {
        var stage = stages[next++];
        try {
            stage[1]();
            note("PASS " + stage[0]);
            if (next < stages.length) { note("NEXT " + stages[next][0]); }
            else { note("SUMMARY " + next + " passed, 0 failed"); delete $.global.aexGradientUndoStep; }
        } catch (error) {
            note("FAIL " + stage[0] + " | " + error.message + " | line " + error.line);
            delete $.global.aexGradientUndoStep;
        }
    };
    $.global.aexGradientUndoStep();
}());
