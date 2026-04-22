<template>
  <div class="product-shot-automation">
      <el-checkbox-group v-model="selectedAutoShotKeys" class="auto-shot-option-list">
        <el-checkbox
          v-for="item in AUTO_SHOT_CONFIGS"
          :key="item.key"
          :label="item.key"
          class="auto-shot-option"
          :class="{
            'auto-shot-option--checked': selectedAutoShotKeys.includes(item.key),
            'auto-shot-option--ready': isAutoShotReady(item),
          }"
        >
          <div class="auto-shot-option-body">
            <div class="auto-shot-option-title">{{ item.title }}</div>
            <div class="auto-shot-option-badges">
              <span class="auto-shot-badge">{{ item.count }} 张</span>
              <span class="auto-shot-badge auto-shot-badge--ghost">{{ item.aspectRatio }}</span>
              <span class="auto-shot-badge auto-shot-badge--ghost">{{ item.resolution }}</span>
            </div>
            <div class="auto-shot-option-meta">
              <span>依赖：{{ item.dependencies.join(' + ') }}</span>
              <span
                class="auto-shot-option-status"
                :class="{ 'auto-shot-option-status--ready': isAutoShotReady(item) }"
              >
                {{ getAutoShotDependencyStatus(item) }}
              </span>
            </div>
          </div>
        </el-checkbox>
      </el-checkbox-group>

      <div class="auto-shot-action-bar">
        <div class="auto-shot-action-note">
          <el-icon class="auto-shot-action-icon" :class="{ spin: hasAnyAutoTasksInFlight }">
            <component :is="hasAnyAutoTasksInFlight ? Loading : MagicStick" />
          </el-icon>
          <span>{{ autoShotActionNote }}</span>
        </div>
        <el-button
          type="primary"
          class="auto-shot-generate-btn"
          :disabled="!canGenerateAutoShots"
          :loading="hasAnyAutoTasksInFlight"
          @click="handleAutoGenerate"
        >
          {{ autoShotGenerateButtonText }}
        </el-button>
      </div>
    </div>

    <div class="auto-shot-card-list">
      <div
        v-for="item in AUTO_SHOT_CONFIGS"
        :key="item.key"
        class="auto-shot-card"
      >
        <div class="auto-shot-card-head">
          <div class="auto-shot-card-title-wrap">
            <div class="auto-shot-card-title">{{ item.title }}</div>
            <div class="auto-shot-card-sub">
              {{ item.count }} 张 · {{ item.aspectRatio }} · {{ item.resolution }}
            </div>
          </div>
          <div class="auto-shot-card-head-right">
            <el-tag size="small" :type="getAutoShotStatusType(item.key)">
              {{ getAutoShotStatusText(item.key) }}
            </el-tag>
            <el-button
              v-if="autoShotStates[item.key].images.length"
              size="small"
              plain
              :disabled="areAllAutoShotImagesSelected(item.key)"
              @click="selectAllAutoShotImages(item.key)"
            >
              {{ areAllAutoShotImagesSelected(item.key) ? '已全选' : '一键选中' }}
            </el-button>
            <el-button
              v-if="autoShotStates[item.key].images.length"
              size="small"
              :icon="MagicStick"
              plain
              :disabled="hasActiveAutoTask(item.key)"
              @click="handleContinueGenerate(item.key)"
            >
              继续生成
            </el-button>
          </div>
        </div>

        <div
          v-if="!autoShotStates[item.key].images.length && !hasActiveAutoTask(item.key)"
          class="auto-shot-card-empty"
        >
          <div class="auto-shot-card-empty-title">
            {{
              !isAutoShotReady(item)
                ? '素材未就绪'
                : isAutoShotSelected(item.key)
                  ? '等待生成'
                  : '未加入本次生成'
            }}
          </div>
          <div class="auto-shot-card-empty-text">
            {{ getAutoShotEmptyText(item) }}
          </div>
        </div>

        <div
          v-if="autoShotStates[item.key].images.length || getAutoShotRunningCount(item.key) || getAutoShotPendingCount(item.key)"
          class="auto-shot-result-grid"
        >
          <div
            v-for="img in autoShotStates[item.key].images"
            :key="img.id"
            class="result-card auto-shot-image-card"
            :class="{ 'result-card--selected': isDetailSelected(img) }"
          >
            <div class="result-img-wrap result-img-wrap--portrait">
              <img :src="img.url" loading="lazy" />
              <div class="result-badge">变体 {{ img.variantIndex }}</div>
              <div class="result-overlay">
                <div class="overlay-actions">
                  <button
                    class="ov-btn"
                    @click.stop="openPreview(img, autoShotStates[item.key].images)"
                  >
                    <el-icon><ZoomIn /></el-icon>
                  </button>
                  <button class="ov-btn" @click.stop="downloadOne(img)">
                    <el-icon><Download /></el-icon>
                  </button>
                  <button
                    class="ov-btn ov-btn--danger"
                    @click.stop="removeAutoShotImage(item.key, img.id)"
                  >
                    <el-icon><Delete /></el-icon>
                  </button>
                </div>
                <div v-if="img.description" class="overlay-desc">{{ img.description }}</div>
              </div>
            </div>
            <div class="auto-shot-image-card-foot">
              <span class="auto-shot-image-card-source">{{ item.title }}</span>
              <el-button
                size="small"
                class="auto-shot-pick-btn"
                :type="isDetailSelected(img) ? 'success' : 'primary'"
                :plain="!isDetailSelected(img)"
                @click.stop="toggleDetailSelection(img)"
              >
                {{ isDetailSelected(img) ? '已选中' : '选中图片' }}
              </el-button>
              <span class="auto-shot-image-card-index">第 {{ img.variantIndex }} 张</span>
            </div>
          </div>

          <div
            v-for="i in getAutoShotRunningCount(item.key)"
            :key="`${item.key}-running-${i}`"
            class="result-card result-card--loading auto-shot-image-card"
          >
            <div class="skeleton-img">
              <div class="skeleton-spinner">
                <div class="spinner-ring"></div>
                <el-icon class="spinner-icon"><MagicStick /></el-icon>
              </div>
              <p class="skeleton-text">生成中...</p>
            </div>
          </div>

          <div
            v-for="i in getAutoShotPendingCount(item.key)"
            :key="`${item.key}-pending-${i}`"
            class="result-card result-card--pending auto-shot-image-card"
          >
            <div class="pending-body">
              <el-icon class="pending-clock"><Clock /></el-icon>
              <p class="skeleton-text">排队中</p>
            </div>
          </div>
        </div>

        <div v-if="autoShotStates[item.key].description" class="generation-desc">
          <el-icon><Picture /></el-icon>
          <span>{{ autoShotStates[item.key].description }}</span>
        </div>

        <div v-if="getAutoShotErrorText(item.key)" class="auto-shot-error">
          {{ getAutoShotErrorText(item.key) }}
        </div>
      </div>
    </div>

    <el-image-viewer
      v-if="previewVisible"
      :url-list="previewUrlList"
      :initial-index="previewIndex"
      @close="previewVisible = false"
    />
