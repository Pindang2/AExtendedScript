# LLM 智能体指南

[选择语言](../README.md)

本指南用于编写或审查调用 AExtendedScript 0.9.1 的 After Effects JSX。英文技能及分主题 API 词典和 JSX 随 ZIP 一起提供，路径为 `skills/aextendedscript/`。

1. 确认用户指定的合成、图层、效果实例、时间和目标通道。写文件时明确输出路径与覆盖意图。
2. 以 AE `26.5x89`、`en_US`、Windows x64、`main` 为基准，检查宿主及入口需要的 `appx` 方法。常规属性使用标准 JSX，并采用 ES3 语法。
3. 捕获指定帧时，激活对应查看器并设置 CTI，再在 `finally` 中恢复。保存时检查 `success`。命令使用英文名称搜索，并用精确别名运行。
4. Custom Value 必须使用真实的 `Property`。区分求值读取与已存储的关键帧。时间用秒，关键帧索引从 1 开始。目标时间已有关键帧时先读回再编辑。对 Levels 与 Hue/Saturation 只传需要修改的字段。
5. `dispatched` 后读取 AE 状态验证执行效果。写入后核对关键帧时间、数量和值，必要时比较渲染。`WRITE_NOT_CONFIRMED` 后先读回状态。报告已完成的语法、模拟或真实 AE 检查。
[属性管理器和形状渐变](PROPERTY-MANAGER.md)

## 创建 Reds 关键帧并读回

传入 Hue/Saturation 的 Channel Range 属性和没有关键帧的合成时间。

```jsx
function addVerifiedRedsKey(property, seconds, saturation) {
    if (typeof appx !== "object" || !appx || !appx.effectManager ||
        !appx.effectManager.hueSaturation ||
        typeof appx.effectManager.hueSaturation.addKey !== "function") {
        throw new Error("Hue/Saturation key editing requires AExtendedScript 0.8.0.");
    }
    var hue = appx.effectManager.hueSaturation;
    var added = hue.addKey(property, seconds, "reds", {saturation: saturation});
    var stored = hue.getKey(property, added.keyIndex);
    if (stored.keyCount !== added.keyCount || stored.time !== added.time ||
        stored.ranges.reds.saturation !== saturation) {
        throw new Error("The stored Reds key differs from the requested key.");
    }
    return stored;
}
```

[API 和返回值](API.md) · [效果标识](SUPPORT.md) · [命令目录](COMMANDS.md) · [开发者指南](DEVELOPER.md) · [示例](EXAMPLES.md)
