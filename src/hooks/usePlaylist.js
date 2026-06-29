import { useState, useRef, useCallback } from 'react';
import { PLAY_MODES } from '../utils/videoUtils';

/**
 * 播放列表管理 Hook
 */
export default function usePlaylist() {
  const [playlist, setPlaylist] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [playMode, setPlayMode] = useState(PLAY_MODES.SEQUENTIAL);
  
  const shuffleHistoryRef = useRef([]);
  const playlistRef = useRef([]);

  // 同步 ref
  playlistRef.current = playlist;

  /**
   * 设置播放列表
   */
  const setPlaylistItems = useCallback((items) => {
    setPlaylist(items);
    playlistRef.current = items;
    shuffleHistoryRef.current = [];
  }, []);

  /**
   * 添加视频到列表
   */
  const addVideos = useCallback((videos) => {
    setPlaylist(prev => {
      const existingIds = new Set(prev.map(v => v.id));
      const newVideos = videos.filter(v => !existingIds.has(v.id));
      const updated = [...prev, ...newVideos];
      playlistRef.current = updated;
      return updated;
    });
  }, []);

  /**
   * 移除视频
   */
  const removeVideo = useCallback((videoId) => {
    setPlaylist(prev => {
      const index = prev.findIndex(v => v.id === videoId);
      const updated = prev.filter(v => v.id !== videoId);
      playlistRef.current = updated;
      
      // 如果移除的是当前播放的视频
      if (index === currentIndex) {
        if (updated.length === 0) {
          setCurrentIndex(-1);
        } else if (index >= updated.length) {
          setCurrentIndex(updated.length - 1);
        }
        // 否则保持 currentIndex（但指向不同的视频了）
      } else if (index < currentIndex) {
        setCurrentIndex(prev => prev - 1);
      }
      
      return updated;
    });
  }, [currentIndex]);

  /**
   * 清空列表
   */
  const clearPlaylist = useCallback(() => {
    setPlaylist([]);
    playlistRef.current = [];
    setCurrentIndex(-1);
    shuffleHistoryRef.current = [];
  }, []);

  /**
   * 选择视频
   */
  const selectVideo = useCallback((index) => {
    setCurrentIndex(index);
    shuffleHistoryRef.current = [];
  }, []);

  /**
   * 获取当前视频
   */
  const getCurrentVideo = useCallback(() => {
    if (currentIndex >= 0 && currentIndex < playlistRef.current.length) {
      return playlistRef.current[currentIndex];
    }
    return null;
  }, [currentIndex]);

  /**
   * 下一首
   */
  const nextVideo = useCallback(() => {
    const list = playlistRef.current;
    if (list.length === 0) return { video: null, index: -1 };

    let nextIdx;
    
    switch (playMode) {
      case PLAY_MODES.REPEAT_ONE:
        nextIdx = currentIndex;
        break;
      case PLAY_MODES.SHUFFLE: {
        const unplayed = list
          .map((_, i) => i)
          .filter(i => !shuffleHistoryRef.current.includes(i));
        
        if (unplayed.length === 0) {
          shuffleHistoryRef.current = [];
          const randomIdx = Math.floor(Math.random() * list.length);
          shuffleHistoryRef.current.push(randomIdx);
          nextIdx = randomIdx;
        } else {
          const randomIdx = unplayed[Math.floor(Math.random() * unplayed.length)];
          shuffleHistoryRef.current.push(randomIdx);
          nextIdx = randomIdx;
        }
        break;
      }
      case PLAY_MODES.REPEAT_ALL:
        nextIdx = (currentIndex + 1) % list.length;
        break;
      case PLAY_MODES.SEQUENTIAL:
      default:
        nextIdx = currentIndex + 1;
        if (nextIdx >= list.length) {
          return { video: null, index: -1, finished: true };
        }
        break;
    }
    
    setCurrentIndex(nextIdx);
    return { video: list[nextIdx], index: nextIdx };
  }, [currentIndex, playMode]);

  /**
   * 上一首
   */
  const prevVideo = useCallback(() => {
    const list = playlistRef.current;
    if (list.length === 0) return { video: null, index: -1 };

    let prevIdx;
    
    if (playMode === PLAY_MODES.SHUFFLE && shuffleHistoryRef.current.length > 1) {
      shuffleHistoryRef.current.pop();
      prevIdx = shuffleHistoryRef.current[shuffleHistoryRef.current.length - 1];
    } else {
      prevIdx = currentIndex - 1;
      if (prevIdx < 0) {
        if (playMode === PLAY_MODES.REPEAT_ALL) {
          prevIdx = list.length - 1;
        } else {
          prevIdx = 0;
        }
      }
    }
    
    setCurrentIndex(prevIdx);
    return { video: list[prevIdx], index: prevIdx };
  }, [currentIndex, playMode]);

  /**
   * 切换播放模式
   */
  const togglePlayMode = useCallback(() => {
    const modes = Object.values(PLAY_MODES);
    const currentModeIdx = modes.indexOf(playMode);
    const nextMode = modes[(currentModeIdx + 1) % modes.length];
    setPlayMode(nextMode);
    shuffleHistoryRef.current = [];
    return nextMode;
  }, [playMode]);

  return {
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
  };
}
