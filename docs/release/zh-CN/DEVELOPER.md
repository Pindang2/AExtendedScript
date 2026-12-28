# 开发者指南

[选择语言](../README.md)

适用于在 AE 宿主中运行的 `.jsx`、ScriptUI 面板和其他集成。使用 ES3，在 `main` 中检查需要的 `appx` 方法。诊断时记录 `app.version`、`app.isoLanguage`、`$.engineName` 和 `appx.version`。`appx.init([binaryPath])` 用于从已注册的命名空间重新连接桥接。以下函数可以放在同一个 `.jsx` 文件中。

```jsx
function requireAex() {
    if (typeof appx !== "object" || !appx) {
        throw new Error("Install AExtendedScript.aex and restart After Effects.");
    }
    return appx;
}
```
[属性管理器和形状渐变](PROPERTY-MANAGER.md)

## 保存帧

截图使用活动合成的 CTI。以下函数激活指定合成的查看器，以 1:1 保存 PNG，并在 `finally` 中恢复其 CTI。传入已存在的文件夹中的新 PNG 路径。库的保存 API 会替换同名文件，因此此示例先检查文件是否存在。

```jsx
function capturePng(comp, seconds, outputPath) {
    var aex = requireAex();
    var project = app.project;
    if (!project || !(comp instanceof CompItem) || !isValid(comp) ||
        project.itemByID(comp.id) !== comp) {
        throw new Error("Choose a composition in the current project.");
    }
    if (typeof seconds !== "number" || !isFinite(seconds) || seconds < 0 || seconds >= comp.duration) {
        throw new Error("Choose a time inside the composition.");
    }
    if (typeof aex.storeCurrentCompView !== "function" || typeof outputPath !== "string" ||
        !/\.png$/i.test(outputPath)) {
        throw new Error("This operation requires the capture API and a PNG file path.");
    }
    var file = new File(outputPath);
    if (!file.parent.exists || file.exists) {
        throw new Error("Choose a new PNG path in an existing folder.");
    }
    var oldTime = comp.time;
    var viewer = comp.openInViewer();
    if (!viewer) { throw new Error("Cannot open the composition viewer."); }
    viewer.setActive();
    try {
        comp.time = seconds;
        var saved = aex.storeCurrentCompView(file.fsName, true);
        if (!saved.success) { throw new Error(saved.err); }
        return saved.path;
    } finally {
        comp.time = oldTime;
    }
}
```

## 编辑目标效果

用 `ADBE Effect Parade` 中从 1 开始的索引和 Match Name 确认效果实例。Inspector 的 `effectIndex` 是从 0 开始的诊断值。添加、删除或重排效果之后，或切换项目之后，重新获取实际的 `Property`。此例更改既有 Levels 关键帧的 RGB Gamma，并验证关键帧时间、数量与读回的值。

```jsx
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
```

用 `get` 读取求值结果，用 `getKey` 读取存储的关键帧。创建用合成内的秒数，并使用返回的 `keyIndex` 做后续操作。编辑用 `setKeyPoints` 或 `setKeyValues`。Curves 接受一个通道的完整点列，Levels 和 Hue/Saturation 接受需要更改的字段。

命令结果中的 `available` 表示预检，`dispatched` 表示已发送。再读取实际图层或关键帧状态确认结果。暂时修改时间轴显示时请保存原始布尔值。`WRITE_NOT_CONFIRMED` 或多步编辑中途失败后，应在重试或撤销前读回当前值与关键帧数量。涉及外观与持久化时，验证实际渲染、撤销/重做和保存后重新打开。 [API](API.md) · [支持范围](SUPPORT.md) · [运行验证](README.md)
