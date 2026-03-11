// src/api/product.js
const categories = [
  { id: 1, name: '电子产品', parentId: 0 },
  { id: 2, name: '服装', parentId: 0 },
  { id: 3, name: '食品', parentId: 0 },
  { id: 4, name: '手机', parentId: 1 },
  { id: 5, name: '电脑', parentId: 1 },
  { id: 6, name: '男装', parentId: 2 },
  { id: 7, name: '女装', parentId: 2 },
]

const mockProducts = Array.from({ length: 35 }, (_, i) => ({
  id: i + 1,
  name: `商品 ${i + 1}`,
  category: categories[i % categories.length].name,
  categoryId: categories[i % categories.length].id,
  price: (Math.random() * 1000 + 10).toFixed(2),
  stock: Math.floor(Math.random() * 500),
  status: i % 6 !== 0 ? 1 : 0,
  sales: Math.floor(Math.random() * 1000),
  image: `https://picsum.photos/seed/prod${i}/80/80`,
  description: `这是商品 ${i + 1} 的描述信息`,
  createTime: new Date(Date.now() - i * 86400000 * 2).toLocaleDateString(),
}))

export function getProductList(params) {
  const { page = 1, pageSize = 10, keyword = '', categoryId, status } = params
  let list = [...mockProducts]
  if (keyword) list = list.filter(p => p.name.includes(keyword))
  if (categoryId) list = list.filter(p => p.categoryId === Number(categoryId))
  if (status !== undefined && status !== '') list = list.filter(p => p.status === Number(status))
  return Promise.resolve({ code: 200, data: { list: list.slice((page - 1) * pageSize, page * pageSize), total: list.length } })
}

export function createProduct(data) {
  const item = { ...data, id: Date.now(), createTime: new Date().toLocaleDateString(), sales: 0 }
  mockProducts.unshift(item)
  return Promise.resolve({ code: 200, data: item, message: '创建成功' })
}

export function updateProduct(id, data) {
  const idx = mockProducts.findIndex(p => p.id === id)
  if (idx > -1) Object.assign(mockProducts[idx], data)
  return Promise.resolve({ code: 200, message: '更新成功' })
}

export function deleteProduct(id) {
  const idx = mockProducts.findIndex(p => p.id === id)
  if (idx > -1) mockProducts.splice(idx, 1)
  return Promise.resolve({ code: 200, message: '删除成功' })
}

export function getCategoryList() {
  return Promise.resolve({ code: 200, data: categories })
}

export function createCategory(data) {
  const item = { ...data, id: Date.now() }
  categories.push(item)
  return Promise.resolve({ code: 200, data: item, message: '创建成功' })
}

export function deleteCategory(id) {
  const idx = categories.findIndex(c => c.id === id)
  if (idx > -1) categories.splice(idx, 1)
  return Promise.resolve({ code: 200, message: '删除成功' })
}
