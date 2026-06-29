import React, { useRef, useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  PanResponder,
  Dimensions,
} from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

/**
 * 自定义视频进度条
 * 支持触摸拖动和点击跳转
 */
export default function VideoSlider({ value, max, onSeek, onSlidingStart, onSlidingComplete, color = '#FFFFFF' }) {
  const sliderRef = useRef(null);
  const layoutRef = useRef({ x: 0, y: 0, width: 0, height: 0 });
  const [isSliding, setIsSliding] = useState(false);

  const getPositionFromX = useCallback((pageX) => {
    const { x, width } = layoutRef.current;
    if (width === 0) return 0;
    const ratio = Math.max(0, Math.min(1, (pageX - x) / width));
    return ratio * max;
  }, [max]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      
      onPanResponderGrant: (evt) => {
        setIsSliding(true);
        const pos = getPositionFromX(evt.nativeEvent.pageX);
        onSlidingStart?.();
        onSeek?.(pos);
      },
      
      onPanResponderMove: (evt) => {
        const pos = getPositionFromX(evt.nativeEvent.pageX);
        onSeek?.(pos);
      },
      
      onPanResponderRelease: (evt) => {
        setIsSliding(false);
        const pos = getPositionFromX(evt.nativeEvent.pageX);
        onSeek?.(pos);
        onSlidingComplete?.(pos);
      },
      
      onPanResponderTerminate: () => {
        setIsSliding(false);
        onSlidingComplete?.(0);
      },
    })
  ).current;

  const onLayout = useCallback(() => {
    if (sliderRef.current) {
      sliderRef.current.measureInWindow((x, y, width, height) => {
        layoutRef.current = { x, y, width, height };
      });
    }
  }, []);

  const progress = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;

  return (
    <View
      ref={sliderRef}
      style={styles.container}
      onLayout={onLayout}
      {...panResponder.panHandlers}
    >
      {/* 轨道背景 */}
      <View style={styles.track}>
        {/* 已播放部分 */}
        <View
          style={[
            styles.progress,
            {
              width: `${progress * 100}%`,
              backgroundColor: isSliding ? '#FFFFFF' : color,
            },
          ]}
        />
        {/* 拖动圆点 */}
        <View
          style={[
            styles.thumb,
            {
              left: `${progress * 100}%`,
              transform: [{ scale: isSliding ? 1.3 : 1 }],
              backgroundColor: isSliding ? '#FFFFFF' : color,
            },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 12,
    justifyContent: 'center',
  },
  track: {
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 2,
    justifyContent: 'center',
    position: 'relative',
  },
  progress: {
    height: '100%',
    borderRadius: 2,
  },
  thumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    marginLeft: -7,
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
  },
});