</template>

<script setup>
defineOptions({ name: 'DesignProductShotAutomation' })

import { computed, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import {
  Clock,
  Delete,
  Download,
  Loading,
  MagicStick,
  Picture,
  ZoomIn,
} from '@element-plus/icons-vue'
import { downloadImage } from '@/api/imageStudio'
import { useGenerateQueueStore } from '@/store/generateQueue'

const DEFAULT_DETAIL_MODEL = 'poloai:gemini-3.1-flash-image-preview'
const DEFAULT_AUTO_SHOT_BACKGROUND_PROMPT = '浅灰色明亮背景，专业摄影棚风格'

const emit = defineEmits(['selection-change'])
const props = defineProps({
  selectedAssets: {
    type: Object,
    default: () => ({}),
  },
  backgroundPrompt: {
    type: String,
    default: '',
  },
  model: {
    type: String,
    default: DEFAULT_DETAIL_MODEL,
  },
  selectedImageIds: {
    type: Array,
    default: () => [],
  },
})

const AUTO_SHOT_CONFIGS = [
  {
    key: 'doubleSockScene',
    step: '第七步',
    title: '3D袜子场景图',
    count: 8,
    aspectRatio: '3:4',
    resolution: '2K',
    dependencies: ['袜子3D图'],
    summary: '双袜入景，保留 LOGO 与配色。',
    getMissing(ctx) {
      const missing = []
      if (!collectOssPaths(ctx.assets.sock3d).length) missing.push('袜子3D图')
      return missing
    },
    getOssPaths(ctx) {
      return collectOssPaths(ctx.assets.sock3d).slice(0, 1)
    },
    buildPrompt(ctx) {
      return [
        '请基于参考图中的男士短袜生成一张商业场景图。',
        `背景要求：${ctx.backgroundPrompt}`,
        '要求：',
        '1. 仅使用参考图中的袜子款式、图案、LOGO、配色和材质细节，不得改动设计主题。',
        '2. 画面主体为 2 只男士短袜，做自然的随机摆拍，可以有轻微高低错落，但不能悬空飞起。',
        '3. 将袜子自然融入新的背景环境中，构图、光影和透视要真实协调。',
        '4. 必须严格保留原袜子的 LOGO、颜色关系和关键细节，不要新增文字、水印或其他产品。',
        '5. 输出为适合电商展示的 3:4 竖版高质感产品图。',
      ].join('\n')
    },
  },
  {
    key: 'boxScene',
    step: '第八步',
    title: '盒装场景图',
    count: 8,
    aspectRatio: '3:4',
    resolution: '2K',
    dependencies: ['袜子盒装图', '袜子3D图'],
    summary: '盒装与 3D 袜融合入景。',
    getMissing(ctx) {
      const missing = []
      if (!collectOssPaths(ctx.assets.sockBox).length) missing.push('袜子盒装图')
      if (!collectOssPaths(ctx.assets.sock3d).length) missing.push('袜子3D图')
      return missing
    },
    getOssPaths(ctx) {
      return [
        ...collectOssPaths(ctx.assets.sockBox).slice(0, 1),
        ...collectOssPaths(ctx.assets.sock3d).slice(0, 1),
      ]
    },
    buildPrompt(ctx) {
      return `图1中是一个打开的包装盒拍摄图，图2中是一双袜子的3D图，把图1和图2融入。
        背景是：${ctx.backgroundPrompt}
        包装盒的摆放方式和拍摄角度可以随机变换以完美适应新图的光影和构图结构，包装盒与新生成的元素可以些许的叠加交错关系，使得画面更加协调，严格按照图一图二的产品100%不变。注意袜子要脚踏实地，不要凌空`
    },
  },
  {
    key: 'footModelScene',
    step: '第九步',
    title: '脚模场景图',
    count: 8,
    aspectRatio: '3:4',
    resolution: '2K',
    dependencies: ['双脚袜子3D图'],
    summary: '男模上脚，保留袜口与 LOGO。',
    getMissing(ctx) {
      const missing = []
      if (!collectOssPaths(ctx.assets.footModel3d).length) missing.push('双脚袜子3D图')
      return missing
    },
    getOssPaths(ctx) {
      return collectOssPaths(ctx.assets.footModel3d).slice(0, 1)
    },
    buildPrompt(ctx) {
      return [
        '请基于参考图中的脚模袜子图生成一张男模脚部场景图。',
        `背景要求：${ctx.backgroundPrompt}`,
        '要求：',
        '1. 模特为站立或者坐着姿态的亚洲成年男性，只展示脚部和腿部，不要出现完整人物。',
        '2. 袜筒不要过高，保持短袜比例自然；袜子需要真实穿在脚上，不能变形成船袜或长袜。',
        '3. 严格保留参考图中的袜子 LOGO、配色、花纹、脚跟和袜口等细节。',
        '4. 背景氛围、光影和构图要与背景词一致，画面高级、干净、适合商业展示。',
      ].join('\n')
    },
  },
  {
    key: 'creativeStackScene',
    step: '第十步',
    title: '创意堆叠图',
    count: 4,
    aspectRatio: '3:4',
    resolution: '2K',
    dependencies: ['齐色平铺图'],
    summary: '多袜卷叠陈列，强调层次感。',
    getMissing(ctx) {
      const missing = []
      if (!collectOssPaths(ctx.assets.horizonLayout).length) missing.push('齐色平铺图')
      return missing
    },
    getOssPaths(ctx) {
      return collectOssPaths(ctx.assets.horizonLayout).slice(0, 6)
    },
    buildPrompt(ctx) {
      return `
        参考齐色平铺图，帮我随机改为其他的展示方式、拍摄角度,要求：袜子是要卷曲的状态，也可以折叠，摆放在展示台上(注意不要悬空飞起)。背景是：${ctx.backgroundPrompt}
        额外要求：“袜子可以随机改变组合和配列方式、以及展示方式，与场景的搭配和融合更加协调，看起来更有轻奢大牌的风格”，注意，要严格保留袜子的网眼、LOGO、颜色要与原图中的袜子保持一致。`
    },
  },
  {
    key: 'fabricDetail',
    step: '第十一步',
    title: '面料图',
    count: 4,
    aspectRatio: '3:4',
    resolution: '2K',
    dependencies: ['袜子3D图'],
    summary: '突出面料纹理和触感。',
    getMissing(ctx) {
      const missing = []
      if (!collectOssPaths(ctx.assets.sock3d).length) missing.push('袜子3D图')
      return missing
    },
    getOssPaths(ctx) {
      return collectOssPaths(ctx.assets.sock3d).slice(0, 1)
    },
    buildPrompt() {
      return '根据图中的产品，生成一张铺满画布的面料图片，光感和整体感觉需要有强烈对比度，画面柔和，最终生成的整体色调要与原图保持差不多。'
    },
  },
  {
    key: 'antibacterialTech',
    step: '第十二步',
    title: '抗菌科技图',
    count: 4,
    aspectRatio: '3:4',
    resolution: '2K',
    dependencies: ['袜子3D图'],
    summary: '抗菌科技海报，保留配色与 LOGO。',
    getMissing(ctx) {
      const missing = []
      if (!collectOssPaths(ctx.assets.sock3d).length) missing.push('袜子3D图')
      return missing
    },
    getOssPaths(ctx) {
      return collectOssPaths(ctx.assets.sock3d).slice(0, 1)
    },
    buildPrompt() {
      return [
        '请根据参考图中的袜子产品生成一张抗菌科技感海报。',
        '要求：',
        '1. 围绕抗菌、抑菌、洁净、防护等卖点构建科技感视觉，突出材料对细菌的抑制和隔离表现。',
        '2. 可以加入抽象粒子、光效、环绕轨迹或微观防护概念，但袜子本身的 LOGO、配色和图案必须保持一致。',
        '3. 整体光感要有明显对比和科技氛围，同时保持画面柔和、干净、适合详情页展示。',
        '4. 最终色调尽量与原图接近，不要出现额外文案、水印或边框，输出为 3:4 竖版科技卖点图。',
      ].join('\n')
    },
  },
  {
    key: 'artPoster',
    step: '第十三步',
    title: '艺术海报',
    count: 4,
    aspectRatio: '3:4',
    resolution: '2K',
    dependencies: ['袜子3D图'],
    summary: '高冲击力广告海报，突出棉质与清新透气感。',
    getMissing(ctx) {
      const missing = []
      if (!collectOssPaths(ctx.assets.sock3d).length) missing.push('袜子3D图')
      return missing
    },
    getOssPaths(ctx) {
      return collectOssPaths(ctx.assets.sock3d).slice(0, 1)
    },
    buildPrompt() {
      return '图中是一双棉材质的袜子，帮我生成一个高冲击力的广告海报，背景为干净、简约或高对比度，【产品】是居中、光线锐利且细节丰富，周围，超现实的风格化视觉元素向外爆发、超现实主义的构图和审美，背景浅灰色朦胧渐变；（旁有小白花）；背后有一大朵棉花、和一些叶子以及棉花。柔和暖调漫射光，生成的元素和背景需要匹配符合原产品的颜色和特性，细节超级丰富，大师级作品，整体风格清新透气，袜子的摆放方式和拍摄角度可以随机变换以完美适应新图的光影和构图结构，袜子与新生成的元素可以些许的叠加交错关系，使得画面更加协调'
    },
  },
]

const queueStore = useGenerateQueueStore()

const selectedAutoShotKeys = ref([])
const autoShotStates = reactive(
  AUTO_SHOT_CONFIGS.reduce((acc, item) => {
    acc[item.key] = createAutoShotState()
    return acc
  }, {})
)
const previewVisible = ref(false)
const previewUrlList = ref([])
const previewIndex = ref(0)

const selectedImageIdSet = computed(() =>
  new Set(
    (Array.isArray(props.selectedImageIds) ? props.selectedImageIds : []).filter(Boolean)
  )
)
const selectedAutoShotConfigs = computed(() =>
  AUTO_SHOT_CONFIGS.filter(item => selectedAutoShotKeys.value.includes(item.key))
)
const selectedAutoShotImageCount = computed(() =>
  selectedAutoShotConfigs.value.reduce((sum, item) => sum + item.count, 0)
)
const hasAnyAutoTasksInFlight = computed(() =>
  AUTO_SHOT_CONFIGS.some(item => hasActiveAutoTask(item.key))
)
const activeAutoTaskProgress = computed(() =>
  AUTO_SHOT_CONFIGS.reduce((progress, item) => {
    const task = getAutoShotTask(item.key)
    if (!task || !['pending', 'running'].includes(task.status)) return progress
    progress.done += task.doneCount
    progress.total += task.count
    return progress
  }, { done: 0, total: 0 })
)
const autoShotMissingSummaries = computed(() =>
  selectedAutoShotConfigs.value
    .map(item => ({
      title: item.title,
      missing: getAutoShotMissingInputs(item),
    }))
    .filter(entry => entry.missing.length)
)
const autoShotActionNote = computed(() => {
  if (hasAnyAutoTasksInFlight.value) {
    return '当前批次正在按队列同步生成，结果会分卡片陆续回填。'
  }

  if (!selectedAutoShotConfigs.value.length) {
    return '勾选需要生成的项目后，再点击一键生成。'
  }

  if (autoShotMissingSummaries.value.length) {
    return autoShotMissingSummaries.value
      .map(entry => `${entry.title} 缺少 ${entry.missing.join('、')}`)
      .join('；')
  }

  return `已选择 ${selectedAutoShotConfigs.value.length} 项，当前批次共生成 ${selectedAutoShotImageCount.value} 张图片。`
})
const autoShotGenerateButtonText = computed(() => {
  if (hasAnyAutoTasksInFlight.value && activeAutoTaskProgress.value.total > 0) {
    return `生成中 ${activeAutoTaskProgress.value.done} / ${activeAutoTaskProgress.value.total}`
  }

  return selectedAutoShotImageCount.value
    ? `一键生成 ${selectedAutoShotImageCount.value} 张`
    : '一键生成'
})
const canGenerateAutoShots = computed(() =>
  Boolean(
    selectedAutoShotConfigs.value.length
    && !hasAnyAutoTasksInFlight.value
    && !autoShotMissingSummaries.value.length
  )
)
const allAutoShotDetailImages = computed(() =>
  AUTO_SHOT_CONFIGS.flatMap(config => autoShotStates[config.key].images.map(image => ({
    ...image,
    sourceKey: image.sourceKey || config.key,
    sourceTitle: image.sourceTitle || config.title,
    detailKey: image.detailKey || buildAutoShotDetailKey(config.key, image.id || image.url),
  })))
)
const selectedImageIdsSignature = computed(() =>
  (Array.isArray(props.selectedImageIds) ? props.selectedImageIds : [])
    .filter(Boolean)
    .join('|')
)
const availableAutoShotImageIdsSignature = computed(() =>
  allAutoShotDetailImages.value
    .map(image => image.id)
    .filter(Boolean)
    .join('|')
)

function createAutoShotState() {
  return {
    images: [],
    description: '',
    error: '',
    taskId: '',
    runId: 0,
  }
}

function buildAutoShotDetailKey(sourceKey, imageKey) {
  if (!imageKey) return ''
  return `${sourceKey}:${imageKey}`
}

function buildAutoShotContext() {
  return {
    assets: props.selectedAssets || {},
    backgroundPrompt: String(props.backgroundPrompt || '').trim() || DEFAULT_AUTO_SHOT_BACKGROUND_PROMPT,
  }
}

function collectOssPaths(selection) {
  const list = Array.isArray(selection) ? selection : (selection ? [selection] : [])
  return [...new Set(list.map(item => item?.ossPath).filter(Boolean))]
}

function getAutoShotMissingInputs(config) {
  return config.getMissing(buildAutoShotContext())
}

function isAutoShotReady(config) {
  return getAutoShotMissingInputs(config).length === 0
}

function isAutoShotSelected(key) {
  return selectedAutoShotKeys.value.includes(key)
}

function getAutoShotDependencyStatus(config) {
  const missing = getAutoShotMissingInputs(config)
  return missing.length ? `缺少：${missing.join('、')}` : '素材已就绪'
}

function getAutoShotEmptyText(config) {
  if (!isAutoShotReady(config)) {
    return `当前缺少：${getAutoShotMissingInputs(config).join('、')}`
  }

  if (!isAutoShotSelected(config.key)) {
    return '勾选上方模块后，该区域会在自动生成时回填结果。'
  }

  return '点击上方“一键生成”后，这里会按项目回填结果。'
}

function buildSelectedDetailImages(selectedIds = props.selectedImageIds) {
  const selectedSet = new Set((Array.isArray(selectedIds) ? selectedIds : []).filter(Boolean))
  return allAutoShotDetailImages.value.filter(image => selectedSet.has(image.id))
}

function emitDetailSelection(selectedIds = props.selectedImageIds) {
  emit('selection-change', buildSelectedDetailImages(selectedIds))
}

function isDetailSelected(image) {
  return Boolean(image?.id && selectedImageIdSet.value.has(image.id))
}

function toggleDetailSelection(image) {
  if (!image?.id) return

  const nextSelectedIds = new Set(selectedImageIdSet.value)
  if (nextSelectedIds.has(image.id)) {
    nextSelectedIds.delete(image.id)
  } else {
    nextSelectedIds.add(image.id)
  }

  emitDetailSelection(Array.from(nextSelectedIds))
}

function areAllAutoShotImagesSelected(key) {
  const images = Array.isArray(autoShotStates[key]?.images) ? autoShotStates[key].images : []
  const selectableImages = images.filter(image => image?.id)
  return Boolean(
    selectableImages.length
    && selectableImages.every(image => selectedImageIdSet.value.has(image.id))
  )
}

function selectAllAutoShotImages(key) {
  const images = Array.isArray(autoShotStates[key]?.images) ? autoShotStates[key].images : []
  const nextSelectedIds = new Set(selectedImageIdSet.value)

  images.forEach(image => {
    if (image?.id) nextSelectedIds.add(image.id)
  })

  emitDetailSelection(Array.from(nextSelectedIds))
}

function syncSelectionWithAvailableImages() {
  const selectedIds = (Array.isArray(props.selectedImageIds) ? props.selectedImageIds : [])
    .filter(Boolean)

  if (!selectedIds.length) return

  const availableIdSet = new Set(
    allAutoShotDetailImages.value.map(image => image.id).filter(Boolean)
  )
  const nextSelectedIds = selectedIds.filter(id => availableIdSet.has(id))

  if (nextSelectedIds.length !== selectedIds.length) {
    emitDetailSelection(nextSelectedIds)
  }
}

function resetAutoShotState(key) {
  const state = autoShotStates[key]
  state.runId += 1
  state.images = []
  state.description = ''
  state.error = ''
  state.taskId = ''
}

function getAutoShotTask(key) {
  const taskId = autoShotStates[key]?.taskId
  if (!taskId) return null
  return queueStore.tasks.find(task => task.id === taskId) || null
}

function hasActiveAutoTask(key) {
  const task = getAutoShotTask(key)
  return Boolean(task && ['pending', 'running'].includes(task.status))
}

function getAutoShotRunningCount(key) {
  const task = getAutoShotTask(key)
  if (!task || task.status !== 'running') return 0
  return Math.max(task.startedCount - task.doneCount, 0)
}

function getAutoShotPendingCount(key) {
  const task = getAutoShotTask(key)
  if (!task) return 0
  return Math.max(task.count - task.startedCount, 0)
}

function getAutoShotStatusText(key) {
  const task = getAutoShotTask(key)
  const state = autoShotStates[key]
  const config = AUTO_SHOT_CONFIGS.find(item => item.key === key)

  if (task?.status === 'running') {
    return `生成中 ${task.doneCount} / ${task.count}`
  }

  if (task?.status === 'pending') {
    return `排队中 ${task.count}`
  }

  if (task?.status === 'failed') {
    return '生成失败'
  }

  if (task?.status === 'done') {
    if (task.successCount < task.count) return `已完成 ${state.images.length} 张`
    return `已完成 ${state.images.length || task.count} 张`
  }

  if (state.images.length) {
    return `已完成 ${state.images.length} 张`
  }

  if (config && !isAutoShotReady(config)) {
    return '待补素材'
  }

  return '待生成'
}

function getAutoShotStatusType(key) {
  const task = getAutoShotTask(key)
  const config = AUTO_SHOT_CONFIGS.find(item => item.key === key)

  if (task?.status === 'failed') return 'danger'
  if (task && ['pending', 'running'].includes(task.status)) return 'warning'
  if (task?.status === 'done' && task.successCount < task.count) return 'warning'
  if (task?.status === 'done') return 'success'
  if (config && !isAutoShotReady(config)) return 'info'
  return 'info'
}

function getAutoShotErrorText(key) {
  const task = getAutoShotTask(key)
  const state = autoShotStates[key]

  if (state.error) return state.error
  if (task?.status === 'failed') return '该项目本次未生成成功，请检查依赖素材或稍后重试。'
  if (task?.status === 'done' && task.successCount < task.count) {
    return `该项目有 ${task.count - task.successCount} 张生成失败，已保留成功结果。`
  }
  return ''
}

function enqueueAutoShotTask(config, { resetResults = false } = {}) {
  const ctx = buildAutoShotContext()
  const state = autoShotStates[config.key]
  const missing = config.getMissing(ctx)

  if (missing.length) {
    state.error = `当前缺少：${missing.join('、')}`
    return { ok: false, reason: 'missing' }
  }

  if (hasActiveAutoTask(config.key)) {
    return { ok: false, reason: 'active' }
  }

  if (resetResults) {
    resetAutoShotState(config.key)
  } else {
    state.runId += 1
    state.error = ''
    state.taskId = ''
  }

  const currentRunId = state.runId
  const enqueued = queueStore.enqueue({
    prompt: config.buildPrompt(ctx),
    model: props.model || DEFAULT_DETAIL_MODEL,
    ossRefPaths: config.getOssPaths(ctx),
    aspectRatio: config.aspectRatio,
    resolution: config.resolution,
    count: config.count,
    onOneFinished: ({ images, description }) => {
      if (autoShotStates[config.key].runId !== currentRunId) return

      const startIndex = autoShotStates[config.key].images.length
      const nextImages = images
        .map((img, index) => ({
          ...img,
          id: img.id || `product-shot-${config.key}-${Date.now()}-${startIndex + index + 1}`,
          description,
          variantIndex: startIndex + index + 1,
          sourceKey: config.key,
          sourceTitle: config.title,
        }))
        .map(image => ({
          ...image,
          detailKey: buildAutoShotDetailKey(config.key, image.id || image.url),
        }))

      autoShotStates[config.key].images.push(...nextImages)
      autoShotStates[config.key].description = description || autoShotStates[config.key].description
      autoShotStates[config.key].error = ''
    },
  })

  if (!enqueued) {
    state.error = '当前队列已满，请稍后再试。'
    return { ok: false, reason: 'queue' }
  }

  state.taskId = queueStore.tasks[queueStore.tasks.length - 1]?.id || ''
  return { ok: true }
}

function handleAutoGenerate() {
  if (!canGenerateAutoShots.value) {
    if (autoShotMissingSummaries.value.length) {
      ElMessage.warning(autoShotActionNote.value)
    }
    return
  }

  let failedCount = 0

  selectedAutoShotConfigs.value.forEach(config => {
    const result = enqueueAutoShotTask(config, { resetResults: true })
    if (!result.ok) {
      failedCount += 1
    }
  })

  if (failedCount > 0) {
    ElMessage.warning(`有 ${failedCount} 个项目未能加入队列，请稍后重试。`)
  }
}

function normalizePreviewList(listRef) {
  if (Array.isArray(listRef)) return listRef.filter(item => item?.url)
  return []
}

function openPreview(img, listRef = []) {
  const list = normalizePreviewList(listRef)
  if (!img?.url || !list.length) return
  previewUrlList.value = list.map(item => item.url)
  previewIndex.value = Math.max(list.findIndex(item => item.id === img.id), 0)
  previewVisible.value = true
}

function downloadOne(image) {
  downloadImage(image)
}

function downloadAutoShotImages(key) {
  autoShotStates[key].images.forEach(downloadOne)
}

function handleContinueGenerate(key) {
  const config = AUTO_SHOT_CONFIGS.find(item => item.key === key)
  if (!config) return

  const result = enqueueAutoShotTask(config, { resetResults: false })
  if (!result.ok && result.reason === 'missing') {
    ElMessage.warning(autoShotStates[key].error || '当前素材不足，无法继续生成')
    return
  }

  if (!result.ok && result.reason === 'queue') {
    ElMessage.warning('当前队列已满，请稍后再试。')
  }
}

function removeAutoShotImage(key, imageId) {
  const state = autoShotStates[key]
  const index = state.images.findIndex(image => image.id === imageId)
  if (index !== -1) {
    state.images.splice(index, 1)
    if (!state.images.length && !hasActiveAutoTask(key)) {
      state.description = ''
      state.error = ''
      state.taskId = ''
    }
  }
}

watch(
  [availableAutoShotImageIdsSignature, selectedImageIdsSignature],
  () => {
    syncSelectionWithAvailableImages()
  }
)
</script>

<style scoped>
.product-shot-automation {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
}

.auto-shot-config-panel,
.auto-shot-card {
  border: 1px solid var(--card-border);
  border-radius: var(--radius-lg);
  background: var(--page-bg);
}

.auto-shot-config-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 14px;
}

