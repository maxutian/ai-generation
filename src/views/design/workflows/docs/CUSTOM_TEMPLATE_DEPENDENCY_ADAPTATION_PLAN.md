# 自定义模板依赖适配与确认列打通计划与收口记录

## 1. 背景

本轮工作的目标是把 workflow runtime 从“只判断依赖数量”的占位实现，升级为：

- 可解析前置模块真实输出
- 可驱动 automation 真实生图
- 可把 automation 结果汇总到右侧确认列

实现过程中保持以下约束不变：

- 不改后端接口
- 不新增 workflow schema 字段
- 依赖仍以 `bindings + sourceOutputKey` 为准
- 右侧确认列仍然是固定页面能力

## 2. 里程碑完成情况

### Milestone 1

已完成运行态基础模型与共享工具：

- `WorkflowImageAsset` 支持 `local-file | oss | demo`
- `WorkflowPreflightRuntimeState` 升级为富运行态快照
- 新增确认列素材结构 `WorkflowConfirmationMaterial`
- 新增 `utils/workflow-runtime-utils.js` 负责依赖解析、prompt 渲染、懒上传和确认列素材转换

### Milestone 2

已完成前置列真实运行态输出：

- `preflight-workbench/index.vue` 能发出 `outputCount`、`selectedOutputCount`、`textOutputCount`
- 同时输出 `outputImages`、`selectedOutputImages`、`textOutput`
- demo SVG 结果显式标记为 `demo`

### Milestone 3

已完成自动化依赖解析与真实生图：

- `automation-workbench.vue` 真实解析 binding
- 本地参考图按需上传 OSS
- prompt token 被替换成稳定的图片引用标签
- automation 结果通过 `generateQueue` 回填

### Milestone 4

已完成确认列接入与结果汇总：

- `runtime.vue` 维护 `selectedAutomationImageIds` 和 `detailMaterialList`
- `automation-workbench.vue` 支持 `selectedImageIds` 输入和 `selection-change` 事件
- `final-image-confirmation.vue` 接入 workflow runtime，支持预览、移除和打包下载

### Milestone 5

本次收口完成：

- 更新 `ADD_MODULE.md`
- 更新 `WORKFLOW_DESIGN.md`
- 新增本计划文档
- 重新执行构建回归

## 3. 当前已落地规则

### 3.1 运行态图片来源

统一分为三类：

- `local-file`
- `oss`
- `demo`

其中 `demo` 只允许预览，不允许作为 automation 参考图。

### 3.2 依赖判定状态

当前 binding 解析状态固定为：

- `ready`
- `missing`
- `deleted`
- `demo-only`

其中：

- `deleted` 表示上游模块已不存在，但引用仍保留以便用户修复
- `demo-only` 表示上游只有演示图，没有可真实消费的参考图

### 3.3 Prompt Token 语义

模板 token 固定使用：

- `{{binding.xxx}}`
- `{{field.xxx}}`

图片 token 在最终 prompt 中会替换成：

- `参考图N`
- `输入图N`

### 3.4 确认列汇总规则

当前确认列只汇总 automation 结果：

- `includeInFinalConfirmation !== false` 才允许进入确认列
- `selectable === false` 时只展示结果，不提供勾选操作
- `detailMaterialList` 是确认列顺序真源

## 4. 验证记录

2026-04-24 已重新执行：

```bash
npm run build
```

结果：

- 构建通过

## 5. 本期边界与暂不处理项

本期明确不处理：

- 不改后端接口
- 不接 `/v1/imagen/edit`
- 不补 preflight 自身真实 AI 生图
- automation 暂时沿用后端默认模型
- 确认列当前不汇总 preflight 结果

## 6. 后续可扩展方向

后续若继续迭代，可以在当前基础上考虑：

- preflight 真实 AI 生图链路
- automation 模型配置下放或页面级统一配置
- 确认列更多批量操作
- 运行态持久化与恢复
