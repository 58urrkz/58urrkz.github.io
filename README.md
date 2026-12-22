# 尹康的 Go 作品集

## 网站

[在线浏览个人作品集](https://58urrkz.github.io/)

解压后，双击 dist/index.html 可离线浏览。公开站点与离线版提供 50 个 Go 任务争抢单座的实测回放。实验室底部可展开 SeatLock 三维架构，支持 WebGL 的桌面 HTTP 或 HTTPS 环境会加载模型，其他设备可使用轻量 SVG。浏览器没有连接数据库时，挂单和回滚页会明确标为模拟。

## 本地面试演示

在本机安装的 PowerShell 7 中进入此目录，运行以下命令。

```powershell
pwsh -File .\labserver\local.ps1
```

打开 [本机 Go 实验室](http://127.0.0.1:36594/lab.html#trace)，选择锁策略并点「实时运行 Go」。切换到挂单撮合或事务回滚也会使用本机服务。结束时回到终端按 Enter。浏览器抢座动画、订单生命周期及租赁结算三个原有标签仍为模拟。

启动器使用 Go 1.25 或更新版本、E:/xuexi1/MySQL/bin/mysqld.exe 和 C:/Program Files/Redis/redis-server.exe。首次运行编译程序，修改 Go 源码后在 labserver 目录重新执行 `go build -o yk-lab.exe .`。启动器仅使用本机回环端口 36592、36593 和 36594。在临时目录新建测试数据，结束后清理该目录。请勿把它指向生产数据库。

## 自动验收与数据更新

安装 Node.js 后使用下方命令检查三种锁、同价挂单、正常结算、重复提交和事务回滚。

```powershell
pwsh -File .\labserver\local.ps1 -Verify
```

默认不改动回放文件。仅当要替换采样时才在运行验收前设置环境变量 YK_RECORD 为 1，同时在 dist/experiments.js 中更新采样日期与环境，结束后清除该变量。

每个并发实验由 Gin 接收一次 HTTP 请求，启动 50 个 goroutine，使用 MySQL 条件更新与不同锁策略，通过 SSE 返回数据。Go 服务限制同时两个实验和每 500 毫秒一次请求，最多 100 个任务，数据库池上限 16。P50、P95、P99 为各任务耗时排序后的向上取整分位数。数据不能与 SeatLock 旧版 k6 HTTP 压测相互替换。

## 维护

- dist/index.html 是首页及公共页头、页脚模板，运行 `node pages.cjs` 重新生成各个子页。正文见 dist 目录中各功能脚本。
- 运行 `node check.cjs` 核对链接、脚本与已录制数据。推送到 GitHub 的 `main` 分支后，Actions 会执行同样的检查，并将 `dist` 目录发布到 GitHub Pages。
- rig.js 是 Three.js 模型源码。已附 dist/rig.bundle.js 和许可证。需要修改模型时使用 Node.js 和 `npm install --no-save three@0.187.0 rolldown@1.4.0`，再执行 `npx rolldown rig.js --format iife --minify --file dist/rig.bundle.js`。
- GitHub 动态为已核实的公开提交快照。源码阅读器固定到对应公开提交，避免行号随分支变更而偏移。
- 网站问答仅检索本地公开材料。默认沿用原网站 noindex 设置，网址可以直接分享，未加入访客跟踪。
