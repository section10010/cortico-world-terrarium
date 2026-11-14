<!-- Owner: src/poster/, src/scene-adapters.ts, src/world.ts, scripts/build-poster-scenes.mjs, scripts/accept-poster.ts -->
# 本地双箱巡检

`terrarium_render_poster({})` 一次返回一张 1920×1080 PNG，左侧地箱、右侧水箱。`scale:2` 输出 3840×2160。两箱至少认领一箱即可；另一侧显示未认领，不会自动创建箱子。暂停状态保留并标在标题中。全程使用本地 Canvas，在在线和 `terrarium_offline` 模式下均可用。

地箱色带控制点为 **0/15/30/45/60/80/100**，格子右下角显示 `Math.round(soil.moisture)`。颜色仍使用原始浮点数。水滴严格读取植物现有 `dry`；种子无此字段，不另算物种阈值。健康严格 `<95` 的植物、水草、鱼和鱼卵显示心形；昆虫能量不算健康。同格两类告警可以共存。坐标左上为 `(0,0)`，x 向右、y 向下，两箱分别读取自己的 `capacity(state).size`。

已种植物或种子的格子保留清晰的水分数字底衬；空地数字缩小、淡显且不加底衬，避免把空地的 0 当成浇水提示。水箱格子居中显示物种名或简称（如水草、海藻、金鱼藻、苦草、莫丝、霓虹），鱼卵显示“霓卵”等；多对象共格以 `×N` 标总数，多个物种以 `+` 提示，优先显示水草。有健康告警时，物种文字在角标下方的空间居中，避免遮挡。

上方两箱场景按渲染器的实际表面范围叠加淡网格，左侧为 y 坐标，底部为 x 坐标；行列数分别读取各箱当前容量，与下方俯视格网使用相同的 `(x,y)`。告警图标在网格线之后绘制。

底部排程只读取地箱 `irrigation`，按 y、x 排序，最多 5 条，每条显示坐标、目标湿度和间隔；余下为 `+N`。出图不会修改排程或触发额外浇水。

文字回执始终含：

```json
{
  "warningCounts": {
    "dryCells": 0,
    "landLowHealthCells": 0,
    "waterLowHealthCells": 0
  }
}
```

以上为字段示例，数值不是实测结果。每项按告警类别分别去重格子，和图上摘要来自同一诊断结果；三项相加不是全部异常格子的去重数。未认领的一箱对应计数为零，须同时看 `habitats` 的认领状态。

默认 `saveLocal:false` 只返回 PNG 附件，不创建持久图片。`saveLocal:true` 才另存 World 数据目录的 `terrarium/posters/`；回执 `savedPath` 是逻辑相对路径，不泄露宿主完整路径。文件名独立生成，使用 `wx`，不接受任意输出路径。拍照和本地出图均不发送消息。

World 在串行队列中读取一次捕获时刻、按正常规则结算一次、克隆并本地保存实际状态；绘制和编码在退出队列后执行。正常结算仍可能产生现有生态事件。新工具不调用同步、图片服务器、排行榜或上报；后台在线功能是否运行仍由原设置控制。

安装使用支持当前平台的 `@napi-rs/canvas` 原生包。中文字体使用系统自带的微软雅黑、Noto CJK 等；无可用中文字体时切换英文标签，并在回执的 `warnings` 中报告 `FONT_FALLBACK`。不打包或下载字体。

## 构建与维护

`pnpm build:poster` 构建 `dist/poster-scenes.js`；`pnpm build:webui` 也先执行该步骤。该文件随 npm 包交付，消费者无需额外构建或安装 pnpm 补丁。场景来自实际锁定的 `terrarium-renderer@0.1.5` 静态入口；构建脚本仅为其土壤层添加 `soilPresentation:'moisture'` 和逐格 `color`，原始生物绘制逻辑与默认渲染不变，MIT 许可保留在 bundle 开头。WebUI 与海报共享 `src/scene-adapters.ts`。升级渲染器时必须审查兼容变更，源代码不匹配会直接停止构建。上游提供同等接口后可移除兼容步骤。

运行 `pnpm test`、`pnpm typecheck`、`pnpm typecheck:webui`、`pnpm build:webui`。工具/提示词修改后从 Cortico checkout 运行 `pnpm describe:extension packages/cortico-world-terrarium`，发布前运行 `pnpm check:extension packages/cortico-world-terrarium`。

## 真数据验收

```powershell
pnpm exec tsx scripts/accept-poster.ts --dataDir '本地数据目录/terrarium' --outDir '本地验收目录' --timezone Asia/Hong_Kong
```

从源码 checkout 执行该命令，只读取两箱存档，不推进副本、不改写实际生态状态、不读取凭据。必须读取到相同结算时刻的真实 **7×7 地箱 / 6×6 水箱**；保存 PNG、逐格水分/对象/告警核对表及结果，自动比较所有格子的底色、坐标和回执计数。最后还须目视核对 49 个水分整数、全部告警角标、五条排程、时间与昼夜；无实际图片目视核对不能宣称完整验收通过。私有验收数据保存在本地，不能提交 Git。规则边界、其他尺寸与 World 工具集成由独立测试覆盖。
