# ExtendScript 示例

[选择语言](../README.md)

安装后，将代码保存为 UTF-8 编码的 `.jsx`，然后通过 **File → Scripts → Run Script File** 在 AE 的默认 ExtendScript 引擎 `main` 中运行。 [安装](README.md) · [API](API.md)

## 编辑三个效果并捕获帧

在空的测试项目中运行。脚本编辑静态值、创建和修改关键帧，并将 PNG 写入 Windows 临时目录。输出路径通过 `$.writeln` 显示。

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

## 搜索并执行命令

在合成查看器中激活合成后执行。脚本添加一个形状图层。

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

## 最近使用的合成与时间轴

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
