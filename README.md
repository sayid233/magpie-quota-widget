# Magpie Quotas — Raycast Widget

A minimal [Raycast Widget](https://developers.raycast.com/api-reference/widget) that displays the remaining quota percentage of your connected [Magpie](https://usemagpie.ai) providers directly in Raycast Root Search.

## Features

- **Clean ring gauges (`Widget.Gauges`)**: shows only each connected provider's icon, name, and quota reading — percentage for plan-based providers (`> 30%` green, `10%–30%` orange, `≤ 10%` red) and balance with Magpie's exact unit (e.g., `¥5.60`, `$12.34`) for pay-as-you-go providers.
- **Configurable percentage display**: switch between **Remaining (%)** and **Used (%)** directly in the widget's settings (**Configure Widget** / **Manage Widgets**).
- **Local-only reads**: reads Magpie's local cache/config files (`~/.cache/magpie/providers-state.json`, `~/.config/magpie/providers.json`, `~/.config/magpie/quotas.json`) without calling upstream provider APIs or triggering extra quota polls.
- **Auto-filtered connected providers**: automatically shows enabled & ready providers and merges multi-account providers into one gauge (preferring the active account).
- **Live updates**: refreshes automatically on local file changes while visible, plus a `1m` background refresh interval when hidden.
- **Cross-platform**: supports Windows and macOS.

## Requirements

- [Raycast](https://www.raycast.com/) with Widget API support (`@raycast/api >= 2.16.0`)
- [Magpie](https://usemagpie.ai) installed and connected to at least one provider
- Node.js & npm

## Installation & Usage

```bash
git clone https://github.com/sayid233/magpie-quota-widget.git
cd magpie-quota-widget
npm install
npm run dev
```

Then in Raycast:

1. Run **Manage Widgets** (or **Import Extension** and select this folder).
2. Find **Magpie Quotas** and press Enter to add it to Root Search.
3. Resize the widget card (`Ctrl +` / `Ctrl -` on Windows, `⌘ +` / `⌘ −` on macOS) to show 1 to 4 providers per page.

For a production build:

```bash
npm run build
```

## License

MIT
