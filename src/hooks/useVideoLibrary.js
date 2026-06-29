import { useState, useRef, useCallback, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as MediaLibrary from 'expo-media-library';
import * as FileSystem from 'expo-file-system';
import { isVideoFile, parseVideoTitle, formatFileSize, generateId } from '../utils/videoUtils';

const STORAGE_KEY = '@local_video_videos';
const SETTINGS_KEY = '@local_video_settings';

/**
 * 视频库管理 Hook
 */
export default function useVideoLibrary() {
  const [allVideos, setAllVideos] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [settings, setSettings] = useState({
    brightness: 0.5,
    volume: 1.0,
    lastPlayedId: null,
    lastPosition: 0,
  });

  const isInitializedRef = useRef(false);

  /**
   * 初始化：加载已保存的数据
   */
  useEffect(() => {
    loadSavedData();
  }, []);

  const loadSavedData = async () => {
    try {
      const [videosJson, settingsJson] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEY),
        AsyncStorage.getItem(SETTINGS_KEY),
      ]);

      if (videosJson) {
        const saved = JSON.parse(videosJson);
        if (Array.isArray(saved)) {
          setAllVideos(saved);
        }
      }
      
      if (settingsJson) {
        const saved = JSON.parse(settingsJson);
        setSettings(prev => ({ ...prev, ...saved }));
      }
      
      isInitializedRef.current = true;
    } catch (err) {
      console.warn('加载数据失败:', err);
      isInitializedRef.current = true;
    }
  };

  /**
   * 保存视频列表
   */
  const saveVideos = async (videos) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(videos));
    } catch (err) {
      console.warn('保存视频列表失败:', err);
    }
  };

  /**
   * 保存设置
   */
  const saveSettings = async (newSettings) => {
    try {
      const merged = { ...settings, ...newSettings };
      await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(merged));
      setSettings(merged);
    } catch (err) {
      console.warn('保存设置失败:', err);
    }
  };

  /**
   * 扫描本地视频
   */
  const scanLocalVideos = useCallback(async () => {
    setIsLoading(true);
    try {
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== 'granted') {
        alert('需要媒体库访问权限才能扫描视频');
        return [];
      }

      const media = await MediaLibrary.getAssetsAsync({
        mediaType: 'video',
        first: 500,
        sortBy: [[MediaLibrary.SortBy.modificationTime, false]],
      });

      const videos = media.assets.map(asset => ({
        id: asset.id,
        uri: asset.uri,
        filename: asset.filename,
        title: parseVideoTitle(asset.filename),
        duration: asset.duration * 1000, // 秒转毫秒
        fileSize: asset.fileSize,
        fileSizeText: formatFileSize(asset.fileSize),
        modificationTime: asset.modificationTime,
        source: 'local',
      }));

      setAllVideos(videos);
      await saveVideos(videos);
      return videos;
    } catch (err) {
      console.warn('扫描视频失败:', err);
      alert('扫描视频失败: ' + err.message);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * 导入视频文件
   */
  const importVideos = useCallback(async (uris) => {
    const newVideos = [];
    
    for (const uri of uris) {
      try {
        const fileInfo = await FileSystem.getInfoAsync(uri);
        const filename = uri.split('/').pop();
        
        if (!isVideoFile(filename)) {
          console.warn(`跳过非视频文件: ${filename}`);
          continue;
        }

        newVideos.push({
          id: generateId(),
          uri: uri,
          filename: filename,
          title: parseVideoTitle(filename),
          duration: 0,
          fileSize: fileInfo.size || 0,
          fileSizeText: formatFileSize(fileInfo.size),
          modificationTime: Date.now(),
          source: 'imported',
        });
      } catch (err) {
        console.warn(`导入文件失败: ${uri}`, err);
      }
    }

    if (newVideos.length > 0) {
      setAllVideos(prev => {
        const existingIds = new Set(prev.map(v => v.id));
        const filtered = newVideos.filter(v => !existingIds.has(v.id));
        const updated = [...prev, ...filtered];
        saveVideos(updated);
        return updated;
      });
    }
    
    return newVideos;
  }, []);

  /**
   * 删除视频
   */
  const deleteVideo = useCallback(async (videoId) => {
    setAllVideos(prev => {
      const updated = prev.filter(v => v.id !== videoId);
      saveVideos(updated);
      return updated;
    });
  }, []);

  /**
   * 更新视频时长（播放后获取）
   */
  const updateVideoDuration = useCallback((videoId, durationMs) => {
    setAllVideos(prev => {
      const updated = prev.map(v => 
        v.id === videoId ? { ...v, duration: durationMs } : v
      );
      saveVideos(updated);
      return updated;
    });
  }, []);

  /**
   * 更新最后播放位置
   */
  const updateLastPosition = useCallback((videoId, position) => {
    saveSettings({ lastPlayedId: videoId, lastPosition: position });
  }, []);

  return {
    allVideos,
    isLoading,
    settings,
    scanLocalVideos,
    importVideos,
    deleteVideo,
    updateVideoDuration,
    updateLastPosition,
    saveSettings,
  };
}
