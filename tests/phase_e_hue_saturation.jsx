/* Run in a disposable AE project. Set aexPhaseEHueMode for later checks. */
(function (mode) {
    var root = new File($.fileName).parent.parent;
    var out = new Folder(root.fsName + "/out/phase-e-hue");
    if (!out.exists && !out.create()) throw Error("Cannot create the Hue/Saturation test directory");
    var log = new File(out.fsName + "/" + mode + "-" + new Date().getTime() + ".txt");
    var compName = "AEX E Hue Saturation Fixture";
    var effectName = "ADBE HUE SATURATION";
    var propertyName = effectName + "-0003";
    var ranges = ["reds", "yellows", "greens", "cyans", "blues", "magentas"];
    var defaultWindows = [[315,345,15,45], [15,45,75,105], [75,105,135,165],
                          [135,165,195,225], [195,225,255,285], [255,285,315,345]];
    var staticWindow = [340,355,5,20];
    var project = app.project;
    var comp, layer, effect, prop, duplicate, api;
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
        if (project.activeItem !== comp) comp.openInViewer().setActive();
        var result = appx.storeCurrentCompView(out.fsName + "/" + name + ".png", true);
        require(result.success, result.err);
        return result.path;
    }
    function checkValues(sample, lightness, saturation, hue, window) {
        equal(sample.master.lightness, lightness, "Master Lightness");
        equal(sample.ranges.reds.saturation, saturation, "Reds Saturation");
        equal(sample.ranges.reds.hue, hue, "Reds Hue");
        equal(sample.ranges.reds.window.join(","), window.join(","), "Reds window");
    }
    function stored(index, time, lightness, saturation, hue) {
        var value = api.getKey(prop, index);
        equal(value.keyIndex, index, "Key index");
        require(Math.abs(value.time - time) < 0.00001, "Key time " + value.time);
        checkValues(value, lightness, saturation, hue, staticWindow);
        return value;
    }
    function save(suffix) {
        var file = new File(out.fsName + "/hue-" + suffix + "-" + new Date().getTime() + ".aep");
        project.save(file);
        require(file.exists && !project.dirty, "Cannot save fixture");
        return file.name;
    }
    function otherControls() {
        var values = [effect.property(effectName + "-0002").value];
        for (var i = 7; i <= 10; ++i) {
            values.push(effect.property(effectName + (i === 10 ? "-0010" : "-000" + i)).value);
        }
        return values.join(",");
    }

    record("AE " + app.version + " | " + app.isoLanguage + " | " + $.os + " | appx " + appx.version + " | " + mode);
    api = appx.effectManager.hueSaturation;
    require(api && project && project.renderQueue.numItems === 0, "Use the Hue/Saturation test environment");
    if (mode === "static") {
        require(!project.file && project.numItems === 0, "Start in a blank project");
        project.workingSpace = "";
        project.bitsPerChannel = 8;
        comp = project.items.addComp(compName, 192, 96, 1, 4, 24);
        var colors = [[1,0,0],[1,1,0],[0,1,0],[0,1,1],[0,0,1],[1,0,1],[1,106/255,0],[1,0,42/255]];
        for (var i = 0; i < colors.length; i++) {
            var swatch = comp.layers.addSolid(colors[i], "Swatch " + i, 24, 96, 1, 4);
            swatch.property("ADBE Transform Group").property("ADBE Position").setValue([12 + 24 * i, 48]);
        }
        layer = comp.layers.addSolid([1,1,1], "Hue/Saturation adjustment", 192, 96, 1, 4);
        layer.adjustmentLayer = true;
        var parade = layer.property("ADBE Effect Parade");
        parade.addProperty(effectName);
        parade.addProperty(effectName);
        comp.openInViewer().setActive();
        layer.selected = true;
        record("BASELINE " + save("before"));
    } else {
        require(project.file && project.file.parent.fsName === out.fsName, "Open the saved Hue/Saturation fixture");
        for (var item = 1; item <= project.numItems; ++item) {
            if (project.item(item).name === compName) comp = project.item(item);
        }
        require(comp && comp.numLayers === 9 && comp.layer(1).adjustmentLayer, "Unexpected Hue/Saturation fixture");
        layer = comp.layer(1);
    }
    effect = layer.property("ADBE Effect Parade").property(1);
    prop = effect.property(propertyName);
    duplicate = layer.property("ADBE Effect Parade").property(2).property(propertyName);

    if (mode === "static") {
        check("identify default Master and six color windows", function () {
            var sample = api.get(prop);
            checkValues(sample, 0, 0, 0, defaultWindows[0]);
            for (var i = 0; i < ranges.length; ++i)
                equal(sample.ranges[ranges[i]].window.join(","), defaultWindows[i].join(","), ranges[i]);
            dump("duplicate-before", duplicate, 0);
            return snap("before", 0);
        });
        check("round-trip a no-op and write Master Lightness", function () {
            var before = raw(prop, 0);
            api.setValues(prop, "master", {lightness: 0});
            equal(raw(prop, 0), before, "No-op changed ARB");
            require(!project.dirty, "No-op dirtied the project");
            var value = api.setValues(prop, "master", {lightness: -20});
            equal(value.keyCount, 0, "Static write added keys");
            checkValues(value, -20, 0, 0, defaultWindows[0]);
            return snap("static-master", 0);
        });
        check("write Reds Saturation and a wrapped hue window", function () {
            var controls = otherControls();
            api.setValues(prop, "reds", {saturation: -100});
            checkValues(api.get(prop), -20, -100, 0, defaultWindows[0]);
            snap("static-reds", 0);
            api.setValues(prop, "reds", {window: staticWindow});
            checkValues(api.get(prop), -20, -100, 0, staticWindow);
            dump("duplicate-after", duplicate, 0);
            equal(otherControls(), controls, "Channel Control or Colorize changed");
            return snap("static-window", 0);
        });
    } else if (/^static-(undo|redo)$/.test(mode) || /^static-(master|reds)-(undo|redo)$/.test(mode)) {
        check(mode, function () {
            var window = mode === "static-redo" ? staticWindow : defaultWindows[0];
            var saturation = /static-(master|reds-undo)/.test(mode) ? 0 : -100;
            var lightness = mode === "static-master-undo" ? 0 : -20;
            equal(prop.numKeys, 0, "Expected no keys");
            checkValues(api.get(prop), lightness, saturation, 0, window);
            return "Master Lightness " + lightness + " | Reds Saturation " + saturation + " | window " + window.join(",");
        });
    } else if (mode === "keys") {
        check("create and render Master and Reds keys", function () {
            equal(api.addKey(prop, 0, "master", {lightness: 0}).keyIndex, 1, "First key index");
            stored(1, 0, 0, -100, 0);
            snap("first", 0);
            equal(api.addKey(prop, 1, "reds", {saturation: -45}).keyIndex, 2, "Second key index");
            stored(2, 1, 0, -45, 0);
            equal(prop.numKeys, 2, "Expected two keys");
            return snap("second", 1);
        });
    } else if (mode === "create-undo" || mode === "create-redo") {
        check(mode, function () {
            var count = mode === "create-undo" ? 1 : 2;
            equal(prop.numKeys, count, "Key count");
            stored(1, 0, 0, -100, 0);
            if (count === 2) stored(2, 1, 0, -45, 0);
            return "keys=" + count;
        });
    } else if (mode === "modify") {
        check("reject invalid time, range and state without edits", function () {
            var before = raw(prop, 1);
            rejects("KEY_ALREADY_EXISTS", function () { api.addKey(prop, 1, "reds", {hue: -35}); });
            rejects("PRECONDITION_FAILED", function () { api.setValues(prop, "master", {lightness: 1}); });
            rejects("KEY_NOT_FOUND", function () { api.setKeyValues(prop, 3, "master", {lightness: 1}); });
            rejects("INVALID_ARGUMENT", function () { api.setKeyValues(prop, 1, "reds", {saturation: 101}); });
            rejects("INVALID_ARGUMENT", function () { api.setKeyValues(prop, 1, "master", {hue: 1.5}); });
            rejects("INVALID_ARGUMENT", function () { api.setKeyValues(prop, 1, "master", {window: staticWindow}); });
            rejects("INVALID_ARGUMENT", function () { api.setKeyValues(prop, 1, "reds", {window: [0,200,10,30]}); });
            rejects("INVALID_ARGUMENT", function () { api.addKey(prop, comp.duration, "reds", {hue: 1}); });
            layer.locked = true;
            try { rejects("PRECONDITION_FAILED", function () { api.setKeyValues(prop, 1, "reds", {hue: 1}); }); }
            finally { layer.locked = false; }
            equal(raw(prop, 1), before, "Rejected writes changed the ARB");
            return "overlap, animated/static, missing key, invalid field or window, locked layer";
        });
        check("edit Master and Reds at 1s, preserving the neighbor and interpolation", function () {
            var before = raw(prop, 0);
            var incoming = prop.keyInInterpolationType(2);
            var outgoing = prop.keyOutInterpolationType(2);
            api.setKeyValues(prop, 2, "master", {lightness: -25});
            stored(2, 1, -25, -45, 0);
            snap("edited-master", 1);
            api.setKeyValues(prop, 2, "reds", {hue: -60, saturation: 0, lightness: 15});
            equal(prop.numKeys, 2, "Edit changed key count");
            stored(1, 0, 0, -100, 0);
            equal(stored(2, 1, -25, 0, -60).ranges.reds.lightness, 15, "Stored Reds Lightness");
            equal(prop.keyInInterpolationType(2), incoming, "Incoming interpolation changed");
            equal(prop.keyOutInterpolationType(2), outgoing, "Outgoing interpolation changed");
            equal(raw(prop, 0), before, "Neighboring key changed");
            return snap("edited-reds", 1);
        });
    } else if (/^key-(master-)?(undo|redo)$/.test(mode)) {
        check(mode, function () {
            stored(1, 0, 0, -100, 0);
            var sample = stored(2, 1, mode === "key-master-undo" ? 0 : -25,
                mode === "key-redo" ? 0 : -45, mode === "key-redo" ? -60 : 0);
            return "Master Lightness " + sample.master.lightness + " | Reds Hue " + sample.ranges.reds.hue;
        });
    } else if (mode === "save") {
        check("save the animated fixture", function () {
            stored(1, 0, 0, -100, 0);
            stored(2, 1, -25, 0, -60);
            return save("edited");
        });
    } else if (mode === "reopened") {
        check("reopened keys and renders", function () {
            require(!project.dirty && prop.numKeys === 2, "Unexpected reopened project");
            stored(1, 0, 0, -100, 0);
            stored(2, 1, -25, 0, -60);
            snap("reopened-first", 0);
            var image = snap("reopened-edited", 1);
            dump("reopened-duplicate", duplicate, 0);
            require(!project.dirty, "Reading keys dirtied the reopened project");
            return image;
        });
    } else if (mode === "between") {
        check("insert a Blues key without changing either neighbor", function () {
            var time = 13 * comp.frameDuration;
            var before = raw(prop, 0), after = raw(prop, 1);
            var evaluated = api.get(prop, time);
            equal(evaluated.keyIndex, null, "An evaluated sample should have no key index");
            var inserted = api.addKey(prop, time, "blues", {saturation: -100});
            equal(inserted.keyIndex, 2, "Inserted key index");
            equal(inserted.keyCount, 3, "Expected three keys");
            require(Math.abs(inserted.time - time) < 0.00001, "Unexpected time " + inserted.time);
            checkValues(inserted, 0, -100, 0, staticWindow);
            equal(api.getKey(prop, 2).ranges.blues.saturation, -100, "Stored Blues Saturation");
            equal(raw(prop, 0), before, "First key changed");
            equal(raw(prop, 1), after, "Last key changed");
            return snap("between", time);
        });
    } else if (mode === "matrix") {
        var baseline = raw(prop, 0);
        for (var i = 0; i < ranges.length; ++i) {
            check("edit and render " + ranges[i], function () {
                equal(api.setValues(prop, ranges[i], {saturation: -100, lightness: -20}).ranges[ranges[i]].lightness,
                    -20, "Range Lightness");
                var image = snap("range-" + ranges[i], 0);
                api.setValues(prop, ranges[i], {saturation: 0, lightness: 0});
                equal(raw(prop, 0), baseline, "Range did not restore defaults");
                return image;
            });
        }
    } else if (mode === "colorize") {
        check("preserve active Colorize and its separate controls", function () {
            var colorize = effect.property(effectName + "-0007");
            var hue = effect.property(effectName + "-0008");
            var saturation = effect.property(effectName + "-0009");
            var lightness = effect.property(effectName + "-0010");
            var defaults = [colorize.value, hue.value, saturation.value, lightness.value];
            colorize.setValue(1);
            hue.setValue(140);
            saturation.setValue(60);
            lightness.setValue(-10);
            try {
                var configured = otherControls();
                snap("colorize-before", 0);
                api.setValues(prop, "master", {hue: 75, saturation: -50});
                equal(otherControls(), configured, "Writing Master changed Colorize or Channel Control");
                snap("colorize-after", 0);
                api.setValues(prop, "master", {hue: 0, saturation: 0});
                return configured;
            } finally {
                hue.setValue(defaults[1]);
                saturation.setValue(defaults[2]);
                lightness.setValue(defaults[3]);
                colorize.setValue(defaults[0]);
            }
        });
    } else if (mode === "static-save") {
        check("save a fixture with edited static Master and Reds", function () {
            equal(prop.numKeys, 0, "Expected a static fixture");
            api.setValues(prop, "master", {lightness: -20});
            api.setValues(prop, "reds", {saturation: -100, window: staticWindow});
            return save("static");
        });
    } else if (mode === "static-reopened") {
        check("reopened static Master, Reds and render", function () {
            require(!project.dirty && prop.numKeys === 0, "Unexpected reopened static project");
            checkValues(api.get(prop), -20, -100, 0, staticWindow);
            var image = snap("reopened-static", 0);
            require(!project.dirty, "Reading static values dirtied the reopened project");
            return image;
        });
    }
    record("SUMMARY " + passed + " passed; " + failed + " failed");
})(typeof aexPhaseEHueMode === "string" ? aexPhaseEHueMode : "static");
