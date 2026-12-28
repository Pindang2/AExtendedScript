/* Run in a blank disposable project. Default mode tests the installed plugin.
   Set aexPhaseBMode to "raw" or "modal" before evaluating this script for host probes. */
(function (mode) {
    var root = new File($.fileName).parent.parent;
    var folder = new Folder(root.fsName + "/out/phase-b");
    if (!folder.exists && !folder.create()) { throw new Error("Cannot create Phase B output folder"); }
    var log = new File(folder.fsName + "/" + mode + "-" + new Date().getTime() + ".txt");
    var project = app.project;
    var api = mode === "installed" && $.global.appx && $.global.appx.appCommand;
    var passed = 0;
    var failed = 0;
    var fixtureCount = 0;
    var initialQueueItems = project ? project.renderQueue.numItems : 0;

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
            var result = action();
            passed++;
            record("PASS " + name + " | " + result);
        } catch (error) {
            failed++;
            record("FAIL " + name + " | " + error.toString());
        }
    }
    function near(value, expected) { return Math.abs(value - expected) < 0.001; }
    function reject(code, action) {
        try { action(); } catch (error) {
            require(error.code === code, "Expected " + code + " but got " + error.code);
            return error.code;
        }
        throw new Error("Expected " + code);
    }
    function compFixture(name) {
        var comp = project.items.addComp(name, 320, 180, 1, 4, 24);
        var viewer = comp.openInViewer();
        require(viewer, "Cannot open fixture viewer");
        viewer.setActive();
        return comp;
    }
    function solid(comp) {
        var layer = comp.layers.addSolid([1, 0, 0], "Test solid", 80, 60, 1, 4);
        layer.selected = true;
        return layer;
    }
    function footage(comp) {
        var source = project.items.addComp("Nested source", 320, 180, 1, 4, 24);
        var layer = comp.layers.add(source);
        layer.selected = true;
        return layer;
    }
    function keys(comp) {
        var layer = solid(comp);
        var prop = layer.transform.opacity;
        prop.setValueAtTime(1, 25);
        prop.setValueAtTime(2, 75);
        for (var i = 1; i <= 2; i++) {
            prop.setInterpolationTypeAtKey(i, KeyframeInterpolationType.LINEAR);
            prop.setSelectedAtKey(i, true);
        }
        return prop;
    }
    function cleanup() {
        while (project.renderQueue.numItems > initialQueueItems) {
            project.renderQueue.item(project.renderQueue.numItems).remove();
        }
        while (project.numItems > 0) { project.item(project.numItems).remove(); }
    }
    function command(alias, name, id, prepare, observe) {
        fixtureCount++;
        check(alias, function () {
            try {
                var comp = compFixture(alias);
                var fixture = prepare ? prepare(comp) : null;
                require(app.findMenuCommandId(name) === id, "Menu ID mismatch for " + name);
                var detail;
                if (api) {
                    var matches = api.search(name);
                    var entry = null;
                    for (var i = 0; i < matches.length; i++) {
                        if (matches[i].alias === alias) { entry = matches[i]; break; }
                    }
                    require(entry && entry.id === id && entry.available, "Search missing or blocked " + alias);
                    detail = api.run(alias);
                    require(detail.status === "dispatched" && detail.alias === alias &&
                        detail.id === id && detail.backend === "app.executeCommand", "Unexpected dispatch result");
                } else {
                    detail = app.executeCommand(id);
                    require(detail === undefined, "Unexpected host return: " + detail);
                }
                record("DISPATCH " + alias + " | " + id + " | " + (api ? detail.status : "undefined"));
                return observe(comp, fixture);
            } finally {
                cleanup();
            }
        });
    }
    function fit(width, height) {
        return function (comp, layer) {
            var scale = layer.transform.scale.value;
            require(near(scale[0], width) && near(scale[1], height), "Unexpected scale: " + scale.join(","));
            return "scale=" + scale.join(",");
        };
    }
    function ease(influenceIn, influenceOut) {
        return function (comp, prop) {
            var easeIn = prop.keyInTemporalEase(2)[0].influence;
            var easeOut = prop.keyOutTemporalEase(1)[0].influence;
            require((easeIn > 25) === influenceIn && (easeOut > 25) === influenceOut,
                "Unexpected influence: " + easeIn + "," + easeOut);
            return "incoming influence=" + easeIn + ", outgoing influence=" + easeOut;
        };
    }

    record("AE " + app.version + " | UI " + app.isoLanguage + " | " + $.os + " | " + mode);
    require(project && !project.file && project.numItems === 0 && initialQueueItems === 0,
        "Open a blank, unsaved project before Phase B verification");
    require(app.version === "26.5x89" && app.isoLanguage === "en_US" && /^Windows\/64\b/.test($.os),
        "Run Phase B verification on the baseline host");

    if (mode === "modal") {
        var modalComp = compFixture("AExtendedScript modal probe");
        try {
            require(app.findMenuCommandId("Composition Settings...") === 2007, "Unexpected modal command ID");
            record("MODAL before | duration=" + modalComp.duration + " | width=" + modalComp.width);
            var modalResult = app.executeCommand(2007);
            record("MODAL returned | " + modalResult + " | duration=" + modalComp.duration + " | width=" + modalComp.width);
        } finally { cleanup(); }
        return;
    }
    if (mode === "installed") {
        require(api && /^0\.[3-9]\.\d+$/.test(appx.version), "Expected appx.appCommand registered by installed .aex");
        record("PLUGIN automatically registered | " + appx.version + " | " + $.engineName);
    }

    check("disabled without a composition", function () {
        var raw = app.executeCommand(2158);
        require(raw === undefined && project.numItems === 0, "Unexpected outcome for disabled Split Layer");
        if (api) {
            var split = api.search("split layer")[0];
            require(split && !split.available && split.blockedBy === "PRECONDITION_FAILED", "Split should be unavailable");
            reject("PRECONDITION_FAILED", function () { api.run("layer.split"); });
        }
        record("DISPATCH disabled Split Layer | 2158 | undefined");
        return "no project item or layer created" + (api ? " | wrapper refused dispatch" : "");
    });
    if (api) {
        check("unknown alias", function () { return reject("UNKNOWN_COMMAND", function () { api.run("no.such.command"); }); });
        check("invalid query", function () { return reject("INVALID_ARGUMENT", function () { api.search(null); }); });
        check("locked and unselected layer", function () {
            try {
                var comp = compFixture("AExtendedScript denied cases");
                var layer = solid(comp);
                comp.time = 1.5;
                layer.locked = true;
                reject("PRECONDITION_FAILED", function () { api.run("layer.split"); });
                layer.locked = false;
                layer.selected = false;
                reject("PRECONDITION_FAILED", function () { api.run("layer.split"); });
                require(comp.numLayers === 1, "Refused run changed the layer count");
                return "both conditions rejected; one layer remains";
            } finally { cleanup(); }
        });
    }

    command("comp.addToRenderQueue", "Add to Render Queue", 2161, null, function (comp) {
        require(project.renderQueue.numItems === 1 && project.renderQueue.item(1).comp.id === comp.id, "No queue item for comp");
        return "queued active comp; status=" + project.renderQueue.item(1).status;
    });
    command("comp.trimToWorkArea", "Trim Comp to Work Area", 2360, function (comp) {
        comp.workAreaStart = 1;
        comp.workAreaDuration = 2;
    }, function (comp) {
        require(near(comp.duration, 2), "Unexpected duration: " + comp.duration);
        return "duration=4s -> " + comp.duration + "s";
    });
    command("layer.newNull", "Null Object", 2767, null, function (comp) {
        require(comp.numLayers === 1 && comp.layer(1).nullLayer, "No null layer");
        return "new null layer";
    });
    command("layer.newShape", "Shape Layer", 3736, null, function (comp) {
        require(comp.numLayers === 1 && comp.layer(1) instanceof ShapeLayer, "No shape layer");
        return "new ShapeLayer";
    });
    command("layer.newAdjustment", "Adjustment Layer", 2279, null, function (comp) {
        require(comp.numLayers === 1 && comp.layer(1).adjustmentLayer, "No adjustment layer");
        return "new adjustment layer";
    });
    command("layer.split", "Split Layer", 2158, function (comp) {
        var layer = solid(comp);
        comp.time = 1.5;
        return layer;
    }, function (comp) {
        require(comp.numLayers === 2 && near(comp.layer(1).inPoint, 1.5) && near(comp.layer(2).outPoint, 1.5),
            "Unexpected split: " + comp.numLayers);
        return "two layer segments share boundary at CTI=1.5s";
    });
    command("layer.fitToComp", "Fit to Comp", 2156, solid, fit(400, 300));
    command("layer.fitToCompWidth", "Fit to Comp Width", 2732, solid, fit(400, 400));
    command("layer.fitToCompHeight", "Fit to Comp Height", 2733, solid, fit(300, 300));
    command("layer.centerAnchor", "Center Anchor Point in Layer Content", 10312, function (comp) {
        var layer = solid(comp);
        layer.transform.anchorPoint.setValue([0, 0]);
        return layer;
    }, function (comp, layer) {
        var anchor = layer.transform.anchorPoint.value;
        require(near(anchor[0], 40) && near(anchor[1], 30), "Unexpected anchor point: " + anchor.join(","));
        return "80x60 layer anchor=" + anchor.join(",");
    });
    command("layer.toggleGuide", "Guide Layer", 3081, solid, function (comp, layer) {
        require(layer.guideLayer, "Guide layer switch remains off");
        return "guideLayer=true";
    });
    command("layer.toggleShy", "Shy", 2113, solid, function (comp, layer) {
        require(layer.shy, "Shy switch remains off");
        return "shy=true";
    });
    command("layer.enableTimeRemap", "Enable Time Remapping", 2153, footage, function (comp, layer) {
        require(layer.timeRemapEnabled && layer.property("ADBE Time Remapping").numKeys === 2, "No time remap keys");
        return "timeRemapEnabled=true and two boundary keys";
    });
    command("layer.reverseTime", "Time-Reverse Layer", 2135, footage, function (comp, layer) {
        require(near(layer.stretch, -100), "Unexpected stretch: " + layer.stretch);
        return "stretch=100% -> " + layer.stretch + "%";
    });
    command("layer.freezeFrame", "Freeze Frame", 3695, function (comp) {
        comp.time = 1.5;
        return footage(comp);
    }, function (comp, layer) {
        var remap = layer.property("ADBE Time Remapping");
        require(layer.timeRemapEnabled && near(remap.valueAtTime(1.5, true), 1.5) &&
            near(remap.valueAtTime(2.5, true), 1.5), "Layer does not hold frame at 1.5s");
        return "source time=1.5s at two different comp times";
    });
    command("mask.new", "New Mask", 2367, solid, function (comp, layer) {
        require(layer.property("ADBE Mask Parade").numProperties === 1, "No mask added");
        return "mask count=0 -> 1";
    });
    command("mask.removeAll", "Remove All Masks", 2369, function (comp) {
        var layer = solid(comp);
        layer.property("ADBE Mask Parade").addProperty("ADBE Mask Atom");
        return layer;
    }, function (comp, layer) {
        require(layer.property("ADBE Mask Parade").numProperties === 0, "Mask remains");
        return "mask count=1 -> 0";
    });
    command("text.createShapes", "Create Shapes from Text", 3781, function (comp) {
        var layer = comp.layers.addText("AEX");
        layer.selected = true;
        return layer;
    }, function (comp, layer) {
        require(comp.numLayers === 2 && comp.layer(1) instanceof ShapeLayer &&
            comp.layer(1).property("ADBE Root Vectors Group").numProperties > 0 && !layer.enabled,
            "Expected outlines and hidden original");
        return "new shape layer with glyph outlines; original text hidden";
    });
    command("keyframe.easyEase", "Easy Ease", 2509, keys, ease(true, true));
    command("keyframe.easyEaseIn", "Easy Ease In", 2510, keys, ease(true, false));
    command("keyframe.easyEaseOut", "Easy Ease Out", 2511, keys, ease(false, true));
    command("keyframe.toggleHold", "Toggle Hold Keyframe", 2226, keys, function (comp, prop) {
        require(prop.keyOutInterpolationType(1) === KeyframeInterpolationType.HOLD &&
            near(prop.valueAtTime(1.5, true), 25), "Expected held opacity");
        return "first key switched to HOLD; opacity stays at 25 between keys";
    });
    if (api) {
        check("all catalog entries have a live fixture", function () {
            require(api.search("").length === fixtureCount, "Catalog and fixture counts differ");
            return fixtureCount + " entries";
        });
    }
    record("SUMMARY " + passed + " passed; " + failed + " failed");
})(typeof aexPhaseBMode === "string" ? aexPhaseBMode : "installed");
