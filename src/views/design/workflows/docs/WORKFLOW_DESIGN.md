# Workflow 设计文档

## 1. 页面模型

当前 workflow 页面模型已经收敛为一份 `WorkflowDefinition`：

- 左列：`preflight` 模块
- 中列：`automation` 模块
- 右列：固定确认列

其中：

- 左列和中列来自 `workflow.modules`
- 右侧确认列属于页面固定能力，不进入 schema
- 某一列没有启用模块时，运行页可以直接隐藏该列

对应类型如下：

```ts
interface WorkflowDefinition {
  id: string
  version: number
  title: string
  description?: string
  modules: WorkflowModuleDefinition[]
}

type WorkflowModuleType = 'preflight' | 'automation'
```

## 2. 两类模块的职责边界

### 2.1 preflight

`preflight` 负责左列的交互式流程：

- 采集用户输入
- 产出文本
- 生成中间图
- 暴露下游可消费输出

核心结构：

```ts
interface PreflightModuleDefinition extends WorkflowModuleBase {
  type: 'preflight'
  forms: ModuleFormDefinition[]
  prompt?: PromptDefinition
  generate?: GenerateDefinition
  output: ModuleOutputDefinition
}
```

其中图片输出模块当前区分两种数量配置：

- `generate.count`：模块最多生成或上传多少张结果图
- `output.selectableCount`：用户在运行态最多可选中多少张结果图

`output.selectableCount` 可以大于单次 `generate.count`，并直接决定 `selected` / `selected_list` 两类下游可消费通道的行为。

编辑器里，前置模块通过“基本信息”中的“模块类型”选择图片、文字或前端内置模式：

- 图片模式保留输入信息配置，输出能力固定支持生成结果图和直接上传输出图，即 `output.supportsGeneration: true`、`output.allowManualUpload: true`
- 文字模式隐藏输入信息，`forms` 只保存一个 `bindKey: 'output_text'` 的文字输出框，不携带图片生成配置

前置模块也可以通过 `ui.builtinTemplateKey` 标记前端内置模板。内置模板不接模板广场，不开放内部 prompt、动态输入项、`generate.count` 或 `output.selectableCount` 编辑；弹窗只展示该模板允许配置的外层字段。保存时内置模板的 `generate.count` 默认写入 `1`，`output.selectableCount` 默认写入 `99`，运行态再按模板规则派生真实数量。

当前内置模板包括 `tile-split`（平铺图拆分）和 `quick-sku`（快速SKU图）。

这两个内置模板当前仅对测试账号开放。编辑器里只有 `userId = 1` 的用户可以新建选择；非测试账号若编辑到历史上已经存在的内置模块，前端会保留当前类型用于兼容，但不允许再切换到其它内置模板。

`tile-split`：

- `forms` 固定包含 `tile_image`（平铺图）和 `reference_image`（单个参考图）两个 `image_upload` 字段
- `bindings` 固定为空，不消费其它前置模块输出
- `prompt.template` 保存默认 prompt，`prompt.strategy` 为 `index-loop`
- 运行态参考图顺序固定为平铺图在前、单个参考图在后
- 运行态上传 `tile_image` 后调用 `/api/v1/imagen/understand`，携带 `presetId: 9` 识别平铺图里的商品数量，并把“商品数量”输入框默认回填为识别数量
- 运行态支持“重新识别”和手动修正“商品数量”；批量生成数量和可选数量优先使用手动数量，其次使用识别出的商品数，识别失败时回退默认值 `1`
- `understand` 返回的颜色列表只用于前端推导商品数量，不直接展示，也不会带入最终 prompt；只要识别成功，运行态统一反馈“识别到 n 个商品”
- 单张重生成时用用户填写的序号和追加要求构造 prompt，并把结果追加到当前输出列表；批量/单张 prompt 都只使用从左到右、从上到下的目标序号，不拼接识别到的颜色文本

`quick-sku`：

- `forms` 固定包含 `tile_image`（平铺图）一个 `image_upload` 字段
- `bindings` 固定为空，不消费其它前置模块输出
- `prompt.template` 保存默认 prompt，`prompt.strategy` 为 `sku-combination`
- 运行态上传 `tile_image` 成功后调用 `/api/v1/imagen/understand`，携带 `presetId: 9` 按从左到右、从上到下顺序识别颜色
- 运行态表格按识别序号生成列；第一行默认回填识别到的原始排列，但每一列都是可编辑 input，允许用户手动修正基准色值
- 第一行固定代表基准色值，不允许删除或生成；下方组合行的 selector 选项实时来自第一行当前各列的输入值
- 用户可以重新识别、添加组合行、删除组合行，并在任意列留空；下方组合行实际选择的是“基准色值所在的序号”，单行生成时会先把“原图商品序号 -> 当前基准色值”写入 prompt，再追加一段简单的最终颜色组合；运行态还提供一个额外要求 textarea，填写内容会统一拼接到每一次单行/批量生成的 prompt 末尾；同时 prompt 会要求输出商品数量与用户最终颜色组合数量一致，生成结果追加到当前模块输出列表
- 单行生成使用行级 loading，只锁定当前行，其它组合行仍可继续点击生成
- 表格下方的“一次性生成 n 种组合”会生成除第一行外所有有值组合；批量生成和单行生成互斥，批量中禁用单行生成，任一单行生成中禁用批量生成
- 运行态的一次生成数量和可选数量跟随用户新增组合行数量变化；没有新增组合行时默认为 `1`

