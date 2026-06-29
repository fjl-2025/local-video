import React, { useState, useCallback, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  Modal,
  StatusBar,
  Dimensions,
  SafeAreaView,
  Platform,
  Alert,
  BackHandler,
} from 'react-native';
import { Video, ResizeMode } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as Brightness from 'expo-brightness';
import * as DocumentPicker from 'expo-document-picker';
import * as KeepAwake from 'expo-keep-awake';

import useVideoPlayer from './src/hooks/useVideoPlayer';
import usePlaylist from './src/hooks/usePlaylist';
import useVideoLibrary from './src/hooks/useVideoLibrary';
import VideoSlider from './src/components/VideoSlider';
import PlaylistModal from './src/components/PlaylistModal';
import VideoSelector from './src/components/VideoSelector';
import GestureOverlay from './src/components/GestureOverlay';
import { formatTime, PLAY_MODES, PLAY_MODE_LABELS, PLAY_MODE_ICONS } from './src/utils/videoUtils';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// 手势灵敏度系数
const GESTURE_SENSITIVITY = 0.8;

export default function App() {
  // ==================== Hooks ====================
  const {
    videoRef,
    isPlaying,
    position,
    duration,
    isLoaded,
    isBuffering,
    error,
    volume,
    rate,
    loadVideo,
    togglePlayPause,
    seekTo,
    setVolume,
    setPlaybackRate,
    stop,
    unload,
    onPlaybackStatusUpdate,
    setOnFinishCallback,
    setError,
  } = useVideoPlayer();

  const {
    playlist,
    currentIndex,
    playMode,
    setPlaylistItems,
    addVideos,
    removeVideo,
    clearPlaylist,
    selectVideo,
    getCurrentVideo,
    nextVideo,
    prevVideo,
    togglePlayMode,
  } = usePlaylist();

  const {
    allVideos,
    isLoading,
    settings,
    scanLocalVideos,
    importVideos,
    deleteVideo,
    updateVideoDuration,
    updateLastPosition,
    saveSettings,
  } = useVideoLibrary();

  // ==================== UI 状态 ====================
  const [currentView, setCurrentView] = useState('library'); // 'library' | 'player'
  const [showPlaylist, setShowPlaylist] = useState(false);
  const [showVideoSelector, setShowVideoSelector] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isLocked, setIsLocked] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [resizeMode, setResizeMode] = useState(ResizeMode.CONTAIN);
  const [isSliding, setIsSliding] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [isGestureActive, setIsGestureActive] = useState(false);

  const controlsTimer = useRef(null);
  const currentVideoRef = useRef(null);
  const playlistRef = useRef([]);
  const currentIndexRef = useRef(-1);
  const playModeRef = useRef(PLAY_MODES.SEQUENTIAL);
  const systemBrightnessRef = useRef(0.5);
  const initialBrightnessRef = useRef(0.5);

  // 同步 ref
  useEffect(() => { playlistRef.current = playlist; }, [playlist]);
  useEffect(() => { currentIndexRef.current = currentIndex; }, [currentIndex]);
  useEffect(() => { playModeRef.current = playMode; }, [playMode]);
  useEffect(() => {
    currentVideoRef.current = getCurrentVideo();
  }, [currentIndex, playlist, getCurrentVideo]);

  // ==================== 播放完成回调 ====================
  useEffect(() => {
    setOnFinishCallback(() => {
      const mode = playModeRef.current;
      const idx = currentIndexRef.current;
      const list = playlistRef.current;

      if (mode === PLAY_MODES.REPEAT_ONE) {
        // 重新加载同一个视频
        const video = list[idx];
        if (video) {
          loadVideo(video.uri);
        }
      } else if (mode === PLAY_MODES.SEQUENTIAL) {
        const nextIdx = idx + 1;
        if (nextIdx >= list.length) {
          // 播完最后一首，停止
          stop();
        } else {
          selectVideo(nextIdx);
        }
      } else {
        // REPEAT_ALL / SHUFFLE
        const result = nextVideo();
        if (result && result.finished) {
          stop();
        }
        // nextVideo 内部已经更新了 currentIndex
      }
    });
  }, [setOnFinishCallback, loadVideo, selectVideo, nextVideo, stop]);

  // ==================== 切换视频 ====================
  useEffect(() => {
    const video = currentVideoRef.current;
    if (video) {
      loadVideo(video.uri);
    }
  }, [currentIndex]);

  // ==================== 更新视频时长 ====================
  useEffect(() => {
    const video = currentVideoRef.current;
    if (video && duration > 0 && video.duration === 0) {
      updateVideoDuration(video.id, duration);
    }
  }, [duration]);

  // ==================== 保持屏幕常亮 ====================
  useEffect(() => {
    if (isPlaying) {
      KeepAwake.activateKeepAwakeAsync().catch(() => {});
    } else {
      KeepAwake.deactivateKeepAwake().catch(() => {});
    }
    return () => {
      KeepAwake.deactivateKeepAwake().catch(() => {});
    };
  }, [isPlaying]);

  // ==================== 控件自动隐藏 ====================
  const resetControlsTimer = useCallback(() => {
    if (controlsTimer.current) clearTimeout(controlsTimer.current);
    if (!isLocked) {
      setShowControls(true);
      controlsTimer.current = setTimeout(() => {
        if (isPlaying) {
          setShowControls(false);
        }
      }, 4000);
    }
  }, [isPlaying, isLocked]);

  const toggleControls = useCallback(() => {
    if (isLocked) return;
    if (showControls) {
      setShowControls(false);
      if (controlsTimer.current) clearTimeout(controlsTimer.current);
    } else {
      resetControlsTimer();
    }
  }, [showControls, isLocked, resetControlsTimer]);

  // ==================== 锁屏 ====================
  const toggleLock = useCallback(() => {
    setIsLocked(prev => !prev);
    if (!isLocked) {
      setShowControls(false);
      if (controlsTimer.current) clearTimeout(controlsTimer.current);
    } else {
      setShowControls(true);
      resetControlsTimer();
    }
  }, [isLocked, resetControlsTimer]);

  // ==================== 横竖屏切换 ====================
  const toggleOrientation = useCallback(async () => {
    try {
      const orientation = await ScreenOrientation.getOrientationAsync();
      if (
        orientation === ScreenOrientation.Orientation.PORTRAIT_UP ||
        orientation === ScreenOrientation.Orientation.PORTRAIT_DOWN
      ) {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
        setIsFullscreen(true);
      } else {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
        setIsFullscreen(false);
      }
    } catch (err) {
      console.warn('切换屏幕方向失败:', err);
    }
  }, []);

  // ==================== 视频缩放模式 ====================
  const toggleResizeMode = useCallback(() => {
    const modes = [ResizeMode.CONTAIN, ResizeMode.COVER, ResizeMode.STRETCH];
    const currentIdx = modes.indexOf(resizeMode);
    const nextMode = modes[(currentIdx + 1) % modes.length];
    setResizeMode(nextMode);
  }, [resizeMode]);

  const getResizeModeLabel = () => {
    switch (resizeMode) {
      case ResizeMode.CONTAIN: return '适应';
      case ResizeMode.COVER: return '填充';
      case ResizeMode.STRETCH: return '拉伸';
      default: return '适应';
    }
  };

  // ==================== 手势处理 ====================
  const handleGesture = useCallback(async ({ type, value }) => {
    try {
      if (type === 'brightness') {
        const currentBrightness = await Brightness.getSystemBrightnessAsync();
        const newBrightness = Math.max(0, Math.min(1, currentBrightness + value * GESTURE_SENSITIVITY));
        await Brightness.setSystemBrightnessAsync(newBrightness);
      } else if (type === 'volume') {
        const newVol = Math.max(0, Math.min(1, volume + value * GESTURE_SENSITIVITY));
        await setVolume(newVol);
      }
    } catch (err) {
      console.warn('手势调整失败:', err);
    }
    setIsGestureActive(false);
  }, [volume, setVolume]);

  // ==================== 播放控制 ====================
  const handlePlayPause = useCallback(async () => {
    await togglePlayPause();
    resetControlsTimer();
  }, [togglePlayPause, resetControlsTimer]);

  const handleNext = useCallback(async () => {
    const result = nextVideo();
    if (result.finished) {
      stop();
    }
    resetControlsTimer();
  }, [nextVideo, stop, resetControlsTimer]);

  const handlePrev = useCallback(async () => {
    // 如果播放超过3秒，回到开头；否则上一首
    if (position > 3000) {
      await seekTo(0);
    } else {
      prevVideo();
    }
    resetControlsTimer();
  }, [position, seekTo, prevVideo, resetControlsTimer]);

  const handleSeek = useCallback(async (pos) => {
    await seekTo(pos);
  }, [seekTo]);

  const handleSlidingStart = useCallback(() => {
    setIsSliding(true);
    if (controlsTimer.current) clearTimeout(controlsTimer.current);
  }, []);

  const handleSlidingComplete = useCallback(async (pos) => {
    setIsSliding(false);
    await seekTo(pos);
    resetControlsTimer();
  }, [seekTo, resetControlsTimer]);

  const handleTogglePlayMode = useCallback(() => {
    togglePlayMode();
    resetControlsTimer();
  }, [togglePlayMode, resetControlsTimer]);

  // ==================== 视频管理 ====================
  const handleScanVideos = useCallback(async () => {
    setShowSettings(false);
    const videos = await scanLocalVideos();
    if (videos.length > 0) {
      setPlaylistItems(videos);
      selectVideo(0);
      setCurrentView('player');
    }
  }, [scanLocalVideos, setPlaylistItems, selectVideo]);

  const handleImportVideos = useCallback(async () => {
    setShowSettings(false);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['video/*'],
        multiple: true,
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets) {
        const uris = result.assets.map(a => a.uri);
        const newVideos = await importVideos(uris);
        if (newVideos.length > 0) {
          addVideos(newVideos);
          if (currentIndex < 0) {
            selectVideo(0);
            setCurrentView('player');
          }
        }
      }
    } catch (err) {
      Alert.alert('导入失败', err.message);
    }
  }, [importVideos, addVideos, currentIndex, selectVideo]);

  const handleAddToPlaylist = useCallback(() => {
    setShowVideoSelector(true);
    setShowSettings(false);
  }, []);

  const handleAddVideoFromSelector = useCallback((video) => {
    addVideos([video]);
    if (currentIndex < 0) {
      selectVideo(0);
      setCurrentView('player');
    }
  }, [addVideos, currentIndex, selectVideo]);

  const handleRemoveFromPlaylist = useCallback((videoId) => {
    removeVideo(videoId);
  }, [removeVideo]);

  const handleClearPlaylist = useCallback(() => {
    Alert.alert('清空列表', '确定要清空播放列表吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '确定',
        style: 'destructive',
        onPress: () => {
          stop();
          clearPlaylist();
        },
      },
    ]);
    setShowSettings(false);
  }, [stop, clearPlaylist]);

  const handleDeleteVideo = useCallback((videoId) => {
    Alert.alert('删除视频', '确定要从视频库中删除此视频吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => {
          removeVideo(videoId);
          deleteVideo(videoId);
        },
      },
    ]);
  }, [removeVideo, deleteVideo]);

  // ==================== 播放速度切换 ====================
  const handleSpeedChange = useCallback(() => {
    const speeds = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0];
    const currentIdx = speeds.indexOf(rate);
    const nextSpeed = speeds[(currentIdx + 1) % speeds.length];
    setPlaybackRate(nextSpeed);
    resetControlsTimer();
  }, [rate, setPlaybackRate, resetControlsTimer]);

  // ==================== Android 返回键处理 ====================
  useEffect(() => {
    const onBackPress = () => {
      if (showPlaylist) {
        setShowPlaylist(false);
        return true;
      }
      if (showVideoSelector) {
        setShowVideoSelector(false);
        return true;
      }
      if (showSettings) {
        setShowSettings(false);
        return true;
      }
      if (currentView === 'player') {
        setCurrentView('library');
        return true;
      }
      return false;
    };
    
    const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => subscription.remove();
  }, [showPlaylist, showVideoSelector, showSettings, currentView]);

  // ==================== 搜索过滤 ====================
  const filteredVideos = allVideos.filter(v => {
    if (!searchText) return true;
    const text = searchText.toLowerCase();
    return (
      (v.title && v.title.toLowerCase().includes(text)) ||
      (v.filename && v.filename.toLowerCase().includes(text))
    );
  });

  // ==================== 渲染主界面（视频列表） ====================
  const renderMainView = () => (
    <View style={styles.mainContainer}>
      {/* 头部 */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>本地视频</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={handleImportVideos} style={styles.headerBtn}>
            <Ionicons name="cloud-download-outline" size={22} color="#FFF" />
          </TouchableOpacity>
          <TouchableOpacity onPress={handleScanVideos} style={styles.headerBtn}>
            <Ionicons name="scan-outline" size={22} color="#FFF" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setShowSettings(true)} style={styles.headerBtn}>
            <Ionicons name="ellipsis-vertical" size={22} color="#FFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* 视频列表 */}
      {allVideos.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="videocam-outline" size={80} color="#444" />
          <Text style={styles.emptyTitle}>暂无视频</Text>
          <Text style={styles.emptySubtext}>扫描本地视频或导入视频文件</Text>
          <View style={styles.emptyActions}>
            <TouchableOpacity style={styles.emptyBtn} onPress={handleScanVideos}>
              <Ionicons name="scan" size={20} color="#FFF" />
              <Text style={styles.emptyBtnText}>扫描本地视频</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.emptyBtn, styles.emptyBtnSecondary]} onPress={handleImportVideos}>
              <Ionicons name="folder-open" size={20} color="#FFF" />
              <Text style={styles.emptyBtnText}>导入视频</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <FlatList
          data={filteredVideos}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => {
            const isCurrentVideo = playlist.length > 0 && 
              currentIndex >= 0 && 
              playlist[currentIndex]?.id === item.id;
            
            return (
              <TouchableOpacity
                style={[styles.videoItem, isCurrentVideo && styles.videoItemActive]}
                onPress={() => {
                  setPlaylistItems([item]);
                  selectVideo(0);
                  setCurrentView('player');
                }}
                onLongPress={() => {
                  Alert.alert(item.title || item.filename, '选择操作', [
                    { text: '播放', onPress: () => { setPlaylistItems([item]); selectVideo(0); setCurrentView('player'); } },
                    { text: '添加到播放列表', onPress: () => addVideos([item]) },
                    { text: '删除', style: 'destructive', onPress: () => handleDeleteVideo(item.id) },
                    { text: '取消', style: 'cancel' },
                  ]);
                }}
                activeOpacity={0.7}
              >
                <View style={styles.videoThumb}>
                  <Ionicons name="play-circle" size={36} color={isCurrentVideo ? '#4A90D9' : '#666'} />
                </View>
                <View style={styles.videoInfo}>
                  <Text style={[styles.videoTitle, isCurrentVideo && styles.videoTitleActive]} numberOfLines={1}>
                    {item.title || item.filename}
                  </Text>
                  <View style={styles.videoMeta}>
                    {item.duration > 0 && (
                      <Text style={styles.videoDuration}>{formatTime(item.duration)}</Text>
                    )}
                    {item.fileSizeText && (
                      <Text style={styles.videoSize}>{item.fileSizeText}</Text>
                    )}
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.videoAction}
                  onPress={() => {
                    addVideos([item]);
                    if (currentIndex < 0) selectVideo(0);
                  }}
                >
                  <Ionicons name="add-circle-outline" size={22} color="#888" />
                </TouchableOpacity>
              </TouchableOpacity>
            );
          }}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* 底部迷你播放器 */}
      {currentView === 'library' && isLoaded && currentVideoRef.current && (
        <TouchableOpacity
          style={styles.miniPlayer}
          onPress={() => {
            setCurrentView('player');
          }}
          activeOpacity={0.9}
        >
          <View style={styles.miniPlayerLeft}>
            <TouchableOpacity onPress={handlePlayPause}>
              <Ionicons
                name={isPlaying ? 'pause' : 'play'}
                size={22}
                color="#FFF"
              />
            </TouchableOpacity>
            <View style={styles.miniPlayerInfo}>
              <Text style={styles.miniPlayerTitle} numberOfLines={1}>
                {currentVideoRef.current?.title || '正在播放'}
              </Text>
              <Text style={styles.miniPlayerTime}>
                {formatTime(position)} / {formatTime(duration)}
              </Text>
            </View>
          </View>
          <TouchableOpacity onPress={handleNext}>
            <Ionicons name="play-skip-forward" size={22} color="#FFF" />
          </TouchableOpacity>
        </TouchableOpacity>
      )}
    </View>
  );

  // ==================== 渲染播放器视图 ====================
  const renderPlayerView = () => (
    <TouchableOpacity
      style={styles.playerContainer}
      activeOpacity={1}
      onPress={toggleControls}
    >
      {/* 视频播放器 */}
      <Video
        ref={videoRef}
        style={styles.video}
        resizeMode={resizeMode}
        onPlaybackStatusUpdate={onPlaybackStatusUpdate}
        shouldPlay={false}
        useNativeControls={false}
        progressUpdateIntervalMillis={250}
      />

      {/* 加载/缓冲指示 */}
      {(!isLoaded || isBuffering) && currentVideoRef.current && (
        <View style={styles.loadingOverlay}>
          <Text style={styles.loadingText}>
            {isBuffering ? '缓冲中...' : '加载中...'}
          </Text>
        </View>
      )}

      {/* 错误提示 */}
      {error && (
        <View style={styles.errorOverlay}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* 手势覆盖层 */}
      {showControls && !isLocked && (
        <GestureOverlay
          visible={true}
          onClose={(result) => {
            if (result) handleGesture(result);
          }}
        />
      )}

      {/* 控制栏 */}
      {showControls && (
        <View style={styles.controlsOverlay}>
          {/* 顶部栏 */}
          <View style={styles.topBar}>
            <TouchableOpacity
              style={styles.topBarBtn}
              onPress={() => {
                setCurrentView('library');
                resetControlsTimer();
              }}
            >
              <Ionicons name="chevron-back" size={28} color="#FFF" />
            </TouchableOpacity>
            <Text style={styles.topBarTitle} numberOfLines={1}>
              {currentVideoRef.current?.title || '播放中'}
            </Text>
            <View style={styles.topBarActions}>
              <TouchableOpacity style={styles.topBarBtn} onPress={toggleResizeMode}>
                <Text style={styles.resizeLabel}>{getResizeModeLabel()}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.topBarBtn} onPress={toggleOrientation}>
                <Ionicons name="expand-outline" size={22} color="#FFF" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.topBarBtn} onPress={() => setShowPlaylist(true)}>
                <Ionicons name="list-outline" size={22} color="#FFF" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.topBarBtn} onPress={toggleLock}>
                <Ionicons
                  name={isLocked ? 'lock-closed' : 'lock-open-outline'}
                  size={22}
                  color="#FFF"
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* 中央播放/暂停按钮 */}
          {!isLocked && (
            <TouchableOpacity style={styles.centerPlayBtn} onPress={handlePlayPause}>
              <Ionicons
                name={isPlaying ? 'pause' : 'play'}
                size={50}
                color="#FFF"
                style={styles.centerPlayIcon}
              />
            </TouchableOpacity>
          )}

          {/* 底部控制栏 */}
          {!isLocked && (
            <View style={styles.bottomBar}>
              {/* 进度条 */}
              <View style={styles.progressRow}>
                <Text style={styles.timeText}>{formatTime(position)}</Text>
                <View style={styles.progressBar}>
                  <VideoSlider
                    value={position}
                    max={duration}
                    onSeek={handleSeek}
                    onSlidingStart={handleSlidingStart}
                    onSlidingComplete={handleSlidingComplete}
                  />
                </View>
                <Text style={styles.timeText}>{formatTime(duration)}</Text>
              </View>

              {/* 播放控制按钮 */}
              <View style={styles.controlsRow}>
                <TouchableOpacity onPress={handleTogglePlayMode} style={styles.controlBtn}>
                  <Ionicons name={PLAY_MODE_ICONS[playMode]} size={22} color="#CCC" />
                  <Text style={styles.modeLabel}>
                    {playMode === PLAY_MODES.REPEAT_ONE ? '1' : ''}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={handlePrev} style={styles.controlBtn}>
                  <Ionicons name="play-skip-back" size={32} color="#FFF" />
                </TouchableOpacity>

                <TouchableOpacity onPress={handlePlayPause} style={styles.mainPlayBtn}>
                  <Ionicons
                    name={isPlaying ? 'pause' : 'play'}
                    size={36}
                    color="#000"
                  />
                </TouchableOpacity>

                <TouchableOpacity onPress={handleNext} style={styles.controlBtn}>
                  <Ionicons name="play-skip-forward" size={32} color="#FFF" />
                </TouchableOpacity>

                <TouchableOpacity onPress={handleSpeedChange} style={styles.controlBtn}>
                  <Text style={styles.speedLabel}>{rate}x</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      )}

      {/* 锁屏指示 */}
      {isLocked && showControls && (
        <View style={styles.lockIndicator}>
          <Ionicons name="lock-closed" size={20} color="#FFF" />
        </View>
      )}

      {/* 锁屏下的控件 */}
      {isLocked && showControls && (
        <View style={styles.lockedControls}>
          <TouchableOpacity onPress={toggleLock} style={styles.lockedBtn}>
            <Ionicons name="lock-closed" size={24} color="#FFF" />
            <Text style={styles.lockedBtnText}>点击解锁</Text>
          </TouchableOpacity>
        </View>
      )}
    </TouchableOpacity>
  );

  // ==================== 渲染设置弹窗 ====================
  const renderSettingsModal = () => (
    <Modal
      visible={showSettings}
      animationType="fade"
      transparent={true}
      onRequestClose={() => setShowSettings(false)}
    >
      <TouchableOpacity
        style={styles.settingsOverlay}
        activeOpacity={1}
        onPress={() => setShowSettings(false)}
      >
        <View style={styles.settingsContainer}>
          <Text style={styles.settingsTitle}>更多操作</Text>

          <TouchableOpacity style={styles.settingsItem} onPress={handleScanVideos}>
            <Ionicons name="scan-outline" size={22} color="#FFF" />
            <Text style={styles.settingsItemText}>扫描本地视频</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.settingsItem} onPress={handleImportVideos}>
            <Ionicons name="cloud-download-outline" size={22} color="#FFF" />
            <Text style={styles.settingsItemText}>导入视频文件</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.settingsItem} onPress={handleAddToPlaylist}>
            <Ionicons name="add-circle-outline" size={22} color="#FFF" />
            <Text style={styles.settingsItemText}>添加到播放列表</Text>
          </TouchableOpacity>

          {playlist.length > 0 && (
            <TouchableOpacity style={styles.settingsItem} onPress={() => { setShowSettings(false); setShowPlaylist(true); }}>
              <Ionicons name="list-outline" size={22} color="#FFF" />
              <Text style={styles.settingsItemText}>播放列表 ({playlist.length})</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity style={styles.settingsItem} onPress={handleTogglePlayMode}>
            <Ionicons name={PLAY_MODE_ICONS[playMode]} size={22} color="#FFF" />
            <Text style={styles.settingsItemText}>播放模式: {PLAY_MODE_LABELS[playMode]}</Text>
          </TouchableOpacity>

          {playlist.length > 0 && (
            <TouchableOpacity style={styles.settingsItem} onPress={handleClearPlaylist}>
              <Ionicons name="trash-outline" size={22} color="#FF6B6B" />
              <Text style={[styles.settingsItemText, { color: '#FF6B6B' }]}>清空播放列表</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.settingsItem, styles.settingsCloseBtn]}
            onPress={() => setShowSettings(false)}
          >
            <Text style={styles.settingsCloseText}>关闭</Text>
          </TouchableOpacity>
        </View>
      </TouchableOpacity>
    </Modal>
  );

  // ==================== 主渲染 ====================

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor="#000" translucent={false} />
      
      {currentView === 'player' ? renderPlayerView() : renderMainView()}

      {/* 播放列表弹窗 */}
      <PlaylistModal
        visible={showPlaylist}
        onClose={() => setShowPlaylist(false)}
        playlist={playlist}
        currentIndex={currentIndex}
        onSelect={(idx) => {
          selectVideo(idx);
          setShowPlaylist(false);
          setCurrentView('player');
        }}
      />

      {/* 视频选择弹窗 */}
      <VideoSelector
        visible={showVideoSelector}
        onClose={() => setShowVideoSelector(false)}
        videos={allVideos}
        playlist={playlist}
        onAdd={handleAddVideoFromSelector}
        onRemove={handleRemoveFromPlaylist}
      />

      {/* 设置弹窗 */}
      {renderSettingsModal()}
    </SafeAreaView>
  );
}

