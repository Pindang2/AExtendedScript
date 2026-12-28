# 支持范围

[选择语言](../README.md)

0.9.1 的验证环境为 Windows 11 26H2 x64、After Effects 2026 `26.5x89`、英文界面 `en_US`、默认 ExtendScript 引擎 `main`。其他 AE 构建、界面语言、macOS、ARM64、渲染引擎和独立 `#targetengine` 不在本版支持范围内。捕获 API 本身在运行时不限制 AE 构建和界面语言。

| 功能 | 支持内容 |
| --- | --- |
| 自动注册 | 单个 `.aex` 从 Idle Hook 注册 `appx` |
| 帧捕获 | 8/16/32bpc 输入、直通 Alpha 的 RGBA8 PNG，合成降采样或 1:1 |
| 命令 | 22 个经验证的命令，需要合成查看器和命令对应的选择条件 |
| 合成 | 最近使用的合成，时间轴名称及 Mode 列的读取与设置 |
| Inspector | 读取三个效果的实时数据，标记可识别的布局 |
| Curves | 点模式，五个通道的静态值与关键帧，2–16 个点及 256 项 LUT |
| Levels | 五个通道的输入/输出黑白点与 Gamma，支持静态值和关键帧 |
| Hue/Saturation | Master 与六个颜色范围的 H/S/L、循环边界、静态值和关键帧。Colorize 使用标准 JSX 属性 |
| 属性管理器 | 普通属性与表达式控制的值、关键帧及表达式。支持下拉菜单的选择和选项。图层控制支持静态引用。 |
| 类型化记录 | 通过 AEGP 验证 PF 类型，并可对曲线点模式、色阶及色相/饱和度应用完整样本。 |
| 渐变 | 支持五类目标的实时关键帧信息和已保存 AEP 的色标读取。FFX 写入适用于形状渐变填充和描边的静态值与关键帧。 |

| 文件 | 版本 | 效果 Match Name | 属性 Match Name | 实时大小 |
| --- | --- | --- | --- | ---: |
| `Curves.aex` | `26.5.0.89` | `ADBE CurvesCustom` | `ADBE CurvesCustom-0001` | 1644 B |
| `Levels2.aex` | `26.5.0.89` | `ADBE Easy Levels2` | `ADBE Easy Levels2-0002` | 108 B |
| `Hue_Sat.aex` | `26.5.0.89` | `ADBE HUE SATURATION` | `ADBE HUE SATURATION-0003` | 180 B |

写入前检查效果文件版本和目标流。三个效果的像素对比使用 8bpc；帧捕获也验证了 16/32bpc。PNG 将像素转换为 8 位，浮点值限制在 0–1。输出不含 HDR 色调映射、ICC、显示或 OCIO 查看变换、缩放与叠加。捕获是同步的，由 AE 决定是否复用兼容的缓存。 [API](API.md) · [验证记录](VERIFICATION.md)

[属性管理器和形状渐变](PROPERTY-MANAGER.md)