### 2.2 automation

`automation` 负责中列的自动化扇出任务：

- 消费上游依赖
- 渲染 prompt
- 懒上传本地参考图
- 调用 `generateQueue` 入队生图
- 将结果选择性汇总到确认列

核心结构：

```ts
interface AutomationModuleDefinition extends WorkflowModuleBase {
  type: 'automation'
  prompt: PromptDefinition
  generate: AutomationGenerateDefinition
  result: AutomationResultDefinition
}
```

## 3. 运行态数据结构

### 3.1 统一图片资产

运行态统一使用 `WorkflowImageAsset` 表达图片：

```ts
type WorkflowImageAssetSource = 'local-file' | 'oss' | 'demo'

interface WorkflowImageAsset {
  id: string
  url: string
  sourceType: WorkflowImageAssetSource
  name?: string
  file?: File | null
  ossPath?: string | null
  mimeType?: string | null
  description?: string
  variantIndex?: number | null
  sourceKey?: string
  sourceTitle?: string
  isObjectUrl?: boolean
  metadata?: Record<string, unknown>
}
```

语义如下：

- `local-file`：当前会话本地上传，还未上传 OSS
- `oss`：已有 OSS 路径，可直接参与下游依赖
- `demo`：仅用于预览的演示图，不可作为参考图

### 3.2 前置列运行态快照

`preflight-workbench/index.vue` 会持续向页面发出富运行态，而不是 count-only 状态：

```ts
interface PreflightModuleRuntimeSummary {
  outputCount: number
  selectedOutputCount: number
  textOutputCount: number
  outputImages: WorkflowImageAsset[]
  selectedOutputImages: WorkflowImageAsset[]
  textOutput: string
}

type WorkflowPreflightRuntimeState = Record<string, PreflightModuleRuntimeSummary>
```

这份状态是 automation 依赖解析、prompt 渲染和 OSS 引用收集的唯一输入。

前置模块再次触发生成时，会保留已有 `outputImages` 并将本次新结果追加进去，方便用户跨轮次对比和手动选图。

### 3.3 依赖解析结果

运行态统一通过 `resolveBindingRuntimeValue` 解析 binding：

```ts
type WorkflowBindingResolutionStatus = 'ready' | 'missing' | 'deleted' | 'demo-only'

interface WorkflowResolvedBindingValue {
  bindingKey: string
  bindingLabel: string
  sourceModuleId: string
  sourceModuleTitle: string
  sourceOutputKey: BindingOutputKey
  valueType: WorkflowValueType
  required: boolean
  status: WorkflowBindingResolutionStatus
  count: number
  textValue: string
  imageAssets: WorkflowImageAsset[]
}
```

状态含义：

- `ready`：存在可直接消费的真实结果
- `missing`：没有任何输出
- `deleted`：上游模块已经被删除
- `demo-only`：上游只有 demo 图，能预览但不能参与 automation

## 4. Binding 与输出语义

依赖始终通过 `bindings + sourceOutputKey` 表达，不新增额外 schema 字段。

```ts
type BindingOutputKey = 'selected' | 'selected_list' | 'all_results' | 'text'
```

运行态映射规则如下：

- `selected`：读取 `selectedOutputImages` 的第一张图
- `selected_list`：读取 `selectedOutputImages`
- `all_results`：读取 `outputImages`
- `text`：读取 `textOutput`

补充约束：

- `selectedOutputImages` 的最大长度默认受上游模块 `output.selectableCount` 限制；内置模块使用运行态派生数量作为上限
- 仅当上游模块固定 `output.selectableCount === 1` 时，`selected` 才是精确单图输出

如果上游模块被删除，下游 binding 不会被自动清空，而是继续保留并显示“已删除”状态，等待用户修复。

## 5. Prompt Token 语义

### 5.1 Token 语法

当前 rich text / 模板字符串统一使用以下 token：

