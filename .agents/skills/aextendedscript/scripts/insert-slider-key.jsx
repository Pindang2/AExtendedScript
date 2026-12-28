function insertSliderKey(slider, seconds, value) {
    var pm = typeof appx === "object" && appx && appx.propertyManager;
    if (!pm || typeof pm.apply !== "function") {
        throw new Error("This operation requires AExtendedScript 0.9.0 or later.");
    }
    var info = pm.describe(slider);
    if (info.paramTypeName !== "PF_Param_FLOAT_SLIDER" ||
        slider.matchName !== "ADBE Slider Control-0001") {
        throw new Error("Choose the Slider property of a Slider Control.");
    }
    var record = pm.encode(slider, {sample: "current"});
    record.value = value;
    pm.apply(slider, record, {time: seconds, keyMode: "insert"});
    var key = slider.nearestKeyIndex(seconds);
    return {time: slider.keyTime(key), value: pm.getValueAtKey(slider, key)};
}
