import { StickerItem } from '../types/photobooth';

export const STICKER_CATEGORIES: Array<{ id: StickerItem['category']; label: string }> = [
  { id: 'cute', label: 'Dễ thương' },
  { id: 'y2k', label: 'Y2K' },
  { id: 'film', label: 'Film' },
  { id: 'party', label: 'Lễ hội' },
  { id: 'text', label: 'Nhãn dán' },
];

export const STICKERS: StickerItem[] = [
  // Cute
  { id: 'heart-pink', emoji: '🩷', label: 'Tim hồng', category: 'cute' },
  { id: 'ribbon', emoji: '🎀', label: 'Nơ', category: 'cute' },
  { id: 'sparkles', emoji: '✨', label: 'Lấp lánh', category: 'cute' },
  { id: 'cat', emoji: '🐱', label: 'Mèo', category: 'cute' },
  { id: 'bunny', emoji: '🐰', label: 'Thỏ', category: 'cute' },
  { id: 'cherry', emoji: '🍒', label: 'Cherry', category: 'cute' },
  { id: 'strawberry', emoji: '🍓', label: 'Dâu', category: 'cute' },
  { id: 'flower', emoji: '🌸', label: 'Hoa anh đào', category: 'cute' },

  // Y2K
  { id: 'butterfly', emoji: '🦋', label: 'Bướm', category: 'y2k' },
  { id: 'cd', emoji: '💿', label: 'Đĩa CD', category: 'y2k' },
  { id: 'star', emoji: '⭐', label: 'Ngôi sao', category: 'y2k' },
  { id: 'alien', emoji: '👾', label: 'Pixel', category: 'y2k' },
  { id: 'lightning', emoji: '⚡', label: 'Sét', category: 'y2k' },
  { id: 'sunglasses', emoji: '🕶️', label: 'Kính râm', category: 'y2k' },
  { id: 'fire', emoji: '🔥', label: 'Lửa', category: 'y2k' },
  { id: 'disco', emoji: '🪩', label: 'Disco', category: 'y2k' },

  // Film
  { id: 'camera', emoji: '📷', label: 'Máy ảnh', category: 'film' },
  { id: 'film-strip', emoji: '🎞️', label: 'Cuộn phim', category: 'film' },
  { id: 'clapper', emoji: '🎬', label: 'Clapper', category: 'film' },
  { id: 'coffee', emoji: '☕', label: 'Cà phê', category: 'film' },
  { id: 'moon', emoji: '🌙', label: 'Trăng', category: 'film' },
  { id: 'cloud', emoji: '☁️', label: 'Mây', category: 'film' },

  // Party
  { id: 'confetti', emoji: '🎉', label: 'Pháo giấy', category: 'party' },
  { id: 'cake', emoji: '🎂', label: 'Bánh kem', category: 'party' },
  { id: 'crown', emoji: '👑', label: 'Vương miện', category: 'party' },
  { id: 'tree', emoji: '🎄', label: 'Thông Noel', category: 'party' },
  { id: 'gift', emoji: '🎁', label: 'Hộp quà', category: 'party' },
  { id: 'champagne', emoji: '🥂', label: 'Chúc mừng', category: 'party' },

  // Text badges
  { id: 'ok', emoji: '🆗', label: 'OK', category: 'text' },
  { id: 'cool', emoji: '🆒', label: 'COOL', category: 'text' },
  { id: '100', emoji: '💯', label: '100%', category: 'text' },
  { id: 'kiss', emoji: '💋', label: 'Kiss', category: 'text' },
  { id: 'peace', emoji: '✌️', label: 'Peace', category: 'text' },
  { id: 'love-letter', emoji: '💌', label: 'Thư tình', category: 'text' },
];
