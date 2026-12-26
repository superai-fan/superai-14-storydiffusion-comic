<div align="center">

# SuperAI StoryDiffusion Comic

**SuperAI 漫剧画坊**

[![License: MIT](https://img.shields.io/badge/License-MIT-black.svg?style=flat-square)](./LICENSE)
[![SuperAI Plugin](https://img.shields.io/badge/SuperAI-Plugin%20v1-111111.svg?style=flat-square)](./superai-plugin.json)
[![Website](https://img.shields.io/badge/Website-superai.fan-000000.svg?style=flat-square)](https://superai.fan)
[![Registry](https://img.shields.io/badge/Registry-superai--plugin--registry-222222.svg?style=flat-square)](https://github.com/superai-fan/superai-plugin-registry)

[SuperAI Official Website](https://superai.fan) · [Official Plugin Registry](https://github.com/superai-fan/superai-plugin-registry) · [Plugin Manifest](./superai-plugin.json)

</div>

---

## Overview / 项目简介

- **English**: Character-consistent storyboard and comic panel generator for illustrated short dramas, novels, and visual scripts.
- **中文**: 人物画风一致的漫剧分镜与连环画创作引擎，支持网文转绘本与短视频动态分镜。

| Field / 字段 | Value / 说明 |
| :--- | :--- |
| **Plugin ID** | `superai-14` |
| **Slug** | `storydiffusion-comic` |
| **Category / 分类** | `video-media` |
| **Execution Mode / 运行模式** | `hybrid` |
| **Ecosystem Compat / 兼容生态** | `superai, mcp, dsh` |
| **License / 开源协议** | `MIT` |

**Intent Tags / 意图标签**: `video` · `comic` · `storyboard` · `illustration` · `storytelling` · `漫剧` · `分镜` · `连环画`

---

## Quick Start / 快速启动

```bash
git clone https://github.com/superai-fan/superai-14-storydiffusion-comic.git
cd superai-14-storydiffusion-comic
npm install
npm run dev
```

Build for production / 生产构建:

```bash
npm run build
```

### Local Bridge / 本地桥接服务 (`bridge/`)

This plugin includes an optional `bridge/` service for local tool orchestration and hybrid execution.

```bash
cd bridge
npm install
npm start
```

---

## SuperAI Ecosystem / SuperAI 开源生态

This repository is part of the **SuperAI Open-Source Community** and ships with a standard [`superai-plugin.json`](./superai-plugin.json) manifest registered in [`superai-fan/superai-plugin-registry`](https://github.com/superai-fan/superai-plugin-registry).

- Official Portal / 官网: [https://superai.fan](https://superai.fan)
- Plugin Registry / 插件注册中心: [https://github.com/superai-fan/superai-plugin-registry](https://github.com/superai-fan/superai-plugin-registry)

## License / 许可证

Released under the [MIT License](./LICENSE).
