# 第三方软件与项目资源

本仓库不打包 DSH、微信客户端、上游采集器、模型权重或聊天数据库。运行时通过已安装的宿主及外部程序协作，没有需要随项目安装的 npm 依赖。

| 组件 | 关系 |
| --- | --- |
| DeepSeek Harness | 提供插件加载、侧栏、布局、连接校验和本机 Web 服务 |
| [dsh-better-wechat](https://github.com/CH3SH-LC/dsh-better-wechat) 0.6.0 | 单独安装。读取其 JS 桥接模块与 Python 后端。本机核对的上游包声明 `MIT AND Apache-2.0`，请查阅对应版本的许可文件 |
| Node.js、Python、Windows PowerShell、WPF | 各自独立的运行环境。Python 的 `zstandard` 为可选模块，用于解析部分压缩提及信息 |
| Ollama、DeepSeek API | 可选模型服务。模型、服务、费用和数据处理规则由相应提供者决定 |

项目名称中的微信、WeChat 和 DeepSeek 仅用于说明兼容对象。项目图标 `assets/loop.png` 随本项目按 [MIT](LICENSE) 授权。文档截图来自本仓库的离线演示，使用虚构数据。