- `{{binding.xxx}}`
- `{{field.xxx}}`
- `{{binding.xxx:1}}`
- `{{field.xxx:1}}`

其中：

- `binding` token 引用当前模块 `bindings` 中的依赖
- `field` token 引用当前前置模块表单字段
- `:N` 形式表示显式引用第 `N` 张图片，对应编辑器里的 `@模块名N` / `@字段名N`

### 5.2 运行态替换结果

文本 token：

- 直接替换为真实字符串值
- 若值为空，则记入 `missingTokens`

图片 token：

- 不直接替换成 URL
- 替换成稳定文本标签，便于模型理解 prompt 中的“参考图位”
- 实际请求里的 `ossRefPaths` 顺序必须与最终展开后的图片标签顺序一致，不能直接退回到原始 binding 全量图片顺序

当前替换格式为：

- 单图引用或显式 `:N` 引用：`参考图N` / `输入图N`
- 未显式带 `:N` 的多图引用：会按上传顺序展开成 `参考图1、参考图2、参考图3...` 或 `输入图1、输入图2、输入图3...`
- 同一个图片 token 在同一条 prompt 内重复出现时，会复用第一次分配的标签序列，避免同一批图在 prompt 中被误认为不同参考图

对应输出结构：

```ts
interface WorkflowPromptImageReference {
  source: 'binding' | 'field'
  key: string
  label: string
  valueType: 'image' | 'image_list'
  assets: WorkflowImageAsset[]
  sourceModuleId?: string
  sourceModuleTitle?: string
}

interface WorkflowPromptRenderResult {
  prompt: string
  imageReferences: WorkflowPromptImageReference[]
  missingTokens: string[]
}
```

其中 `imageReferences` 按最终展开后的参考图标签逐条记录；一个未带 `:N` 的多图 token 可能对应多条 `imageReferences`。

## 6. Automation 执行链路

`automation-workbench.vue` 的真实执行流程已经固定为：

1. 基于 `bindings + sourceOutputKey` 解析依赖
2. 过滤无效引用
3. 对 `local-file` 参考图执行懒上传 OSS
4. 使用渲染后的 prompt 和 `ossRefPaths` 调用 `generateQueue`
5. 将每个模块的运行态保存在独立状态槽中

每个 automation 模块当前维护：

- `images`
- `description`
- `error`
- `taskId`
- `runId`
- `preparing`
- `referenceAssetCache`

这保证了单模块生成、继续生成、重新生成可以并行存在且互不串状态。

## 7. 确认列汇总规则

### 7.1 确认列素材结构

右侧确认列统一使用以下数据结构：

```ts
interface WorkflowConfirmationMaterial {
  detailKey: string
  id: string
  url: string
  ossPath: string | null
  mimeType: string | null
  description: string
  variantIndex: number | null
  sourceKey: string
  sourceTitle: string
}
```

该结构与 `productShot.vue` / `final-image-confirmation.vue` 的使用方式保持一致。

### 7.2 汇总规则

当前确认列只接 automation 结果，不纳入 preflight 结果。

自动化结果进入确认列前必须满足：

- `result.includeInFinalConfirmation !== false`

自动化结果是否允许用户勾选，取决于：

- `result.selectable !== false`

因此存在三类行为：

- 可展示、可选择、可汇总
- 可展示、不可选择、不可汇总
- 可生成，但明确不进入确认列

### 7.3 页面层状态

`runtime.vue` 当前维护两份确认列相关状态：

- `selectedAutomationImageIds`
- `detailMaterialList`

同步规则如下：

- 子组件通过 `selection-change` 上抛当前选中素材列表
- 页面层以 `detailMaterialList` 作为确认列顺序真源
- 已存在且仍被选中的素材保持原顺序
- 新加入的素材追加到列表尾部
- 失效或被移除的素材会从确认列与选中 id 中同步清理

### 7.4 确认列交互

当前确认列基于 `final-image-confirmation.vue`，支持：

- 预览
- 移除
- 打包下载

运行页的 zip 打包文件名和条目名称都带有来源分组、来源模块和变体序号，便于后续归档。

## 8. 编辑态与运行态边界

编辑页工作台保持只读预览，不把真实运行逻辑带回模板编辑态：

- preflight 预览不执行真实上传与生成
- automation 预览不执行真实依赖解析与生图
- 确认列不是 schema 配置项，不进入编辑器

运行态行为只在 `runtime.vue` 中生效。

## 9. 当前实现边界

本期实现明确包含：

- 富运行态结构
- 真实依赖解析
- prompt token 渲染
- automation 真正入队生图
- automation 结果汇总到右侧确认列

本期明确不处理：

- 不改后端接口
- 不接 `/v1/imagen/edit`
- automation 暂时沿用后端默认模型
