function capturePng(comp, seconds, outputPath) {
    var aex = requireAex();
    var project = app.project;
    if (!project || !(comp instanceof CompItem) || !isValid(comp) ||
        project.itemByID(comp.id) !== comp) {
        throw new Error("Choose a composition in the current project.");
    }
    if (typeof seconds !== "number" || !isFinite(seconds) || seconds < 0 || seconds >= comp.duration) {
        throw new Error("Choose a time inside the composition.");
    }
    if (typeof aex.storeCurrentCompView !== "function" || typeof outputPath !== "string" ||
        !/\.png$/i.test(outputPath)) {
        throw new Error("This operation requires the capture API and a PNG file path.");
    }
    var file = new File(outputPath);
    if (!file.parent.exists || file.exists) {
        throw new Error("Choose a new PNG path in an existing folder.");
    }
    var oldTime = comp.time;
    var viewer = comp.openInViewer();
    if (!viewer) { throw new Error("Cannot open the composition viewer."); }
    viewer.setActive();
    try {
        comp.time = seconds;
        var saved = aex.storeCurrentCompView(file.fsName, true);
        if (!saved.success) { throw new Error(saved.err); }
        return saved.path;
    } finally {
        comp.time = oldTime;
    }
}
