# 看盘软件云部署

纯 Python 标准库，无依赖。已改：PORT 读环境变量（云平台分配），本地 Clash 代理改为可选（云上直连腾讯/新浪/东财等源）。

## Render（免费，需登录）
1. 把本文件夹推到 GitHub 仓库（公开或私有均可）
2. render.com 登录 → New → Blueprint → 选仓库，自动读 render.yaml
3. 或 New → Web Service → Runtime Python，Build: true，Start: python3 server.py，Plan Free
4. 部署完得到 https://kanpan-xxxx.onrender.com 分享链接
免费版闲置会休眠，首次打开等约30-50秒。

## 注意
- 未包含 futu_config.json / tickdb_config.json（密钥不进公开站），富途/TickDB 功能云上关闭，其余行情源照常。
- X消息流原靠本地代理，云上直连 x.com 可能受限，抓不到会少显示不报错。
- watchlist 公开站默认禁止他人改写（代码已有保护）。
- 数据快照 json 为拉取时版本，实时行情走接口。
