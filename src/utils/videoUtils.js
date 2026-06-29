/**
 * 视频播放器工具函数
 */

/**
 * 格式化时间（毫秒 -> mm:ss 或 h:mm:ss）
 */
export function formatTime(millis) {
  if (!millis || isNaN(millis) || millis < 0) return '0:00';
  const totalSeconds = Math.floor(millis / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * 格式化文件大小
 */
export function formatFileSize(bytes) {
  if (!bytes) return '未知大小';
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

/**
 * 从文件名解析视频标题
 */
export function parseVideoTitle(filename) {
  let name = filename;
  // 移除扩展名
  const lastDot = name.lastIndexOf('.');
  if (lastDot > 0) {
    name = name.substring(0, lastDot);
  }
  // 移除常见的前缀编号（如 01. 01 - 等）
  name = name.replace(/^\d+[\.\-\s]+/, '');
  // 清理多余空格
  name = name.trim();
  return name || '未知视频';
}

/**
 * 视频格式是否支持
 */
const SUPPORTED_EXTENSIONS = ['.mp4', '.mkv', '.avi', '.mov', '.webm', '.3gp', '.m4v', '.flv'];

export function isVideoFile(filename) {
  const ext = '.' + filename.split('.').pop().toLowerCase();
  return SUPPORTED_EXTENSIONS.includes(ext);
}

/**
 * 生成唯一ID
 */
export function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
}

/**
 * 播放模式常量
 */
export const PLAY_MODES = {
  SEQUENTIAL: 'sequential',       // 顺序播放（播完停止）
  REPEAT_ALL: 'repeat_all',       // 列表循环
  REPEAT_ONE: 'repeat_one',       // 单曲循环
  SHUFFLE: 'shuffle',             // 随机播放
};

export const PLAY_MODE_LABELS = {
  [PLAY_MODES.SEQUENTIAL]: '顺序播放',
  [PLAY_MODES.REPEAT_ALL]: '列表循环',
  [PLAY_MODES.REPEAT_ONE]: '单个循环',
  [PLAY_MODES.SHUFFLE]: '随机播放',
};

export const PLAY_MODE_ICONS = {
  [PLAY_MODES.SEQUENTIAL]: 'arrow-forward',
  [PLAY_MODES.REPEAT_ALL]: 'repeat',
  [PLAY_MODES.REPEAT_ONE]: 'repeat',
  [PLAY_MODES.SHUFFLE]: 'shuffle',
};
