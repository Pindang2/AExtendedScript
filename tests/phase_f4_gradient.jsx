/* Run in a blank AE project with the F4 diagnostic build. */
(function () {
    var project = app.project;
    if (!project || project.file || project.numItems !== 0) { throw Error("Use a blank unsaved project"); }
    var pm = appx.propertyManager;
    if (!pm || typeof pm.probeGradient !== "function") { throw Error("Expected the F4 diagnostic build"); }
    var root = new File($.fileName).parent.parent;
    var out = new Folder(root.fsName + "/out/phase-f4");
    if (!out.exists && !out.create()) { throw Error("Cannot create fixture directory"); }
    var mode = [
        {id: "fill", paint: "ADBE Vector Graphic - G-Fill"},
        {id: "stroke", paint: "ADBE Vector Graphic - G-Stroke"},
        {id: "overlay", style: "gradientFill"},
        {id: "inner", style: "innerGlow"},
        {id: "outer", style: "outerGlow"}
    ];
    var log = new File(out.fsName + "/gradient-host.txt");

    function note(message, mode) {
        log.encoding = "UTF-8";
        if (!log.open(mode || "a")) { throw Error("Cannot write F4 report"); }
        try { log.writeln(message); } finally { log.close(); }
    }
    function spec(id) {
        for (var i = 0; i < mode.length; i++) { if (mode[i].id === id) { return mode[i]; } }
        throw Error("Unknown fixture " + id);
    }
    function compFor(specification) {
        var current = fixtureProject();
        for (var i = 1; i <= current.numItems; i++) {
            var item = current.item(i);
            if (item.name === "F4 " + specification.id && item instanceof CompItem) { return item; }
        }
        throw Error("Open an F4 fixture project");
    }
    function fixtureProject() {
        var current = app.project;
        if (!current || (current.file ? current.file.parent.fsName !== out.fsName : current !== project)) {
            throw Error("Use the isolated F4 fixture project");
        }
        return current;
    }
    function vectorGroup(layer) {
        return layer.property("ADBE Root Vectors Group").property(1).property("ADBE Vectors Group");
    }
    function gradient(s, duplicate) {
        var layer = compFor(s).layer(1);
        if (s.paint) { return vectorGroup(layer).property(duplicate ? 3 : 2).property("ADBE Vector Grad Colors"); }
        var style = layer.property("ADBE Layer Styles").property(s.style + "/enabled");
        if (!style) { throw Error("Missing style " + s.style); }
        return style.property(s.style + "/gradient");
    }
    function select(id, time) {
        var s = spec(id);
        var comp = compFor(s);
        comp.openInViewer().setActive();
        if (typeof time === "number" && comp.time !== time) { comp.time = time; }
        var layer = comp.layer(1);
        var previous = comp.selectedProperties;
        for (var i = 0; i < previous.length; i++) { previous[i].selected = false; }
        layer.selected = true;
        gradient(s).selected = true;
    }
    function read(s, phase, duplicate, time) {
        try {
            var property = gradient(s, duplicate);
            var diagnostic = typeof time === "number" ? pm.probeGradient(property, time) : pm.probeGradient(property);
            var exposed;
            try { exposed = typeof property.valueAtTime(0, true); }
            catch (error) { exposed = "error"; }
            var domain = diagnostic.domain;
            var keys = [];
            for (var i = 1; i <= Math.min(property.numKeys, 32); i++) {
                var key;
                try { key = typeof property.keyValue(i); }
                catch (error) { key = "error"; }
                keys.push(property.keyTime(i) + ":" + key);
            }
            var style = property.parentProperty;
            var colorChoice = s.style ? style.property(s.style + "/AEColorChoice") : null;
            note([phase, s.id + (duplicate ? "-duplicate" : ""), domain, diagnostic.propertyValueType,
                "enabled=" + style.enabled, "colorChoice=" + (colorChoice ? colorChoice.value : "-"),
                "jsxCanVary=" + property.canVaryOverTime, "jsxKeys=" + property.numKeys,
                "jsxValue=" + exposed, "jsxKeyEvidence=" + keys.join(","),
                diagnostic.toSource()].join(" | "));
        } catch (error) {
            note([phase, s.id, "ERROR", error.code || "-", error.message, "line " + error.line].join(" | "));
        }
    }
    function snapshot(label) {
        if (!/^[a-z][a-z0-9-]{0,31}$/.test(label)) { throw Error("Invalid F4 snapshot label"); }
        var current = fixtureProject();
        for (var i = 0; i < mode.length; i++) {
            compFor(mode[i]);
            read(mode[i], label, false, 0);
            if (mode[i].paint) { read(mode[i], label, true, 0); }
        }
        current.save(new File(out.fsName + "/" + label + ".aep"));
    }
    function create(specification) {
        var comp = project.items.addComp("F4 " + specification.id, 240, 160, 1, 3, 24);
        var layer = comp.layers.addShape();
        layer.name = "F4 " + specification.id;
        var paint = layer.property("ADBE Root Vectors Group").addProperty("ADBE Vector Group");
        paint.name = "Nested gradient";
        var group = vectorGroup(layer);
        group.addProperty("ADBE Vector Shape - Rect");
        if (specification.paint) {
            group.addProperty(specification.paint);
            group.addProperty(specification.paint).enabled = false;
            var fade = group.property(2);
            fade.property("ADBE Vector Grad Start Pt").setValue([-65, 0]);
            fade.property("ADBE Vector Grad End Pt").setValue([65, 0]);
            if (specification.id === "stroke") {
                fade.property("ADBE Vector Stroke Width").setValue(24);
                fade.property("ADBE Vector Grad Type").setValue(2);
            }
        } else {
            group.addProperty("ADBE Vector Graphic - Fill");
            group.property(2).property("ADBE Vector Fill Color").setValue([0.3, 0.3, 0.3, 1]);
            comp.openInViewer().setActive();
            layer.selected = true;
        }
        group.property(1).property("ADBE Vector Rect Size").setValue([150, 102]);
    }

    note([app.version, app.isoLanguage, $.engineName, $.os, appx.version].join(" | "), "w");
    project.workingSpace = "";
    project.bitsPerChannel = 8;
    for (var i = 0; i < mode.length; i++) {
        try { create(mode[i]); } catch (error) {
            note("setup " + mode[i].id + " | ERROR " + error.message + " | line " + error.line);
        }
    }
    $.global.aexF4 = {
        select: select,
        snapshot: snapshot,
        configureStyleGradients: function () {
            for (var i = 2; i < mode.length; i++) {
                var s = mode[i];
                var style = gradient(s).parentProperty;
                if (!style.enabled) { throw Error("Add " + s.style + " from the Layer Styles menu"); }
                var choice = style.property(s.style + "/AEColorChoice");
                if (choice) {
                    choice.setValue(2);
                    style.property(s.style + "/blur").setValue(22);
                }
            }
        },
        capture: function (id, label, time) {
            if (!/^[a-z][a-z0-9-]{0,31}$/.test(label)) { throw Error("Invalid render label"); }
            var comp = compFor(spec(id));
            comp.openInViewer().setActive();
            comp.time = time;
            var result = appx.storeCurrentCompView(out.fsName + "/" + id + "-" + label + ".png", true);
            if (!result.success) { throw Error(result.err); }
        },
        probe: function (id, label, time) { read(spec(id), label, false, time); }
    };
    snapshot("default");
    select("fill", 0);
}());
