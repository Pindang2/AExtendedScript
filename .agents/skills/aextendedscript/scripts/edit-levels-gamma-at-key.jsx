function editLevelsGammaAtKey(layer, effectIndex, keyIndex, gamma) {
    var aex = requireAex();
    if (!aex.effectManager || !aex.effectManager.levels ||
        typeof aex.effectManager.levels.setKeyValues !== "function") {
        throw new Error("Levels key editing requires AExtendedScript 0.7.0 or later.");
    }
    var effects = layer.property("ADBE Effect Parade");
    var effect = effects && effects.property(effectIndex);
    if (!effect || effect.matchName !== "ADBE Easy Levels2") {
        throw new Error("Choose the intended Levels effect instance.");
    }
    var property = effect.property("ADBE Easy Levels2-0002");
    var levels = aex.effectManager.levels;
    var original = levels.getKey(property, keyIndex);
    var edited = levels.setKeyValues(property, keyIndex, "rgb", {gamma: gamma});
    if (edited.keyIndex !== keyIndex || edited.keyCount !== original.keyCount ||
        edited.time !== original.time || Math.abs(edited.channels.rgb.gamma - gamma) > 0.000001) {
        throw new Error("The keyframe readback differs from the requested edit.");
    }
    return edited;
}
