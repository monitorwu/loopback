# 维护与发布

## 首次建立仓库

建议仓库名为 `dsh-loopback-wechat`，简介可用「在 DeepSeek Harness 中整理近七天的微信待办，支持中文截止时间识别与分级提醒」。建议主题为 `dsh`、`wechat`、`todo`、`reminder`、`local-first`。

1. 创建空的 GitHub 仓库，避免生成重复的 README 或许可证。在本地执行 `git status`、`git log -1` 和 `git remote -v` 核对分支、作者和目标。
2. 从源码 ZIP 开始时，先在解压后的根目录执行 `git init -b main`、`git add .`，检查 `git diff --cached --stat` 后用自己的 Git 身份提交。已有本地提交则跳过。
3. 用 `git remote add origin <仓库地址>` 绑定空仓库，再执行 `git push -u origin main`。若远端已有历史，应先获取并核对，避免强制覆盖。
4. 在 GitHub 设置中开启 Issues、Actions 与私密漏洞报告。首次检查通过后，可为 main 设置合并前检查。进入仓库首页检查中英文文档、两张截图和模板。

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
