/* Run with the stock AE process; do not install a plug-in or touch a project. */
(function () {
    var root = new File($.fileName).parent.parent.fsName + "/out/macos/";
    // Keep AE's scripting file/network preference unchanged.
    function report(lines) { alert(lines, "AExtendedScript ABI probe"); }
    var p = app.project;
    if (!p || p.file || p.dirty !== false || p.numItems !== 0 || p.renderQueue.numItems !== 0) {
        report("SKIPPED: After Effects doesn't have a clean, unnamed, empty project");
        return;
    }
    var candidates = [
        "AexAbiProbe.bundle",
        "AexAbiProbe.bundle/Contents/MacOS/AexAbiProbe",
        "AexAbiProbe.plugin",
        "AexAbiProbe.plugin/Contents/MacOS/AexAbiProbe"
    ];
    var results = [];
    for (var i = 0; i < candidates.length; i++) {
        var object = null;
        try {
            object = new ExternalObject("lib:" + root + candidates[i]);
            results.push(candidates[i] + " version=" + object.version +
                " stride=" + object.taggedDataStride(true, false, true));
        } catch (e) {
            results.push(candidates[i] + " ERROR " + e.toString());
        } finally {
            if (object) { try { object.unload(); } catch (ignored) {} }
        }
    }
    report(results.join("\n"));
}());
