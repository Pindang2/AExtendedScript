/* Copy the F4 static fixture to out/layer-style-gradient/donor-static.aep.
   Run in a blank project or a project in that folder, then follow NEXT in host.txt. */
(function () {
    var out = new Folder(new File($.fileName).parent.parent.fsName + "/out/layer-style-gradient");
    var log = new File(out.fsName + "/host.txt");
    var comp;
    var target;
    var decoy;
    var colors;
    var style;
    var pm = appx.propertyManager;

    function check(ok, message) { if (!ok) { throw Error(message); } }
    function note(value, mode) {
        if (!log.open(mode || "a")) { throw Error("Cannot write the Gradient Overlay log"); }
        try { log.writeln(value); } finally { log.close(); }
    }
    function project() {
        var current = app.project;
        check(current && (current.file ? current.file.parent.fsName === out.fsName : !current.numItems),
            "Use the disposable Gradient Overlay test project");
        return current;
    }
    function bind() {
        var current = project();
        for (var i = 1; i <= current.numItems; i++) {
            if (current.item(i).name === "F4 overlay") { comp = current.item(i); break; }
        }
        target = comp.layer("Overlay target");
        decoy = comp.layer("Overlay decoy");
        style = target.property("ADBE Layer Styles").property("gradientFill/enabled");
        colors = style.property("gradientFill/gradient");
    }
    function snapshot(label) { project().save(new File(out.fsName + "/" + label + ".aep")); }
    function reopen(label) {
        var file = new File(out.fsName + "/" + label + ".aep");
        check(file.exists, "Missing test snapshot " + label);
        if (project().file) { app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES); }
        app.open(file);
        bind();
        comp.openInViewer().setActive();
        comp.time = 1;
    }
    function render(label, count) {
        check(comp.time === 1 && colors.numKeys === count && style.enabled && !decoy.locked, "Unexpected timeline or style");
        check(style.property("gradientFill/angle").value === 35, "Overlay angle changed");
        check(style.property("gradientFill/opacity").value === 87, "Overlay opacity changed");
        var probe = pm.probeGradient(colors);
        check(probe.domain === "layerStyle" && probe.keyCount === count, "AEGP key metadata differs");
        var result = appx.storeCurrentCompView(out.fsName + "/" + label + ".png", true);
        check(result.success, result.err || "Render capture failed");
    }
    function stops(first, last, opacity) {
        return {
            colorStops: [{position: 0, midpoint: 0.42, color: first}, {position: 1, midpoint: 0.5, color: last}],
            alphaStops: [{position: 0, midpoint: 0.55, opacity: 1}, {position: 1, midpoint: 0.5, opacity: opacity}]
        };
    }
    var red = stops([0.9, 0.05, 0.12], [0.4, 0.05, 0.12], 0.38);
    var green = stops([0.01, 0.95, 0.12], [0.05, 0.5, 0.21], 0.81);
    var blue = stops([0.03, 0.2, 0.97], [0.05, 0.3, 0.54], 0.67);
    var pink = stops([0.96, 0.1, 0.59], [0.64, 0.06, 0.4], 0.24);

    function write(value, mode, time, count, index, undoGroup) {
        var options = {allowPreset: true, mode: mode, undoGroup: undoGroup};
        if (time !== null) { options.time = time; }
        var result = pm.applyGradientPreset(colors, value, options);
        check(result.backend === "ffx" && result.keyCount === count && result.keyIndex === index &&
            result.operation === mode && result.time === time && result.valueVerification === "snapshotRequired",
            "Unexpected write result");
        bind();
        check(comp.selectedLayers.length === 1 && comp.selectedLayers[0] === decoy &&
            comp.selectedProperties.length === 1 &&
            comp.selectedProperties[0].matchName === "gradientFill/angle", "Did not restore selection");
    }
    function reject(property, options, code) {
        try { pm.applyGradientPreset(property, red, options); }
        catch (error) { check(error.code === code, "Expected " + code + ", got " + error.code + " " + error.message); return; }
        throw Error("Expected " + code);
    }
    function selectDecoy() {
        var props = comp.selectedProperties;
        var layers = comp.selectedLayers;
        for (var i = props.length - 1; i >= 0; i--) { props[i].selected = false; }
        for (var j = layers.length - 1; j >= 0; j--) { layers[j].selected = false; }
        decoy.selected = true;
        decoy.property("ADBE Layer Styles").property("gradientFill/enabled").property("gradientFill/angle").selected = true;
    }

    if ($.global.aexOverlayGradientStep) { $.global.aexOverlayGradientStep(); return; }
    note([app.version, app.isoLanguage, $.engineName, $.os, appx.version].join(" | "), "w");
    try {
        if (project().file) { app.project.close(CloseOptions.DO_NOT_SAVE_CHANGES); }
        var donor = new File(out.fsName + "/donor-static.aep");
        check(donor.exists, "Missing donor-static.aep");
        var current = app.open(donor);
        for (var c = 1; c <= current.numItems; c++) {
            if (current.item(c).name === "F4 overlay") { comp = current.item(c); break; }
        }
        check(comp && comp.numLayers === 1, "Unexpected donor");
        comp.layer(1).name = "Overlay target";
        comp.layer(1).duplicate().name = "Overlay decoy";
        bind();
        comp.width = 360;
        target.property("ADBE Transform Group").property("ADBE Position").setValue([270, 80]);
        decoy.property("ADBE Transform Group").property("ADBE Position").setValue([90, 80]);
        comp.openInViewer().setActive();
        comp.time = 1;
        style.property("gradientFill/angle").setValue(35);
        style.property("gradientFill/opacity").setValue(87);
        selectDecoy();
        check(style.enabled && colors.numKeys === 0, "Expected an enabled static Overlay");
    } catch (error) {
        note("FAIL setup | " + error.message + " | line " + error.line);
        throw error;
    }

    var staticOptions = {allowPreset: true, mode: "static"};
    var stages = [
        ["baseline", function () {
            comp.openInViewer().setActive();
            comp.time = 1;
            selectDecoy();
            style.enabled = false;
            reject(colors, staticOptions, "PRECONDITION_FAILED");
            check(!style.enabled, "Write enabled a disabled style");
            style.enabled = true;
            target.locked = true;
            reject(colors, staticOptions, "PRECONDITION_FAILED");
            target.locked = false;
            reject(style.property("gradientFill/angle"), staticOptions, "UNSUPPORTED_PROPERTY");
            reject(target.property("ADBE Layer Styles").property("outerGlow/enabled").property("outerGlow/gradient"),
                staticOptions, "UNSUPPORTED_PROPERTY");
            reject(colors, {allowPreset: true, mode: "update", time: 1}, "KEY_NOT_FOUND");
            render("baseline", 0);
            snapshot("baseline");
        }],
        ["static", function () { write(red, "static", null, 0, 0); render("static", 0); snapshot("static"); }],
        ["static Undo", function () { render("static-undo", 0); }],
        ["static Redo", function () { render("static-redo", 0); }],
        ["first key", function () { write(green, "insert", 0, 1, 1); render("first", 1); }],
        ["first key Undo", function () { render("first-undo", 0); }],
        ["first key Redo", function () { render("first-redo", 1); }],
        ["second key", function () {
            write(blue, "insert", 1, 2, 2);
            reject(colors, {allowPreset: true, mode: "insert", time: 1}, "KEY_ALREADY_EXISTS");
            reject(colors, staticOptions, "PRECONDITION_FAILED");
            render("second", 2);
            snapshot("before-edit");
        }],
        ["second key Undo", function () { render("second-undo", 1); }],
        ["second key Redo", function () { render("second-redo", 2); }],
        ["edit key in caller group", function () {
            colors.setInterpolationTypeAtKey(2, KeyframeInterpolationType.HOLD, KeyframeInterpolationType.HOLD);
            colors.setLabelAtKey(2, 4);
            selectDecoy();
            app.beginUndoGroup("AEX Overlay Caller");
            try { write(pink, "update", 1, 2, 2, false); }
            finally { app.endUndoGroup(); }
            check(colors.keyTime(1) === 0 && colors.keyTime(2) === 1 &&
                colors.keyInInterpolationType(2) === KeyframeInterpolationType.HOLD &&
                colors.keyOutInterpolationType(2) === KeyframeInterpolationType.HOLD &&
                colors.keyLabel(2) === 4, "Edited key metadata changed");
            render("edited", 2);
            snapshot("keyed");
        }],
        ["edit key Undo", function () { render("edited-undo", 2); }],
        ["edit key Redo", function () { render("edited-redo", 2); }],
        ["open saved static project", function () { reopen("static"); }],
        ["verify reopened static project", function () {
            comp.openInViewer().setActive();
            comp.time = 1;
            render("static-reopened", 0);
            snapshot("static-reopened");
        }],
        ["open saved keyed project", function () { reopen("keyed"); }],
        ["verify reopened keyed project", function () {
            comp.openInViewer().setActive();
            comp.time = 1;
            render("keyed-reopened", 2);
            check(colors.keyTime(1) === 0 && colors.keyTime(2) === 1 &&
                colors.keyInInterpolationType(2) === KeyframeInterpolationType.HOLD &&
                colors.keyLabel(2) === 4, "Edited key metadata changed after reopen");
            snapshot("keyed-reopened");
        }]
    ];
    var next = 0;
    $.global.aexOverlayGradientStep = function () {
        var stage = stages[next++];
        try {
            project();
            stage[1]();
            note("PASS " + stage[0]);
            if (next < stages.length) { note("NEXT " + stages[next][0]); }
            else { note("SUMMARY " + next + " passed, 0 failed"); delete $.global.aexOverlayGradientStep; }
        } catch (error) {
            note("FAIL " + stage[0] + " | " + error.message + " | line " + error.line);
            delete $.global.aexOverlayGradientStep;
            throw error;
        }
    };
    note("NEXT " + stages[0][0]);
}());
