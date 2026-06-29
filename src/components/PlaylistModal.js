import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  FlatList,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatTime } from '../utils/videoUtils';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

/**
 * 播放列表弹窗
 */
export default function PlaylistModal({ visible, onClose, playlist, currentIndex, onSelect }) {
  const renderItem = ({ item, index }) => {
    const isActive = index === currentIndex;
    
    return (
      <TouchableOpacity
        style={[styles.item, isActive && styles.activeItem]}
        onPress={() => {
          onSelect?.(index);
          onClose?.();
        }}
        activeOpacity={0.7}
      >
        <View style={styles.itemLeft}>
          {isActive ? (
            <Ionicons name="play" size={18} color="#4A90D9" style={styles.itemIcon} />
          ) : (
            <Text style={[styles.itemIndex, isActive && styles.activeIndex]}>
              {index + 1}
            </Text>
          )}
        </View>
        <View style={styles.itemInfo}>
          <Text style={[styles.itemTitle, isActive && styles.activeTitle]} numberOfLines={1}>
            {item.title || item.filename || '未知视频'}
          </Text>
          <Text style={styles.itemDuration}>
            {item.duration ? formatTime(item.duration) : ''}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* 头部 */}
          <View style={styles.header}>
            <Text style={styles.title}>
              播放列表 ({playlist.length})
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* 列表 */}
          {playlist.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="film-outline" size={48} color="#555" />
              <Text style={styles.emptyText}>播放列表为空</Text>
            </View>
          ) : (
            <FlatList
              data={playlist}
              renderItem={renderItem}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.listContent}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#1A1A2E',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: SCREEN_HEIGHT * 0.7,
    paddingBottom: 34,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  closeBtn: {
    padding: 4,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 10,
    marginVertical: 2,
  },
  activeItem: {
    backgroundColor: 'rgba(74, 144, 217, 0.15)',
  },
  itemLeft: {
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemIcon: {
    marginRight: 4,
  },
  itemIndex: {
    fontSize: 14,
    color: '#888',
    fontWeight: '500',
  },
  activeIndex: {
    color: '#4A90D9',
  },
  itemInfo: {
    flex: 1,
    marginLeft: 8,
  },
  itemTitle: {
    fontSize: 15,
    color: '#DDD',
  },
  activeTitle: {
    color: '#4A90D9',
    fontWeight: '600',
  },
  itemDuration: {
    fontSize: 12,
    color: '#777',
    marginTop: 2,
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    marginTop: 12,
  },
});
