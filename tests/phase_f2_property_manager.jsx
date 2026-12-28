/* Run in a blank AE project with the F2 development build. */
(function () {
    var project = app.project;
    var root = new File($.fileName).parent.parent.fsName;
    var output = new Folder(root + "/out/phase-f2");
    if (!output.exists && !output.create()) { throw new Error("Cannot create F2 output directory"); }
    var log = new File(output.fsName + "/property-host.txt");
    log.encoding = "UTF-8";
    if (!log.open("w")) { throw new Error("Cannot write F2 report"); }
    var passed = 0;
    var failed = 0;

    function check(condition, message) {
        if (!condition) { throw new Error(message); }
    }

    function equal(actual, expected, message) {
        if (expected instanceof Array) {
            check(actual.length === expected.length, message + " (length)");
            for (var i = 0; i < expected.length; i++) {
                equal(actual[i], expected[i], message);
            }
        } else if (typeof actual === "number" && typeof expected === "number") {
            check(Math.abs(actual - expected) <= 0.000001 * Math.max(1, Math.abs(expected)),
                message + " | actual " + actual + " | expected " + expected);
        } else {
            check(actual === expected, message);
        }
    }

    function rejects(code, action) {
        try {
            action();
        } catch (error) {
            check(error.code === code, "Expected " + code + ", got " + error.code + ": " + error.message);
            return;
        }
        throw new Error("Expected " + code);
    }

    function sample(label, action) {
        try {
            var detail = action();
            log.writeln("PASS " + label + " | " + detail);
            passed++;
        } catch (error) {
            log.writeln("FAIL " + label + " | " + error.code + " | " + error.message + " | line " + error.line);
            failed++;
        }
    }

    try {
        check(project && !project.file && project.numItems === 0, "Use a blank unsaved F2 project");
        var pm = appx.propertyManager;
        check(pm && typeof pm.setMenuItems === "function", "Expected F2 development build");
        log.writeln([app.version, app.isoLanguage, $.engineName, $.os, appx.version].join(" | "));

        var comp = project.items.addComp("F2 Property Controls", 200, 100, 1, 3, 24);
        var source = comp.layers.addNull();
        source.name = "Referenced layer";
        var layer = comp.layers.addSolid([0.5, 0.5, 0.5], "F2 Controls", 200, 100, 1, 3);
        var effects = layer.property("ADBE Effect Parade");
        var fixtures = [
            ["Slider", "ADBE Slider Control", 10, 12.5, 30.5, 20.5, "pf.float-slider.v1"],
            ["Angle", "ADBE Angle Control", 3, -450.25, 270.5, 720.25, "pf.angle.v1"],
            ["Checkbox", "ADBE Checkbox Control", 4, 1, 0, 1, "pf.checkbox.v1"],
            ["Color", "ADBE Color Control", 5, [0.25, 0.5, 0.75, 1], [0.5, 0.25, 0.125, 1], [0.75, 0.25, 0.5, 1], "pf.color.v1"],
            ["Point", "ADBE Point Control", 6, [25, 40], [75, 25], [100, 60], "pf.point.v1"],
            ["3D Point", "ADBE Point3D Control", 18, [50, 40, 7], [75, 25, -2], [100, 60, 0], "pf.point-3d.v1"],
            ["Layer", "ADBE Layer Control", 0, source.index, 0, source.index, null],
            ["Dropdown", "ADBE Dropdown Control", 7, 3, 1, 4, "pf.popup.v1"]
        ];
        for (var i = 0; i < fixtures.length; i++) { effects.addProperty(fixtures[i][1]); }
        effects.addProperty("ADBE Gaussian Blur 2");
        comp.time = 0.75;

        sample("Dropdown menu and selection", function () {
            var prop = effects.property(8).property(1);
            check(prop.isDropdownEffect, "Expected AE's Dropdown Menu property");
            var originalItems = pm.getMenuItems(prop);
            check(originalItems.length > 0, "Read initial AE menu items");
            var items = ["Alpha", "(-", "Beta", "Gamma"];
            var updated = pm.setMenuItems(prop, items, { selection: 3 });
            equal(pm.getMenuItems(updated), items, "Read back replacement including separator");
            equal(pm.getValue(updated), 3, "Explicitly selected third item");
            rejects("INVALID_ARGUMENT", function () { pm.setValue(updated, 2); });
            rejects("INVALID_ARGUMENT", function () { pm.setValue(updated, 5); });
            rejects("INVALID_ARGUMENT", function () { pm.setMenuItems(updated, ["Repeat", "Repeat"]); });
            rejects("INVALID_ARGUMENT", function () { pm.setMenuItems(updated, ["First"]); });
            equal(pm.getMenuItems(updated), items, "Invalid operations preserve the menu");
            updated = pm.setMenuItems(updated, ["Alpha", "(-", "Beta revised", "Gamma"]);
            equal(pm.getValue(updated), 3, "Editing a label preserves the numeric selection");
            equal(pm.setValue(updated, 4), 4, "Selected item without replacing menu");
            equal(pm.getMenuItems(updated), ["Alpha", "(-", "Beta revised", "Gamma"], "Selection preserved labels");
            return "read " + originalItems.length + " initial labels, replace labels with separator, preserved/updated index";
        });
        effects = layer.property("ADBE Effect Parade");

        for (var j = 0; j < fixtures.length; j++) {
            (function (index) {
                var input = fixtures[index];
                sample(input[0], function () {
                    var prop = effects.property(index + 1).property(1);
                    var description = pm.describe(prop);
                    equal(description.paramType, input[2], "SDK type");
                    var write = input[0] === "Checkbox" ? true : (input[0] === "Layer" ? source : input[3]);
                    equal(pm.setValue(prop, write), input[3], "Static write and readback");
                    equal(pm.getValue(prop), prop.valueAtTime(comp.time, true), "JSX value");
                    if (input[6]) {
                        var record = pm.decode(pm.encode(prop));
                        equal(record.codec, input[6], "Codec round-trip");
                        equal(record.value, input[0] === "Checkbox" ? true : input[3], "Typed value");
                    }
                    var keyResult = "host disallows keys";
                    if (prop.canVaryOverTime) {
                        equal(pm.setValueAtTime(prop, 0.5, input[3], { keyMode: "insert" }), input[3], "First key insert");
                        equal(pm.setValueAtTime(prop, 1.25, input[4], { keyMode: "insert" }), input[4], "Second key insert");
                        var previousOut = prop.keyOutInterpolationType(2);
                        equal(pm.setValueAtKey(prop, 2, input[5]), input[5], "Existing key edit");
                        equal(pm.getValueAtKey(prop, 1), input[3], "First key remained");
                        equal(pm.getValueAtKey(prop, 2), input[5], "Second key readback");
                        equal(prop.keyTime(2), 1.25, "Second key time");
                        equal(prop.keyOutInterpolationType(2), previousOut, "Existing interpolation preserved");
                        equal(pm.setValueAtTime(prop, 1.25, input[4], { keyMode: "update" }), input[4], "Update by time");
                        rejects("KEY_ALREADY_EXISTS", function () {
                            pm.setValueAtTime(prop, 1.25, input[5], { keyMode: "insert" });
                        });
                        rejects("PRECONDITION_FAILED", function () { pm.setValue(prop, input[3]); });
                        keyResult = "2 keys inserted, edited and read back";
                    } else {
                        rejects("UNSUPPORTED_PROPERTY", function () {
                            pm.setValueAtTime(prop, 0.5, input[3], { keyMode: "insert" });
                        });
                    }
                    var expressionResult = "host disallows expressions";
                    if (prop.canSetExpression) {
                        var state = pm.setExpression(prop, "value");
                        check(state.enabled && state.text === "value" && !state.error, "Expression installed");
                        equal(pm.getExpression(prop).text, "value", "Expression readback");
                        equal(pm.getValueAtTime(prop, 0.5, { preExpression: false }),
                            prop.valueAtTime(0.5, false), "Evaluated expression value");
                        equal(pm.setExpression(prop, "value", { enabled: false }).enabled, false, "Disable expression");
                        equal(pm.setExpression(prop, "").text, "", "Clear expression");
                        expressionResult = "expression set, read, evaluated, disabled and cleared";
                    } else {
                        rejects("UNSUPPORTED_PROPERTY", function () { pm.setExpression(prop, "value"); });
                    }
                    return description.propertyValueType + " / " + description.paramTypeName +
                        " | static R/W, " + keyResult + ", " + expressionResult;
                });
            }(j));
        }

        sample("Ordinary opacity and position", function () {
            var transform = layer.property("ADBE Transform Group");
            var opacity = transform.property("ADBE Opacity");
            var position = transform.property("ADBE Position");
            equal(pm.setValue(opacity, 62), 62, "Opacity");
            var coordinates = [80, 40];
            if (position.value.length === 3) { coordinates.push(0); }
            equal(pm.setValue(position, coordinates), coordinates, "Spatial position");
            equal(pm.decode(pm.encode(position)).value, coordinates, "Position record");
            equal(pm.setValueAtTime(position, 0.25, coordinates, { keyMode: "insert" }), coordinates, "Position key");
            coordinates[0] = 90;
            equal(pm.setValueAtKey(position, 1, coordinates), coordinates, "Position key edit");
            equal(pm.setExpression(position, "value").enabled, true, "Position expression enabled");
            equal(pm.getValueAtTime(position, 0.25, { preExpression: false }), coordinates, "Position expression value");
            pm.setExpression(position, "");
            equal(pm.setValueAtTime(opacity, 0.5, 35, { keyMode: "upsert" }), 35, "Insert by upsert");
            equal(pm.setValueAtTime(opacity, 0.5, 40, { keyMode: "upsert" }), 40, "Update by upsert");
            equal(opacity.numKeys, 1, "Upsert did not duplicate key");
            rejects("KEY_NOT_FOUND", function () { pm.setValueAtTime(opacity, 1, 20, { keyMode: "update" }); });
            pm.setExpression(opacity, "value * 2");
            equal(pm.getValueAtTime(opacity, 0.5), 40, "Default pre-expression read");
            equal(pm.getValueAtTime(opacity, 0.5, { preExpression: false }), 80, "Post-expression read");
            rejects("PRECONDITION_FAILED", function () { pm.setValueAtKey(opacity, 1, 20); });
            return "numeric and spatial values (" + coordinates.length + " position components), key policy, pre/post expression";
        });
        sample("Built-in effect Checkbox", function () {
            var blur = effects.property(9);
            for (var n = 1; n <= blur.numProperties; n++) {
                var prop = blur.property(n);
                if (prop instanceof Property && pm.describe(prop).paramType === 4) {
                    equal(pm.setValue(prop, 1), 1, "Write built-in effects checkbox");
                    equal(pm.encode(prop).value, true, "Read as a typed Boolean");
                    return prop.matchName;
                }
            }
            throw new Error("Could not find a live Checkbox in Gaussian Blur");
        });
        sample("Out-of-comp layer reference", function () {
            var other = project.items.addComp("F2 foreign reference", 32, 32, 1, 3, 24);
            var foreign = other.layers.addNull();
            var target = effects.property(7).property(1);
            var before = pm.getValue(target);
            rejects("INVALID_ARGUMENT", function () {
                if (target.numKeys) { pm.setValueAtKey(target, 1, foreign); }
                else { pm.setValue(target, foreign); }
            });
            equal(pm.getValue(target), before, "Rejected cross-comp reference");
            return "foreign layer rejected";
        });

        sample("Mask reference", function () {
            var masks = layer.property("ADBE Mask Parade");
            var mask = masks.addProperty("ADBE Mask Atom");
            var stroke = effects.addProperty("ADBE Stroke");
            for (var n = 1; n <= stroke.numProperties; n++) {
                var prop = stroke.property(n);
                var info = pm.describe(prop);
                if (info.propertyValueType === "MASK_INDEX") {
                    equal(info.paramType, 12, "SDK type for Stroke's mask reference");
                    equal(pm.setValue(prop, mask.propertyIndex), 1, "Select owning layer's mask");
                    rejects("INVALID_ARGUMENT", function () { pm.setValue(prop, 2); });
                    equal(pm.getValue(prop), 1, "Rejected index preserved value");
                    equal(pm.setValue(prop, 0), 0, "Clear mask reference");
                    return info.propertyValueType + " / " + info.paramTypeName + " | selected, cleared, rejected foreign index";
                }
            }
            throw new Error("Stroke did not expose a JSX mask reference");
        });

        sample("Curves Custom Value routing", function () {
            var prop = effects.addProperty("ADBE CurvesCustom").property("ADBE CurvesCustom-0001");
            var info = pm.describe(prop);
            equal(info.paramType, 11, "SDK type for Curves Custom Value");
            if (typeof pm.apply === "function") {
                equal(info.capabilities.read, "supported", "Registered Curves adapter");
                equal(info.layout, "curves.points.le", "Registered Curves layout");
                equal(pm.getValue(prop).layout, info.layout, "Read through the Custom Value adapter");
                return info.propertyValueType + " / " + info.paramTypeName + " | F3 adapter";
            }
            equal(info.capabilities.read, "unsupported", "Generic JSX read disabled");
            equal(info.capabilities.write, "unsupported", "Generic JSX write disabled");
            rejects("UNSUPPORTED_PROPERTY", function () { pm.setValue(prop, 1); });
            return info.propertyValueType + " / " + info.paramTypeName + " | metadata only";
        });

        sample("Menu edits reject animated Dropdowns", function () {
            var menu = effects.property(8).property(1);
            var original = pm.getMenuItems(menu);
            rejects("PRECONDITION_FAILED", function () { pm.setMenuItems(menu, ["New"], { selection: 1 }); });
            equal(pm.getMenuItems(menu), original, "Animated menu labels retained");
            equal(menu.numKeys, 2, "Animated menu keys retained");
            return "replacement blocked, current labels and keys preserved";
        });
    } catch (error) {
        log.writeln("ERROR " + error.code + " | " + error.message + " | line " + error.line);
        failed++;
    } finally {
        log.writeln("SUMMARY " + passed + " passed, " + failed + " failed");
        log.close();
    }
    return failed === 0;
}());
