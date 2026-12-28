# 0.9.1 验证结果

[Languages](../README.md)

打包前在 Windows 11 26H2 x64 版本 26300.9974、After Effects 26.5x89、英文界面 en_US 和 ExtendScript main 上验证了 F0–F5。此 Release x64 构建使用 CC 2022 SDK 和 Visual Studio 2026 MSVC v145。

| File | SHA-256 |
| --- | --- |
| `AExtendedScript.aex` | `9A22C380B2A38BE63B023CF7090DD6383299940DF66995397D754B30E041D615` |

## 0.9.1 软件包验证

从 Windows ZIP 解压的单个 `AExtendedScript.aex` 无需 Startup JSX，在第一次 Idle Hook 调用时注册了 `appx 0.9.1`。通过了 14 项捕获、27 项命令和 6 项时间轴回归检查及 16 张 PNG 对比。随包的六个示例执行两次，均通过。

在实际 AE 中完成了渐变撤销重做的 10 个步骤和 10 张 RGBA 对比，覆盖默认撤销组、包含填充、描边和不透明度修改的调用方撤销组，以及独立应用时的 `Apply Animation Preset` 记录。161 项核心检查、968 项模拟 AEGP 检查及内嵌 JSX、ABI、启动和 PNG 检查均通过。

## 从 Windows ZIP 验证的 0.9.0 基准

F2 完成了普通属性、8 种表达式控制、下拉菜单项及遮罩引用的 15 项检查。F3 针对 Curves、Levels、Hue/Saturation 记录完成了 37 个宿主步骤和 42 张渲染对比。

F4 读取了五类渐变的实时关键帧信息与已保存色标。F5 对形状渐变填充和描边完成 31 个宿主步骤及 34 张 RGBA 对比，验证了目标隔离、静态值、关键帧增改、撤销重做以及重新打开后完全一致的色标 XML。

2026-11-30，单个 `AExtendedScript.aex` 在没有 AExtendedScript Startup JSX 的情况下将 `appx 0.9.0` 注册到 `main`。Idle Hook 在第二次尝试时报告 `ready`。

通过了 14 项捕获检查及 16 张 PNG 对比、27 项菜单命令检查、6 项合成检查和 15 项属性管理检查。再次验证了三种 Custom Value 的 37 个步骤和 42 张渲染，以及形状渐变的 31 个步骤和 34 张渲染，均覆盖写入、撤销重做、保存及重新打开。

随包 JSX 两次均为 6/6 通过，每次生成新合成及 96×48 RGBA PNG。已核对蓝色背景和红色色块的像素。161 项核心检查、968 项模拟 AEGP 检查及启动、ABI、命令目录和 PNG 检查同样通过。

[支持范围](SUPPORT.md) · [属性管理器](PROPERTY-MANAGER.md) · [安装与验证](README.md)
