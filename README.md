# Gemini 对话导航助手

为 Google Gemini 设计的 Edge 浏览器插件，提供智能对话导航功能。

## 功能介绍

- 自动提取用户发送的所有消息
- 悬浮导航面板显示消息列表
- 点击消息快速跳转到对应位置
- 自动合并多行消息，避免拆分
- 支持展开/收起，状态自动保存
- 实时更新，支持对话切换

## 安装方法

1. 打开 Edge 浏览器，访问 `edge://extensions/`
2. 开启右上角的"开发人员模式"
3. 点击"加载解压缩的扩展"
4. 选择本项目文件夹 `Gemini-nav-extension`
5. 完成安装

## 使用方法

1. 访问 [https://gemini.google.com/](https://gemini.google.com/)
2. 发送消息后，右侧会自动出现紫色导航面板
3. 点击导航项可快速跳转到对应位置
4. 点击右上角 `−` 按钮可收起面板

## 项目结构

```
Gemini-nav-extension/
├── manifest.json          # 插件配置
├── README.md             # 说明文档
├── content/
│   ├── content.js       # 核心逻辑
│   ├── content.css      # 界面样式
│   └── utils.js         # 工具函数
└── icons/               # 插件图标
```

## 作者

Xuyi

## 许可证

MIT License
