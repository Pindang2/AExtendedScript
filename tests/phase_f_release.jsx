/* Run in a blank, unsaved AE project. Optionally set aexPhaseABinaryPath to the exact installed .aex. */
(function () {
    var project = app.project;
    if (!project || project.file || project.numItems !== 0) throw Error("Open a blank project for release verification.");
    if (typeof $.global.appx !== "object" || appx.version !== "0.9.1" || $.engineName !== "main") {
        throw Error("Expected appx 0.9.1 automatically registered in the main engine.");
    }
    var root = new File($.fileName).parent.parent.fsName;
    var log = new File(root + "/out/phase-f-bootstrap.txt");
    log.encoding = "UTF-8";
    if (!log.open("w")) throw Error("Cannot write the release verification log.");
    try {
        log.writeln([appx.version, app.version, app.isoLanguage, $.engineName, $.os].join(" | "));
        log.writeln("Startup script present: " + new File(Folder.appPackage.fsName + "/Scripts/Startup/AExtendedScript.jsx").exists);
        log.writeln("Requested binary: " + (typeof aexPhaseABinaryPath === "string" ? aexPhaseABinaryPath : "standard install location"));
        log.writeln("Initial appx registered: " + (typeof appx.getCurrentCompView === "function" &&
            typeof appx.appCommand.search === "function" && typeof appx.comp.getMostRecentlyUsed === "function" &&
            typeof appx.effectManager.inspect === "function" && typeof appx.effectManager.curves.setKeyPoints === "function" &&
            typeof appx.effectManager.levels.setKeyValues === "function" &&
            typeof appx.effectManager.hueSaturation.setKeyValues === "function"));
    } finally { log.close(); }
    $.evalFile(new File(root + "/tests/phase_a_capture.jsx"));
    $.evalFile(new File(root + "/tests/phase_c_comp.jsx"));
    $.evalFile(new File(root + "/tests/phase_b_commands.jsx"));
})();
