/* Run only in a clean, unnamed, disposable project after the AEGP startup smoke. */
(function () {
    var title = "AExtendedScript AEGP capture";
    var project = app.project;
    if (!project || project.file || project.dirty !== false || project.numItems !== 0 ||
        project.renderQueue.numItems !== 0) {
        alert("SKIPPED: start from a clean, unnamed, empty project.", title);
        return;
    }
    var api = $.global.appx;
    if (!api || api.version !== "0.9.1" || typeof api.getCurrentCompView !== "function") {
        alert("SKIPPED: appx is not registered. Run the AEGP startup smoke first.", title);
        return;
    }
    var outputPath = prompt("Optional: enter an existing disposable output folder to save PNGs for pixel verification.", "");
    var output = outputPath ? new Folder(outputPath) : null;
    if (output && !output.exists) {
        alert("SKIPPED: the output folder does not exist.", title);
        return;
    }

    // Read the PNG signature and IHDR without opening files or changing script permissions.
    function checkCapture(base64, width, height) {
        if (typeof base64 !== "string" || base64.length <= 44 || !/^[A-Za-z0-9+\/]+={0,2}$/.test(base64)) {
            throw new Error("Expected plain PNG Base64.");
        }
        var alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
        var bytes = [];
        for (var i = 0; i < 36; i += 4) {
            var x = alphabet.indexOf(base64.charAt(i));
            var y = alphabet.indexOf(base64.charAt(i + 1));
            var z = alphabet.indexOf(base64.charAt(i + 2));
            var w = alphabet.indexOf(base64.charAt(i + 3));
            bytes.push((x << 2) | (y >> 4), ((y << 4) & 255) | (z >> 2), ((z << 6) & 255) | w);
        }
        function u32(offset) {
            return bytes[offset] * 16777216 + bytes[offset + 1] * 65536 +
                bytes[offset + 2] * 256 + bytes[offset + 3];
        }
        if (u32(0) !== 0x89504E47 || u32(4) !== 0x0D0A1A0A || u32(8) !== 13 ||
            u32(12) !== 0x49484452 || bytes[24] !== 8 || bytes[25] !== 6) {
            throw new Error("Expected an RGBA8 PNG.");
        }
        if (u32(16) !== width || u32(20) !== height) {
            throw new Error("Expected " + width + "x" + height + ", got " + u32(16) + "x" + u32(20));
        }
    }

    var previousDepth = project.bitsPerChannel;
    var results = [];
    var failures = [];
    var undoOpen = false;
    try {
        app.beginUndoGroup(title);
        undoOpen = true;
        var comp = project.items.addComp("AEX macOS capture smoke", 128, 64, 1, 1, 24);
        comp.resolutionFactor = [4, 4];
        comp.layers.addSolid([1, 0, 0], "Half-size marker", 64, 32, 1, 1);
        var viewer = comp.openInViewer();
        if (!viewer) { throw new Error("AE could not open the disposable composition viewer."); }
        // The script progress dialog can take focus even when the comp is
        // already the active item. The native capture itself checks that item.
        viewer.setActive();
        var depths = [8, 16, 32];
        for (var i = 0; i < depths.length; i++) {
            var depth = depths[i];
            try {
                project.bitsPerChannel = depth;
                if (project.bitsPerChannel !== depth) { throw new Error("AE did not accept the requested depth."); }
                checkCapture(api.getCurrentCompView(false), 32, 16);
                checkCapture(api.getCurrentCompView(true), 128, 64);
                if (output) {
                    var target = new File(output.fsName + "/capture-" + depth + "bpc.png");
                    if (target.exists) { throw new Error("Refusing to overwrite an existing capture."); }
                    var saved = api.storeCurrentCompView(target.fsName, true);
                    if (!saved.success || saved.err || !target.exists) {
                        throw new Error("Native PNG save failed: " + saved.err);
                    }
                }
                results.push(depth + "bpc: Quarter 32x16, Full 128x64, RGBA8");
            } catch (e) {
                failures.push(depth + "bpc: " + e.toString());
            }
        }
    } catch (e) {
        failures.push(e.toString());
    } finally {
        // All project items were created by this script in a previously empty project.
        for (var n = project.numItems; n >= 1; n--) {
            try { project.item(n).remove(); } catch (e) { failures.push("Cleanup: " + e.toString()); }
        }
        try { project.bitsPerChannel = previousDepth; } catch (e) { failures.push("Restore depth: " + e.toString()); }
        if (undoOpen) {
            try { app.endUndoGroup(); } catch (e) { failures.push("Close Undo group: " + e.toString()); }
        }
    }

    alert((failures.length ? "FAIL\n" : "PASS\n") + results.concat(failures).join("\n") +
        "\nProject is disposable; do not save it.", title);
}());
