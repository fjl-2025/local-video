import { useState, useRef, useCallback, useEffect } from 'react';
import { Audio, Video } from 'expo-av';
import { PLAY_MODES } from '../utils/videoUtils';

/**
 * 视频播放 Hook
 * 基于 expo-av 的 Video 组件
 */
export default function useVideoPlayer() {
  const videoRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [error, setError] = useState(null);
  const [volume, setVolume] = useState(1.0);
  const [rate, setRate] = useState(1.0);
  
  const onFinishCallbackRef = useRef(null);
  const isSwitchingRef = useRef(false);
  const positionRef = useRef(0);
  const durationRef = useRef(0);

  /**
   * 播放状态更新回调
   */
  const onPlaybackStatusUpdate = useCallback((status) => {
    if (!status.isLoaded) {
      if (status.error) {
        setError(`播放错误: ${status.error}`);
      }
      return;
    }

    setIsLoaded(true);
    setError(null);
    
    if (status.isBuffering !== undefined) {
      setIsBuffering(status.isBuffering);
    }

    if (status.didJustFinish && !isSwitchingRef.current) {
      setIsPlaying(false);
      setPosition(status.durationMillis || 0);
      positionRef.current = status.durationMillis || 0;
      
      // 触发完成回调
      if (onFinishCallbackRef.current) {
        onFinishCallbackRef.current();
      }
      return;
    }

    // 更新位置（正常播放时）
    if (status.positionMillis !== undefined && !isSwitchingRef.current) {
      setPosition(status.positionMillis);
      positionRef.current = status.positionMillis;
    }

    if (status.durationMillis !== undefined) {
      setDuration(status.durationMillis);
      durationRef.current = status.durationMillis;
    }

    if (status.isPlaying !== undefined) {
      setIsPlaying(status.isPlaying);
    }
  }, []);

  /**
   * 设置视频源
   */
  const loadVideo = useCallback(async (uri) => {
    isSwitchingRef.current = true;
    setIsLoaded(false);
    setError(null);
    setPosition(0);
    positionRef.current = 0;
    
    try {
      if (videoRef.current) {
        await videoRef.current.unloadAsync().catch(() => {});
        await videoRef.current.loadAsync(
          { uri },
          {
            shouldPlay: false,
            positionMillis: 0,
            volume: volume,
            rate: rate,
            progressUpdateIntervalMillis: 250,
          },
          false
        );
        // 获取状态
        const status = await videoRef.current.getStatusAsync();
        if (status.isLoaded) {
          setDuration(status.durationMillis || 0);
          durationRef.current = status.durationMillis || 0;
          setIsLoaded(true);
        }
      }
    } catch (err) {
      setError(`加载失败: ${err.message}`);
      setIsLoaded(false);
    } finally {
      isSwitchingRef.current = false;
    }
  }, [volume, rate]);

  /**
   * 播放/暂停切换
   */
  const togglePlayPause = useCallback(async () => {
    if (!videoRef.current) return;
    try {
      const status = await videoRef.current.getStatusAsync();
      if (!status.isLoaded) return;
      
      if (status.isPlaying) {
        await videoRef.current.pauseAsync();
      } else {
        await videoRef.current.playAsync();
      }
    } catch (err) {
      setError(`操作失败: ${err.message}`);
    }
  }, []);

  /**
   * 播放
   */
  const play = useCallback(async () => {
    if (!videoRef.current) return;
    try {
      await videoRef.current.playAsync();
    } catch (err) {
      setError(`播放失败: ${err.message}`);
    }
  }, []);

  /**
   * 暂停
   */
  const pause = useCallback(async () => {
    if (!videoRef.current) return;
    try {
      await videoRef.current.pauseAsync();
    } catch (err) {
      setError(`暂停失败: ${err.message}`);
    }
  }, []);

  /**
   * 跳转到指定位置
   */
  const seekTo = useCallback(async (millis) => {
    if (!videoRef.current) return;
    try {
      const status = await videoRef.current.getStatusAsync();
      if (!status.isLoaded) return;
      
      const targetPos = Math.max(0, Math.min(millis, status.durationMillis || 0));
      setPosition(targetPos);
      positionRef.current = targetPos;
      
      if (status.isPlaying) {
        await videoRef.current.setPositionAsync(targetPos);
      } else {
        await videoRef.current.setPositionAsync(targetPos, {
          toleranceMillisBefore: 0,
          toleranceMillisAfter: 0,
        });
      }
    } catch (err) {
      setError(`跳转失败: ${err.message}`);
    }
  }, []);

  /**
   * 设置音量
   */
  const setVolumeLevel = useCallback(async (vol) => {
    const newVol = Math.max(0, Math.min(1, vol));
    setVolume(newVol);
    if (videoRef.current) {
      try {
        await videoRef.current.setVolumeAsync(newVol);
      } catch (err) {
        // 静默处理
      }
    }
  }, []);

  /**
   * 设置播放速率
   */
  const setPlaybackRate = useCallback(async (newRate) => {
    setRate(newRate);
    if (videoRef.current) {
      try {
        await videoRef.current.setRateAsync(newRate, true);
      } catch (err) {
        // 静默处理
      }
    }
  }, []);

  /**
   * 停止播放
   */
  const stop = useCallback(async () => {
    if (!videoRef.current) return;
    try {
      await videoRef.current.stopAsync();
      setIsPlaying(false);
      setPosition(0);
      positionRef.current = 0;
    } catch (err) {
      // 静默处理
    }
  }, []);

  /**
   * 设置播放完成回调
   */
  const setOnFinishCallback = useCallback((callback) => {
    onFinishCallbackRef.current = callback;
  }, []);

  /**
   * 卸载资源
   */
  const unload = useCallback(async () => {
    if (videoRef.current) {
      try {
        await videoRef.current.unloadAsync().catch(() => {});
      } catch (err) {
        // 静默处理
      }
    }
    setIsLoaded(false);
    setIsPlaying(false);
    setPosition(0);
    setDuration(0);
  }, []);

  return {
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
    play,
    pause,
    seekTo,
    setVolume: setVolumeLevel,
    setPlaybackRate,
    stop,
    unload,
    onPlaybackStatusUpdate,
    setOnFinishCallback,
    setError,
  };
}
