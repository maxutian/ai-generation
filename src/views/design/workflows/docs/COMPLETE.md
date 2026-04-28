# 自定义模板依赖适配与确认列打通里程碑拆分

## 总目标

- 将当前 workflow runtime 从“只判断依赖数量”升级为“能解析前置模块真实输出，驱动 automation 生图，并把结果汇总到右侧确认列”。
- 复用现有 `imageStudio.js`、`generateQueue`、`product-shot-automation.vue`、`final-image-confirmation.vue` 的链路，不改后端接口。
- 不新增 workflow schema 字段；依赖仍以 `bindings + sourceOutputKey` 为准，确认列仍是固定页面能力。

## Milestone 1: 运行态基础模型与共享工具

### 目标

- 先把运行态需要共享的数据结构和工具层打稳，避免后续在 `preflight`、`automation`、`runtime` 三处重复拼对象。

### 任务

- 升级 `WorkflowPreflightRuntimeState`，从 count-only 扩成富状态快照。
- 新增统一图片资产类型，覆盖本地上传、OSS 结果、演示占位图三种来源。
- 新增确认列素材类型，统一 `detailKey/id/url/ossPath/mimeType/description/variantIndex/sourceKey/sourceTitle` 数据结构。
- 新增运行态工具方法：
  - 依赖输出解析
  - prompt token 渲染
  - 图片资产归一化
  - 本地图片懒上传 OSS
  - automation 结果转确认列素材

### 涉及文件

- `src/views/design/workflows/types/workflow.ts`
- `src/views/design/workflows/utils/workflow-rich-text-utils.js`
- `src/api/imageStudio.js`
- `src/views/design/workflows/utils/workflow-runtime-utils.js`

### 验收标准

- 类型层已经能表达 `local-file`、`oss`、`demo` 三类图片来源。
- 后续模块可以直接消费统一的运行态结构，不再只拿到数量。
- prompt 渲染工具能够区分文本依赖和图片依赖。

## Milestone 2: 前置列输出真实运行态

### 目标

- 让 `preflight-workbench/index.vue` 不只发“依赖满足数量”，还要发出 automation 真正可消费的输出内容。

### 任务

- 将前置模块输入图片、本地输出图片、手动上传结果图统一存成共享图片资产。
- 本地上传结果保留 `File` 引用，不立即强制上传 OSS。
- 当前演示 SVG 结果图显式标记为 `demo`，允许预览，但不能作为 Gemini 参考图。
- 在 `runtime-state-change` 事件里输出：
  - `outputCount`
  - `selectedOutputCount`
  - `textOutputCount`
  - `outputImages`
  - `selectedOutputImages`
  - `textOutput`
- 保持编辑器 `readonly` 预览不变，不把真实执行逻辑带回模板编辑态。

### 涉及文件

- `src/views/design/workflows/components/preflight-workbench/index.vue`
- `src/views/design/workflows/editor.vue`
- `src/views/design/workflows/runtime.vue`

### 验收标准

- 单图、多图、文本输出都能在 runtime state 中拿到真实值。
- demo 图不会被后续 automation 当成合法参考图。
- 编辑页行为保持当前 disable 语义，没有回归。

## Milestone 3: 自动化依赖解析与真实生图

### 目标

- 把 `automation-workbench.vue` 从占位 UI 改成真实可执行链路，打通依赖解析、prompt 渲染、入队生图、结果回填。

### 任务

- 基于 `bindings + sourceOutputKey` 解析每个 automation 模块的真实依赖。
- 处理不同依赖类型：
  - `text` 直接产出文本
  - `selected` 产出单张图片
  - `selected_list` 产出选中图片列表
  - `all_results` 产出全部结果列表
