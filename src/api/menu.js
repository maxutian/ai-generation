// src/api/menu.js
import request from '@/utils/request'

/** 获取当前用户有权限的菜单树 + 路由列表（登录后调用） */
export function getUserMenu() {
  return request({ url: '/v1/menu/user', method: 'get' })
}

/** 查询所有菜单（树形，管理员用） */
export function getMenuList() {
  return request({ url: '/v1/menu/list', method: 'get' })
}

/** 新增菜单 */
export function createMenu(data) {
  return request({ url: '/v1/menu', method: 'post', data })
}

/** 修改菜单 */
export function updateMenu(id, data) {
  return request({ url: `/v1/menu/${id}`, method: 'put', data })
}

/** 显示/隐藏切换 */
export function toggleMenuHidden(id) {
  return request({ url: `/v1/menu/${id}/hidden`, method: 'put' })
}

/** 删除菜单 */
export function deleteMenu(id) {
  return request({ url: `/v1/menu/${id}`, method: 'delete' })
}

/** 查询角色拥有的菜单ID列表 */
export function getRoleMenuIds(roleId) {
  return request({ url: `/v1/role/${roleId}/menus`, method: 'get' })
}

/** 保存角色菜单配置 */
export function saveRoleMenus(roleId, menuIds) {
  return request({ url: `/v1/role/${roleId}/menus`, method: 'put', data: { menuIds } })
}