.auto-shot-config-head,
.auto-shot-action-bar,
.auto-shot-card-head {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 10px;
}

.auto-shot-config-title,
.auto-shot-card-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.auto-shot-config-sub,
.auto-shot-card-sub {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.5;
  color: var(--text-muted);
}

.auto-shot-config-stats {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-start;
  gap: 8px;
  font-size: 12px;
  color: var(--text-secondary);
}

.auto-shot-option-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.auto-shot-card-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.auto-shot-option {
  display: flex;
  align-items: flex-start;
  width: 100%;
  margin: 0;
  min-width: 0;
  min-height: 120px;
  height: 100% !important;
  border: 1px solid var(--card-border);
  border-radius: var(--radius-md);
  background: #fff;
  transition: border-color var(--transition-base), box-shadow var(--transition-base), transform var(--transition-base);
}

.auto-shot-option:hover {
  transform: translateY(-1px);
  box-shadow: var(--card-shadow-hover);
}

.auto-shot-option--checked {
  border-color: var(--brand-accent);
  box-shadow: 0 0 0 1px rgba(14, 165, 233, 0.12);
}

.auto-shot-option--ready {
  background: linear-gradient(180deg, rgba(255, 255, 255, 1) 0%, rgba(240, 249, 255, 0.55) 100%);
}

