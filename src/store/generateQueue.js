import { defineStore } from 'pinia'
import { ref, computed, markRaw, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { generateWithReferenceImages } from '@/api/imageStudio'
import { useAuthStore } from '@/store/auth'

// ── 开发者可调参数 ────────────────────────────────────────────────────────────
export const MAX_QUEUE_SIZE    = 50  // 最多允许排队的 pending 任务数
export const TASK_BATCH_SIZE   = 50  // 不再额外卡 8，并发上限跟随当前单次可生成上限
export const CANCEL_BATCH_SIZE = 1   // 每次点击取消按钮撤销的任务数

export const useGenerateQueueStore = defineStore('generateQueue', () => {
  const tasks       = ref([])
  const activeSlots = ref(0)   // 当前正在运行的 HTTP 请求数

  const pendingTasks  = computed(() => tasks.value.filter(t => t.status === 'pending'))
  const runningTasks  = computed(() => tasks.value.filter(t => t.status === 'running'))
  const hasActive     = computed(() => activeSlots.value > 0 || pendingTasks.value.length > 0)

  /**
   * 加入队列。
   * @param {Object}   params
   * @param {string}   params.prompt
   * @param {string}   params.model
   * @param {string[]} params.ossRefPaths  预上传好的 OSS 路径列表（参考图已由调用方上传一次）
   * @param {string}   params.aspectRatio
   * @param {string}   params.resolution
   * @param {number}   params.count
   * @param {Function} params.onOneFinished  每完成一张触发
   * @returns {boolean} 是否成功入队
   */
  function enqueue(params) {
    if (pendingTasks.value.length >= MAX_QUEUE_SIZE) return false

    const task = {
      id:           `task-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      prompt:       params.prompt,
      model:        params.model,
      aspectRatio:  params.aspectRatio,
      resolution:   params.resolution,
      count:        params.count,
      status:       'pending',
      startedCount: 0,   // 已发出请求数
      doneCount:    0,   // 已完成（含失败）数
      successCount: 0,   // 成功数
      lastError:    '',
      createdAt:    new Date(),
      // OSS 路径、回调、AbortController 不能被 Vue 响应式代理
      ossRefPaths:     markRaw(params.ossRefPaths || []),
      _onOneFinished:  markRaw(params.onOneFinished || (() => {})),
      _controllers:    markRaw([]),  // 该任务所有在途请求的 AbortController
    }
    tasks.value.push(task)
    nextTick(_fillSlots)
    return true
  }

  /** 取消一个完全 pending 的任务（已进入 running 的不可取消）*/
  function cancel(id) {
    const idx = tasks.value.findIndex(t => t.id === id && t.status === 'pending')
    if (idx !== -1) tasks.value.splice(idx, 1)
  }

  /** 取消 pending 任务中 CANCEL_BATCH_SIZE 张，减到 0 时移除整个任务 */
  function cancelBatch(id) {
    const task = tasks.value.find(t => t.id === id && t.status === 'pending')
    if (!task) return
    task.count -= CANCEL_BATCH_SIZE
    if (task.count <= 0) tasks.value.splice(tasks.value.findIndex(t => t.id === id), 1)
  }

  /** 清空已完成/失败的任务记录 */
  function clearDone() {
    tasks.value = tasks.value.filter(t => t.status === 'pending' || t.status === 'running')
  }

  /** 中止所有在途轮询（页面卸载时调用，不退款——任务仍在后端跑） */
  function abortAll() {
    tasks.value.forEach(t => {
      t._controllers.forEach(c => c.abort())
      t._controllers.length = 0
    })
  }

  // ── 流水线核心 ────────────────────────────────────────────────────────────

  /**
   * 尽量填满并发槽位（最多 TASK_BATCH_SIZE 个）。
   * 每次一个槽位释放后调用，让队列像流水线一样持续推进。
   */
  function _fillSlots() {
    while (activeSlots.value < TASK_BATCH_SIZE) {
      // 找到有未开始图片的任务（按入队顺序）
      const task = tasks.value.find(t =>
        (t.status === 'pending' || t.status === 'running') && t.startedCount < t.count
      )
      if (!task) break

      if (task.status === 'pending') task.status = 'running'
      task.startedCount++
      activeSlots.value++
      _runOneImage(task)   // 不 await，立即继续 while 填下一个槽
    }
  }

  /** 执行单张图片生成，完成后释放槽位并触发补位 */
  async function _runOneImage(task) {
    const controller = new AbortController()
    task._controllers.push(controller)

    let lastErr = null
    try {
      const result = await generateWithReferenceImages({
        model:       task.model,
        ossRefPaths: task.ossRefPaths,
        prompt:      task.prompt,
        aspectRatio: task.aspectRatio,
        resolution:  task.resolution,
        signal:      controller.signal,
      })
      task.successCount++
      task.lastError = ''
      task._onOneFinished?.(result, task.successCount - 1)
    } catch (err) {
      // AbortError 是主动中止（页面卸载），不计为失败，静默处理
      if (err.name !== 'AbortError') {
        lastErr = err
        task.lastError = err?.message || '生成失败，请稍后重试'
      }
    } finally {
      const idx = task._controllers.indexOf(controller)
      if (idx !== -1) task._controllers.splice(idx, 1)

      task.doneCount++
      activeSlots.value--

      // 任务所有图片都完成时
      if (task.doneCount >= task.count) {
        task.status = task.successCount > 0 ? 'done' : 'failed'
        // 只在全部失败时才弹一次错误提示
        if (task.successCount === 0 && lastErr) {
          ElMessage.error(lastErr.message || '生成失败，请稍后重试')
        }
        useAuthStore().refreshCredits()
      }

      _fillSlots()   // 释放槽位后立即补充
    }
  }

  // 页面卸载时中止所有在途轮询，避免游离请求积累
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', abortAll)
  }

  return {
    tasks,
    activeSlots,
    runningTasks,
    pendingTasks,
    hasActive,
    enqueue,
    cancel,
    cancelBatch,
    clearDone,
    abortAll,
  }
})
