# Auto Refresh Chrome Extension

自动刷新当前标签页的 Chrome 插件

Copyright (C) 2026 sh@SH
License: GPL-3.0

## 功能

- 自动刷新当前标签页
- 预设间隔：1分钟、3分钟、5分钟、10分钟
- **自定义秒数**：1-3600秒任意设置
- 每个标签页独立控制
- 运行中可随时更改间隔，立即生效
- 点击开始立即刷新一次
- 关闭标签页自动停止刷新

## 安装步骤

1. 打开 Chrome 浏览器
2. 地址栏输入 `chrome://extensions/`
3. 打开右上角的「开发者模式」
4. 点击「加载已解压的扩展程序」
5. 选择 `auto-refresh-extension` 文件夹

## 使用方法

1. 点击浏览器工具栏中的插件图标
2. 选择刷新间隔（1/3/5/10 分钟）
3. 点击「Start」开始自动刷新
4. 点击「Stop」停止自动刷新

## 文件结构

```
auto-refresh-extension/
├── manifest.json      # 扩展配置
├── popup.html         # 弹出窗口界面
├── popup.js           # 弹出窗口逻辑
├── background.js      # 后台服务
├── icon16.png         # 图标 16x16
├── icon48.png         # 图标 48x48
└── icon128.png        # 图标 128x128
```