:deep(.auto-shot-option .el-checkbox__label) {
  display: flex;
  flex: 1;
  align-self: stretch;
  min-width: 0;
  padding: 12px 12px 12px 10px;
  white-space: normal;
}

:deep(.auto-shot-option .el-checkbox__input) {
  margin-top: 15px;
  margin-left: 12px;
  flex: none;
}

.auto-shot-option-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  min-width: 0;
}

.auto-shot-option-title {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--text-primary);
}

.auto-shot-option-summary {
  font-size: 11px;
  line-height: 1.55;
  color: var(--text-muted);
  word-break: break-word;
}

.auto-shot-option-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.auto-shot-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 52px;
  padding: 4px 8px;
  border-radius: 999px;
  background: rgba(14, 165, 233, 0.12);
  color: var(--brand-accent);
  font-size: 11px;
  font-weight: 600;
}

.auto-shot-badge--ghost {
  background: rgba(148, 163, 184, 0.14);
  color: var(--text-secondary);
}

.auto-shot-option-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11px;
  line-height: 1.5;
  color: var(--text-placeholder);
}

.auto-shot-option-meta span {
  word-break: break-word;
}

.auto-shot-option-status {
  color: #dc2626;
  font-weight: 600;
}

.auto-shot-option-status--ready {
  color: #059669;
}

