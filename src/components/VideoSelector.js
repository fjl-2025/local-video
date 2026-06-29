import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatTime } from '../utils/videoUtils';

/**
 * 视频选择弹窗（用于将视频添加到播放列表）
 */
export default function VideoSelector({ visible, onClose, videos, playlist, onAdd, onRemove, onToggleSelect }) {
  const playlistIds = new Set(playlist.map(v => v.id));

  const renderItem = ({ item }) => {
    const isInPlaylist = playlistIds.has(item.id);
    
    return (
      <TouchableOpacity
        style={styles.item}
        onPress={() => {
          if (isInPlaylist) {
            onRemove?.(item.id);
          } else {
            onAdd?.(item);
          }
        }}
        activeOpacity={0.7}
      >
        <View style={styles.itemIcon}>
          <Ionicons
            name={isInPlaylist ? 'checkmark-circle' : 'add-circle-outline'}
            size={24}
            color={isInPlaylist ? '#4CAF50' : '#888'}
          />
        </View>
        <View style={styles.itemInfo}>
          <Text style={styles.itemTitle} numberOfLines={1}>
            {item.title || item.filename || '未知视频'}
          </Text>
          <Text style={styles.itemMeta}>
            {item.fileSizeText || ''}
            {item.duration ? ` · ${formatTime(item.duration)}` : ''}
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
          <View style={styles.header}>
            <Text style={styles.title}>选择视频</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {videos.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="videocam-outline" size={48} color="#555" />
              <Text style={styles.emptyText}>暂无视频</Text>
              <Text style={styles.emptySubtext}>请先扫描或导入视频</Text>
            </View>
          ) : (
            <FlatList
              data={videos}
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
    maxHeight: '75%',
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
  itemIcon: {
    marginRight: 12,
  },
  itemInfo: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 15,
    color: '#DDD',
  },
  itemMeta: {
    fontSize: 12,
    color: '#777',
    marginTop: 3,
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
  emptySubtext: {
    fontSize: 13,
    color: '#555',
    marginTop: 4,
  },
});
