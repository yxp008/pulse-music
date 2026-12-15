# PULSE

一个可以离线使用的音乐可视化播放器。低音推动液态金属环起伏，鼓点触发回弹，高频点亮背景里的光丝。切换曲目时，光带的颜色也会随之变化。

[![PULSE 运行预览，点击下载有声演示](./PULSE-demo.webp)](https://github.com/yxp008/pulse-music/raw/refs/heads/main/PULSE-demo.mp4)

**[下载有声演示 · 20 秒 · 720p · MP4](https://github.com/yxp008/pulse-music/raw/refs/heads/main/PULSE-demo.mp4)**

从《Afterglow》的蓝紫光带到《Solar Flare》的赤红光浪，演示中途会打开播放列表并切歌。按下 `F`，就能像视频里一样隐藏控件，全屏欣赏金属环随节奏变形。

## 开始听歌

下载 [PULSE.html](./PULSE.html) 后用现代浏览器打开，或下载整个仓库并打开 `index.html`。点击播放即可试听内置的六首电子乐。浏览器会在本机合成音乐，首次播放可能需要几秒钟。

把音频文件拖进页面，或点击「导入音乐」即可播放自己的歌曲。播放器优先读取音频标签，缺少标签时尝试从「艺人 - 曲名」格式的文件名获取信息。文件仅在当前页面使用，刷新后需要重新导入。音量和收藏标记保存在当前浏览器中。

点击金属环可以隐藏或恢复控件。点击封面或播放栏右侧的列表图标可以切换曲库、搜索和查看收藏。

| 快捷键 | 操作 |
| --- | --- |
| 空格 | 播放或暂停 |
| ← / → | 上一首或下一首 |
| F | 切换沉浸模式 |
| M | 静音或恢复音量 |
| / | 搜索歌曲 |
| Esc | 关闭弹窗或退出沉浸模式 |

## 修改与打包

- `index.html` 和 `style.css` 定义界面和布局。
- `chrome.js` 和 `light.js` 分别绘制金属环与流光背景。WebGL 不可用时会切换到简化渲染。
- `player.js` 控制播放和频谱分析，`tags.js` 读取本地歌曲信息。
- `score.js` 合成内置曲目，`waveforms.js` 和 `assets/` 保存波形数据与封面。内置曲名和艺人署名为项目设定。

修改源码后，在仓库根目录运行 `python scripts/package.py` 即可更新独立版 `PULSE.html`。脚本只使用 Python 3 标准库。
