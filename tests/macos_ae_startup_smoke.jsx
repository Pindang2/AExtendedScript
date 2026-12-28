/* Run after authorized test installation and a cold launch, before calling appx.init. */
(function () {
    function report(text) { alert(text, "AExtendedScript AEGP startup"); }
    var project = app.project;
    if (!project || project.file || project.dirty !== false || project.numItems !== 0 ||
        project.renderQueue.numItems !== 0) {
        report("SKIPPED: After Effects doesn't have a clean, unnamed, empty project");
        return;
    }
    var api = $.global.appx;
    if (!api || api.version !== "0.9.1" || typeof api.getCurrentCompView !== "function" ||
        !api.appCommand || typeof api.appCommand.search !== "function") {
        report("FAIL: appx was not automatically registered in this AE session.");
        return;
    }
    var path = prompt("Enter the full path of the installed AExtendedScript.plugin bundle", "");
    var folder = path && /\.plugin\/?$/i.test(path) ? new Folder(path) : null;
    if (!folder || !folder.exists) {
        report("SKIPPED: select the installed .plugin, not the build output or executable.");
        return;
    }
    var bridge = null;
    try {
        bridge = new ExternalObject("lib:" + folder.fsName);
        if (bridge.version !== 0x000901 || bridge.isReady() !== true) {
            throw new Error("The ExternalObject does not see the registered AEGP state");
        }
        var status = bridge.getStartupStatus();
        if (!/^\{"state":"ready","attempts":[1-3],"err":""\}$/.test(status)) {
            throw new Error("The idle hook did not complete successfully: " + status);
        }
        var comp = bridge.getMostRecentlyUsedCompId();
        if (comp !== "0") {
            throw new Error("Expected no recent composition in a cold blank project: " + bridge.getLastError());
        }
        report("PASS: automatic appx, initialized shared AEGP state, status " + status +
            ", read-only recent-comp lookup on a blank project.");
    } catch (e) {
        report("FAIL: " + e.toString());
    } finally {
        if (bridge) { try { bridge.unload(); } catch (ignored) {} }
    }
}());