.auto-shot-action-bar {
  align-items: stretch;
}

.auto-shot-action-note {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-secondary);
}

.auto-shot-action-icon {
  flex: none;
  font-size: 16px;
  color: var(--brand-accent);
}

.spin {
  animation: spin 1s linear infinite;
}

.auto-shot-generate-btn {
  width: 100%;
  min-width: 0;
  border-radius: var(--radius-md);
  background: var(--brand-gradient);
  border: none;
}

.auto-shot-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
}

.auto-shot-card-head-right {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: flex-start;
  align-items: center;
}

.auto-shot-card-empty {
  min-height: 120px;
  border: 1px dashed var(--card-border);
  border-radius: var(--radius-md);
  background: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 16px;
  text-align: center;
}

.auto-shot-card-empty-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-secondary);
}

.auto-shot-card-empty-text {
  max-width: 440px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--text-placeholder);
}

.auto-shot-result-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(148px, 1fr));
  gap: 12px;
}

.auto-shot-image-card {
  min-width: 0;
}

.auto-shot-image-card-foot {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  padding: 10px 12px 12px;
}

.auto-shot-image-card-source,
.auto-shot-image-card-index {
  display: block;
  min-width: 0;
  line-height: 1.4;
}

.auto-shot-image-card-source {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-primary);
}

