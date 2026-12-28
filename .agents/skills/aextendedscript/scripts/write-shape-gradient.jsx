function writeShapeGradient(colors, stops, mode, seconds, undoGroup) {
    var pm = typeof appx === "object" && appx && appx.propertyManager;
    if (!pm || typeof pm.applyGradientPreset !== "function") {
        throw new Error("Shape gradient writing requires AExtendedScript 0.9.0 or later.");
    }
    if (undoGroup === false && appx.version === "0.9.0") {
        throw new Error("Skipping the library Undo group requires AExtendedScript 0.9.1 or later.");
    }
    var options = {allowPreset: true, mode: mode};
    if (typeof seconds !== "undefined") { options.time = seconds; }
    if (typeof undoGroup !== "undefined") { options.undoGroup = undoGroup; }
    return pm.applyGradientPreset(colors, stops, options);
}
