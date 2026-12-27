# 这只蚊子打不着

深夜卧室，一只嚣张的蚊子。点哪里，手掌就拍哪里；它几乎每次都能躲开，而你会砸坏家里的东西。越拍家越惨，直到突然有一下，它真的被拍扁了。

<img src="cover.png" width="300" alt="这只蚊子打不着 封面">

竖屏 H5 小游戏，用 Three.js 制作，已投稿到抖音小站。

## 在本机运行

需要 Node.js 20.11 以上和抖音小站CLI（`douyin-interact-bridge-cli`）。

```bash
node setup.mjs
douyin-interact-bridge-cli preview game --scene feed
```

第一条命令补齐平台的接入文件，只用跑一次；第二条打开本地模拟器。

## 目录

- `game/`：游戏源码、美术和声音。推荐流场景在 `scenes/feed.js`，详情页在 `scenes/detail.js`
- `tests/`：规则测试（`node tests/rules.test.mjs`）和浏览器测试
- `tools/`：建模烘焙、声音合成、字体子集、测速和截图脚本。里面有写死的本机路径，换电脑要改
- `screenshots/`：游戏截图

## 第三方内容

- 字体：由思源黑体裁出用到的字，遵循 SIL Open Font License 1.1，许可证全文在 `game/licenses/OFL-NotoSansSC.txt`
- [three.js](https://threejs.org) r160，MIT 许可证，见 `game/licenses/three.txt`
- 玻璃碎裂声取自 [BigSoundBank](https://bigsoundbank.com) 的 CC0 录音，清单见 `game/licenses/sounds.txt`
- 抖音小站接入文件属于平台方，不在本仓库里，由 `setup.mjs` 在本机生成

## 使用许可

除上面列出的第三方内容外，本仓库没有附开源许可证，版权归作者所有。
