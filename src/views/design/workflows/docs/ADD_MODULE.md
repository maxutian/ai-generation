# 添加模块弹窗与运行态规则说明

## 1. 适用范围

本文档对应当前 workflow 模板体系里的三类界面：

- `add-module-dialog.vue` 的模块配置弹窗
- `editor.vue` 中的模板编辑态工作台预览
- `runtime.vue` 中的真实运行态工作台

文档重点不是描述视觉布局，而是明确“哪些内容属于 schema 配置”“哪些内容属于运行时固定能力”。

## 2. 模板编辑态与运行态边界

### 2.1 模板编辑态

模板创建和编辑页的工作台只承担两件事：

- 结构预览
- 配置校验

因此，编辑页里的工作台预览必须保持只读，不执行真实上传、生成、选图或确认汇总行为。需要保持 disabled / readonly 的内容包括：

- 图片上传
- 文本输入
- 多行文本输入
- 数字输入
- 开关
- 单选 / 多选
- 结果选中
- 手动上传结果图
- `生成X张图片`
- 自动化结果加入确认列

这里的“全部 disable”只针对工作台预览区，不包括弹窗本身。`add-module-dialog.vue` 仍然是可编辑配置表单。

### 2.2 运行态

进入 `runtime.vue` 后，模块才进入真实执行状态：

- `preflight` 模块负责采集输入、生成中间结果、暴露输出
- `automation` 模块负责消费依赖、渲染 prompt、入队生图
- 右侧确认列负责汇总自动化结果

确认列是固定页面能力，不进入 workflow schema。

## 3. 模块配置模型

### 3.1 共用字段

所有模块都共享以下基础字段：

- `id`
- `type`
- `title`
- `enabled`
- `order`
- `bindings`
- `ui`

其中 `type` 只允许两种：

- `preflight`
- `automation`

### 3.2 preflight 模块

`preflight` 模块用于左列，支持：

- 表单输入 `forms`
- 可选 prompt `prompt`
- 可选生成配置 `generate`
- 输出定义 `output`

当前表单类型与 `ModuleFormType` 对齐：

- `image_upload`
- `image_list_upload`
- `text_input`
- `textarea`
- `select`
- `multi_select`
- `number_input`
- `switch`

前置模块的表单列表允许为空，不强制要求至少存在一个动态表单项。

前置模块的图片/文字模式由“基本信息”里的“模块类型”选择器决定，不再在“输出信息”里重复选择输出类型。

当模块类型为 `text` 时，弹窗隐藏“输入信息”，并且“输出信息”只保留“文字输出框”。保存时不会携带图片输入字段或内置提示词，只生成一个 `output_text` 表单项；若管理员预先填写内容，运行时会默认回填该值，用户仍可继续修改。

当模块类型为自定义 `image` 时，“输入信息”的交互保持可配置，弹窗需要同时配置两类数量：

- `generate.count`：该模块一次最多产出多少张结果图
- `output.selectableCount`：用户在运行态最多可从结果区选中多少张图

其中：

- `output.selectableCount === 1` 时，模块额外暴露 `selected` 单图通道
- `output.selectableCount > 1` 时，模块暴露 `selected_list` 多图通道
- `output.selectableCount` 可以大于单次 `generate.count`，用于支持跨多轮累计结果时选择更多图片
- 老模块若没有显式保存 `output.selectableCount`，编辑时按历史行为回退为“等于图片数量”

图片前置模块固定保留以下能力，弹窗不再展示开关：

- `output.supportsGeneration: true`
- `output.allowManualUpload: true`

当前还支持前端内置前置模块。内置模块仍然通过“模块类型”选择器创建，但运行规则由前端固定，不开放内部 prompt、动态输入项、`generate.count` 或 `output.selectableCount` 配置。保存时 `generate.count` 固定为默认值 `1`，`output.selectableCount` 固定为默认值 `99`，运行态再按内置模块规则计算实际生成数量和可选数量。

当前内置模块包括 `平铺图拆分` 和 `快速SKU图`。

当前这两个内置模块仍处于测试阶段，只有 `userId = 1` 的账号可以在弹窗里新建选择；其他账号编辑已存在的内置模块时会保留当前类型，但不能新切换到这两个测试模块。

`平铺图拆分`：

