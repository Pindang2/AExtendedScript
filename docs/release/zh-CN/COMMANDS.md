# 0.9.1 命令目录

[选择语言](../README.md)

在 AE `26.5x89` 英文界面中验证了这 22 个命令的结果。所有命令均需要活动的合成查看器，且渲染队列没有正在运行的渲染。需要选择图层的命令应选中一个未锁定的图层。 [搜索与执行约定](API.md)

| 别名 | AE 显示名 | ID | 附加条件 | 观察结果 |
| --- | --- | ---: | --- | --- |
| `comp.addToRenderQueue` | Add to Render Queue | 2161 | — | 将活动合成加入渲染队列 |
| `comp.trimToWorkArea` | Trim Comp to Work Area | 2360 | 工作区域短于合成 | 工作区域为 1–3 秒时，将 4 秒合成裁为 2 秒 |
| `layer.newNull` | Null Object | 2767 | — | 添加空对象图层 |
| `layer.newShape` | Shape Layer | 3736 | — | 添加形状图层 |
| `layer.newAdjustment` | Adjustment Layer | 2279 | — | 添加调整图层 |
| `layer.split` | Split Layer | 2158 | CTI 位于图层时间范围内 | 在 1.5 秒处拆分图层 |
| `layer.fitToComp` | Fit to Comp | 2156 | 包含视频的 2D 素材或预合成图层 | 80×60 纯色层在 320×180 合成中缩放至 X 400%、Y 300% |
| `layer.fitToCompWidth` | Fit to Comp Width | 2732 | 包含视频的 2D 素材或预合成图层 | X 和 Y 缩放均设为 400% |
| `layer.fitToCompHeight` | Fit to Comp Height | 2733 | 包含视频的 2D 素材或预合成图层 | X 和 Y 缩放均设为 300% |
| `layer.centerAnchor` | Center Anchor Point in Layer Content | 10312 | 包含视频的 2D 素材或预合成图层 | 80×60 纯色层的锚点从 (0, 0) 移至 (40, 30) |
| `layer.toggleGuide` | Guide Layer | 3081 | 包含视频的 AV 图层 | 打开 Guide 开关 |
| `layer.toggleShy` | Shy | 2113 | 选中图层 | 打开 Shy 开关 |
| `layer.enableTimeRemap` | Enable Time Remapping | 2153 | 图层支持且尚未启用时间重映射 | 为预合成启用时间重映射并生成两个边界关键帧 |
| `layer.reverseTime` | Time-Reverse Layer | 2135 | 图层支持且尚未启用时间重映射 | 预合成的 Stretch 从 100% 变为 −100% |
| `layer.freezeFrame` | Freeze Frame | 3695 | 满足上一项且 CTI 位于图层时间范围内 | 在两个合成时刻保持源的 1.5 秒帧 |
| `mask.new` | New Mask | 2367 | 支持蒙版的 AV 图层 | 创建一个蒙版 |
| `mask.removeAll` | Remove All Masks | 2369 | 已有蒙版的 AV 图层 | 蒙版数量从 1 降至 0 |
| `text.createShapes` | Create Shapes from Text | 3781 | 非空文本图层 | 生成包含字形轮廓的形状图层并隐藏源文本 |
| `keyframe.easyEase` | Easy Ease | 2509 | 选中支持贝塞尔插值的关键帧 | 不透明度关键帧的入点和出点影响度均设为 33.33% |
| `keyframe.easyEaseIn` | Easy Ease In | 2510 | 选中支持贝塞尔插值的关键帧 | 入点影响度设为 33.33% |
| `keyframe.easyEaseOut` | Easy Ease Out | 2511 | 选中支持贝塞尔插值的关键帧 | 出点影响度设为 33.33% |
| `keyframe.toggleHold` | Toggle Hold Keyframe | 2226 | 选中支持保持插值的关键帧 | 首个关键帧设为 Hold，帧间不透明度保持为 25 |