- 对 `local-file` 图片执行懒上传 OSS，并把成功返回的 `ossPath` 回填到 runtime cache。
- 将 prompt 中的图片依赖 token 替换成稳定引用标记，如 `参考图1`。
- 接入 `generateQueue`，实现“一键生成”：
  - 只处理依赖满足且未失效的模块
  - 每个模块维护独立 `images/error/taskId/runId`
  - 按 `resetOnRegenerate` 控制覆盖还是追加
- 在模块卡片内展示真实状态：
  - 待补素材
  - 排队中
  - 生成中
  - 失败
  - 已完成

### 涉及文件

- `src/views/design/workflows/components/automation-workbench.vue`
- `src/store/generateQueue.js`
- `src/api/imageStudio.js`
- 共享 runtime helper 文件

### 验收标准

- automation 可以真实向后端发起生图请求。
- 单图、多图、文本依赖都能正确参与 prompt 和 `ossRefPaths` 组装。
- 上游删除、demo 图、OSS 上传失败时，模块会阻塞并给出清晰错误文案。

## Milestone 4: 确认列接入与结果汇总

### 目标

- 让 runtime 页的右侧确认列从“固定占位说明”变成真正可汇总 automation 结果的工作区。

### 任务

- 在 `runtime.vue` 中维护：
  - `selectedAutomationImageIds`
  - `detailMaterialList`
- 让 `automation-workbench.vue` 新增：
  - `selectedImageIds` 输入
  - `selection-change` 事件
- 仅当 `result.includeInFinalConfirmation !== false` 时，允许加入确认列。
- 当 `result.selectable === false` 时，展示结果但不提供加入确认列操作。
- 复用 `final-image-confirmation.vue`，接入：
  - 预览
  - 移除
  - 打包下载
- 确认列当前仅汇总 automation 结果，不纳入 preflight 结果。

### 涉及文件

- `src/views/design/workflows/runtime.vue`
- `src/views/design/workflows/components/automation-workbench.vue`
- `src/views/design/components/final-image-confirmation.vue`

### 验收标准

- automation 生成结果可以加入确认列、移出确认列、预览和打包下载。
- 重新生成后，未被移除的已选结果不会错误丢失或顺序错乱。
- 右侧确认列的数据结构与 `productShot.vue` 使用习惯保持一致。

## Milestone 5: 文档补齐与回归验证

### 目标

- 在实现收口阶段，把规则写进文档，并做一次完整构建回归。

### 任务

- 更新 `ADD_MODULE.md`：
  - 模板编辑态与运行态边界
  - 真实依赖判定逻辑
  - demo 图不可作为参考图
- 更新 `WORKFLOW_DESIGN.md`：
  - 富运行态结构
  - prompt token 语义
  - automation 到确认列的汇总规则
- 新增或保留完整计划文档：
  - `CUSTOM_TEMPLATE_DEPENDENCY_ADAPTATION_PLAN.md`
- 执行 `npm run build`
- 记录本次实现范围与暂不处理项

### 涉及文件

- `src/views/design/workflows/docs/ADD_MODULE.md`
- `src/views/design/workflows/docs/WORKFLOW_DESIGN.md`
- `src/views/design/workflows/docs/CUSTOM_TEMPLATE_DEPENDENCY_ADAPTATION_PLAN.md`

### 验收标准

- 文档中的规则与代码行为一致。
- `npm run build` 通过。
- 本期边界明确：
  - 不改后端接口
  - 不接 `/v1/imagen/edit`
  - 不补 preflight 自身真实 AI 生图
  - automation 先沿用后端默认模型

## 推荐执行顺序

1. Milestone 1
2. Milestone 2
3. Milestone 3
4. Milestone 4
5. Milestone 5

## 关键依赖关系

- Milestone 1 是基础层，没有它，后续三块会重复定义运行态对象。
- Milestone 2 完成后，Milestone 3 才能拿到真实依赖值，而不是只拿计数。
- Milestone 3 完成后，Milestone 4 才有真实 automation 结果可汇总。
- Milestone 5 最后做，用来收口文档和验证。
