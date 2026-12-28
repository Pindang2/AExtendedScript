/* Non-destructive live AE bridge probe. Writes only under this project's out/. */
(function () {
    var root = new File($.fileName).parent.parent;
    var lines = [];
    var output = new File(root.fsName + "/out/ae-diagnostic.txt");
    output.encoding = "UTF-8";
    function record(label, value) {
        lines.push(label + ": " + String(value));
        if (output.open("w")) { output.write(lines.join("\n")); output.close(); }
    }
    function probe(label, action) {
        try { record(label, action()); }
        catch (error) { record(label, "ERROR " + error.toString() + " (line " + error.line + ")"); }
    }
    record("AE", app.version);
    record("engine", $.engineName);
    record("appPackage", Folder.appPackage.fsName);
    record("initial appx", typeof $.global.appx);
    var binary = new File(Folder.appPackage.fsName + "/Plug-ins/AExtendedScript/AExtendedScript.aex");
    if (!binary.exists) { binary = new File(Folder.appPackage.fsName + "/Plug-ins/AExtendedScript.aex"); }
    record("binary", binary.fsName);
    var nativeObject = null;
    probe("ExternalObject", function () {
        nativeObject = new ExternalObject("lib:" + binary.fsName);
        return "loaded";
    });
    if (nativeObject) {
        record("native version", nativeObject.version);
        probe("native ready type", function () { return typeof nativeObject.isReady; });
        probe("native ready", function () { return nativeObject.isReady(); });
        probe("native get type", function () { return typeof nativeObject.getCurrentCompView; });
        probe("native get error", function () { return nativeObject.getLastError(); });
        probe("native startup status", function () { return nativeObject.getStartupStatus(); });
        try { nativeObject.unload(); } catch (ignored) {}
    }
    // Do not load or initialize a wrapper here: that would hide a broken
    // automatic-registration path in the plugin under test.
    record("automatic appx", typeof $.global.appx);
    probe("automatic version", function () {
        if (!/^0\.[2-9]\.\d+$/.test($.global.appx.version)) {
            throw new Error("Expected automatically registered appx 0.2 or newer in the 0.x series");
        }
        return $.global.appx.version;
    });
    probe("automatic method", function () { return typeof $.global.appx.getCurrentCompView; });
    probe("capture Base64", function () {
        var png = $.global.appx.getCurrentCompView(false);
        if (png.indexOf("iVBORw0KGgo") !== 0) { throw new Error("Invalid PNG signature"); }
        return png.length + " chars, PNG signature OK";
    });
    probe("capture store", function () {
        var result = $.global.appx.storeCurrentCompView(root.fsName + "/out/live-capture.png", false);
        if (!result.success) { throw new Error(result.err); }
        return result.path;
    });
}());
