import type { WorkflowDefinition } from '../types/workflow'
import { productShotWorkflow } from './product-shot.default'
import { styleLaunchWorkflow } from './style-launch.default'

export const workflowTemplates: Record<string, WorkflowDefinition> = {
  [styleLaunchWorkflow.id]: styleLaunchWorkflow,
  [productShotWorkflow.id]: productShotWorkflow,
}

export const workflowTemplateOptions = [
  {
    id: styleLaunchWorkflow.id,
    label: 'AI开款默认流程',
    description: '只带前置模块列，适合从空白创建开款工作流。',
  },
  {
    id: productShotWorkflow.id,
    label: 'AI产品图默认流程',
    description: '同时包含前置模块列与自动化模块列。',
  },
]
