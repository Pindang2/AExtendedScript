function requireAex() {
    if (typeof appx !== "object" || !appx) {
        throw new Error("Install AExtendedScript.aex and restart After Effects.");
    }
    return appx;
}
