# 属性管理器

[语言](../README.md) · [API](API.md) · [支持范围](SUPPORT.md)

`appx.propertyManager` 用于读写普通属性和表达式控制的值、关键帧及表达式，通过 AEGP 确认效果参数的原生类型。验证环境为 Windows x64、After Effects `26.5x89`、英文界面 `en_US` 和 ExtendScript `main`。

| 操作 | 调用 |
| --- | --- |
| 查询类型与功能 | `describe(propertyOrGroup)` 返回 Match Name、JSX 类型、AEGP 元数据和 `capabilities`。 |
| 值与关键帧 | 使用 `getValue` / `setValue`、`getValueAtTime` / `setValueAtTime`、`getValueAtKey` / `setValueAtKey`。默认读取表达式求值前的值，关键帧索引从 1 开始。 |
| 表达式 | `getExpression` 与 `setExpression(property, text[, {enabled}])` 返回 `{text, enabled, error}`。 |
| 下拉菜单 | 选项索引从 1 开始。`getMenuItems` 读取选项，`setMenuItems(property, items[, {selection}])` 替换静态菜单。请使用 AE 返回的新属性。 |
| 类型化记录 | `encode` 记录一个当前值、静态值或关键帧，`decode` 验证该记录。`apply` 核对目标的类型、codec、单位及必要的菜单内容后写入。 |

时间以合成内的秒数表示。`setValueAtTime` 和指定时间的 `apply` 支持 `keyMode` 中的 `insert`、`update` 或 `upsert`。静态写入要求没有关键帧，写入值之前应禁用已启用的表达式。曲线点模式、色阶及色相/饱和度可通过 AEGP 应用完整的样本。仅需修改单一通道或色彩范围时，可使用效果专用 API。

传入 Slider Control 的 Slider 属性后，示例将读回已存储的关键帧时间和值。

```jsx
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
```

## 形状渐变颜色

`probeGradient(colors[, time])` 可查询形状渐变填充、描边、渐变叠加及渐变模式的内发光和外发光的关键帧数量和时间。颜色和透明度色标可从保存的 AEP 读取。解压后使用 Python 3.10 或更高版本运行 `python -B tools/gradient_snapshot.py project.aep`。 [AEP 读取工具](../../../tools/gradient_snapshot.py)

FFX 写入适用于形状渐变填充和描边的 `ADBE Vector Grad Colors`。请激活目标合成查看器并允许脚本写入文件。`stops.colorStops` 由 `{position, midpoint, color: [r, g, b]}` 组成，`stops.alphaStops` 由 `{position, midpoint, opacity}` 组成。每个数组都按位置排列，包含 2～64 个色标，数值均在 `[0, 1]` 内。

`static` 写入无关键帧的属性，省略时间。`insert` 需要该帧没有关键帧，`update` 需要已有关键帧。时间必须与帧边界对齐。调用将恢复选择和当前时间。`valueVerification: "snapshotRequired"` 表示需要保存 AEP 后核对色标。

省略 `undoGroup` 或设为 `true` 时，AExtendedScript 会为每次调用创建撤销组。设为 `false` 时，可使用调用方打开的组。单独调用时，AE 仍可将预设应用记入自身的撤销历史。示例函数的第五个参数为此布尔值。

```jsx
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
```

出现 `WRITE_NOT_CONFIRMED` 时，请重新读取 AE 状态并按需撤销。 [验证结果](VERIFICATION.md)
