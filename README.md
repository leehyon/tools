# 个人工具收集平台

轻量级、现代化的工具收集展示平台：静态 JSON 存储，表格式展示，支持搜索与标签分类，并提供数据统计。

## 界面

- **配色与字体**取自 claude.dev 自身的 token（暖黑画布 `#141413`、面板 `#161514`、强调色 `#d97757`）与 Anthropic Sans / Anthropic Mono 字体（自托管于 `public/fonts/`）
- 深色 / 浅色双主题，主题选择写入 `localStorage`
- 工具列表为语义化 `<table>`：Tool / Summary / Actions 三列，点击 **Details** 在行内展开分类、平台、标签与指南链接
- 筛选状态（搜索、分类、平台、标签、排序、主题）同步到 URL 查询串，便于分享

## 本地运行

1) 安装依赖

`npm install`

2) 启动开发服务

`npm run dev`

1) 构建产物

`npm run build`

1) 本地预览

`npm run preview`

## 数据结构

数据文件位于 `public/data.json`，前端会读取其中的数组元素。

已兼容字段：
- `name` (必填)
- `url` (必填)
- `description` (可选)
- `tags` (可选 string[])
- `categories` (可选 string[])
- `month` (可选，格式建议 yyyymm，如 202603)
- `Platform` / `platform` (可选 string[])

## 部署说明

这是一个纯静态站点：
- Build Command：`npm run build`
- Output Directory：`dist`

`public/_headers` 是 Cloudflare Pages 的缓存规则文件：带内容哈希的 `/assets/*` 与 `/fonts/*` 缓存一年，可变的 JSON 缓存 5 分钟。

## 分享卡片

分享链接的缩略图由平台抓取页面元信息后自行渲染，因此元信息必须写在 `index.html` 的静态 HTML 里（爬虫不执行 JavaScript），图片也必须是平台能识别的位图。

- `public/og.png` —— 1200×630 的 Open Graph 卡片，取本站配色与字体绘制
- `public/apple-touch-icon.png` —— 180×180 的 iOS 触摸图标
- `index.html` 中声明 `og:*` 与 `twitter:*` 元信息，图片 URL 必须是绝对地址

**关于方形缩略图**：微信和聊天软件会把横图裁成正方形，且都取**中间**部分。因此卡片采用居中构图，所有承载信息的元素（品牌标识、标题、副标题、说明、网址）都收在中央 630×630 的安全区内，两侧只放装饰纹理，裁切时丢失的只是纹理。

生成脚本会在某行文字超出安全区时直接报错，`src/share.test.ts` 也会逐像素检查安全区外没有亮色（文字）像素 —— 安全区不会被无意破坏。

改版后重新生成图片（需要 ImageMagick 与 JetBrains Mono / Noto CJK 字体）：

```
npm run generate:og
```

图片产物提交入库，构建机无需安装 ImageMagick。

## 搜索与向量索引

- `public/data.json` 是目录数据，`public/searchIndex.json` 是关键词检索用的摘要与场景
- `public/embeddings.json` 是**上游同步流水线提交的规范源文件**，不要手工改写它
- 构建时（`npm run build`）Vite 插件由该 JSON 派生出 `dist/embeddings.bin`（int8）与 `dist/embeddings.meta.json`，并把 JSON 从产物中剔除 —— 页面上线的是 260 KiB 的二进制，而不是 6.4 MiB 的文本
- 可用 `npm run build-vectors` 单独生成这两个文件以便检查
- 浏览器仅在启用 Smart search 且已取得 query embedding 时才下载向量；两者缺一都不会下载
- `searchIndex.json`（约 210 KiB）同样按需加载：首屏不请求，启用 Smart search 时预取一次并缓存

int8 量化按向量自身的最大分量缩放。由于余弦相似度对缩放不变（`cos(q, s·v) = cos(q, v)`），量化系数在分子分母中约掉，因此可以直接在 int8 字节上做检索，无需解码回浮点。与 float32 原始向量对比，实测 top-1 一致率 100%。