- 保存 `ui.builtinTemplateKey: 'tile-split'`
- 隐藏“依赖项选择”，`bindings` 固定为空
- 输入项固定为两个图片上传字段：`tile_image`（平铺图）和 `reference_image`（单个参考图）
- 隐藏新增输入项按钮，字段不可删除、排序或改名
- 隐藏“内置提示词”，但 `prompt.template` 会保存默认模板，`prompt.strategy` 固定为 `index-loop`
- 输出信息只允许配置图片比例和分辨率，不允许手动配置 `generate.count` 或 `output.selectableCount`
- 运行态上传 `tile_image` 后，会调用 `/api/v1/imagen/understand`，携带 `presetId: 9` 识别平铺图里的商品数量；识别成功时会把“商品数量”输入框默认回填为识别数量
- 运行态允许用户点击“重新识别”再次触发数量识别，也允许手动修正“商品数量”；批量生成数量和可选数量优先使用手动数量，其次使用识别出的商品数，识别失败时回退默认值 `1`
- `understand` 返回的颜色列表只用于前端推导商品数量，不会直接展示给用户，也不会带入最终 prompt；只要识别成功，运行态统一展示为“识别到 n 个商品”

运行时，`平铺图拆分` 使用第一张输入图作为平铺图，第二张输入图作为单个参考图。批量生成时按用户确认后的商品数量循环构造第 1、2、3... 个目标的 prompt；若尚未识别出数量且用户未手动填写，则按默认值 `1` 回退。prompt 只描述从左到右、从上到下的目标序号，不拼接识别到的颜色文本。单张重生成时使用用户填写的序号，并允许追加本次重生成的补充要求。

`快速SKU图`：

- 保存 `ui.builtinTemplateKey: 'quick-sku'`
- 隐藏“依赖项选择”，`bindings` 固定为空
- 输入项固定为一个图片上传字段：`tile_image`（平铺图）
- 隐藏新增输入项按钮，字段不可删除、排序或改名
- 隐藏“内置提示词”，但 `prompt.template` 会保存默认模板，`prompt.strategy` 固定为 `sku-combination`
- 输出信息只允许配置图片比例和分辨率，不允许手动配置 `generate.count` 或 `output.selectableCount`
- 运行态上传 `tile_image` 成功后调用 `/api/v1/imagen/understand`，携带 `presetId: 9` 按从左到右、从上到下顺序识别颜色
- 识别成功后，运行态表格按识别序号生成列；第一行会回填识别结果，但每一列都是可编辑 input，用户可以手动修正基准色值
- 第一行代表“基准色值”行，不允许删除或生成；下方新增行的 selector 选项会实时跟随第一行各列的输入值变化
- 下方组合行选择的不是颜色文本本身，而是“第一行中的颜色序号”；但最终组装 prompt 时，会先把“原图商品序号 -> 当前基准色值”的对应关系列出来，再额外给出一段简单的最终颜色组合，例如“黑色，黑色，黑色”
- 运行态额外提供一个“追加要求” textarea，用户填写的内容会拼接到每一次单行生成和批量生成的 prompt 末尾
- 表格支持“重新识别”、动态添加组合行、删除组合行；每行可以留空部分列，只对有值的列生成对应颜色组合
- 每行的“生成”按钮会根据当前组合行选中的颜色序号，解析出最终颜色文本并写入 prompt，生成 1 张对应数量商品平铺图，并追加到当前模块结果列表；单行生成只锁定当前行，不阻塞其它组合行继续生成
- prompt 中会明确要求输出平铺图里的商品数量与用户最终填写的颜色组合数量一致，而不是强制与原图数量一致
- 表格下方提供“一次性生成 n 种组合”，批量生成除第一行外所有有值组合；批量生成和单行生成互斥，任一单行生成中不可批量生成，批量生成中不可触发单行生成
- 运行态的一次生成数量和可选数量跟随用户新增组合行数量变化；没有新增组合行时默认为 `1`

运行态上传规则也跟随配置：

- 图片输入字段一次可选择的上传张数由字段自身 `maxItems` 决定
- 自定义图片模块手动上传结果图一次可选择的上传张数由 `generate.count` 决定；内置模块按运行态派生数量决定

### 3.3 automation 模块

