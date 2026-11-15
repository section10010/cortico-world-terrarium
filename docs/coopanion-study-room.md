# Coopanion 书房水箱面板链接补丁

这是本机书房定制组件的可选修复，保存在生态箱 fork 中便于重装。它不属于 Terrarium World 的运行时代码，也不会随 World 安装自动应用。

适用于包含 `src/study-room-service.mjs` 的 `cortico-world-desktop-pet` 组件。运行时修复已在 Coopanion 0.2.20、桌宠组件 0.2.0 的书房定制环境验证；其他安装若没有该文件，无需应用。

## 修复内容

水质卡片的“打开生态箱完整面板”原先指向 `/coopanion/#/provider/world%3Aterrarium`。`/coopanion/` 由应用内部窗口处理，外部浏览器访问会出现 `Cannot GET /coopanion/`。

[补丁](../patches/coopanion-study-room-aquarium-link.patch) 仅将 `coreUrl` 改为 `/#/provider/world%3Aterrarium/water`，沿用配置中的本机协议、主机和端口，直接打开水箱面板。

## 应用与恢复

先在本仓库根目录记录补丁绝对路径：

```powershell
$aquariumLinkPatch = (Resolve-Path 'patches/coopanion-study-room-aquarium-link.patch').Path
```

进入待修复的 `cortico-world-desktop-pet` 组件目录。桌面安装中通常位于 `<Coopanion 安装目录>/resources/app/node_modules/cortico-world-desktop-pet`。检查上下文匹配后备份并应用：

```powershell
git apply --ignore-space-change --check "$aquariumLinkPatch"
if ($LASTEXITCODE -ne 0) { throw '补丁不匹配，请检查组件版本或是否已经修复。' }
Copy-Item -LiteralPath 'src/study-room-service.mjs' -Destination ('src/study-room-service.mjs.backup-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
git apply --ignore-space-change "$aquariumLinkPatch"
if ($LASTEXITCODE -ne 0) { throw '应用失败，请检查原文件与备份。' }
```

通过 Coopanion 的正常重启入口重新加载 Core，再关闭并重新打开水质卡片。若组件升级后上下文不匹配，应重新核对源码；不要强行应用。应用更新可能替换这处本机修改。

需要撤销时，在同一组件目录执行：

```powershell
git apply --ignore-space-change --reverse --check "$aquariumLinkPatch"
if ($LASTEXITCODE -ne 0) { throw '无法直接撤销，请检查组件源码或使用对应备份恢复。' }
git apply --ignore-space-change --reverse "$aquariumLinkPatch"
```

## 运行时记录与补丁状态

2026-11-15 已记录的本机运行时结果：真实水箱状态接口返回实时数据，新入口及 WebUI 脚本均返回 HTTP 200，水箱面板已注册。Core 经正常重启恢复就绪。

补丁文件的夹具校验未通过，尚未确认其可应用性；应用前应按上面的步骤检查上下文并备份。

补丁不修改模拟数据或暂停设置。未发布新的 npm 版本。
