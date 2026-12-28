# AExtendedScript 0.9.1

[选择语言](../README.md)

适用于 Windows x64 版 After Effects 的插件。通过 ExtendScript 中的 `appx`，可以截取当前帧、执行经验证的菜单命令、调整时间轴显示，以及编辑 Curves、Levels、Hue/Saturation 的值和关键帧。
属性管理器支持类型化的值、关键帧、表达式和下拉菜单。可通过显式 FFX 调用编辑形状渐变填充和描边。 [属性管理器和形状渐变](PROPERTY-MANAGER.md)
从 0.9.1 起，形状渐变预设写入可以纳入调用方的撤销组。智能体或脚本自行管理撤销时，传入 `undoGroup: false`。

## 安装

1. 退出 After Effects。
2. 解压 ZIP，将 `AExtendedScript.aex` 复制到 AfterFX.exe 所在的 `Support Files` 下的 `Plug-ins/AExtendedScript/`。如需更新已有安装，请在原位置替换，并仅保留一份。
3. 启动 After Effects。脚本环境就绪后，插件会在默认 ExtendScript 引擎 `main` 中注册 `appx`。

如果曾为 0.1.x 安装 `Scripts/Startup/AExtendedScript.jsx`，升级前请将其移出 Startup 文件夹。基准环境为 Windows x64、AE 2026 `26.5x89` 和英文界面 `en_US`。需要 Microsoft Visual C++ v14 x64 Redistributable。 [支持范围](SUPPORT.md) · [Microsoft 下载](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist/)

## 验证安装

将以下代码保存为 UTF-8 编码的 `.jsx`，在 AE 中通过 **File → Scripts → Run Script File** 运行。安装正确时会显示 `0.9.1`。

```jsx
alert(typeof appx === "object" ? appx.version : "appx unavailable");
```

如果显示 `appx unavailable`，请检查插件路径、重复安装、AE 是否重启、x64 C++ 运行库以及 `main` 引擎。捕获时出现 `No active composition`，请打开并激活合成查看器。诊断启动过程时，可用 `ExternalObject` 打开实际安装的二进制文件，调用 `getStartupStatus()` 后执行 `unload()`。正常状态为 `ready`。

## 运行示例

在同一菜单中选择 ZIP 解压后的 `AExtendedScript-VerifyExamples.jsx`。脚本会建立测试合成和效果，显示六个示例各自的 PASS/FAIL 及 PNG 路径。测试合成保留在项目中，PNG 每次写入 Windows 临时目录中的新文件。面向智能体的英文技能、API 词典和独立 JSX 文件位于 ZIP 内的 `skills/aextendedscript/`。

可根据 `SHA256SUMS.txt` 校验二进制文件。此构建未使用 Authenticode 签名。卸载时请先退出 AE，再将 `.aex` 移出 Plug-ins。 [API](API.md) · [开发者指南](DEVELOPER.md) · [智能体指南](LLM-AGENTS.md) · [示例](EXAMPLES.md) · [命令](COMMANDS.md) · [验证记录](VERIFICATION.md) · [许可证](THIRD-PARTY.md)
