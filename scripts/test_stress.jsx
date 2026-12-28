/* Explicitly run this script for the 100-call host stability check. */
(function () {
    if (typeof appx === "undefined" || typeof appx.getCurrentCompView !== "function" ||
        typeof appx.storeCurrentCompView !== "function") {
        alert("Install AExtendedScript and restart After Effects first.");
        return;
    }
    var started = new Date().getTime();
    try {
        for (var i = 0; i < 100; i++) {
            var captured = appx.getCurrentCompView(false);
            if (captured.indexOf("iVBORw0KGgo") !== 0) { throw new Error("Invalid PNG at iteration " + i); }
            captured = null;
            if (i % 10 === 0) { $.gc(); }
        }
        $.gc();
        alert("100 captures completed in " + (new Date().getTime() - started) + " ms.\nCheck AE memory usage and responsiveness as well.");
    } catch (error) {
        alert("Capture loop failed at " + i + ": " + error.toString());
    }
}());
