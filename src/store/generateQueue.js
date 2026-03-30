import { defineStore } from 'pinia'
import { ref, computed, markRaw, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { generateMultiple } from '@/api/imageStudio'
import { useAuthStore } from '@/store/auth'

// ── 开发者可调参数 ────────────────────────────────────────────────────────────
export const MAX_QUEUE_SIZE   = 10  // 最多允许排队的 pending 任务数
export const TASK_BATCH_SIZE  = 4   // 每个队列任务生成的图片数（1=逐张排队，可精确取消；>1=批量执行，吞吐更高）
export const CANCEL_BATCH_SIZE = 1  // 每次点击取消按钮撤销的任务数（=TASK_BATCH_SIZE 时与批次对齐）

export const useGenerateQueueStore = defineStore('generateQueue', () => {
  const tasks = ref([])   // 所有任务（pending / running / done / failed）

  const runningTask  = computed(() => tasks.value.find(t => t.status === 'running') || null)
  const pendingTasks = computed(() => tasks.value.filter(t => t.status === 'pending'))
  const hasActive    = computed(() => tasks.value.some(t => t.status === 'running' || t.status === 'pending'))

  /**
   * 加入队列。
   * @param {Object} params
   * @param {string}   params.prompt
   * @param {string}   params.model
   * @param {File[]}   params.files
   * @param {string}   params.aspectRatio
   * @param {string}   params.resolution
   * @param {number}   params.count
   * @param {Function} params.onOneFinished  - 每完成一张触发，参数同 generateMultiple
   * @returns {boolean} 是否成功入队
   */
  function enqueue(params) {
    if (pendingTasks.value.length >= MAX_QUEUE_SIZE) return false

    const task = {
      id:          `task-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      prompt:      params.prompt,
      model:       params.model,
      aspectRatio: params.aspectRatio,
      resolution:  params.resolution,
      count:       params.count,
      status:      'pending',
      doneCount:   0,
      createdAt:   new Date(),
      // File 对象和回调函数不能被 Vue 响应式系统代理，否则 FormData 会收到 Proxy 而非真实 File
      files:          markRaw(params.files || []),
      _onOneFinished: markRaw(params.onOneFinished || (() => {})),
    }
    tasks.value.push(task)
    // 等 Vue 渲染一次，让 pending 状态先展示给用户，再开始执行
    nextTick(_processNext)
    return true
  }

  /**
   * 取消一个 pending 任务。
   */
  function cancel(id) {
    const idx = tasks.value.findIndex(t => t.id === id && t.status === 'pending')
    if (idx !== -1) tasks.value.splice(idx, 1)
  }

  /**
   * 取消指定任务中 CANCEL_BATCH_SIZE 张图片。
   * count 减到 0 时才移除整个任务，支持逐张取消。
   */
  function cancelBatch(id) {
    const task = tasks.value.find(t => t.id === id && t.status === 'pending')
    if (!task) return
    task.count -= CANCEL_BATCH_SIZE
    if (task.count <= 0) {
      tasks.value.splice(tasks.value.findIndex(t => t.id === id), 1)
    }
  }

  /**
   * 清空所有已完成/失败的任务记录。
   */
  function clearDone() {
    tasks.value = tasks.value.filter(t => t.status === 'pending' || t.status === 'running')
  }

  // ── 内部执行逻辑 ──────────────────────────────────────────────────────────
  async function _processNext() {
    if (runningTask.value) return   // 已有任务在跑
    const next = tasks.value.find(t => t.status === 'pending')
    if (!next) return

    next.status = 'running'
    try {
      await generateMultiple({
        model:       next.model,
        files:       next.files,
        prompt:      next.prompt,
        aspectRatio: next.aspectRatio,
        resolution:  next.resolution,
        count:       next.count,
        onOneFinished: (result, idx) => {
          next.doneCount++
          next._onOneFinished?.(result, idx)
        },
      })
      next.status = 'done'
    } catch (err) {
      next.status = 'failed'
      ElMessage.error(err.message || '生成失败，请稍后重试')
    }

    useAuthStore().refreshCredits()
    _processNext()   // 继续处理下一个
  }

  return { tasks, runningTask, pendingTasks, hasActive, enqueue, cancel, cancelBatch, clearDone }
})
