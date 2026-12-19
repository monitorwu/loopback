# 架构与数据流

[使用指南](usage.md) · [隐私说明](../PRIVACY.md) · [测试方法](../CONTRIBUTING.md)

```mermaid
flowchart LR
  U["dsh-better-wechat 0.6.0"] --> P["source.py"]
  P -->|NDJSON| R["reader.js"]
  R --> C["core.js 与 review.js"]
  C --> H["index.js 宿主服务"]
  C -. 可选 .-> M["本地模型或 DeepSeek"]
  H <--> S["state.json"]
  H --> W["client.js 侧栏与网页悬浮球"]
  H --> D["desktop.ps1 置顶提醒"]
  H -->|预览或维护| T["storage.py"]
  T <--> L["retention.json"]
```

## 一次同步

1. `cordis.patch.yml` 注册插件。`lib/index.js` 的 `apply` 绑定宿主生命周期，`createService` 从本地状态恢复任务。每 10 秒检查提醒、同步计划与过期任务。另按 UTC+8 的自然日设置午夜定时器，首次加载、唤醒和访问视图时补做清除。停用时中止当前工作，宿主卸载时释放计时器。
2. `lib/reader.js` 先检查上游版本，通过其 `lib/bridge.js` 获取状态目录。Python 子进程从标准输入接收配置，逐行返回消息和最终摘要。`lib/source.py` 在读取时检查索引或导出、来源与上游偏好版本。
3. `lib/core.js` 筛选收件人、解析中文时间、拆分分句。规则任务用消息标识和分句序号的散列去重。`lib/review.js` 处理改期和疑似完成，并按授权范围选择模型候选。模型返回的关联目标被限制在对应会话的任务集合。
4. 宿主核对账号后合并结果，保留手动编辑，写入临时文件再重命名。读取失败时显示警告。修改消息来源会主动重建清单。任务与快照各自维护保留期限。
5. `lib/client.js` 在 DSH 侧栏和悬浮层渲染清单。`lib/windows.js` 调用 `windows.ps1` 管理登录启动与探测微信运行状态。`desktop.ps1` 通过标准输入接收提醒，通过标准输出返回确认或忽略操作。

## 本机接口

| 路由 | 用途 |
| --- | --- |
| `GET /loopback-wechat/api` | 读取视图，带上次 `x-loopback-revision` 且内容未变时返回 204 |
| `POST /loopback-wechat/api` | 接收 JSON 操作，包括设置、同步、编辑、确认、忽略、清空和快照维护 |
| `/loopback-wechat/icon.png` | 向通过宿主校验的请求提供项目图标 |

路由先调用 DSH 的连接校验。API 另检查本机 Host、`x-loopback: 1` 和存在时的 Origin 主机。客户端不接收内部账号、忽略索引或过期索引。部署时请保留 DSH 的鉴权，不向公网转发该接口。

## 快照维护

`lib/storage.py` 区分预览、登记、批量清理与逐份删除。单份请求携带预览返回的候选标识，不接收文件路径。后端在刷新锁、采集锁与导出锁内再次检查活动来源。登记只接受本轮新建且成功读取的快照。预览根据账号、策略与目录清单生成指纹。手动清理要求用户确认、服务端五分钟内的有效预览和匹配的指纹。删除前再次检查归属、锁、目录边界与内容变动。自动清理还受维护间隔限制。

`demo.html` 使用独立的模拟宿主和内存数据，对接同一个 `lib/client.js`。演示不会验证真实 DSH 生命周期、上游采集或系统权限。
