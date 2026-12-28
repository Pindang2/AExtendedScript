/* Use a disposable blank project. Defaults creates the fixture, later modes inspect it. */
(function (mode) {
    var root = new File($.fileName).parent.parent;
    var out = new Folder(root.fsName + "/out/phase-d");
    if (!out.exists && !out.create()) { throw new Error("Could not create the Inspector evidence directory"); }
    var log = new File(out.fsName + "/" + mode + "-" + new Date().getTime() + ".txt");
    var project = app.project;
    var passes = 0;
    var failures = 0;
    var compName = "AEX D Inspector Fixture";
    var cases = [
        ["curves", "ADBE CurvesCustom", "ADBE CurvesCustom-0001"],
        ["levels", "ADBE Easy Levels2", "ADBE Easy Levels2-0002"],
        ["hue", "ADBE HUE SATURATION", "ADBE HUE SATURATION-0003"],
        ["curvesDuplicate", "ADBE CurvesCustom", "ADBE CurvesCustom-0001"]
    ];
    var liveLayouts = ["curves.points.le", "levels.le", "hue-saturation.le", "curves.points.le"];

    function write(file, value, mode) {
        file.encoding = "UTF-8";
        if (!file.open(mode)) { throw new Error("Cannot open " + file.fsName); }
        try { file.write(value); } finally { file.close(); }
    }
    function record(line) { write(log, line + "\n", "a"); }
    function require(condition, message) {
        if (!condition) { throw new Error(message); }
    }
    function check(name, action) {
        try {
            var detail = action();
            record("PASS " + name + " | " + detail);
            passes++;
        } catch (error) {
            record("FAIL " + name + " | " + (error.code || "-") + " | " + error.toString());
            failures++;
        }
    }
    function fixtureComp() {
        for (var i = 1; i <= project.numItems; i++) {
            var item = project.item(i);
            if (item instanceof CompItem && item.name === compName) { return item; }
        }
        throw new Error("Missing disposable Inspector fixture");
    }
    function parameter(index) {
        var item = cases[index];
        var effect = parade.property(index + 1);
        require(effect && effect.matchName === item[1], "Effect order differs from the fixture");
        var prop = effect.property(item[2]);
        require(prop, "Missing " + item[2]);
        return prop;
    }
    function reject(code, action) {
        try { action(); } catch (error) {
            require(error.code === code, "Expected " + code + ", got " + (error.code || "-") + " " + error.toString());
            return;
        }
        throw new Error("Expected " + code);
    }
    function dump(label, index, sample) {
        require(sample.effectMatchName === cases[index][1] && sample.propertyMatchName === cases[index][2] &&
            sample.effectIndex === index && sample.compId === comp.id && sample.layerId === layer.id,
            "Incorrect property mapping");
        require(sample.streamType === "ARB" && sample.propertyValueType === "CUSTOM_VALUE" &&
            sample.representation === "AEGP arbH" && sample.byteLength > 0, "Expected live ARB data");
        require(sample.layout === liveLayouts[index], "Unexpected live layout: " + sample.layout);
        var target = new File(out.fsName + "/" + label + "-" + cases[index][0] + ".b64");
        write(target, sample.base64, "w");
        return "comp=" + sample.compId + " layer=" + sample.layerId + " effectIndex=" + sample.effectIndex +
            " paramIndex=" + sample.paramIndex + " paramType=" + sample.paramType + " keys=" + sample.keyCount +
            " bytes=" + sample.byteLength + " layout=" + sample.layout + " prefix=" + sample.prefixHex +
            " time=" + sample.timeValue + "/" + sample.timeScale + " effect=" + sample.effectMatchName +
            " property=" + sample.propertyMatchName + " file=" + target.name;
    }

    record("AE " + app.version + " | " + app.isoLanguage + " | " + $.os + " | " + $.engineName + " | " + mode);
    require(typeof appx === "object" && /^0\.[5-9]\.\d+$/.test(appx.version) && appx.effectManager,
        "Expected Inspector registered by the installed .aex");
    var inspect = appx.effectManager.inspect;
    var comp, layer, parade, i;
    if (mode === "defaults") {
        require(project && !project.file && project.numItems === 0 && project.renderQueue.numItems === 0,
            "Use a blank, unsaved project to create the Inspector fixture");
        comp = project.items.addComp(compName, 320, 180, 1, 4, 24);
        layer = comp.layers.addSolid([0.7, 0.4, 0.2], "AEX D Test Solid", 320, 180, 1);
        parade = layer.property("ADBE Effect Parade");
        for (i = 0; i < cases.length; i++) { parade.addProperty(cases[i][1]); }
        comp.openInViewer().setActive();
        layer.selected = true;
    } else {
        comp = fixtureComp();
        require(comp.numLayers === 1 && comp.layer(1).name === "AEX D Test Solid", "Unexpected Inspector fixture layer");
        layer = comp.layer(1);
        parade = layer.property("ADBE Effect Parade");
    }
    if (mode === "defaults" || mode === "edited" || mode === "keys" || mode === "reopened") {
        for (i = 0; i < cases.length; i++) {
            (function (index) {
                check(cases[index][0], function () {
                    var prop = parameter(index);
                    var sample = inspect(prop, 0);
                    if (mode === "defaults") {
                        require(sample.keyCount === 0 && sample.base64 === inspect(prop, 1.25).base64,
                            "Static property differs across sample times");
                    }
                    return dump(mode, index, sample);
                });
            })(i);
        }
    }
    if (mode === "defaults") {
        check("default CTI and repeated read", function () {
            comp.time = 1.25;
            var prop = parameter(0);
            var atCTI = inspect(prop);
            require(Math.abs(atCTI.time - comp.time) < 0.000001, "Wrong native CTI");
            for (var n = 0; n < 50; n++) {
                require(inspect(prop).base64 === atCTI.base64, "Curves sample changed during repeated reads");
            }
            comp.time = 0;
            return "50 identical samples; exact CTI=" + atCTI.time;
        });
        check("input and lifetime errors", function () {
            reject("INVALID_ARGUMENT", function () { inspect(1); });
            reject("INVALID_ARGUMENT", function () { inspect(parameter(0), NaN); });
            reject("UNSUPPORTED_PROPERTY", function () { inspect(layer.transform.opacity); });
            var removed = parade.addProperty("ADBE CurvesCustom");
            var expired = removed.property(cases[0][2]);
            removed.remove();
            reject("PROPERTY_NOT_FOUND", function () { inspect(expired); });
            return "invalid input, scalar and deleted property refused";
        });
        for (i = 1; i <= 2; i++) {
            var effect = parade.property(i + 1);
            for (var j = 1; j <= effect.numProperties; j++) {
                var property = effect.property(j);
                record("PARAM " + cases[i][0] + " | " + j + " | " + property.matchName + " | " + property.name);
            }
        }
        for (i = 0; i < 3; i++) {
            record("CAN_VARY " + cases[i][0] + " | " + parameter(i).canVaryOverTime);
        }
    }
    if (mode === "scalar-edits") {
        require(!project.file, "Edit only the unsaved Inspector fixture");
        check("edit standard Levels and Hue/Saturation controls", function () {
            var gamma = parade.property(2).property("ADBE Easy Levels2-0005");
            var saturation = parade.property(3).property("ADBE HUE SATURATION-0005");
            gamma.setValue(2);
            saturation.setValue(-100);
            require(gamma.value === 2 && saturation.value === -100, "AE did not apply the scalar edits");
            comp.time = 0;
            return "Gamma=2 | Master Saturation=-100";
        });
    }
    if (mode === "save-reopen") {
        require(!project.file, "Save only the unsaved Inspector fixture");
        var destination = new File(out.fsName + "/inspector-" + new Date().getTime() + ".aep");
        check("save and reopen live fixture", function () {
            project.save(destination);
            app.open(destination);
            require(app.project.file && app.project.file.fsName === destination.fsName, "Fixture was not reopened");
            return destination.name;
        });
    }
    if (mode === "keys" || mode === "reopened") {
        var dirtyBefore = project.dirty;
        for (i = 0; i < 3; i++) {
            (function (index) {
                check(cases[index][0] + " at second key", function () {
                    var prop = parameter(index);
                    require(prop.numKeys === 2, "Expected two AE keyframes");
                    var first = inspect(prop, prop.keyTime(1));
                    var second = inspect(prop, prop.keyTime(2));
                    require(first.keyCount === prop.numKeys && second.base64 !== first.base64,
                        "Samples did not track keyframe changes");
                    dump(mode + "-key1", index, first);
                    return dump(mode + "-key2", index, second);
                });
            })(i);
        }
        if (mode === "reopened") {
            check("inspection leaves reopened project clean", function () {
                require(project.file && dirtyBefore === false && project.dirty === false,
                    "Inspector changed the project's dirty state");
                return "dirty=false before and after";
            });
        }
    }
    record("SUMMARY " + passes + " passed; " + failures + " failed");
})(typeof aexPhaseDMode === "string" ? aexPhaseDMode : "defaults");
