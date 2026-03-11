# Vue3 Admin System

基于 **Vue3 + Vite + Element Plus + Pinia** 的后台管理系统。

## 技术栈

| 技术 | 说明 |
|------|------|
| Vue3 | 渐进式 JavaScript 框架 |
| Vite 5 | 极速构建工具 |
| Element Plus 2.x | UI 组件库 |
| Pinia | 新一代状态管理 |
| Vue Router 4 | 前端路由（动态路由） |
| ECharts 5 | 数据可视化 |
| Axios | HTTP 请求库 |
| NProgress | 页面加载进度条 |

## 功能模块

- **登录页** - 支持多账号演示，含表单验证
- **数据看板** - ECharts 图表（销售趋势、分类占比、订单列表）
- **用户管理** - 用户列表（CRUD、搜索、分页、启用/禁用）、个人信息
- **权限管理** - 角色列表、权限配置（树形勾选）、菜单权限
- **商品管理** - 商品列表（CRUD、筛选）、商品分类（树形）
- **动态路由** - 根据角色过滤路由，自动生成侧边菜单
- **路由守卫** - token 验证、自动跳转登录、NProgress 进度条

## 演示账号

| 账号 | 密码 | 角色 | 权限 |
|------|------|------|------|
| admin | 123456 | 管理员 | 所有模块 |
| editor | 123456 | 编辑 | 看板 + 商品 + 个人信息 |
| viewer | 123456 | 只读 | 看板 |

## 快速启动

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev

# 打包
npm run build
```

访问 http://localhost:3000

## 项目结构

```
src/
├── api/            # API 接口（含 Mock 数据）
│   ├── auth.js     # 登录/用户信息
│   ├── user.js     # 用户管理
│   ├── product.js  # 商品管理
│   └── role.js     # 角色权限
├── assets/
│   └── styles/
│       └── global.css
├── layout/
│   └── index.vue   # 主布局（侧边栏 + 顶部 + 内容区）
├── router/
│   └── index.js    # 静态路由 + 动态路由定义
├── store/
│   └── auth.js     # 认证状态（Pinia）
├── views/
│   ├── login/      # 登录页
│   ├── dashboard/  # 数据看板
│   ├── user/       # 用户管理
│   ├── role/       # 角色权限
│   ├── product/    # 商品管理
│   └── error/      # 错误页
├── utils/
│   └── request.js  # Axios 封装
├── permission.js   # 路由全局守卫
└── main.js
```

## 对接后端

项目目前使用 Mock 数据。对接真实后端时：

1. 修改 `src/utils/request.js` 中的 `baseURL`
2. 将 `src/api/*.js` 中的 Mock 函数替换为 `request.get/post` 调用
3. 根据实际接口调整响应数据结构

## 动态路由说明

路由权限通过 `meta.roles` 字段控制：

```js
{
  path: '/user',
  meta: { title: '用户管理', icon: 'UserFilled', roles: ['admin'] }
}
```

登录后调用 `getUserInfoAction()` 获取用户角色，过滤 `asyncRoutes` 后动态 `addRoute`。
