<template>
  <div class="background-prompt">
    <div class="background-prompt-head">
      <div>
        <div class="background-prompt-title">背景词</div>
        <p class="background-prompt-desc">
          上传背景图后，使用“场景提取”预设自动生成背景描述。
        </p>
      </div>
      <el-tag size="small" type="info">
        {{ scenePresetLabel }}
      </el-tag>
    </div>

    <div class="background-prompt-body">
      <el-upload
        v-show="!uploadedFile"
        class="background-prompt-upload"
        drag
        :auto-upload="false"
        accept="image/*"
        :show-file-list="false"
        :disabled="isProcessing"
        :on-change="handleFileChange"
      >
        <div class="background-prompt-upload-trigger">
          <div class="background-prompt-upload-title">上传背景图</div>
          <div class="background-prompt-upload-desc">
            支持 JPG、PNG、WEBP，单张，用于提取场景和背景描述
          </div>
        </div>
      </el-upload>

      <div v-if="uploadedFile" class="background-prompt-preview">
        <img :src="uploadedFile.preview" :alt="uploadedFile.name" loading="lazy" />
        <button
          type="button"
          class="background-prompt-remove"
          :disabled="isProcessing"
          @click="removeFile"
        >
          ×
        </button>
      </div>

      <el-input
        v-model="promptValue"
        type="textarea"
        :rows="6"
        resize="vertical"
        placeholder="点击“提取背景词”后，生成的背景描述会自动回填到这里"
      />

      <el-button
        type="primary"
        plain
        class="background-prompt-action"
        :disabled="!uploadedFile || isProcessing"
        :loading="isProcessing"
        @click="handleExtract"
      >
        {{ isProcessing ? '提取中...' : '提取背景词' }}
      </el-button>
    </div>
  </div>
</template>

<script setup>
defineOptions({ name: 'DesignBackgroundPrompt' })

import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { generatePromptFromImage } from '@/api/promptGen'
import { listPresets } from '@/api/promptPreset'
import { compressImage } from '@/utils/imageCompress'

const props = defineProps({
  modelValue: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['update:modelValue'])

const uploadedFile = ref(null)
const isProcessing = ref(false)
const scenePresetId = ref(null)
const scenePresetLabel = ref('场景提取预设')
const presetResolved = ref(false)
const hasWarnedFallback = ref(false)

const promptValue = computed({
  get: () => props.modelValue || '',
  set: value => emit('update:modelValue', value),
})

function getPresetScore(preset) {
  const name = preset?.name || ''
  const description = preset?.description || ''
  const systemPrompt = preset?.systemPrompt || ''
  const content = `${name} ${description} ${systemPrompt}`

  if (name === '场景提取') return 100
  if (name.includes('场景提取')) return 90
  if (content.includes('场景提取')) return 80
  if (name.includes('场景')) return 50
  if (description.includes('场景')) return 30
  if (systemPrompt.includes('场景')) return 20
  return 0
}

function pickScenePreset(list = []) {
  return [...list]
    .map(item => ({ item, score: getPresetScore(item) }))
    .filter(entry => entry.score > 0)
    .sort((a, b) => b.score - a.score)[0]?.item || null
}

async function ensureScenePreset() {
  if (presetResolved.value) return scenePresetId.value

  try {
    const searched = await listPresets('场景提取')
    let preset = pickScenePreset(searched.data || [])

    if (!preset) {
      const fullList = await listPresets()
      preset = pickScenePreset(fullList.data || [])
    }

    if (preset?.id) {
      scenePresetId.value = preset.id
      scenePresetLabel.value = preset.name || '场景提取预设'
    } else {
      scenePresetId.value = null
      scenePresetLabel.value = '未找到场景提取预设'
    }
  } catch (err) {
    scenePresetId.value = null
    scenePresetLabel.value = '场景提取预设加载失败'
  } finally {
    presetResolved.value = true
  }

  return scenePresetId.value
}

function revokePreview() {
  if (uploadedFile.value?.preview) {
    URL.revokeObjectURL(uploadedFile.value.preview)
  }
}

async function handleFileChange(file) {
  if (!file?.raw) return

  try {
    const raw = await compressImage(file.raw)
    revokePreview()
    uploadedFile.value = {
      uid: file.uid ?? `${Date.now()}-${Math.random()}`,
      name: file.name,
      raw,
      preview: URL.createObjectURL(raw),
    }
  } catch (err) {
    ElMessage.error(err.message || '背景图处理失败，请重试')
  }
}

function removeFile() {
  revokePreview()
  uploadedFile.value = null
}

async function handleExtract() {
  if (!uploadedFile.value?.raw || isProcessing.value) return

  isProcessing.value = true
  try {
    const presetId = await ensureScenePreset()
    const data = await generatePromptFromImage({
      file: uploadedFile.value.raw,
      presetId: presetId || undefined,
    })
    const nextPrompt = (data?.prompt || data?.description || '').trim()
    if (!nextPrompt) {
      throw new Error('未提取到背景描述')
    }

    promptValue.value = nextPrompt

    if (!presetId && !hasWarnedFallback.value) {
      ElMessage.warning('未找到“场景提取”预设，已使用通用分析结果')
      hasWarnedFallback.value = true
    }

    ElMessage.success('背景词已回填')
  } catch (err) {
    ElMessage.error(err.message || '背景词提取失败，请稍后重试')
  } finally {
    isProcessing.value = false
  }
}

onMounted(() => {
  ensureScenePreset()
})

onUnmounted(() => {
  revokePreview()
})
</script>

<style scoped>
.background-prompt {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.background-prompt-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.background-prompt-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.background-prompt-desc {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary);
}

.background-prompt-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.background-prompt-upload {
  width: 100%;
}

:deep(.background-prompt-upload .el-upload) {
  width: 100%;
}

:deep(.background-prompt-upload .el-upload-dragger) {
  width: 100%;
  border: 1px dashed var(--card-border);
  border-radius: var(--radius-md);
  background: var(--page-bg);
  transition: border-color var(--transition-base), transform var(--transition-base);
}

:deep(.background-prompt-upload .el-upload-dragger:hover) {
  border-color: var(--el-color-primary);
  transform: translateY(-1px);
}

.background-prompt-upload-trigger {
  width: 100%;
  padding: 18px 16px;
}

.background-prompt-upload-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.background-prompt-upload-desc {
  margin-top: 6px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-secondary);
}

.background-prompt-preview {
  position: relative;
  width: 100%;
  min-height: 180px;
  border-radius: var(--radius-md);
  border: 1px solid var(--card-border);
  background: var(--page-bg);
  overflow: hidden;
}

.background-prompt-preview img {
  display: block;
  width: 100%;
  max-height: 280px;
  object-fit: contain;
  background: #fff;
}

.background-prompt-remove {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.72);
  color: #fff;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
}

.background-prompt-remove:hover:not(:disabled) {
  background: var(--color-danger);
}

.background-prompt-remove:disabled {
  cursor: not-allowed;
  opacity: 0.65;
}

.background-prompt-action {
  width: 100%;
}

:deep(.background-prompt .el-textarea__inner) {
  min-height: 132px;
  line-height: 1.6;
}
</style>
