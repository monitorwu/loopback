# 参与开发

欢迎改进识别规则、界面、无障碍体验、文档和测试。讨论与评审请遵守[行为准则](CODE_OF_CONDUCT.md)。安全问题请使用[私密报告流程](SECURITY.md)。

## 本地运行

使用 Node.js 22+、npm 与 Python 3.10+。从源码仓库根目录执行，无需 `npm install`。

```sh
npm test
npm run check
npm run verify
```

- `test` 使用 Node 内置测试运行器。它也会启动 Python 的快照维护测试。未提供上游目录时跳过两项集成测试。真实文件锁集成测试及依赖 Windows 锁的 Python 用例仅在 Windows 上运行。
- `check` 检查 JS 和 Python 语法、PowerShell 文件编码、版本、Markdown 相对链接和 npm 实际打包清单。
- `verify` 依次执行上述两组检查。GitHub Actions 还会用 Windows PowerShell 解析脚本，不创建启动项。
- 双击 `demo.html` 可手动检查面板、悬浮球、完成与恢复、修改时间、模拟清理和刷新重置。

## 可选上游集成测试

只使用可信的 dsh-better-wechat 0.6.0 安装目录。测试会加载其本地代码，在临时目录建立虚构索引，验证分页、长消息、七天窗口和忽略名单。无需登录微信。

Windows PowerShell 示例（按实际安装位置调整）。

```powershell
$env:LOOPBACK_WECHAT_PLUGIN = Join-Path $HOME '.dsh\profiles\desktop\node_modules\dsh-better-wechat'
$env:LOOPBACK_PYTHON = (Get-Command python.exe).Source
npm run verify
```

在 Linux 上可执行 `LOOPBACK_WECHAT_PLUGIN=/path/to/dsh-better-wechat npm run verify`。未设置 `LOOPBACK_PYTHON` 时，测试默认调用 Windows 的 `python` 或其他系统的 `python3`。

## 提交改动

1. 阅读[架构说明](docs/architecture.md)，从最新主分支创建主题分支。涉及数据来源、对外请求或删除范围时，先描述边界与失败处理。
2. 使用虚构样例编写可复现的测试。时间用例明确消息发送时刻和时区。文件操作放在独立临时目录，结束时清理。
3. 新增运行文件时同步检查 `package.json` 的 `files`。改动用户可见行为时更新指南与变更记录。Windows 脚本保持 UTF-8 BOM。
4. 运行 `npm run verify` 和 `git diff --cached --check`。逐项检查暂存区，排除真实聊天、截图、环境文件、密钥、索引与快照。
5. PR 中说明影响、测试环境和未验证项。界面改动请附离线演示截图。提交的代码和资源应可按本项目的 [MIT 许可](LICENSE) 分发。
