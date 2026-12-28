/* Run with File > Scripts > Run Script File in After Effects. Requires appx 0.6.0+. */
(function () {
    var title = "Curves Test Presets";
    var curves = typeof appx !== "undefined" && appx.effectManager && appx.effectManager.curves;
    if (!curves) {
        alert("AExtendedScript 0.6.0 or later is required. Restart After Effects after installing it.", title);
        return;
    }

    var comp = app.project && app.project.activeItem;
    if (!(comp instanceof CompItem) || comp.selectedLayers.length !== 1) {
        alert("Select one layer in an active composition.", title);
        return;
    }

    var layer = comp.selectedLayers[0];
    var effects = layer.property("ADBE Effect Parade");
    var effect = effects && effects.property("ADBE CurvesCustom");
    var property = effect && effect.property("ADBE CurvesCustom-0001");
    if (!property) {
        alert("The selected layer needs an existing Curves effect.", title);
        return;
    }

    var time = comp.time;
    var key = 0;
    var animated = property.numKeys > 0;
    if (animated) {
        // Match the time resolution used by the appx Curves bridge.
        var bridgeTime = Math.round(time * 100000) / 100000;
        var nearest = property.nearestKeyIndex(bridgeTime);
        if (Math.abs(property.keyTime(nearest) - bridgeTime) <= 0.000005) {
            key = nearest;
        }
    }

    var presets = [
        { label: "Brighten", points: [[0, 0], [64, 104], [128, 180], [255, 255]] },
        { label: "Darken", points: [[0, 0], [64, 36], [128, 76], [255, 255]] },
        { label: "S-Curve", points: [[0, 0], [64, 48], [128, 128], [192, 208], [255, 255]] },
        { label: "Linear", points: [[0, 0], [255, 255]] }
    ];

    var dialog = new Window("dialog", title);
    dialog.alignChildren = "fill";
    dialog.add("statictext", undefined, layer.name + " / " + effect.name);
    var action = "Edit static RGB curve";
    if (key) {
        action = "Edit RGB key " + key;
    } else if (animated) {
        action = "Add RGB key at the playhead";
    }
    dialog.add("statictext", undefined, action);
    var buttons = dialog.add("group");
    buttons.alignment = "fill";

    function applyPreset(preset) {
        try {
            if (key) {
                curves.setKeyPoints(property, key, "rgb", preset.points);
            } else if (animated) {
                curves.addKey(property, time, "rgb", preset.points);
            } else {
                curves.setPoints(property, "rgb", preset.points);
            }
        } catch (error) {
            alert(error.message + (error.code ? " (" + error.code + ")" : ""), title);
            return;
        }
        dialog.close(1);
    }

    function addPresetButton(preset) {
        var button = buttons.add("button", undefined, preset.label);
        button.onClick = function () { applyPreset(preset); };
    }

    for (var i = 0; i < presets.length; i++) {
        addPresetButton(presets[i]);
    }
    var cancel = dialog.add("button", undefined, "Cancel", { name: "cancel" });
    cancel.alignment = "right";
    dialog.cancelElement = cancel;
    dialog.show();
}());