`automation` 模块用于中列，支持：

- 依赖配置 `bindings`
- 必填 prompt `prompt`
- 生图配置 `generate`
- 结果行为 `result`

其中：

- `result.selectable` 控制结果是否允许加入确认列
- `result.includeInFinalConfirmation` 控制该模块结果是否参与确认列汇总

## 4. 依赖配置与真实依赖判定

### 4.1 依赖来源

依赖始终通过 `bindings + sourceOutputKey` 指向同一份 workflow 内的上游模块输出，不新增额外 schema 字段。

`BindingDefinition` 的关键字段有：

- `key`
- `label`
- `sourceModuleId`
- `sourceOutputKey`
- `valueType`
- `required`

### 4.2 可绑定输出通道

当前允许的 `sourceOutputKey` 为：

- `selected`
- `selected_list`
- `all_results`
- `text`

它们在运行态的含义如下：

- `selected`：上游当前选中的单张图片
- `selected_list`：上游当前选中的图片列表
- `all_results`：上游模块当前全部结果图
- `text`：上游文本输出

补充规则：

- `selected` 仅在固定 `output.selectableCount === 1` 时可作为优先绑定输出
- `selected_list` 返回的是当前用户已选结果，数量上限由 `output.selectableCount` 控制；内置模块使用运行态派生数量作为上限

### 4.3 运行态依赖判定

运行时不再只看“数量是否大于 0”，而是解析真实输出内容。当前依赖解析状态固定为：

- `ready`
- `missing`
- `deleted`
- `demo-only`

含义如下：

- `ready`：存在可消费的真实输出
- `missing`：当前没有任何可消费输出
- `deleted`：上游模块已经不存在
- `demo-only`：上游有预览图，但这些图全部是演示图，不能当参考图

删除上游模块时，不会自动清空下游 binding。下游继续保留该引用，并在 UI 中以“已删除”提示异常依赖，方便用户回编辑器修复。

## 5. Prompt Token 约定

模块 prompt 里的变量占位符固定使用两类 token：

- `{{binding.xxx}}`
- `{{field.xxx}}`

多图场景下，编辑器还支持显式引用单张图片：

- `{{binding.xxx:1}}`
- `{{field.xxx:1}}`

说明：

- `binding` token 引用上游模块输出
- `field` token 引用当前前置模块表单输入
- `:N` 表示引用第 `N` 张图片；对应的 `@` 候选会显示为“模块名N”或“字段名N”

图片类 token 在最终 prompt 中不会直接展开成 URL，而是替换成稳定文案：

- 单图引用或显式 `:N` 引用：`参考图N` / `输入图N`
- 未显式带 `:N` 的多图引用：会按顺序展开成 `参考图1、参考图2、参考图3...` 或 `输入图1、输入图2、输入图3...`
- 同一个图片 token 在同一条 prompt 里重复出现时，会复用第一次生成的那组标签，不会重新编号

文本类 token 会直接替换成运行态字符串值；若 token 对应值不存在，则记入 `missingTokens`，阻塞真实生成。

## 6. Demo 图与图片资产规则

运行态统一使用 `WorkflowImageAsset` 表达图片资源，当前来源分为三类：

- `local-file`
- `oss`
- `demo`

规则如下：

- `local-file` 表示当前会话本地上传，允许在 automation 执行前懒上传 OSS
- `oss` 表示已经可直接参与下游引用
- `demo` 仅用于预览，不允许作为参考图参与 automation

这意味着：

- 编辑态或 preflight 演示图可以正常展示
- 但 automation 解析依赖时，会过滤掉 `demo` 资源
- 若某个依赖只剩 demo 图，则该依赖状态应视为 `demo-only`

## 7. 右侧确认列规则

确认列不由弹窗配置生成，而是运行页固定能力。当前规则为：

- 只汇总 `automation` 模块结果
- `preflight` 结果不进入确认列
- 只有 `result.includeInFinalConfirmation !== false` 的模块结果才允许汇总
- 若 `result.selectable === false`，则结果只展示，不提供“加入确认列”操作

## 8. 当前不处理的内容

本轮实现明确不覆盖以下内容：

- 不改后端接口
- 不接 `/v1/imagen/edit`
- automation 暂时沿用后端默认模型
