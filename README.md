# OneFlow

OneFlow 是一个以行动为核心的个人任务工作台，把零散想法整理为可执行任务，并把任务放进今天、项目和日历中。

## 当前版本

第一阶段实现：

- 快速捕捉与自然语言日期/耗时解析
- 收件箱整理
- 今日任务和时间线
- 项目列表与看板
- 周日历与待安排任务
- 全局搜索和命令面板
- 任务详情编辑、完成与撤销
- IndexedDB 本地持久化
- JSON 导入与导出

## 开发

```bash
pnpm install
pnpm dev
```

构建与测试：

```bash
pnpm build
pnpm test
```

## 产品文档

- [产品与竞品设计](product-design.md)
- [MVP 需求与验收标准](docs/product-requirements.md)
- [技术与界面架构](docs/architecture.md)

## 数据与隐私

首版数据只保存在浏览器 IndexedDB 中。项目不会提交或推送 Token、密码、Cookie、私钥或其他身份鉴权信息。