// ==================== 样式 ====================
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0D0D0D',
  },

  // ---------- 主界面 ----------
  mainContainer: {
    flex: 1,
    backgroundColor: '#0D0D0D',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerBtn: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },

  // ---------- 视频列表项 ----------
  videoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginVertical: 3,
    backgroundColor: 'rgba(255,255,255,0.03)',
  },
  videoItemActive: {
    backgroundColor: 'rgba(74, 144, 217, 0.12)',
  },
  videoThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  videoInfo: {
    flex: 1,
  },
  videoTitle: {
    fontSize: 15,
    color: '#DDD',
    fontWeight: '500',
  },
  videoTitleActive: {
    color: '#4A90D9',
    fontWeight: '600',
  },
  videoMeta: {
    flexDirection: 'row',
    marginTop: 4,
    gap: 12,
  },
  videoDuration: {
    fontSize: 12,
    color: '#888',
  },
  videoSize: {
    fontSize: 12,
    color: '#888',
  },
  videoAction: {
    padding: 8,
    marginLeft: 4,
  },

  // ---------- 空状态 ----------
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#AAA',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#666',
    marginTop: 8,
    textAlign: 'center',
  },
  emptyActions: {
    flexDirection: 'row',
    marginTop: 24,
    gap: 12,
  },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#4A90D9',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
  },
  emptyBtnSecondary: {
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  emptyBtnText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '600',
  },

  // ---------- 迷你播放器 ----------
  miniPlayer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(26, 26, 46, 0.95)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.1)',
    paddingBottom: Platform.OS === 'ios' ? 28 : 12,
  },
  miniPlayerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  miniPlayerInfo: {
    flex: 1,
  },
  miniPlayerTitle: {
    fontSize: 14,
    color: '#FFF',
    fontWeight: '500',
  },
  miniPlayerTime: {
    fontSize: 11,
    color: '#888',
    marginTop: 2,
  },

  // ---------- 播放器视图 ----------
  playerContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  video: {
    flex: 1,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  loadingText: {
    color: '#FFF',
    fontSize: 16,
    marginTop: 12,
  },
  errorOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.8)',
    paddingHorizontal: 40,
  },
  errorText: {
    color: '#FF6B6B',
    fontSize: 16,
    textAlign: 'center',
  },

  // ---------- 控制覆盖层 ----------
  controlsOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 50 : 16,
    paddingBottom: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  topBarBtn: {
    padding: 8,
  },
  topBarTitle: {
    flex: 1,
    fontSize: 16,
    color: '#FFF',
    fontWeight: '500',
    marginHorizontal: 8,
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  resizeLabel: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },

  // ---------- 中央播放按钮 ----------
  centerPlayBtn: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -40,
    marginTop: -40,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerPlayIcon: {
    marginLeft: 3,
  },

  // ---------- 底部控制栏 ----------
  bottomBar: {
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === 'ios' ? 34 : 16,
    paddingTop: 8,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressBar: {
    flex: 1,
  },
  timeText: {
    color: '#CCC',
    fontSize: 11,
    minWidth: 40,
    textAlign: 'center',
  },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  controlBtn: {
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
    position: 'relative',
  },
  mainPlayBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modeLabel: {
    position: 'absolute',
    top: 0,
    right: 0,
    color: '#4A90D9',
    fontSize: 10,
    fontWeight: '700',
  },
  speedLabel: {
    color: '#CCC',
    fontSize: 14,
    fontWeight: '600',
  },

  // ---------- 锁屏 ----------
  lockIndicator: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 60 : 20,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 20,
    padding: 8,
  },
  lockedControls: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 100 : 60,
    alignSelf: 'center',
  },
  lockedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  lockedBtnText: {
    color: '#FFF',
    fontSize: 14,
  },

  // ---------- 设置弹窗 ----------
  settingsOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingsContainer: {
    backgroundColor: '#1A1A2E',
    borderRadius: 20,
    padding: 20,
    width: SCREEN_WIDTH * 0.85,
    maxWidth: 360,
  },
  settingsTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFF',
    marginBottom: 16,
    textAlign: 'center',
  },
  settingsItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    gap: 12,
  },
  settingsItemText: {
    fontSize: 16,
    color: '#DDD',
  },
  settingsCloseBtn: {
    justifyContent: 'center',
    marginTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.1)',
    paddingTop: 16,
  },
  settingsCloseText: {
    fontSize: 16,
    color: '#888',
    textAlign: 'center',
    flex: 1,
  },
});
