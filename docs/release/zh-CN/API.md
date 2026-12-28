# appx 0.9.1 API

[选择语言](../README.md)

在 AE 默认 ExtendScript 引擎 `main` 中调用。通过 `appx.version` 读取版本字符串。 [安装](README.md) · [支持范围](SUPPORT.md) · [示例](EXAMPLES.md)
[属性管理器和形状渐变](PROPERTY-MANAGER.md)

## 帧捕获

| 调用 | 返回值 |
| --- | --- |
| `appx.getCurrentCompView([full])` | 无前缀的 RGBA8 PNG Base64 字符串。失败时抛出异常。 |
| `appx.storeCurrentCompView(path[, full])` | `{success, path, err}`。成功时返回绝对路径，失败时 `path` 为空，`err` 为错误消息。 |

捕获使用活动合成的当前时间指示器（CTI），输出整帧及直通 Alpha。省略布尔参数 `full` 或传入 `false` 时使用合成的降采样设置，`true` 表示 1:1。路径为现有目录或没有扩展名时，按合成显示起始时间生成 `{CompName}_{HH-MM-SS-FF}.png`。指定文件名时使用 `.png`，父目录必须已存在。成功写入会替换同一路径下的文件。

## 命令与时间轴

- `appx.appCommand.search(query)` 匹配英文显示名称和别名。空字符串返回完整目录。所有搜索词必须同时匹配同一项目。条目字段为 `alias, name, id, backend, build, language, platform, prerequisite, evidence, available, blockedBy`。
- `appx.appCommand.run(alias)` 重新检查宿主、准确别名、查看器和选择状态。`{alias, id, backend, status: "dispatched"}` 表示已发送给 AE。请读取图层数量、插值等状态验证操作结果。错误在可用时带有 `alias`。 [命令目录](COMMANDS.md)
- `appx.comp.getMostRecentlyUsed()` 返回最近使用的 `CompItem` 或 `null`。
- `appx.comp.getShowLayerNames(comp)` 返回 `true` 时为 Layer Name，`false` 时为 Source Name。`getShowBlendModes(comp)` 返回 Mode 列的可见性。`setShowLayerNames(comp, show)` 和 `setShowBlendModes(comp, show)` 返回设置后读回的布尔值。显示方法使用当前项目中的 `CompItem`，可能打开该合成的时间轴。基准环境下更改显示不会产生撤销记录。

## Custom Value

`appx.effectManager.inspect(property[, time])` 返回 Match Name、`propertyValueType`、`streamType`、`paramType`、合成/图层/效果/参数标识、`keyCount`、采样时间、`build`、`language`、`representation`、`layout`、`byteLength`、`prefixHex` 和 `base64`。无法识别时 `layout` 为 `null`，`base64` 是 AE 实时字节的副本。 [属性标识](SUPPORT.md)

| 操作 | `effectManager.curves` | `effectManager.levels` / `effectManager.hueSaturation` |
| --- | --- | --- |
| 读取求值结果或存储的关键帧 | `get(property[, time])` / `getKey(property, index)` | 同左 |
| 编辑静态值 | `setPoints(property, channel, points)` | `setValues(property, group, values)` |
| 创建关键帧 | `addKey(property, time, channel, points)` | `addKey(property, time, group, values)` |
| 编辑关键帧 | `setKeyPoints(property, index, channel, points)` | `setKeyValues(property, index, group, values)` |

时间以合成内的秒数表示。读取时省略时间使用 CTI；显式时间按 10 µs 取整，绝对值上限为 21474.83647 秒。新关键帧须在 `[0, comp.duration)` 内，与已有关键帧相差 5 µs 或更少时会被拒绝。新关键帧复制前一个关键帧的值；早于首帧时使用首帧，无关键帧时使用静态值。索引从 1 开始。

结果有 `layout, time, timeValue, timeScale, keyCount, keyIndex`。静态编辑或求值读取的 `keyIndex` 为 `null`。Curves 和 Levels 使用 `channels`，Hue/Saturation 使用 `master` 与 `ranges`。

- **Curves** 支持 `rgb/red/green/blue/alpha`。每个通道使用 2–16 个 `[x,y]` 整数点，坐标范围 0–255，X 严格递增。插值 LUT 缺少控制点时返回 `UNSUPPORTED_LAYOUT`。
- **Levels** 使用相同通道。`inputBlack/inputWhite/outputBlack/outputWhite` 接受 −10000 至 10000 的有限值，黑色为 0，参考白为 1。`gamma` 范围 0–5。
- **Hue/Saturation** 支持 `master/reds/yellows/greens/cyans/blues/magentas`。`hue` 为 −180° 至 180° 的整数，`saturation/lightness` 为 −100 至 100 的整数。颜色范围的 `window` 由四个 0°–359° 的整数按 `[outerStart, innerStart, innerEnd, outerEnd]` 循环排列，跨度小于一周，如 `[315,345,15,45]`。启用 Colorize 时，渲染显示 Colorize 的效果。

静态编辑要求目标无关键帧或启用的表达式。确实改变数据时会产生一个 AE 撤销步骤，其他字段、通道和关键帧的字节保持原样。

## 错误

命令、合成和效果 API 抛出的 `Error` 包含 `code` 与 `message`。遇到 `PRECONDITION_FAILED` 时检查锁定、渲染状态、焦点、选择、关键帧和表达式。宿主、语言或效果版本错误应与支持范围对照。遇到 `KEY_ALREADY_EXISTS` 或 `KEY_NOT_FOUND` 时重新读取已存储的关键帧。遇到 `WRITE_NOT_CONFIRMED` 时先读取当前值，再决定重试还是撤销，因为写入可能已生效。
