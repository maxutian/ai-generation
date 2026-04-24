/**
 * User-configurable module column type.
 * - `preflight`: left-side interactive modules for input, extraction, and intermediate results
 * - `automation`: middle-column fan-out generation modules
 *
 * The right-side final confirmation area is fixed by the page container and is not part of workflow config.
 */
export type WorkflowModuleType = 'preflight' | 'automation'

/**
 * Runtime value shape exchanged between modules.
 */
export type WorkflowValueType = 'image' | 'image_list' | 'text'

/**
 * Unified runtime image source classification.
 * - `local-file`: user uploaded in the current session, may still need OSS upload
 * - `oss`: already backed by OSS / backend result
 * - `demo`: preview-only placeholder and cannot be used as a real reference image
 */
export type WorkflowImageAssetSource = 'local-file' | 'oss' | 'demo'

export type WorkflowRuntimeTokenSource = 'binding' | 'field'

/**
 * Shared runtime image asset shape used across preflight, automation, and confirmation.
 */
export interface WorkflowImageAsset {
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
}

/**
 * Fixed confirmation-column material shape aligned with `final-image-confirmation.vue`.
 */
export interface WorkflowConfirmationMaterial {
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

export type WorkflowBindingResolutionStatus = 'ready' | 'missing' | 'deleted' | 'demo-only'

/**
 * Resolved binding payload consumed by runtime dependency checks and prompt rendering.
 */
export interface WorkflowResolvedBindingValue {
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

export interface WorkflowPromptImageReference {
  source: WorkflowRuntimeTokenSource
  key: string
  label: string
  valueType: Extract<WorkflowValueType, 'image' | 'image_list'>
  assets: WorkflowImageAsset[]
  sourceModuleId?: string
  sourceModuleTitle?: string
}

export interface WorkflowPromptRenderResult {
  prompt: string
  imageReferences: WorkflowPromptImageReference[]
  missingTokens: string[]
}

/**
 * Named output channels exposed by a module.
 * Downstream modules must bind to one explicit output channel.
 */
export type BindingOutputKey = 'selected' | 'selected_list' | 'all_results' | 'text'

/**
 * Field primitives that can be freely combined inside a preflight module.
 */
export type ModuleFormType =
  | 'image_upload'
  | 'image_list_upload'
  | 'text_input'
  | 'textarea'
  | 'select'
  | 'multi_select'
  | 'number_input'
  | 'switch'

/**
 * How the user is allowed to pick results from a preflight module.
 */
export type ResultSelectionMode = 'single' | 'multi' | 'none'

/**
 * Declarative dependency definition.
 * All dependencies resolve to explicit module outputs within the same workflow.
 */
export interface BindingDefinition {
  /** Local binding name used by prompt rendering / runtime resolution. */
  key: string
  label: string
  /** Upstream module id inside the current workflow. */
  sourceModuleId: string
  /** Exact output channel consumed from the upstream module. */
  sourceOutputKey: BindingOutputKey
  valueType: WorkflowValueType
  required: boolean
  description?: string
}

/**
 * Value types produced by module form fields.
 */
export type ModuleFormValueType =
  | WorkflowValueType
  | 'number'
  | 'boolean'
  | 'string'
  | 'string_list'

/**
 * Shared option definition for select-like module fields.
 */
export interface ModuleFormOptionDefinition {
  label: string
  value: string
  description?: string
}

/**
 * User-facing interactive field definition inside a preflight module.
 */
export interface ModuleFormDefinition {
  id: string
  type: ModuleFormType
  label: string
  bindKey: string
  valueType: ModuleFormValueType
  required: boolean
  placeholder?: string
  defaultValue?: string | number | boolean | string[]
  options?: ModuleFormOptionDefinition[]
  /** Optional limit for upload-list style forms. */
  maxItems?: number
  description?: string
}

/**
 * Prompt configuration shared by preflight and automation modules.
 */
export interface PromptDefinition {
  /** Template body. Runtime should render placeholders such as {{background_prompt}}. */
  template: string
  /** Whether the UI should append user-entered free text after the base template. */
  appendPrompt?: boolean
}

/**
 * Generation defaults for preflight modules.
 */
export interface GenerateDefinition {
  count: number
  aspectRatio: string
  resolution: string
  modelSelectable: boolean
}

/**
 * Output rules for a preflight module.
 * A module declares whether it yields a single image, multiple images, or text.
 */
export interface ModuleOutputDefinition {
  valueType: WorkflowValueType
  selectionMode: ResultSelectionMode
  /** Whether the module should expose the generate-results action in the workbench UI. */
  supportsGeneration: boolean
  /** Whether the user can bypass generation and upload result images manually. */
  allowManualUpload: boolean
  /** Which outputs this module exposes to downstream bindings. */
  exposeOutputs: BindingOutputKey[]
}

/**
 * Shared base metadata for all configurable modules.
 */
export interface WorkflowModuleBase {
  id: string
  type: WorkflowModuleType
  title: string
  enabled: boolean
  /**
   * Order is evaluated within the same `type` column.
   */
  order: number
  bindings: BindingDefinition[]
  ui?: {
    group?: string
    description?: string
    summary?: string
    badges?: string[]
  }
}

/**
 * Left-column interactive module used for input, extraction, and intermediate asset generation.
 */
export interface PreflightModuleDefinition extends WorkflowModuleBase {
  type: 'preflight'
  /** Freely combinable user interaction fields inside the module. */
  forms: ModuleFormDefinition[]
  /** Required for processing / generation modules. */
  prompt?: PromptDefinition
  generate?: GenerateDefinition
  output: ModuleOutputDefinition
}

/**
 * Result behavior for automation modules.
 * Their outputs feed into the fixed final confirmation area on the right.
 */
export interface AutomationResultDefinition {
  /** Whether generated results can be selected into final confirmation. */
  selectable: boolean
  /** Whether selected results should be merged into the final confirmation area. */
  includeInFinalConfirmation: boolean
}

/**
 * Generation behavior specific to automation modules.
 * Unlike preflight modules, automation modules support "continue generate" semantics.
 */
export interface AutomationGenerateDefinition {
  count: number
  aspectRatio: string
  resolution: string
  continueGenerate: boolean
  resetOnRegenerate: boolean
}

/**
 * Middle-column automation module used for fan-out generation.
 */
export interface AutomationModuleDefinition extends WorkflowModuleBase {
  type: 'automation'
  prompt: PromptDefinition
  generate: AutomationGenerateDefinition
  result: AutomationResultDefinition
}

/**
 * Runtime snapshot exposed by the preflight column for downstream dependency checks and prompt rendering.
 */
export interface PreflightModuleRuntimeSummary {
  outputCount: number
  selectedOutputCount: number
  textOutputCount: number
  outputImages: WorkflowImageAsset[]
  selectedOutputImages: WorkflowImageAsset[]
  textOutput: string
}

export type WorkflowPreflightRuntimeState = Record<string, PreflightModuleRuntimeSummary>

/**
 * Union of all configurable modules.
 */
export type WorkflowModuleDefinition =
  | PreflightModuleDefinition
  | AutomationModuleDefinition

/**
 * Top-level workflow definition.
 *
 * Runtime/UI rules:
 * - `preflight` modules render in the left column
 * - `automation` modules render in the middle column
 * - the right confirmation column is fixed by the page container
 * - if a column has no enabled modules, the page should hide that column
 */
export interface WorkflowDefinition {
  id: string
  version: number
  title: string
  description?: string
  modules: WorkflowModuleDefinition[]
}
