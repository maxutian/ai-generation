# Preflight Workbench 重构计划

## 背景

`src/views/design/workflows/components/preflight-workbench/index.vue` 当前同时承担前置模块渲染、运行态聚合、图片上传队列、生成请求、内置业务模块和剪贴板粘贴等职责。它已经超过 2600 行，继续在单文件内追加 Tile Split、Quick SKU 或新的内置模块会让状态耦合继续扩大。

本重构目标不是重写页面，而是在保持现有编辑态规则和运行态行为不变的前提下，把代码按稳定边界拆开：

- 模板编辑态仍然保持现有预览和禁用规则。
- `runtime-state-change` 仍由工作台统一对外输出。
- 删除模块后的失效依赖仍然保留并显示 `（已删除）`。
- 图片输出模块仍保留显式的 `生成X张图片` 操作区。
- 每个阶段完成后都需要能通过构建验证。

## Gemini 方案评估

整体方向合理，尤其是用 hooks 拆状态、上传、生成和剪贴板逻辑。但落到当前仓库时需要做几处调整。

1. 纯函数抽离是优先级最高、风险最低的一步。字段类型判断、输出选择规则、Quick SKU 行数据整理、OSS 路径去重、结果图标准化等逻辑可以先移动到 utils，不改变运行态结构。

2. `useUploadManager` 可以拆，但不能孤立拆。上传队列会触发 Tile Split 数量识别、Quick SKU 颜色识别、预览 URL 回收和输出选择同步，因此 hook 需要通过回调注入这些业务动作，而不是直接依赖某个内置模块。

3. `useImageGeneration` 可行，但需要在策略层之后做。当前生成逻辑包含默认模块、Tile Split、Quick SKU 单行、Quick SKU 批量四条路径，先抽策略对象能避免 hook 里继续堆 `if/else`。

4. “把 Tile Split/Quick SKU 状态和生成逻辑全部下放到子组件”不建议一步到位。父组件需要统一维护运行态、依赖绑定、结果选中和确认区材料，子组件完全自持状态会让这些数据重新同步。更适合的边界是：先把内置模块逻辑拆为 hooks/strategies，`tile-split-config.vue` 和 `quick-sku-config.vue` 保持展示与交互事件组件；等运行态接口稳定后，再评估是否把局部表单交互下放。

5. 策略模式适合放在中后段。当前内置模块只有两个，马上全面策略化会拉动大量调用点。建议先抽通用 utils 和 module state，再把 `canGenerate`、按钮文案、结果角标、生成分发集中到策略文件。

## Milestones

### 当前状态

- 2026-04-28：已完成 M0，新增本文档。
- 2026-04-28：已完成 M1，新增 `src/views/design/workflows/utils/preflight-workbench-utils.js`，并将字段规则、输出选择规则、内置模块辅助、生成结果标准化、OSS 路径去重和粘贴命名等 helper 从主组件移出。
- 2026-04-28：已完成 M2，新增 `src/views/design/workflows/hooks/use-preflight-module-state.js`，承接 `moduleStates`、模块状态同步、字段默认值补齐、模块删除清理和组件卸载清理；主组件通过回调继续清理上传队列和同步输出选中。
- 2026-04-28：已完成 M3，新增 `src/views/design/workflows/hooks/use-preflight-upload-manager.js`，承接上传状态、字段/输出上传队列、图片压缩预处理、OSS 替换、失败清理和上传中计数；Tile Split / Quick SKU 的识别触发继续通过页面回调注入。
- 2026-04-28：已完成 M4，新增 `src/views/design/workflows/hooks/use-tile-split-preflight.js` 和 `src/views/design/workflows/hooks/use-quick-sku-preflight.js`，承接 Tile Split / Quick SKU 的识别、专属状态变更、行操作、内置生成参数构造和生成执行；主组件只保留通用运行态和页面接线。
- 2026-04-28：已完成 M5，新增 `src/views/design/workflows/hooks/use-preflight-generation.js`，统一承接默认模块生成、生成中进度、积分刷新、错误提示和策略分发；Tile Split / Quick SKU 通过策略入口接入，主组件不再直接 import `generateMultiple`。
- 2026-04-28：已完成 M6，新增 `src/views/design/workflows/hooks/use-preflight-clipboard-paste.js` 和 `src/views/design/workflows/hooks/use-preflight-image-preview.js`，承接粘贴目标解析、`paste` 事件注册/注销和图片预览状态；主组件移除对应的 refs、lifecycle 和 handler。
- 2026-04-28：`pnpm run build` 已通过。构建仍保留 Vite CJS API deprecation、动态/静态混合导入和 chunk size 体积警告，均为当前仓库既有构建警告。

### M0: 基线与计划文档

目标：确认当前组件职责、约束和拆分顺序，新增本文档作为后续重构执行依据。

验收标准：

- 有明确的阶段边界和回滚范围。
- 不改运行逻辑。