.auto-shot-image-card-index {
  font-size: 11px;
  color: var(--text-placeholder);
}

.auto-shot-pick-btn {
  width: 100%;
  margin: 0;
}

.result-card {
  border-radius: var(--radius-md);
  overflow: hidden;
  background: #fff;
  border: 1px solid var(--card-border);
  transition: transform var(--transition-base), box-shadow var(--transition-base);
}

.result-card--selected {
  border-color: rgba(16, 185, 129, 0.42);
  box-shadow: 0 0 0 1px rgba(16, 185, 129, 0.16);
}

.result-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--card-shadow-hover);
}

.result-card--loading,
.result-card--pending {
  display: flex;
  align-items: center;
  justify-content: center;
  aspect-ratio: 3 / 4;
}

.result-card--loading {
  background: linear-gradient(135deg, #f0f9ff 0%, #f5f3ff 100%);
}

.result-card--pending {
  background: linear-gradient(135deg, #f8fafc 0%, #eef2ff 100%);
}

.result-card--loading:hover,
.result-card--pending:hover {
  transform: none;
  box-shadow: none;
}

.skeleton-img,
.pending-body {
  text-align: center;
}

.skeleton-spinner {
  position: relative;
  width: 48px;
  height: 48px;
  margin: 0 auto 10px;
}

.spinner-ring {
  position: absolute;
  top: 0;
  left: 0;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 3px solid #e0f2fe;
  border-top-color: var(--brand-accent);
  animation: spin 1s linear infinite;
}

.spinner-icon,
.pending-clock {
  font-size: 20px;
  color: var(--brand-accent);
}

.spinner-icon {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
}

.pending-clock {
  margin-bottom: 10px;
}

.skeleton-text {
  margin: 0;
  font-size: 11px;
  color: var(--text-placeholder);
}

.result-img-wrap {
  position: relative;
  overflow: hidden;
  cursor: pointer;
}

.result-img-wrap--portrait {
  aspect-ratio: 3 / 4;
}

.result-img-wrap img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform var(--transition-slow);
}

.result-img-wrap:hover img {
  transform: scale(1.04);
}

.result-badge {
  position: absolute;
  bottom: 6px;
  left: 6px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 4px;
}

.result-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  opacity: 0;
  transition: opacity var(--transition-base);
}

