# dsh-background-jobs-sidebar

[English](README.md)

汇总所有会话及共享任务中仍在运行或正在停止的后台任务，
并实时推送到左侧边栏的 **侧栏中控台**（`@miorin/dsh-activity-hub`）。

## 安装

适用于 DeepSeek Harness `0.3.0-rc.4`，需配合 `@miorin/dsh-activity-hub` 使用（推荐直接安装 **列表模块化改良计划**）。
如需独立安装，请在 **插件 → 添加插件** 中一并启用 `@miorin/dsh-activity-hub` 与 `@miorin/dsh-background-jobs-sidebar`。

## 使用

- 正在运行或正在停止的后台任务会以「后台」类型标平铺显示在侧栏「中控台」中（运行中为业务蓝点，正在停止为警告色圆点）。
- 点击归属明确且未归档的会话任务可直接跳回对应会话；共享任务或已归档会话任务仅作只读展示。
- 无内容时隐藏、默认展开与底栏高度自适应统一由 **侧栏中控台** 的设置控制。
- 未启用侧栏中控台时，本插件在详情页显示引导提示，不影响原生侧栏。

[开发与验证](docs/README.md)
