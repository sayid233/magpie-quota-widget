# Magpie Quotas — Raycast Widget

[English](./README.md) | 简体中文

一个极简的 [Raycast Widget](https://developers.raycast.com/api-reference/widget)，用于在 Raycast 主搜索界面（Root Search）顶部直接展示你当前已连接的 [Magpie](https://usemagpie.ai) 供应商额度与余额。

## 特性

- **极简圆环展示（`Widget.Gauges`）**：卡片上只展示每个已连接供应商的**图标、名称和读数**，无多余信息干扰。
- **同时支持订阅额度与按量计费**：
  - **订阅 / 额度制供应商**：以圆环进度条和百分比显示，并按剩余比例自动着色（剩余 `> 30%` 绿色、`10%–30%` 橙色、`≤ 10%` 红色）。
  - **按量计费供应商**：直接显示余额，货币和单位与 Magpie 完全对齐（如 `¥5.60`、`$12.34`），余额 `≤ 0` 时自动标红提示。
- **支持切换「剩余用量 / 已用量」**：可在 Widget 设置中随时切换百分比显示模式。
- **只显示当前账号的额度**：选取与当前登录账号或密钥匹配的最新记录。切换账号后，如果 Magpie 还没有对应读数，显示 `—`。
- **过期提示**：额度窗口已重置、读数已满 24 小时或更新时间未知时，圆环和数值会变淡。将鼠标悬停在圆环上可查看原因和更新时间。手动填写的密钥余额不受 24 小时限制。
- **本地数据和图标**：读取 `~/.cache/magpie/providers-state.json` 和 `~/.config/magpie/quotas.json`，仅当状态文件缺失时才读取 `~/.config/magpie/providers.json`。优先使用自定义图标，其次使用从本机 Magpie 提取并缓存的图标。无需网络请求。
- **实时与后台刷新**：卡片显示期间监听本地文件变化实时更新，Raycast 隐藏时每 `1m` 后台静默刷新一次。
- **跨平台**：支持 Windows 与 macOS。

## 环境要求

- 支持 Widget API 的 [Raycast](https://www.raycast.com/)（`@raycast/api >= 2.16.0`）
- 已安装 [Magpie](https://usemagpie.ai) 并连接至少一个供应商
- Node.js 与 npm

## 安装方式

克隆仓库并安装依赖：

```bash
git clone https://github.com/sayid233/magpie-quota-widget.git
cd magpie-quota-widget
npm install
```

任选以下一种方式将扩展加载到 Raycast：

- **开发模式**（推荐首次使用）：
  ```bash
  npm run dev
  ```
- **正式构建**：
  ```bash
  npm run build
  ```
  也可以直接在 Raycast 中运行 **Import Extension** 并选择 `magpie-quota-widget` 目录。

## 使用说明

### 1. 添加 Widget 到主页

1. 打开 Raycast，运行 **Manage Widgets**（或进入 **Settings → Extensions → Magpie Quotas**）。
2. 找到 **Magpie Quotas**，按 `Enter` 添加到主搜索界面顶部的 Widget 栏。

### 2. 切换「剩余用量 / 已用量」

1. 在 Raycast 主搜索界面（保持搜索框为空），选中顶部的 **Magpie Quotas** 卡片。
2. 按 `Ctrl + K`（macOS 为 `⌘ + K`）打开操作菜单，选择 **Configure Widget**（也可以在 **Manage Widgets** 或扩展设置页中修改）。
3. 在 **Percentage Display Mode** 下拉项中选择：
   - **Remaining (%)**（默认）：显示剩余额度百分比。
   - **Used (%)**：显示已用额度百分比。

按量计费供应商始终按 Magpie 的原生单位显示余额。

### 3. 调整大小、排序与翻页

最多支持展示 **12 个已连接供应商**：

| 卡片宽度 | 单页显示数量 | 最多可翻看总数（最多 4 页） |
| --- | --- | --- |
| 1/4 宽 | 1 个 | 4 个 |
| 1/3 宽 | 2 个 | 8 个 |
| 1/2 宽 | 3 个 | 12 个 |
| 2/3 宽 / 3/4 宽 / 全宽 | 4 个 | 12 个 |

- **调整宽度**（顶部 Widget 栏有 2～3 个卡片时生效）：在主搜索界面选中卡片后按 `Ctrl +` / `Ctrl -`（macOS 为 `⌘ +` / `⌘ -`），或直接用鼠标拖动相邻两张卡片之间的缝隙。
- **调整位置**：在主搜索界面直接左右拖动卡片，或按 `Ctrl + K`（`⌘ + K`）选择 **Move Left / Move Right**。
- **翻页查看**：选中卡片后按 `Ctrl + Shift + ↑` / `Ctrl + Shift + ↓`（macOS 为 `⌘ + ⇧ + ↑` / `⌘ + ⇧ + ↓`）。

### 4. 卡片快捷操作

选中卡片后按 `Ctrl + K`（macOS 为 `⌘ + K`）：

- **Refresh Quotas**（主操作 / 直接按 `Enter`）：立即重新读取 Magpie 本地数据。
- **Open Magpie**：打开 Magpie 客户端。

如果某个供应商刷新失败，组件会在能确认账号一致时保留上次读数并将其淡化，其他供应商仍可正常更新。组件会自动重试。**Refresh Quotas** 只重新读取本地文件；如需更新源数据，请在 Magpie 中刷新。

## 隐私说明

本扩展仅以只读方式读取你本机的 Magpie 配置文件（`~/.config/magpie/` 与 `~/.cache/magpie/`），不读取任何 API Key / Token，不向任何模型供应商发起网络请求，也不上报任何遥测数据。

## 许可证

[MIT](./LICENSE)
