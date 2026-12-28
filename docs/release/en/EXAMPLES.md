# ExtendScript examples

[Languages](../README.md)

After installation, save the code to a UTF-8 `.jsx` file and run it using **File → Scripts → Run Script File** in AE. These examples use the default ExtendScript engine, `main`. [Installation](README.md#installation) · [API reference](API.md)

## Getting started

Run this example in an empty test project. It creates a composition, adds three effects, edits their static values, and creates and modifies keys. It saves the current frame as a PNG in the Windows temporary directory and prints the output path to the ExtendScript console with `$.writeln`.

```jsx
(function () {
    if (typeof appx === "undefined") throw Error("Install the .aex and restart After Effects.");
    var project = app.project;
    if (!project || project.file || project.numItems !== 0) throw Error("Use an empty test project.");
    var comp = project.items.addComp("AEX Example", 192, 96, 1, 3, 24);
    var layer = comp.layers.addSolid([0.8, 0.25, 0.15], "Test solid", 192, 96, 1, 3);
    comp.openInViewer().setActive();

    var effects = layer.property("ADBE Effect Parade");
    effects.addProperty("ADBE CurvesCustom");
    effects.addProperty("ADBE Easy Levels2");
    effects.addProperty("ADBE HUE SATURATION");
    var c = effects.property("ADBE CurvesCustom").property("ADBE CurvesCustom-0001");
    var l = effects.property("ADBE Easy Levels2").property("ADBE Easy Levels2-0002");
    var h = effects.property("ADBE HUE SATURATION").property("ADBE HUE SATURATION-0003");
    var em = appx.effectManager;

    em.curves.setPoints(c, "rgb", [[0, 0], [128, 96], [255, 255]]);
    em.levels.setValues(l, "rgb", {gamma: 1.25});
    em.hueSaturation.setValues(h, "reds", {saturation: -20, window: [315, 345, 15, 45]});

    em.curves.addKey(c, 0, "rgb", [[0, 0], [128, 96], [255, 255]]);
    em.curves.addKey(c, 1, "rgb", [[0, 0], [128, 176], [255, 255]]);
    em.curves.setKeyPoints(c, 2, "rgb", [[0, 0], [128, 160], [255, 255]]);
    em.levels.addKey(l, 0, "rgb", {gamma: 1.25});
    em.levels.addKey(l, 1, "rgb", {gamma: 2});
    em.levels.setKeyValues(l, 2, "rgb", {gamma: 1.75});
    em.hueSaturation.addKey(h, 0, "master", {lightness: 0});
    em.hueSaturation.addKey(h, 1, "reds", {hue: -20});
    em.hueSaturation.setKeyValues(h, 2, "reds", {hue: -45});

    comp.time = 1;
    $.writeln(em.inspect(h, 1).layout);
    $.writeln(em.hueSaturation.getKey(h, 2).ranges.reds.hue);
    var preview = appx.getCurrentCompView(false);
    $.writeln("PNG Base64: " + preview.length + " characters");
    var path = Folder.temp.fsName + "/AEX-" + new Date().getTime() + ".png";
    var saved = appx.storeCurrentCompView(path, true);
    if (!saved.success) throw Error(saved.err);
    $.writeln(saved.path);
    return saved;
})();
```

## Search and run a command

Activate a composition in the Composition viewer and run the script. It adds one Shape layer and reports the layer count change.

```jsx
var commands = appx.appCommand;
var found = commands.search("shape layer");
for (var i = 0; i < found.length; i++) {
    $.writeln(found[i].alias + " " + found[i].available);
}
var comp = app.project.activeItem;
var count = comp.numLayers;
var result = commands.run("layer.newShape");
$.writeln(result.status + " / layers added: " + (comp.numLayers - count));
```

## Most recently used composition and timeline

```jsx
var target = appx.comp.getMostRecentlyUsed();
if (target) {
    appx.comp.setShowLayerNames(target, true);
    appx.comp.setShowBlendModes(target, true);
    $.writeln(target.name);
    $.writeln(appx.comp.getShowLayerNames(target));
    $.writeln(appx.comp.getShowBlendModes(target));
}
```
