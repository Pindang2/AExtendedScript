/* Optional sample. Only the .aex needs to be installed. */
(function () {
    if (typeof appx === "undefined" || typeof appx.getCurrentCompView !== "function" ||
        typeof appx.storeCurrentCompView !== "function") {
        alert("Install AExtendedScript and restart After Effects. appx is registered automatically.");
        return;
    }
    if (!(app.project.activeItem instanceof CompItem)) {
        alert("Open a composition and place the CTI on the frame to capture.");
        return;
    }
    var target = Folder.selectDialog("Choose an existing capture folder");
    if (!target) { return; }
    try {
        var preview = appx.getCurrentCompView();
        var full = appx.getCurrentCompView(true);
        if (preview.indexOf("iVBORw0KGgo") !== 0 || full.indexOf("iVBORw0KGgo") !== 0) {
            throw new Error("Unexpected PNG Base64 signature");
        }
        var automatic = appx.storeCurrentCompView(target.fsName);
        if (!automatic.success) { throw new Error(automatic.err); }
        var explicit = appx.storeCurrentCompView(target.fsName + "/AExtendedScript_full.png", true);
        if (!explicit.success) { throw new Error(explicit.err); }
        alert("Capture succeeded.\nPreview Base64: " + preview.length + " chars\nFull Base64: " +
            full.length + " chars\n\n" + automatic.path + "\n" + explicit.path);
    } catch (error) {
        alert("AExtendedScript: " + error.toString());
    }
}());
