# 从源代码构建

[选择语言](../README.md)

发行版使用 Visual Studio 2026 MSVC v145、Windows SDK 和 After Effects CC 2022 C++ SDK 构建。安装 Visual Studio 的 **Desktop development with C++** 工作负载，并指定包含 `Headers` 的 `Examples` 目录。自动测试使用 Node.js 和 Python 3，部分图像对比使用 Pillow。 [Adobe SDK](https://developer.adobe.com/after-effects/)

```powershell
.\tools\build.ps1 -AfterEffectsSDK 'C:\SDK\AfterEffectsSDK_CC2022\Examples'
```

构建输出为 `dist/Release/AExtendedScript.aex`。在空 AE 项目中运行 `tests/phase_f_release.jsx` 验证捕获、命令和合成 API。用 `tests/phase_e_*.jsx` 验证 Curves、Levels 和 Hue/Saturation 的写入。准备好经过验证的二进制文件后，运行 `python -B .\tools\package_release.py` 生成 ZIP。 [安装](README.md) · [验证记录](VERIFICATION.md) · [许可证](../../../LICENSE)
