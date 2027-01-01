/* ES3 factory used by the embedded AExtendedScript wrapper. */
var aexCreateAppCommand = function (host, os, apiError) {
    var verifiedHost = { build: "26.5x89", language: "en_US", platform: "Windows x64" };
    var backend = "app.executeCommand";
    // Each row is admitted after live ID lookup and an observable fixture result.
    // [alias, AE menu label, ID, prerequisite key, evidence]
    var entries = [
        ["comp.addToRenderQueue", "Add to Render Queue", 2161, "comp", "The active comp appears once in the Render Queue."],
        ["comp.trimToWorkArea", "Trim Comp to Work Area", 2360, "workArea", "A 4 s comp becomes 2 s with a 1-3 s work area."],
        ["layer.newNull", "Null Object", 2767, "comp", "The new layer has nullLayer=true."],
        ["layer.newShape", "Shape Layer", 3736, "comp", "The new layer is a ShapeLayer."],
        ["layer.newAdjustment", "Adjustment Layer", 2279, "comp", "The new layer has adjustmentLayer=true."],
        ["layer.split", "Split Layer", 2158, "split", "Two layer segments share a boundary at the 1.5 s CTI."],
        ["layer.fitToComp", "Fit to Comp", 2156, "fit", "An 80x60 solid in a 320x180 comp scales to 400%, 300%."],
        ["layer.fitToCompWidth", "Fit to Comp Width", 2732, "fit", "An 80x60 solid in a 320x180 comp scales to 400% on both axes."],
        ["layer.fitToCompHeight", "Fit to Comp Height", 2733, "fit", "An 80x60 solid in a 320x180 comp scales to 300% on both axes."],
        ["layer.centerAnchor", "Center Anchor Point in Layer Content", 10312, "fit", "The 80x60 solid's anchor moves from (0,0) to (40,30)."],
        ["layer.toggleGuide", "Guide Layer", 3081, "av", "A solid layer's guideLayer switch becomes true."],
        ["layer.toggleShy", "Shy", 2113, "one", "A solid layer's shy switch becomes true."],
        ["layer.enableTimeRemap", "Enable Time Remapping", 2153, "time", "A nested precomp enables time remap and gains two boundary keys."],
        ["layer.reverseTime", "Time-Reverse Layer", 2135, "time", "A nested precomp's stretch changes from 100% to -100%."],
        ["layer.freezeFrame", "Freeze Frame", 3695, "freeze", "A nested precomp samples the 1.5 s source frame at two different comp times."],
        ["mask.new", "New Mask", 2367, "mask", "A solid layer gains one mask."],
        ["mask.removeAll", "Remove All Masks", 2369, "existingMask", "A solid layer's mask count changes from one to zero."],
        ["text.createShapes", "Create Shapes from Text", 3781, "text", "A new shape layer contains glyph outlines and AE hides the original text layer."],
        ["keyframe.easyEase", "Easy Ease", 2509, "bezier", "Selected opacity keys get 33.33% influence on both sides."],
        ["keyframe.easyEaseIn", "Easy Ease In", 2510, "bezier", "Selected opacity keys get 33.33% incoming influence."],
        ["keyframe.easyEaseOut", "Easy Ease Out", 2511, "bezier", "Selected opacity keys get 33.33% outgoing influence."],
        ["keyframe.toggleHold", "Toggle Hold Keyframe", 2226, "hold", "The first selected opacity key changes to HOLD and keeps its value between keys."]
    ];

    var prerequisites = {
        comp: "Focused Composition viewer and idle Render Queue",
        workArea: "A work area shorter than the composition",
        one: "One selected, unlocked layer",
        av: "One selected, unlocked AV layer with video",
        fit: "One selected, unlocked 2D footage or precomposition layer with video",
        time: "One selected, unlocked layer that can enable time remapping",
        freeze: "One selected, unlocked layer that can enable time remapping and contains the CTI",
        split: "One selected, unlocked layer with the CTI inside the layer span",
        mask: "One selected, unlocked AV layer that accepts masks",
        existingMask: "One selected, unlocked AV layer with at least one mask",
        text: "One selected, unlocked, non-empty text layer",
        bezier: "One selected, unlocked layer with selected keys that support Bezier interpolation",
        hold: "One selected, unlocked layer with selected keys that support Hold interpolation"
    };

    function error(code, message, alias) {
        var result = apiError(code, message);
        if (alias) { result.alias = alias; }
        return result;
    }

    var cc2019 = host && /^16\.\d+(\.\d+)*(x\d+)?$/.test(host.version);

    function environmentIssue() {
        if (!host || host.isRenderEngine || (!cc2019 && host.version !== verifiedHost.build) || !/^Windows\/64\b/.test(os)) {
            return "UNSUPPORTED_BUILD";
        }
        if (host.isoLanguage !== verifiedHost.language) { return "UNSUPPORTED_LANGUAGE"; }
        return null;
    }

    // The catalog was captured on 26.5. Never dispatch a stale command ID on 16.x.
    function commandIssue(entry) {
        if (!cc2019) { return null; }
        try {
            if (host.findMenuCommandId(entry[1]) === entry[2]) { return null; }
        } catch (unavailable) {}
        return "COMMAND_ID_MISMATCH";
    }

    function activeComp() {
        var project = host.project;
        var viewer = host.activeViewer;
        if (!project || project.renderQueue.rendering || !viewer || !viewer.active ||
            viewer.type !== ViewerType.VIEWER_COMPOSITION) { return null; }
        var item = project.activeItem;
        return item instanceof CompItem ? item : null;
    }

    function hasSelectedKeys(layer, interpolation) {
        var properties = layer.selectedProperties;
        var found = false;
        for (var i = 0; i < properties.length; i++) {
            var property = properties[i];
            if (property.propertyType === PropertyType.PROPERTY && property.numKeys > 0 &&
                property.selectedKeys.length > 0) {
                if (!property.isInterpolationTypeValid(interpolation)) { return false; }
                found = true;
            }
        }
        return found;
    }

    function insideLayer(layer, comp) {
        return layer.inPoint < comp.time && comp.time < layer.outPoint;
    }

    function describe(requirement) {
        return requirement === "comp" ? prerequisites.comp : prerequisites.comp + ". " + prerequisites[requirement];
    }

    function allowed(requirement, comp) {
        if (!comp) { return false; }
        if (requirement === "comp") { return true; }
        if (requirement === "workArea") { return comp.workAreaDuration < comp.duration - comp.frameDuration / 2; }
        var selected = comp.selectedLayers;
        if (selected.length !== 1 || selected[0].locked) { return false; }
        var layer = selected[0];
        if (requirement === "one") { return true; }
        if (requirement === "split") { return insideLayer(layer, comp); }
        if (requirement === "text") {
            return layer instanceof TextLayer && layer.property("ADBE Text Properties")
                .property("ADBE Text Document").value.text.length > 0;
        }
        if (requirement === "bezier") {
            return hasSelectedKeys(layer, KeyframeInterpolationType.BEZIER);
        }
        if (requirement === "hold") { return hasSelectedKeys(layer, KeyframeInterpolationType.HOLD); }
        if (!(layer instanceof AVLayer)) { return false; }
        if (requirement === "av") { return layer.hasVideo; }
        if (requirement === "fit") {
            return layer.hasVideo && !layer.threeDLayer && !layer.nullLayer && !layer.adjustmentLayer &&
                (layer.source instanceof FootageItem || layer.source instanceof CompItem);
        }
        if (requirement === "time" || requirement === "freeze") {
            return layer.canSetTimeRemapEnabled && !layer.timeRemapEnabled &&
                (requirement === "time" || insideLayer(layer, comp));
        }
        var masks = layer.property("ADBE Mask Parade");
        return !!masks && (requirement === "mask" ?
            masks.canAddProperty("ADBE Mask Atom") : masks.numProperties > 0);
    }

    function terms(value) {
        return value.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/^\s+|\s+$/g, "");
    }

    function search(query) {
        if (typeof query !== "string") { throw error("INVALID_ARGUMENT", "query must be a string"); }
        var normalized = terms(query);
        if (normalized === "" && /\S/.test(query)) { return []; }
        var words = normalized ? normalized.split(/\s+/) : [];
        var issue = environmentIssue();
        var comp = issue ? null : activeComp();
        var results = [];
        for (var i = 0; i < entries.length; i++) {
            var entry = entries[i];
            var haystack = terms(entry[0] + " " + entry[1]);
            var matches = true;
            for (var j = 0; j < words.length; j++) {
                if (haystack.indexOf(words[j]) < 0) { matches = false; break; }
            }
            if (!matches) { continue; }
            var blockedBy = issue || commandIssue(entry) || (allowed(entry[3], comp) ? null : "PRECONDITION_FAILED");
            results.push({
                alias: entry[0],
                name: entry[1],
                id: entry[2],
                backend: backend,
                build: cc2019 ? host.version : verifiedHost.build,
                language: verifiedHost.language,
                platform: verifiedHost.platform,
                prerequisite: describe(entry[3]),
                evidence: entry[4],
                available: blockedBy === null,
                blockedBy: blockedBy
            });
        }
        return results;
    }

    function run(alias) {
        if (typeof alias !== "string" || !/\S/.test(alias)) {
            throw error("INVALID_ARGUMENT", "alias must be a non-empty string");
        }
        var entry = null;
        for (var i = 0; i < entries.length; i++) {
            if (entries[i][0] === alias) { entry = entries[i]; break; }
        }
        if (!entry) { throw error("UNKNOWN_COMMAND", "Unknown command alias: " + alias, alias); }
        var issue = environmentIssue();
        if (issue) {
            throw error(issue, "Command requires AE CC 2019 or " + verifiedHost.build + " " + verifiedHost.language +
                " on " + verifiedHost.platform, alias);
        }
        if (commandIssue(entry)) {
            throw error("COMMAND_ID_MISMATCH", "Cannot confirm the menu ID for " + entry[1], alias);
        }
        if (!allowed(entry[3], activeComp())) {
            throw error("PRECONDITION_FAILED", describe(entry[3]), alias);
        }
        try { host.executeCommand(entry[2]); }
        catch (cause) { throw error("COMMAND_EXECUTION_FAILED", String(cause), alias); }
        return { alias: alias, id: entry[2], backend: backend, status: "dispatched" };
    }

    return { search: search, run: run };
};
