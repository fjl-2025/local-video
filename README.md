# 本地视频播放器 (Local Video Player)

基于 Expo (React Native) 构建的本地视频播放器应用，支持 iOS 和 Android。

## 功能特性

- **本地视频扫描**：自动扫描设备上的本地视频文件
- **视频导入**：支持手动导入视频文件
- **播放控制**：播放/暂停、上一首/下一首、进度条拖动
- **手势控制**：
  - 屏幕左侧上下滑动调整亮度
  - 屏幕右侧上下滑动调整音量
- **锁屏功能**：锁定屏幕防止误触
- **横竖屏切换**：支持全屏横屏播放
- **画面模式**：适应/填充/拉伸三种缩放模式
- **播放模式**：顺序播放、列表循环、单曲循环、随机播放
- **播放速度**：0.5x ~ 2.0x 多档速度调节
- **播放列表管理**：创建和管理播放队列
- **自动隐藏控件**：播放时自动隐藏，点击显示
- **暗色主题**：适配视频播放场景

## 技术栈

| 依赖 | 用途 |
|------|------|
| Expo SDK 52 | 跨平台框架 |
| expo-av | 视频播放 |
| expo-media-library | 本地媒体扫描 |
| expo-screen-orientation | 横竖屏控制 |
| expo-brightness | 系统亮度控制 |
| expo-keep-awake | 播放时保持屏幕常亮 |
| expo-document-picker | 文件选择导入 |
| expo-file-system | 文件系统操作 |
| react-native-gesture-handler | 手势处理 |
| react-native-reanimated | 动画效果 |

## 开发运行

```bash
# 安装依赖
npm install

# 启动开发服务器
npm start

# Android
npm run android

# iOS
npm run ios
```

## 构建 APK

```bash
# 使用 EAS Build
eas build -p android --profile preview
```