.result-img-wrap:hover .result-overlay {
  opacity: 1;
}

.overlay-actions {
  display: flex;
  gap: 10px;
}

.ov-btn {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.6);
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 16px;
  transition: all var(--transition-base);
  backdrop-filter: blur(4px);
}

.ov-btn:hover {
  background: rgba(255, 255, 255, 0.3);
  border-color: #fff;
  transform: scale(1.08);
}

.ov-btn--danger {
  border-color: rgba(248, 113, 113, 0.6);
  background: rgba(248, 113, 113, 0.18);
}

.overlay-desc {
  max-width: calc(100% - 24px);
  color: rgba(255, 255, 255, 0.9);
  font-size: 11px;
  line-height: 1.6;
  text-align: center;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.generation-desc {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: rgba(14, 165, 233, 0.08);
  color: var(--text-secondary);
  font-size: 11px;
  line-height: 1.6;
}

.generation-desc .el-icon {
  margin-top: 2px;
  color: var(--brand-accent);
}

.auto-shot-error {
  padding: 10px 12px;
  border-radius: var(--radius-md);
  background: rgba(239, 68, 68, 0.08);
  color: #dc2626;
  font-size: 11px;
  line-height: 1.6;
}

.result-empty {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 60px 0;
}

.result-empty--compact {
  min-height: 220px;
  border: 1px dashed var(--card-border);
  border-radius: var(--radius-md);
  background: var(--page-bg);
  padding: 32px 20px;
}

.empty-illustration {
  position: relative;
  width: 80px;
  height: 80px;
  margin-bottom: 8px;
}

.empty-circle {
  position: absolute;
  border-radius: 50%;
  opacity: 0.15;
}

.c1 {
  width: 80px;
  height: 80px;
  background: var(--brand-accent);
  top: 0;
  left: 0;
}

.c2 {
  width: 56px;
  height: 56px;
  background: var(--color-purple);
  top: 12px;
  left: 12px;
}

.c3 {
  width: 32px;
  height: 32px;
  background: #ec4899;
  top: 24px;
  left: 24px;
}

.empty-icon {
  font-size: 32px;
  color: var(--text-placeholder);
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 1;
}

.result-empty p {
  margin: 0;
  color: var(--text-muted);
  font-size: 14px;
}

.empty-sub {
  font-size: 12px;
  color: var(--text-placeholder) !important;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }

  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 992px) {
  .auto-shot-option-list {
    grid-template-columns: minmax(0, 1fr);
  }

  .auto-shot-config-stats,
  .auto-shot-card-head-right {
    width: 100%;
    justify-content: flex-start;
  }

  .auto-shot-generate-btn {
    width: 100%;
  }

  .auto-shot-image-card-foot {
    align-items: flex-start;
    flex-direction: column;
  }

  .auto-shot-pick-btn {
    width: 100%;
  }
}
</style>