### M1: 提取纯函数到 utils

目标：新增 `src/views/design/workflows/utils/preflight-workbench-utils.js`，迁移不依赖 `ref/reactive/computed/props/emit` 的函数。

优先迁移：

- 字段与输出规则：`getInputFields`、`getTextOutputField`、`resolveFieldInitialValue`、`isImageField`、`isMultiImageField`、`getFieldMaxItems`、`resolveFieldTypeLabel`、`resolveOutputSelectionMode`
- 内置模块辅助：`normalizeTileSplitCount`、`getTileSplitGenerationMode`、`getTileSplitRegenerateIndex`、`normalizeQuickSkuRowValues`、`createQuickSkuRow`、`buildQuickSkuPromptItems`、`getQuickSkuCombinationLabel`
- 生成辅助：`dedupeOssPaths`、`buildGeneratedOutputImages`、`buildRuntimeMentionItemsFromBindings`

验收标准：

- `preflight-workbench/index.vue` 行数下降，模板行为不变。
- `pnpm run build` 通过。

### M2: 抽离 module runtime state

目标：新增 `hooks/use-preflight-module-state.js`，承接 `moduleStates`、`syncModuleStates`、`getModuleState`、`cleanupModuleState`、运行态默认值补齐等逻辑。

边界：

- hook 只负责模块状态生命周期。
- 输出选择同步可通过参数回调传入，避免与结果选择逻辑互相引用。
- 内置模块默认值初始化继续由 utils 提供，避免父组件重复维护字段。

验收标准：

- 父组件不再直接定义 module state 生命周期函数。
- 模块增删、字段变化、文本输出、空输入项仍正常。
- `runtime-state-change` payload 不变。
- `pnpm run build` 通过。

### M3: 抽离上传队列管理

目标：新增 `hooks/use-preflight-upload-manager.js`，承接上传状态、字段上传队列、输出上传队列、粘贴文件预处理和 OSS 替换。

边界：

- hook 负责队列、上传中状态、预览图替换、失败清理。
- Tile Split/Quick SKU 的识别触发通过 `onFieldImageUploaded`、`onFieldImageRemoved`、`onFieldImageQueued` 这类回调注入。
- 输出选择同步通过 `syncOutputSelection` 回调注入。

验收标准：

- 字段图片、结果图、粘贴上传仍按原上限和原提示工作。
- 上传失败仍能清理本地预览图。
- 内置模块上传平铺图后的识别行为不变。
- `pnpm run build` 通过。

### M4: 抽离内置模块逻辑

目标：新增 Tile Split 和 Quick SKU 的业务 hooks 或策略文件，移出识别、行操作、生成参数构造和角标规则。

建议文件：

- `hooks/use-tile-split-preflight.js`
- `hooks/use-quick-sku-preflight.js`
- 或统一 `utils/preflight-module-strategies.js`

边界：

- `tile-split-config.vue`、`quick-sku-config.vue` 仍优先保持展示组件，不急于自持父级运行态。
- 父组件只负责把 active module/state 和回调接到子组件。

验收标准：

- 父组件中不再出现大量 Tile Split/Quick SKU 专属状态变更函数。
- 两个内置模块的重新识别、单张生成、批量生成结果一致。
- `pnpm run build` 通过。

### M5: 抽离生成服务与策略分发

目标：新增 `hooks/use-preflight-generation.js`，统一处理默认模块生成、生成中进度、积分刷新、错误提示和策略分发。

边界：

- 默认模块生成逻辑进入 generation hook。
- Tile Split 和 Quick SKU 通过策略对象暴露 `canGenerate`、`getGenerateButtonText`、`generate`、`getResultBadge`。
- 父组件不再直接 import `generateMultiple`。

验收标准：

- 普通前置图模块、Tile Split、Quick SKU 生成都保持原行为。
- 生成按钮文案和禁用状态由策略集中管理。
- `pnpm run build` 通过。

### M6: 抽离剪贴板和预览 UI 辅助

目标：新增 `hooks/use-preflight-clipboard-paste.js` 和轻量预览状态 hook，把 `document.addEventListener('paste')`、目标解析和图片预览状态移出主组件。

边界：

- 粘贴目标解析仍依赖当前 active module 和上传 manager 能力。
- 生命周期注册/注销由 hook 内部负责。

验收标准：

- 激活/失活页面时粘贴监听不会重复注册。
- 粘贴到字段或输出区域的默认目标逻辑不变。
- `pnpm run build` 通过。

## 执行原则

- 每次只做一个 milestone，避免逻辑重排和行为修改混在一起。
- 优先移动代码，再改结构；除非当前阶段明确需要，不改 UI 文案和交互。
- 新增内置模块前，先完成 M4/M5，避免父组件继续膨胀。
- 每个阶段结束后更新本文档状态，并跑 `pnpm run build`。
