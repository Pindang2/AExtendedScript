/* Run only in a disposable project. Set aexPhaseECurvesMode for later checks. */
(function (mode) {
    var root = new File($.fileName).parent.parent;
    var out = new Folder(root.fsName + "/out/phase-e-curves");
    if (!out.exists && !out.create()) { throw new Error("Cannot create the Curves test directory"); }
    var log = new File(out.fsName + "/" + mode + "-" + new Date().getTime() + ".txt");
    var compName = "AEX E Curves Write Fixture";
    var layerName = "AEX E Gray Solid";
    var curvesName = "ADBE CurvesCustom";
    var propertyName = "ADBE CurvesCustom-0001";
    var identity = [[0, 0], [255, 255]];
    var staticPoints = [[0, 0], [128, 64], [255, 255]];
    var firstPoints = [[0, 0], [128, 48], [255, 255]];
    var secondPoints = [[0, 0], [128, 176], [255, 255]];
    var editedPoints = [[0, 0], [128, 224], [255, 255]];
    var project = app.project;
    var pass = 0;
    var fail = 0;
    var comp, layer, parade, api, prop, duplicate;

    function write(file, value, mode) {
        file.encoding = "UTF-8";
        if (!file.open(mode)) { throw new Error("Cannot open " + file.fsName); }
        try { file.write(value); } finally { file.close(); }
    }
    function record(line) { write(log, line + "\n", "a"); }
    function require(condition, message) { if (!condition) { throw new Error(message); } }
    function check(name, action) {
        try {
            record("PASS " + name + " | " + action());
            pass++;
        } catch (error) {
            record("FAIL " + name + " | " + (error.code || "-") + " | " + error.toString());
            fail++;
        }
    }
    function findComp() {
        for (var i = 1; i <= project.numItems; i++) {
            var item = project.item(i);
            if (item instanceof CompItem && item.name === compName) { return item; }
        }
        throw new Error("Missing disposable Curves test composition");
    }
    function same(actual, expected, reason) {
        require(actual.join(";") === expected.join(";"), reason + " | " + actual.join(";"));
    }
    function savedKey(index, time, points) {
        var key = api.getKey(prop, index);
        require(key.keyIndex === index && Math.abs(key.time - time) < 0.00001, "Unexpected stored key metadata");
        same(key.channels.rgb, points, "Unexpected stored RGB points");
        return key;
    }
    function rejects(code, action) {
        try { action(); } catch (error) {
            require(error.code === code, "Expected " + code + " but got " + error.code + " | " + error.toString());
            return;
        }
        throw new Error("Expected refusal " + code);
    }
    function capture(name, time) {
        if (comp.time !== time) { comp.time = time; }
        if (project.activeItem !== comp) { comp.openInViewer().setActive(); }
        var result = appx.storeCurrentCompView(out.fsName + "/" + name + ".png", true);
        require(result.success, "Could not capture Curves render: " + result.err);
        return result.path;
    }
    function dump(name, target, time) {
        var raw = appx.effectManager.inspect(target, time);
        write(new File(out.fsName + "/" + name + ".b64"), raw.base64, "w");
        return raw.base64;
    }
    function dumpKey(name, time) {
        dump(name, prop, time);
        return capture(name, time);
    }

    record("AE " + app.version + " | " + app.isoLanguage + " | " + $.os + " | " + $.engineName + " | " + mode);
    require(typeof appx === "object" && /^0\.[6-9]\.\d+$/.test(appx.version) && appx.effectManager.curves, "Expected appx with the Curves API");
    api = appx.effectManager.curves;
    require(project && project.renderQueue.numItems === 0, "Use a disposable project with no queue items");
    if (mode === "static") {
        require(!project.file && project.numItems === 0, "Create Curves fixture in a blank project");
        project.workingSpace = "";
        comp = project.items.addComp(compName, 160, 96, 1, 4, 24);
        var gray = 128 / 255;
        layer = comp.layers.addSolid([gray, gray, gray], layerName, 160, 96, 1, 4);
        parade = layer.property("ADBE Effect Parade");
        parade.addProperty(curvesName);
        parade.addProperty(curvesName);
        comp.openInViewer().setActive();
        layer.selected = true;
        project.save(new File(out.fsName + "/curves-before-" + new Date().getTime() + ".aep"));
    } else {
        comp = findComp();
        require(project.file && project.file.parent.fsName === out.fsName && comp.numLayers === 1,
            "Use the saved disposable phase-e-curves fixture");
        layer = comp.layer(1);
        require(layer.name === layerName, "Unexpected fixture layer");
        parade = layer.property("ADBE Effect Parade");
    }
    prop = parade.property(1).property(propertyName);
    duplicate = parade.property(2).property(propertyName);

    if (mode === "static" || mode === "static-reapply") {
        if (mode === "static") { check("read original and render", function () {
            var original = api.get(prop);
            require(original.keyIndex === null && original.keyCount === 0, "Fixture is not static");
            same(original.channels.rgb, identity, "Expected original RGB");
            dump("static-before", prop, 0);
            dump("duplicate-before", duplicate, 0);
            return capture("static-before", 0);
        }); }
        check("write static Curves and re-read", function () {
            var result = api.setPoints(prop, "rgb", staticPoints);
            require(result.keyCount === 0 && result.keyIndex === null && prop.numKeys === 0, "Static write changed key count");
            same(result.channels.rgb, staticPoints, "Incorrect return points");
            same(api.get(prop).channels.rgb, staticPoints, "Static values did not persist");
            same(api.get(duplicate).channels.rgb, identity, "Duplicate effect changed");
            dump("static-after", prop, 0);
            dump("duplicate-after", duplicate, 0);
            return capture("static-after", 0);
        });
    } else if (mode === "static-undo" || mode === "static-redo") {
        check(mode, function () {
            var expected = mode === "static-undo" ? identity : staticPoints;
            same(api.get(prop).channels.rgb, expected, "Static Undo/Redo points");
            require(prop.numKeys === 0, "Static Undo/Redo changed key count");
            return "RGB=" + expected.join(";");
        });
    } else if (mode === "keys") {
        check("add first key to static value", function () {
            var first = api.addKey(prop, 0, "rgb", firstPoints);
            require(first.keyIndex === 1 && first.keyCount === 1 && prop.numKeys === 1, "First key metadata incorrect");
            savedKey(1, 0, firstPoints);
            return dumpKey("key-first", 0);
        });
        check("add another key at one second", function () {
            var second = api.addKey(prop, 1, "rgb", secondPoints);
            require(second.keyIndex === 2 && second.keyCount === 2 && prop.numKeys === 2, "Second key metadata incorrect");
            savedKey(1, 0, firstPoints);
            savedKey(2, 1, secondPoints);
            return dumpKey("key-second", 1);
        });
    } else if (mode === "modify") {
        check("reject overlaps and invalid edits", function () {
            var before = appx.effectManager.inspect(prop, 1).base64;
            rejects("KEY_ALREADY_EXISTS", function () { api.addKey(prop, 1, "rgb", identity); });
            rejects("PRECONDITION_FAILED", function () { api.setPoints(prop, "rgb", identity); });
            rejects("KEY_NOT_FOUND", function () { api.setKeyPoints(prop, 3, "rgb", identity); });
            rejects("INVALID_ARGUMENT", function () { api.setKeyPoints(prop, 1, "rgb", [[0, 0], [0, 200]]); });
            rejects("INVALID_ARGUMENT", function () { api.addKey(prop, comp.duration, "rgb", identity); });
            layer.locked = true;
            try { rejects("PRECONDITION_FAILED", function () { api.setKeyPoints(prop, 1, "rgb", identity); }); }
            finally { layer.locked = false; }
            require(prop.numKeys === 2 && appx.effectManager.inspect(prop, 1).base64 === before, "Rejected write corrupted the keys");
            return "collision, static-to-animated, range, X ordering and lock checks";
        });
        check("edit a stored key without changing its neighbor", function () {
            var before = appx.effectManager.inspect(prop, 0).base64;
            var incoming = prop.keyInInterpolationType(2);
            var outgoing = prop.keyOutInterpolationType(2);
            var result = api.setKeyPoints(prop, 2, "rgb", editedPoints);
            require(result.keyIndex === 2 && result.keyCount === 2 && prop.numKeys === 2, "Edit changed key indices");
            savedKey(1, 0, firstPoints);
            savedKey(2, 1, editedPoints);
            require(prop.keyInInterpolationType(2) === incoming && prop.keyOutInterpolationType(2) === outgoing,
                "Edit changed key interpolation");
            require(appx.effectManager.inspect(prop, 0).base64 === before, "Neighbor key bytes changed");
            return dumpKey("key-edited", 1);
        });
    } else if (mode === "key-undo" || mode === "key-redo") {
        check(mode, function () {
            savedKey(1, 0, firstPoints);
            savedKey(2, 1, mode === "key-undo" ? secondPoints : editedPoints);
            require(prop.numKeys === 2, "Key Undo/Redo changed key count");
            return "keyCount=" + prop.numKeys;
        });
    } else if (mode === "create-undo" || mode === "create-redo") {
        check(mode, function () {
            var count = mode === "create-undo" ? 1 : 2;
            require(prop.numKeys === count, "Create Undo/Redo key count differs");
            savedKey(1, 0, firstPoints);
            if (count === 2) savedKey(2, 1, secondPoints);
            return "keyCount=" + count;
        });
    } else if (mode === "save") {
        check("stable writes and save edited project", function () {
            for (var i = 0; i < 30; i++) {
                var points = i % 2 ? identity : staticPoints;
                var result = api.setPoints(duplicate, "red", points);
                same(result.channels.red, points, "Stress test points");
            }
            dump("duplicate-stress", duplicate, 0);
            savedKey(1, 0, firstPoints);
            savedKey(2, 1, editedPoints);
            var file = new File(out.fsName + "/curves-edited-" + new Date().getTime() + ".aep");
            project.save(file);
            require(file.exists && project.dirty === false, "Fixture save failed");
            return file.name + " | 30 independent writes";
        });
    } else if (mode === "reopened") {
        check("reopen edited Curves keys and render", function () {
            require(project.dirty === false && prop.numKeys === 2, "Saved project state differs");
            savedKey(1, 0, firstPoints);
            savedKey(2, 1, editedPoints);
            dumpKey("reopen-first", 0);
            var image = dumpKey("reopen-edited", 1);
            same(api.get(duplicate).channels.red, identity, "Neighbor effect was changed on save");
            require(project.dirty === false, "Read changed reopened project");
            return image;
        });
    } else if (mode === "inbetween") {
        check("insert at a fractional frame time between existing keys", function () {
            var time = 13 * comp.frameDuration;
            var evaluated = appx.effectManager.inspect(prop, time);
            record("EVALUATED between stored keys | " + evaluated.byteLength + " bytes | " + evaluated.prefixHex);
            var left = appx.effectManager.inspect(prop, 0).base64;
            var right = appx.effectManager.inspect(prop, 1).base64;
            var middle = api.addKey(prop, time, "red", staticPoints);
            require(middle.keyIndex === 2 && middle.keyCount === 3 && prop.numKeys === 3 &&
                Math.abs(middle.time - time) < 0.00001, "Unexpected inserted key");
            same(api.getKey(prop, 2).channels.red, staticPoints, "Expected edit in the inserted key");
            same(middle.channels.rgb, firstPoints, "Inserted key did not preserve the preceding key's RGB points");
            require(appx.effectManager.inspect(prop, 0).base64 === left && appx.effectManager.inspect(prop, 1).base64 === right,
                "In-between key changed an existing key");
            rejects("KEY_ALREADY_EXISTS", function () { api.addKey(prop, middle.time, "red", staticPoints); });
            return "three keys; inserted at " + middle.time;
        });
    } else if (mode === "pencil") {
        check("reject Pencil mode", function () {
            var before = appx.effectManager.inspect(duplicate);
            require(before.layout === null, "Set the second Curves to Pencil mode before running");
            rejects("UNSUPPORTED_LAYOUT", function () { api.setPoints(duplicate, "rgb", identity); });
            require(appx.effectManager.inspect(duplicate).base64 === before.base64, "Pencil payload changed");
            return "opaque ARB bytes preserved";
        });
    }
    record("SUMMARY " + pass + " passed; " + fail + " failed");
})(typeof aexPhaseECurvesMode === "string" ? aexPhaseECurvesMode : "static");
