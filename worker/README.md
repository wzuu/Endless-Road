# 静态版天地榜

Worker 处理匿名身份、昵称和单局成绩，D1 保存玩家、已同步旅程及每命格的个人最优成绩。接口位于 `/api/v1` 下。

- `GET /health` 检查数据库
- `POST /players` 创建匿名玩家，返回一次性展示的 bearer token
- `PATCH /players/me` 修改昵称，需要认证
- `POST /runs/sync` 同步单局累计成绩，需要认证
- `GET /leaderboard?metric=distance&limit=100` 查询榜单，携带 token 时同时返回个人名次
- `GET /leaderboard/me` 查询个人成绩，需要认证

metric 支持 distance、kills、bossKills；fate 支持 immortal、banner、genius、all，省略为综合榜。同分按玩家编号稳定排序。每人每个榜单仅展示最高单局成绩，零分不入榜。玩家凭证以 SHA-256 摘要保存。同步使用 runId 和 sequence 去重，拒绝命格变化和成绩倒退。

## 部署

在本目录安装依赖和构建：

```sh
npm ci
npm run build
npx cf auth login
```

确认 Cloudflare 账号中 `3kkk.cn` 区域以及 Worker 与 D1 的创建权限。创建或复用名为 `endless-road-leaderboard` 的 D1 数据库，取得其 ID，执行：

```sh
npx cf d1 migrations apply <数据库ID> --dir migrations
npm run deploy
```

配置中的 D1 绑定按数据库名称查找。用户域名配置为 `endlessroad-rank.3kkk.cn`，也可以通过 Workers 的 workers.dev 地址访问。部署完成后请求 `https://endlessroad-rank.3kkk.cn/api/v1/health` 检查绑定与表结构。开发站点可通过 `window.roadLeaderboardAPI` 指向本地 Worker；生产游戏入口在 `score-cloud.js`。

浏览器跨域仅开放 GitHub Pages 来源及本机开发源。排行榜接口通过基础数值与单局进度校验。静态游戏无法验证玩家本机模拟是否被修改，竞技性质的权威服务仍由独立云端版提供。

## 昵称审核

昵称格式与内容规则由浏览器和服务端共享，所有写入由 Worker 重新检查。禁止冒充身份、广告引流、联系方式、辱骂骚扰、色情、仇恨歧视、威胁及违法交易，并检查下划线、数字替代与重复字符规避。展示旧账号时再次校验，不合规昵称显示为无名剑客加编号。
