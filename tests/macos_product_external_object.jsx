/* Test the actual workspace bundle without registering it as an installed AEGP. */
(function () {
    function report(text) { alert(text, "AExtendedScript product bridge"); }
    var p = app.project;
    if (!p || p.file || p.dirty !== false || p.numItems !== 0 || p.renderQueue.numItems !== 0) {
        report("SKIPPED: After Effects doesn't have a clean, unnamed, empty project");
        return;
    }
    var bundle = new File($.fileName).parent.parent.fsName + "/out/macos/AExtendedScript.plugin";
    var bridge = null;
    try {
        bridge = new ExternalObject("lib:" + bundle);
        if (bridge.version !== 0x000901) { throw new Error("Unexpected bridge version: " + bridge.version); }
        if (bridge.isReady() !== false) { throw new Error("Expected an unregistered probe bundle"); }
        var status = bridge.getStartupStatus();
        if (status !== '{"state":"uninitialized","attempts":0,"err":""}') {
            throw new Error("Unexpected startup status: " + status);
        }
        if (bridge.compTimelineDisplay("42", "layerNames", false) !== "" ||
            bridge.getLastError().indexOf("AEGP is not initialized") < 0) {
            throw new Error("Expected the three-argument call to refuse without an AEGP host");
        }
        report("PASS: product 0.9.1 loaded; boolean and string results; " +
            "two strings plus boolean marshalled; confirmed unregistered AEGP refusal.");
    } catch (e) {
        report("FAIL: " + e.toString());
    } finally {
        if (bridge) { try { bridge.unload(); } catch (ignored) {} }
    }
}());
