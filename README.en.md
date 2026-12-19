# Loopback for WeChat

[简体中文](README.md) · [Privacy](PRIVACY.md) · [Contributing](CONTRIBUTING.md) · [License](LICENSE)

**dsh-loopback-wechat 0.3.5** is a third-party DeepSeek Harness (DSH) plugin. It turns incoming text from the last seven days of a local WeChat snapshot into an editable checklist. The UI and task extraction rules primarily target Chinese. The plugin does not send WeChat messages.

![Fictional tasks in the offline demo](docs/preview.png)

## Try it offline

Extract the entire repository and open [demo.html](demo.html) in a browser. Check a task, edit a deadline or open the blue reminder bubble. Reload to reset the fictional data. The demo uses no account, network, or real snapshots.

## Install

1. Use a bundle-capable DSH host with Node.js 22+ and Python 3.10+. Install [dsh-better-wechat](https://github.com/CH3SH-LC/dsh-better-wechat) **0.6.0** in the same DSH profile and finish indexing. The reader requires this exact version.
2. Keep the extracted directory in a stable location. Install it as a local plugin bundle in DSH by selecting the folder containing `package.json` and `cordis.patch.yml`. Fully restart DSH.
3. Open **微信待办 → 设置**. Uncheck **每日复盘和手动同步前刷新微信快照** to use existing snapshots only. Enable **启用本机定时读取和提醒** and save. Check the snapshot timestamp after the first sync.

Scheduled reading and AI are initially off. Once enabled, daily refresh can trigger a full upstream capture on Windows. The 30-minute check only looks for newer local data. Keep DSH running. Windows desktop reminders require PowerShell 5.1 and WPF.

Use **返回主页** in the panel or expanded reminder list to return to the first page of all tasks. Unsaved form edits require confirmation before leaving.

## Limitations and privacy

- Verify inferred deadlines. Dates use UTC+8. Alerts occur at 24, 12 and 1 hour before a deadline. Tasks disappear seven days after the message was sent or 48 hours after the deadline, whichever comes first.
- Completed, ignored and mention entries clear at the second midnight after entering their respective lists (Monday → Wednesday 00:00, UTC+8). Missed runs catch up on resume. Clearing a mention preserves its outstanding task and reminders.
- Under **存储 → 历史快照**, a confirmed per-row deletion can remove an inactive same-account snapshot irrespective of the automatic age or count thresholds. Active sources remain protected. Deletion permanently removes that snapshot's exports and database copies.
- Local state is stored in plain text under `$DSH_HOME/dsh-loopback-wechat`. Eligible plugin-initiated Windows snapshots are automatically pruned by default after seven days, keeping at least two complete snapshots. Disable automatic cleanup under **存储** if needed.
- Local rules are the default. Optional cloud analysis sends selected excerpts and related task data to DeepSeek after confirmation. Masking is incomplete. Never include private data in a public issue.

## Development

No npm installation or build step is needed. Run `npm run verify` from the source checkout. Set `LOOPBACK_WECHAT_PLUGIN` to a trusted upstream 0.6.0 directory to include the synthetic integration test. See the [Chinese user guide](docs/usage.md) and [architecture notes](docs/architecture.md).

Released under the [MIT License](LICENSE). Independently maintained, with no affiliation to WeChat or DeepSeek.
