# 维护与发布

## 更新现有仓库

1. 从 GitHub 克隆仓库，运行 <code>git remote -v</code> 和 <code>git status</code> 核对目标及本地改动。确保根目录直接包含 package.json、lib、assets、docs、scripts、test 和 .github。
2. 请在本地仓库内编辑，使用 Git 提交，避免逐个上传文件或将外层交付目录直接上传。保留以点开头的配置文件和完整子目录。
3. 提交前运行 <code>git diff --cached --stat</code>，确保不含 ZIP、TGZ、Git 备份、校验文件或本机数据。在主题分支推送并提出 Pull Request，避免强制推送。
4. 合并后从 GitHub 重新克隆到空目录，验证离线演示、安装指南、图标和测试。确认 Actions 已执行。

## 版本检查

- 同步更新 `package.json`、中英文 README 和 `CHANGELOG.md`。如有协议或状态变动，说明升级、回退和数据迁移方式。
- 从干净检出运行 `npm run verify`。另在有上游 0.6.0 的受控环境运行[集成测试](../CONTRIBUTING.md)。用 `demo.html` 验证首次显示、完成和恢复、悬浮球、模拟清理及刷新重置。
- Windows 发布前，在隔离的测试配置下核对 DSH 加载、置顶模式、退出与登录自启的撤销。不要为验证清理而操作真实快照。
- 检查 `git ls-files` 和 `npm pack --dry-run`。确认无私人数据、生成包和未授权素材。核对 `LICENSE` 及[第三方说明](../THIRD_PARTY_NOTICES.md)。

## 生成发布附件

推送与包版本一致的 `vX.Y.Z` 标签，或手动运行 Verify 工作流。测试通过后，工作流生成以下附件供下载。手动运行适合预审，正式发布时请用标签对应的产物。

| 文件 | 用途 |
| --- | --- |
| `dsh-loopback-wechat-X.Y.Z-source.zip` | 完整 Git 源码快照，含测试、开发脚本和协作配置。解压后可从 DSH 加载 |
| `dsh-loopback-wechat-X.Y.Z.tgz` | npm 打包的插件与文档。解压后选择 `package/` 目录。开发脚本与测试只在源码中提供 |
| `SHA256SUMS` | 两份压缩包的 SHA-256，可用 PowerShell 的 `Get-FileHash` 比对或用 `sha256sum -c SHA256SUMS` 校验 |

工作流只上传 Actions 构件。维护者下载并解开构件后，在 GitHub Releases 中核对标签与变更说明，附上两个包和校验文件，再决定发布。仓库保留 `private: true` 以阻止意外发布到 npm。
