# Workflow 设计文档

## 1. 结论

当前方案进一步收敛为：

- 只保留一个顶层 `WorkflowDefinition`
- `workflow.modules` 里通过 `type` 区分两类可配置模块
  - `preflight`
  - `automation`
- 右侧“确认选图”区域是固定页面结构，不进入 workflow 配置
- 左侧前置列和中间自动化列都由用户自由配置
- 如果某一列没有启用模块，页面直接隐藏该列

也就是说，用户配置的是：

- 左列要有哪些前置模块
- 中列要有哪些自动化模块

而不是配置三套页面，或配置多份 workflow/preset。

## 2. 为什么这样更合适

之前的问题主要有两类：

- 把“开版”“产品图”“前置图”“自动化生图”这些业务词写进了底层结构
- 把页面三列拆成多份 workflow / preset，导致模型比页面本身更复杂

但从页面结构上看，真正稳定的只有一件事：

- 最右侧确认选图区固定存在

而左边两列其实只是两类可配置模块：

- 前置模块列
- 自动化模块列

所以更合理的建模方式是：

- 顶层只有一个 workflow
- workflow 内只有一个 `modules` 数组
- 每个模块自己声明属于哪一列

## 3. 页面结构与配置映射

### 3.1 固定页面结构

页面由三列组成：

1. 前置模块列
2. 自动化模块列
3. 确认选图列

其中：

- 第 1 列和第 2 列来自 workflow 配置
- 第 3 列由页面容器固定提供，不进入 schema

### 3.2 列显示规则

运行时只需要按模块类型分组：

- `type = 'preflight'` 的模块渲染到左列
- `type = 'automation'` 的模块渲染到中列

再根据结果决定是否展示列：

- 某列没有启用模块，则不展示该列
- 右侧确认选图列始终由页面容器控制

这个规则是固定行为，不需要额外配置字段。

## 4. 数据模型

### 4.1 WorkflowDefinition

```ts
interface WorkflowDefinition {
  id: string
  version: number
  title: string
  description?: string
  modules: WorkflowModuleDefinition[]
}
```

说明：

- 一份 workflow 对应一个完整业务流程
- 页面按 `modules` 中模块的 `type` 决定渲染到哪一列
- 不再引入 `preset`
- 不再拆成多个 workflow 互相引用

### 4.2 WorkflowModuleType

```ts
type WorkflowModuleType = 'preflight' | 'automation'
```

说明：

- `preflight` 对应左列
- `automation` 对应中列

这就是当前配置层唯一需要关心的“模块类型”。

### 4.3 BindingDefinition

```ts
interface BindingDefinition {
  key: string
  label: string
  sourceModuleId: string
  sourceOutputKey: 'selected' | 'selected_list' | 'all_results' | 'text'
  valueType: 'image' | 'image_list' | 'text'
  required: boolean
  description?: string
}
```

说明：

- 所有依赖都限定在当前 workflow 内
- 因为已经不存在多 workflow 组合，所以不再需要 `sourceWorkflowId`
- 自动化模块依赖前置模块时，直接引用 `sourceModuleId`

### 4.4 PreflightModuleDefinition

```ts
interface PreflightModuleDefinition {
  id: string
  type: 'preflight'
  title: string
  enabled: boolean
  order: number
  bindings: BindingDefinition[]
  forms: ModuleFormDefinition[]
  prompt?: PromptDefinition
  generate?: GenerateDefinition
  output: ModuleOutputDefinition
  ui?: {
    group?: string
    description?: string
  }
}
```

适用于：

- 上传主图
- 上传包装样图
- 补充要求
- 背景词提取
- 平铺图 / 3D 图 / 盒装图等中间结果生成

### 4.5 AutomationModuleDefinition

```ts
interface AutomationModuleDefinition {
  id: string
  type: 'automation'
  title: string
  enabled: boolean
  order: number
  bindings: BindingDefinition[]
  prompt: PromptDefinition
  generate: AutomationGenerateDefinition
  result: AutomationResultDefinition
  ui?: {
    summary?: string
    badges?: string[]
    description?: string
  }
}
```

适用于：

- 场景图批量生成
- 扇出任务
- 最终结果进入确认选图区的任务

## 5. 两类模块的职责边界

### 5.1 preflight 模块

`preflight` 负责左列的交互式流程：

- 采集输入
- 提取文本
- 生成中间图
- 为下游提供显式输出

这类模块可以有：

- `forms`
- `prompt`
- `generate`
- `output`

### 5.2 automation 模块

`automation` 负责中列的自动化批量任务：

- 消费前置模块结果
- 批量生图
- 支持继续生成
- 把结果汇总到右侧确认选图区

这类模块不承担表单采集职责，因此继续单独建模更合理。

## 6. 运行时规则

运行时建议固定为以下流程：

1. 加载单个 `WorkflowDefinition`
2. 过滤 `enabled !== true` 的模块
3. 按 `type` 分成 `preflight` 和 `automation`
4. 分别按 `order` 排序
5. 若某一类为空，则隐藏对应列
6. 将 `automation` 结果汇总到固定的确认选图区

### 6.1 prompt 和依赖解析

运行时不需要知道业务名是什么，只需要知道：

- 当前模块的 `bindings`
- 上游模块的输出
- 当前模块的 `prompt / generate / output`

### 6.2 右侧确认选图列

右侧列不在 workflow schema 内配置。

它是页面固定能力，负责：

- 展示自动化结果
- 维护最终选中状态
- 汇总最终确认数据

这部分应该由容器和 store 负责，而不是用户配置。

## 7. 默认配置组织方式

现在默认配置应按“一个业务场景一份 workflow”组织：

- `src/views/design/workflows/configs/style-launch.default.ts`
- `src/views/design/workflows/configs/product-shot.default.ts`

含义如下：

- `style-launch.default.ts`
  - 只有 `preflight` 模块
  - 自动化列为空，应隐藏中列
- `product-shot.default.ts`
  - 同时包含 `preflight` 和 `automation`
  - 页面展示左列、中列和右侧确认列

## 8. 相比之前删掉了什么

本次方案明确去掉：

- `preset`
- 多份 workflow 组合
- `sourceWorkflowId`
- `WorkflowKind = 'module' | 'automation'` 这种顶层流程类型区分

保留下来的只有：

- 一个 workflow
- 两类 module
- 一个固定确认列

## 9. 下一步建议

建议后续实现按这个顺序推进：

1. 页面入口改成只读取一份 `WorkflowDefinition`
2. 页面布局改成根据 `modules.type` 决定是否显示前置列和自动化列
3. 右侧确认选图区继续保留固定实现
4. 编辑器只支持编辑两类模块
5. 最后再补 version migration

## 10. 一句话总结

不是把“前置图 workflow”和“自动化 workflow”重新命名，而是直接承认页面本质上只有：

- 两类用户可配置模块列
- 一个固定确认列

schema 就应该和这个事实保持一致。
