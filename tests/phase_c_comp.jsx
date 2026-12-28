/* Run in a disposable blank project. Set aexPhaseCMode to select a staged UI check. */
(function (mode) {
    var out = new Folder(new File($.fileName).parent.parent.fsName + "/out/phase-c");
    if (!out.exists && !out.create()) { throw new Error("Cannot create Phase C output folder"); }
    var log = new File(out.fsName + "/" + mode + "-" + new Date().getTime() + ".txt");
    var project = app.project;
    var passes = 0;
    var failures = 0;
    var recentName = "AEX C Source Comp";
    var targetName = "AEX C Timeline";
    var folderName = "AEX C Project Focus";

    function record(line) {
        log.encoding = "UTF-8";
        if (!log.open("a")) { throw new Error("Cannot open " + log.fsName); }
        try { log.writeln(line); } finally { log.close(); }
    }
    function require(condition, message) {
        if (!condition) { throw new Error(message); }
    }
    function check(name, action) {
        try {
            var detail = action();
            passes++;
            record("PASS " + name + " | " + detail);
        } catch (error) {
            failures++;
            record("FAIL " + name + " | " + (error.code || "-") + " | " + error.toString());
        }
    }
    function rejects(code, action) {
        try { action(); } catch (error) {
            require(error.code === code, "Expected " + code + ", got " + error.code + ": " + error.toString());
            return;
        }
        throw new Error("Expected " + code);
    }
    function addComp(name) { return project.items.addComp(name, 320, 180, 1, 4, 24); }
    function open(comp) {
        var viewer = comp.openInViewer();
        require(viewer, "Could not open a comp viewer");
        viewer.setActive();
    }
    function named(name) {
        for (var i = 1; i <= project.numItems; i++) {
            var item = project.item(i);
            if (item.name === name) { return item; }
        }
        throw new Error("Missing Phase C fixture " + name);
    }
    function identity(item) {
        return item ? item.name + " #" + item.id : "(none)";
    }
    function displayLayer(comp) { return comp.layer(1); }
    function setDisplay(comp, value) {
        require(api.setShowLayerNames(comp, value) === value, "Unexpected layer-name setter result");
        require(api.setShowBlendModes(comp, value) === value, "Unexpected blend-mode setter result");
        return readDisplay(comp, value, value);
    }
    function readDisplay(comp, layerNames, modes) {
        var shownNames = api.getShowLayerNames(comp);
        var shownModes = api.getShowBlendModes(comp);
        require(shownNames === layerNames && shownModes === modes, "Unexpected display flags: " + shownNames + ", " + shownModes);
        return "layerNames=" + shownNames + " blendModes=" + shownModes;
    }

    record("AE " + app.version + " | " + app.isoLanguage + " | " + $.os + " | engine " + $.engineName + " | " + mode);
    require(typeof appx === "object" && /^0\.[4-9]\.\d+$/.test(appx.version) && appx.comp, "Expected installed appx with the composition API");
    require(project && !project.file && project.renderQueue.numItems === 0, "Use an unsaved disposable project");
    var api = appx.comp;
    if (mode === "api" || mode === "prepare") {
        require(project.numItems === 0, "Start Phase C in a blank project");
    }
    if (mode === "api") {
        try {
            check("no recent composition", function () {
                require(api.getMostRecentlyUsed() === null, "Expected null in a fresh project");
                return "null";
            });
            var first = addComp("AEX C Duplicate");
            var second = addComp("AEX C Duplicate");
            var folder = project.items.addFolder(folderName);
            second.parentFolder = folder;
            check("MRU tracks both comp IDs with duplicate names", function () {
                open(first);
                var observedFirst = api.getMostRecentlyUsed();
                require(observedFirst instanceof CompItem && observedFirst.id === first.id, identity(observedFirst));
                open(second);
                var observedSecond = api.getMostRecentlyUsed();
                require(observedSecond instanceof CompItem && observedSecond.id === second.id, identity(observedSecond));
                return identity(observedFirst) + " -> " + identity(observedSecond);
            });
            check("explicit target and independent flags", function () {
                var layer = first.layers.add(second);
                layer.name = "AEX C Inspection Label";
                layer.blendingMode = BlendingMode.MULTIPLY;
                var firstOn = setDisplay(first, true);
                var secondOff = setDisplay(second, false);
                var firstStillOn = readDisplay(first, true, true);
                require(layer.name === "AEX C Inspection Label" && layer.source.id === second.id &&
                    layer.blendingMode === BlendingMode.MULTIPLY, "Display settings changed layer data");
                return "#" + first.id + ": " + firstOn + " | #" + second.id + ": " + secondOff +
                    " | first still " + firstStillOn + " | Multiply and names preserved";
            });
            check("invalid arguments", function () {
                rejects("INVALID_ARGUMENT", function () { api.getMostRecentlyUsed(1); });
                rejects("INVALID_ARGUMENT", function () { api.getShowLayerNames(folder); });
                rejects("INVALID_ARGUMENT", function () { api.getShowBlendModes(first.id); });
                rejects("INVALID_ARGUMENT", function () { api.setShowBlendModes(first, "false"); });
                rejects("INVALID_ARGUMENT", function () { api.setShowLayerNames(first); });
                return "arity, CompItem and boolean enforced";
            });
            check("removed comp rejected and MRU does not return removed object", function () {
                second.remove();
                rejects("COMP_NOT_FOUND", function () { api.getShowBlendModes(second); });
                var recent = api.getMostRecentlyUsed();
                require(recent === null || (isValid(recent) && recent.id === first.id), "Unexpected recent comp after removal");
                return identity(recent);
            });
            check("repeat live reads", function () {
                for (var i = 0; i < 100; i++) {
                    require(api.getShowLayerNames(first) && api.getMostRecentlyUsed().id === first.id,
                        "Repeated call failed at " + i);
                }
                return "100 timeline reads and 100 MRU lookups";
            });
        } finally {
            while (project.numItems > 0) { project.item(project.numItems).remove(); }
        }
    } else if (mode === "prepare") {
        check("prepare unopened target and separate MRU", function () {
            var recent = addComp(recentName);
            var target = addComp(targetName);
            var projectFolder = project.items.addFolder(folderName);
            target.parentFolder = projectFolder;
            var layer = target.layers.add(recent);
            layer.name = "AEX C Inspection Label";
            layer.blendingMode = BlendingMode.MULTIPLY;
            open(recent);
            require(api.getMostRecentlyUsed().id === recent.id, "Expected the open source comp");
            return "open=" + identity(recent) + " | unopened=" + identity(target) + " | folder=" + identity(projectFolder);
        });
    } else if (mode === "project-focus") {
        check("recent comp with the Project panel focused", function () {
            var active = project.activeItem;
            var recent = api.getMostRecentlyUsed();
            require(active instanceof FolderItem && active.name === folderName, "Focus and select the fixture folder: " + identity(active));
            require(recent instanceof CompItem && recent.name === recentName, "Unexpected MRU: " + identity(recent));
            return "active=" + identity(active) + " | recent=" + identity(recent);
        });
    } else {
        var target = named(targetName);
        var layer = displayLayer(target);
        if (mode === "open-names") {
            check("read layer-name flag of unopened target", function () {
                return "target=" + identity(target) + " | layerNames=" + api.getShowLayerNames(target);
            });
        } else if (mode === "open-modes") {
            check("read blend-mode flag of unopened target", function () {
                return "target=" + identity(target) + " | blendModes=" + api.getShowBlendModes(target);
            });
        } else if (mode === "show") {
            check("set both columns visible", function () { return setDisplay(target, true); });
        } else if (mode === "hide") {
            check("set source names and hide blend modes", function () { return setDisplay(target, false); });
        } else if (mode === "undo-prepare") {
            check("tag a content change before changing display settings", function () {
                require(layer.transform.opacity.value === 100, "Unexpected initial opacity");
                app.beginUndoGroup("AEX C Opacity Marker");
                try { layer.transform.opacity.setValue(63); } finally { app.endUndoGroup(); }
                return setDisplay(target, true) + " | opacity=63";
            });
        } else if (mode === "undo-verify" || mode === "redo-verify") {
            check(mode, function () {
                var expected = mode === "undo-verify" ? 100 : 63;
                require(layer.transform.opacity.value === expected, "Undo/redo did not reach the opacity marker");
                return readDisplay(target, true, true) + " | opacity=" + expected;
            });
        } else {
            throw new Error("Unknown Phase C mode: " + mode);
        }
    }
    record("SUMMARY " + passes + " passed; " + failures + " failed");
})(typeof aexPhaseCMode === "string" ? aexPhaseCMode : "api");
