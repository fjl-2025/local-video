import React, { useState, useRef, useCallback, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Dimensions,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

/**
 * 手势控制覆盖层
 * 左侧上下划调整亮度，右侧上下划调整音量
 */
export default function GestureOverlay({ visible, onClose }) {
  const [activeGesture, setActiveGesture] = useState(null); // 'brightness' | 'volume' | null
  const [gestureValue, setGestureValue] = useState(0); // -1 到 1
  const [showIndicator, setShowIndicator] = useState(false);
  const touchStartY = useRef(0);
  const touchSide = useRef(null);
  const indicatorTimer = useRef(null);

  const onTouchStart = useCallback((evt) => {
    const { pageX, pageY } = evt.nativeEvent;
    touchStartY.current = pageY;
    touchSide.current = pageX < SCREEN_WIDTH / 2 ? 'brightness' : 'volume';
    setActiveGesture(touchSide.current);
    setGestureValue(0);
  }, []);

  const onTouchMove = useCallback((evt) => {
    if (!activeGesture) return;
    const { pageY } = evt.nativeEvent;
    const deltaY = touchStartY.current - pageY;
    const normalizedValue = Math.max(-1, Math.min(1, deltaY / (SCREEN_HEIGHT * 0.4)));
    setGestureValue(normalizedValue);
    setShowIndicator(true);

    // 清除之前的定时器
    if (indicatorTimer.current) clearTimeout(indicatorTimer.current);
    indicatorTimer.current = setTimeout(() => {
      setShowIndicator(false);
    }, 1000);
  }, [activeGesture]);

  const onTouchEnd = useCallback(() => {
    setActiveGesture(null);
    if (indicatorTimer.current) clearTimeout(indicatorTimer.current);
    setShowIndicator(false);
    // 返回手势值和类型，由父组件处理
    if (onClose && gestureValue !== 0) {
      onClose({ type: activeGesture, value: gestureValue });
    }
    setGestureValue(0);
  }, [activeGesture, gestureValue, onClose]);

  const getIndicatorIcon = () => {
    if (activeGesture === 'brightness') {
      return gestureValue > 0 ? 'sunny' : 'sunny-outline';
    }
    return gestureValue > 0 ? 'volume-high' : 'volume-low';
  };

  const getIndicatorText = () => {
    const percentage = Math.round(Math.abs(gestureValue) * 100);
    return `${percentage}%`;
  };

  if (!visible) return null;

  return (
    <View
      style={styles.overlay}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      {/* 左侧亮度指示 */}
      {showIndicator && activeGesture === 'brightness' && (
        <View style={styles.indicator}>
          <Ionicons
            name={getIndicatorIcon()}
            size={36}
            color={gestureValue > 0 ? '#FFD700' : '#AAA'}
          />
          <Text style={styles.indicatorText}>{getIndicatorText()}</Text>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                {
                  height: `${Math.abs(gestureValue) * 100}%`,
                  backgroundColor: '#FFD700',
                },
              ]}
            />
          </View>
        </View>
      )}

      {/* 右侧音量指示 */}
      {showIndicator && activeGesture === 'volume' && (
        <View style={[styles.indicator, styles.indicatorRight]}>
          <Ionicons
            name={getIndicatorIcon()}
            size={36}
            color={gestureValue > 0 ? '#4A90D9' : '#AAA'}
          />
          <Text style={styles.indicatorText}>{getIndicatorText()}</Text>
          <View style={styles.progressBar}>
            <View
              style={[
                styles.progressFill,
                {
                  height: `${Math.abs(gestureValue) * 100}%`,
                  backgroundColor: '#4A90D9',
                },
              ]}
            />
          </View>
        </View>
      )}

      {/* 触控区域提示 */}
      <View style={styles.hintLeft}>
        <Text style={styles.hintText}>亮度</Text>
      </View>
      <View style={styles.hintRight}>
        <Text style={styles.hintText}>音量</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
    zIndex: 100,
  },
  indicator: {
    position: 'absolute',
    left: 30,
    top: SCREEN_HEIGHT / 2 - 80,
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
    borderRadius: 16,
    padding: 16,
    width: 80,
  },
  indicatorRight: {
    left: undefined,
    right: 30,
  },
  indicatorText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
  },
  progressBar: {
    width: 6,
    height: 80,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 3,
    marginTop: 10,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  progressFill: {
    width: '100%',
    borderRadius: 3,
  },
  hintLeft: {
    position: 'absolute',
    left: 12,
    top: SCREEN_HEIGHT / 2 - 10,
    opacity: 0.3,
  },
  hintRight: {
    position: 'absolute',
    right: 12,
    top: SCREEN_HEIGHT / 2 - 10,
    opacity: 0.3,
  },
  hintText: {
    color: '#FFF',
    fontSize: 12,
  },
});
