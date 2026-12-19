# 开发与验证

- [产品设计](../DESIGN.md)：问题定位、目标体验、边界与成功标准。
- [英文说明](../README.md) · [中文说明](../README.zh.md)

Host 从 `ctx.jobs` 读取启动时的活跃任务，并订阅后续注册、停止和结算事件，
通过 `/api/dsh-background-jobs.watch` SSE 推送给浏览器。

自 `0.2.0` 起，Client 侧不再自行注册 `sidebar.footer.action` 或维护独立样式与高度观测，
而是通过运行时 `ctx.inject(['sidebarActivityHub'], ...)` 弱连接 `@miorin/dsh-activity-hub`（v1 契约）：

- 仅当 `hub.surface.listVisible` 为 `true`（宽侧栏展开或窄轨弹出层打开）时开启 SSE 连接，收起时立即关闭连接并清空缓存。
- 任务归属通过 `ctx.sessions.list` 与 `ctx.workspaces.list` 解析，
  归属未归档会话的条目在 `onActivate` 中调用 `ctx.uiWorkspace.openSession`。
- 未检测到 `sidebarActivityHub` 时，在 `plugins.bundle.config` 详情页展示启用「侧栏中控台」的原生引导提示。

## 验证

```sh
pnpm install --frozen-lockfile
npm test
npm run check
npm pack --dry-run --json
```

在工作区根目录运行脚手架校验：

```sh
node tools/new-dsh-plugin/cli.mts --check plugins/dsh-background-jobs-sidebar
```
