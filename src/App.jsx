import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useRef,
  useMemo,
  useCallback,
  Component,
} from 'react';
import {
  Upload,
  Camera,
  Clipboard,
  Sparkles,
  Settings,
  History,
  Plus,
  Trash2,
  Edit3,
  Pin,
  Folder,
  FolderPlus,
  X,
  Check,
  Copy,
  Eye,
  EyeOff,
  ZoomIn,
  ZoomOut,
  Crop,
  RotateCcw,
  RotateCw,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  RefreshCw,
  BookOpen,
  Move,
  Image as ImageIcon,
  FileText,
  Languages,
  AlignLeft,
  Loader2,
  CheckCircle2,
  Key,
  Search,
  Save,
  Database,
  Maximize2,
  Wand2,
  ArrowRight,
  ArrowLeft,
  ArrowUp,
  FileJson,
  Link2,
  Printer,
  Quote,
} from 'lucide-react';

// ============================================================================
// 1. HẰNG SỐ, CẤU HÌNH MẶC ĐỊNH & TỪ ĐIỂN NỘI BỘ
// ============================================================================

const APP_NAME = 'Dịch Phồn Thể';
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const MAX_IMAGES_PER_BATCH = 15;
const REQUEST_TIMEOUT_MS = 120000;

// Mức token đầu ra đủ lớn để chống cắt cụt JSON ở ảnh dài (Gemini 2.5/3.5 hỗ trợ 64K)
const GEMINI_MAX_OUTPUT_TOKENS = 65536;
const OPENAI_MAX_OUTPUT_TOKENS = 16384;
const TOKEN_DOWNGRADE_LADDER = [65536, 32768, 24576, 16384, 8192];

const STORAGE_KEYS = {
  settings: 'dich_phon_the_settings_v1',
  concurrencyMigratedV3: 'dich_phon_the_concurrency_v3',
  fontSizeMigratedV26: 'dich_phon_the_font_size_v26',
  popupSize: 'dich_phon_the_popup_size_v1',
};

const DB_NAME = 'DichPhonTheDB';
const DB_VERSION = 1;
const STORE_BATCHES = 'batches';
const STORE_FOLDERS = 'folders';

// Danh sách model Gemini khuyên dùng
const GEMINI_MODEL_OPTIONS = [
  { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite (Mặc định • Nhanh & chuẩn)' },
  { id: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite (Dự phòng siêu nhẹ)' },
  { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash (Cân bằng)' },
  { id: 'gemini-3-flash-preview', label: 'gemini-3-flash-preview (Mạnh mẽ)' },
  { id: 'gemini-2.5-pro', label: 'gemini-2.5-pro (Độ chính xác cao)' },
];

// Chuỗi model dự phòng khi model chính gặp 503/429/404
const GEMINI_FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-3-flash-preview',
];

// Các model đã ngừng dùng — tự động nâng cấp về mặc định
const DEPRECATED_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-flash-latest',
  'gemini-1.5-pro',
  'gemini-2.0-flash',
  'gemini-2.0-flash-lite',
  'gemini-2.0-flash-exp',
  'gemini-3.1-flash-lite-preview',
]);

// Cấu hình mặc định của ứng dụng
const DEFAULT_SETTINGS = {
  provider: 'gemini', // 'gemini' | 'openai'
  apiKey: '',
  model: DEFAULT_GEMINI_MODEL,
  customBaseUrl: 'https://api.openai.com/v1',
  concurrency: 3,
  showPinyin: true,
  pinyinDisplay: 'line', // 'line' | 'ruby'
  showTranslation: true,
  layoutMode: 'auto', // 'auto' | '1col' | '2col' | '3col' | 'raw'
  stickyToolbar: true,
  theme: 'dark',
  fontSize: 26,
};

// Mẫu phát hiện từ loại không có nghĩa (dấu câu / ký hiệu / số đánh thứ tự)
const SKIP_VOCAB_POS_RE =
  /^(dấu câu|ký hiệu|punctuation|symbol|標點|标点|符號|符号|序號|序号|số thứ tự|nhãn câu|label)$/i;

// Tách các mảnh từ liên kết (từ ly hợp / cặp liên từ)
const LINKED_SPLIT_RE = /\s*(?:……|\.{2,}|…+|～|~|—{1,}|–|-|\s+\/\s+)\s*/;

// Chuẩn hóa từ loại tiếng Trung sang 100% Tiếng Việt
const POS_ZH_TO_VI_MAP = {
  名: 'Danh từ',
  名詞: 'Danh từ',
  名词: 'Danh từ',
  動: 'Động từ',
  動詞: 'Động từ',
  动词: 'Động từ',
  能願動詞: 'Động từ năng nguyện',
  離合詞: 'Động từ ly hợp',
  离合词: 'Động từ ly hợp',
  形: 'Tính từ',
  形容詞: 'Tính từ',
  形容词: 'Tính từ',
  副: 'Phó từ',
  副詞: 'Phó từ',
  副词: 'Phó từ',
  代: 'Đại từ',
  代詞: 'Đại từ',
  代词: 'Đại từ',
  數: 'Số từ',
  數詞: 'Số từ',
  数词: 'Số từ',
  量: 'Lượng từ',
  量詞: 'Lượng từ',
  量词: 'Lượng từ',
  數量詞: 'Số lượng từ',
  介: 'Giới từ',
  介詞: 'Giới từ',
  介词: 'Giới từ',
  連: 'Liên từ',
  連詞: 'Liên từ',
  连词: 'Liên từ',
  關聯詞: 'Cặp từ liên kết',
  关联词: 'Cặp từ liên kết',
  助: 'Trợ từ',
  助詞: 'Trợ từ',
  助词: 'Trợ từ',
  語氣詞: 'Trợ từ ngữ khí',
  语气词: 'Trợ từ ngữ khí',
  嘆: 'Thán từ',
  嘆詞: 'Thán từ',
  歎詞: 'Thán từ',
  叹词: 'Thán từ',
  擬聲詞: 'Từ tượng thanh',
  拟声词: 'Từ tượng thanh',
  象聲詞: 'Từ tượng thanh',
  區別詞: 'Từ khu biệt',
  区别词: 'Từ khu biệt',
  方位詞: 'Phương vị từ',
  方位词: 'Phương vị từ',
  時間詞: 'Từ chỉ thời gian',
  时间词: 'Từ chỉ thời gian',
  成語: 'Thành ngữ',
  成语: 'Thành ngữ',
  熟語: 'Quán ngữ',
  慣用語: 'Quán ngữ',
  短語: 'Cụm từ',
  片語: 'Cụm từ',
  專有名詞: 'Danh từ riêng',
  专有名词: 'Danh từ riêng',
  名詞短語: 'Cụm danh từ',
  動詞短語: 'Cụm động từ',
  介詞短語: 'Cụm giới từ',
  固定搭配: 'Cụm cố định',
  縮略語: 'Từ viết tắt',
  疑問詞: 'Từ nghi vấn',
  疑问词: 'Từ nghi vấn',
  趨向動詞: 'Động từ xu hướng',
  趋向动词: 'Động từ xu hướng',
  動補結構: 'Kết cấu động bổ',
};

// Bản đồ kiểm tra chữ Giản thể -> Phồn thể
const SIMPLIFIED_CHECK_MAP = {
  爱: '愛', 罢: '罷', 摆: '擺', 办: '辦', 帮: '幫', 报: '報', 备: '備', 变: '變',
  标: '標', 宾: '賓', 补: '補', 参: '參', 仓: '倉', 层: '層', 产: '產', 长: '長',
  尝: '嚐', 场: '場', 车: '車', 沉: '沈', 称: '稱', 诚: '誠', 迟: '遲', 冲: '衝',
  虫: '蟲', 处: '處', 传: '傳', 创: '創', 词: '詞', 从: '從', 错: '錯', 达: '達',
  带: '帶', 单: '單', 当: '當', 导: '導', 灯: '燈', 点: '點', 电: '電', 东: '東',
  动: '動', 读: '讀', 独: '獨', 断: '斷', 对: '對', 队: '隊', 儿: '兒', 发: '發',
  范: '範', 飞: '飛', 费: '費', 丰: '豐', 风: '風', 妇: '婦', 复: '復', 该: '該',
  刚: '剛', 钢: '鋼', 个: '個', 给: '給', 购: '購', 关: '關', 观: '觀', 广: '廣',
  规: '規', 归: '歸', 国: '國', 过: '過', 汉: '漢', 号: '號', 户: '戶', 护: '護',
  划: '劃', 画: '畫', 话: '話', 欢: '歡', 还: '還', 环: '環', 换: '換', 绘: '繪',
  汇: '匯', 会: '會', 货: '貨', 获: '獲', 击: '擊', 鸡: '雞', 积: '積', 极: '極',
  计: '計', 记: '記', 际: '際', 继: '繼', 价: '價', 夹: '夾', 间: '間', 见: '見',
  键: '鍵', 将: '將', 奖: '獎', 讲: '講', 节: '節', 洁: '潔', 结: '結', 紧: '緊',
  进: '進', 经: '經', 净: '淨', 竞: '競', 举: '舉', 据: '據', 觉: '覺', 开: '開',
  颗: '顆', 课: '課', 恳: '懇', 块: '塊', 宽: '寬', 矿: '礦', 扩: '擴', 来: '來',
  蓝: '藍', 览: '覽', 劳: '勞', 乐: '樂', 类: '類', 离: '離', 礼: '禮', 历: '歷',
  连: '連', 联: '聯', 脸: '臉', 练: '練', 两: '兩', 辆: '輛', 疗: '療', 邻: '鄰',
  临: '臨', 灵: '靈', 龄: '齡', 领: '領', 刘: '劉', 楼: '樓', 录: '錄', 陆: '陸',
  驴: '驢', 论: '論', 罗: '羅', 络: '絡', 码: '碼', 马: '馬', 买: '買', 卖: '賣',
  满: '滿', 没: '沒', 门: '門', 梦: '夢', 难: '難', 脑: '腦', 拟: '擬', 宁: '寧',
  农: '農', 欧: '歐', 盘: '盤', 喷: '噴', 苹: '蘋', 评: '評', 齐: '齊', 气: '氣',
  启: '啟', 迁: '遷', 签: '簽', 浅: '淺', 桥: '橋', 亲: '親', 轻: '輕', 顷: '頃',
  请: '請', 庆: '慶', 穷: '窮', 区: '區', 驱: '驅', 权: '權', 劝: '勸', 确: '確',
  让: '讓', 热: '熱', 认: '認', 荣: '榮', 软: '軟', 赛: '賽', 扫: '掃', 杀: '殺',
  伤: '傷', 烧: '燒', 设: '設', 审: '審', 声: '聲', 胜: '勝', 师: '師', 时: '時',
  实: '實', 识: '識', 驶: '駛', 势: '勢', 视: '視', 试: '試', 饰: '飾', 书: '書',
  术: '術', 树: '樹', 数: '數', 双: '雙', 顺: '順', 说: '說', 丝: '絲', 诉: '訴',
  肃: '肅', 虽: '雖', 随: '隨', 岁: '歲', 损: '損', 缩: '縮', 态: '態', 谈: '談',
  汤: '湯', 涛: '濤', 腾: '騰', 体: '體', 条: '條', 铁: '鐵', 听: '聽', 厅: '廳',
  头: '頭', 图: '圖', 团: '團', 袜: '襪', 弯: '彎', 万: '萬', 网: '網', 卫: '衛',
  谓: '謂', 稳: '穩', 务: '務', 无: '無', 戏: '戲', 细: '細', 习: '習', 县: '縣',
  线: '線', 现: '現', 宪: '憲', 乡: '鄉', 响: '響', 项: '項', 销: '銷', 谢: '謝',
  兴: '興', 须: '須', 许: '許', 续: '續', 选: '選', 学: '學', 寻: '尋', 讯: '訊',
  询: '詢', 训: '訓', 压: '壓', 亚: '亞', 严: '嚴', 盐: '鹽', 验: '驗', 阳: '陽',
  杨: '楊', 养: '養', 样: '樣', 药: '藥', 爷: '爺', 页: '頁', 业: '業', 医: '醫',
  义: '義', 议: '議', 艺: '藝', 忆: '憶', 译: '譯', 阴: '陰', 银: '銀', 饮: '飲',
  应: '應', 赢: '贏', 营: '營', 拥: '擁', 优: '優', 忧: '憂', 邮: '郵', 犹: '猶',
  鱼: '魚', 娱: '娛', 与: '與', 语: '語', 预: '預', 园: '園', 圆: '圓', 远: '遠',
  愿: '願', 约: '約', 运: '運', 杂: '雜', 赞: '讚', 暂: '暫', 责: '責', 则: '則',
  赠: '贈', 张: '張', 账: '帳', 赵: '趙', 这: '這', 针: '針', 证: '證', 郑: '鄭',
  执: '執', 纸: '紙', 质: '質', 钟: '鐘', 种: '種', 众: '眾', 昼: '晝', 专: '專',
  转: '轉', 装: '裝', 庄: '莊', 状: '狀', 准: '準', 资: '資', 踪: '蹤', 总: '總',
  纵: '縱', 组: '組', 钻: '鑽',
};

// Ánh xạ chữ Giản thể -> Phồn thể dùng cho so khớp chuẩn hóa không phân biệt biến thể
const REVERSE_SIMPLIFIED_MAP = SIMPLIFIED_CHECK_MAP;

// Từ điển từ ly hợp (離合詞) phổ biến
const BUILT_IN_SEPARABLE_VERBS = [
  { p1: '放', p2: '假', pinyin: 'fàng ... jià', hv: 'Phóng ... giả', vi: 'nghỉ (lễ, tết, phép)' },
  { p1: '請', p2: '假', pinyin: 'qǐng ... jià', hv: 'Thỉnh ... giả', vi: 'xin nghỉ phép' },
  { p1: '上', p2: '班', pinyin: 'shàng ... bān', hv: 'Thượng ... ban', vi: 'đi làm' },
  { p1: '下', p2: '班', pinyin: 'xià ... bān', hv: 'Hạ ... ban', vi: 'tan làm' },
  { p1: '加', p2: '班', pinyin: 'jiā ... bān', hv: 'Gia ... ban', vi: 'làm thêm giờ, tăng ca' },
  { p1: '唱', p2: '歌', pinyin: 'chàng ... gē', hv: 'Xướng ... ca', vi: 'ca hát, hát' },
  { p1: '跳', p2: '舞', pinyin: 'tiào ... wǔ', hv: 'Khiêu ... vũ', vi: 'nhảy múa, khiêu vũ' },
  { p1: '見', p2: '面', pinyin: 'jiàn ... miàn', hv: 'Kiến ... diện', vi: 'gặp mặt' },
  { p1: '睡', p2: '覺', pinyin: 'shuì ... jiào', hv: 'Thụy ... giác', vi: 'ngủ' },
  { p1: '洗', p2: '澡', pinyin: 'xǐ ... zǎo', hv: 'Tẩy ... táo', vi: 'tắm' },
  { p1: '生', p2: '氣', pinyin: 'shēng ... qì', hv: 'Sinh ... khí', vi: 'tức giận' },
  { p1: '結', p2: '婚', pinyin: 'jié ... hūn', hv: 'Kết ... hôn', vi: 'kết hôn' },
  { p1: '離', p2: '婚', pinyin: 'lí ... hūn', hv: 'Ly ... hôn', vi: 'ly hôn' },
  { p1: '散', p2: '步', pinyin: 'sàn ... bù', hv: 'Tản ... bộ', vi: 'đi dạo' },
  { p1: '跑', p2: '步', pinyin: 'pǎo ... bù', hv: 'Bào ... bộ', vi: 'chạy bộ' },
  { p1: '拍', p2: '照', pinyin: 'pāi ... zhào', hv: 'Phách ... chiếu', vi: 'chụp ảnh' },
  { p1: '照', p2: '相', pinyin: 'zhào ... xiàng', hv: 'Chiếu ... tương', vi: 'chụp hình' },
  { p1: '開', p2: '車', pinyin: 'kāi ... chē', hv: 'Khai ... xa', vi: 'lái xe (ô tô)' },
  { p1: '騎', p2: '車', pinyin: 'qí ... chē', hv: 'Kỵ ... xa', vi: 'đi xe (đạp/máy)' },
  { p1: '停', p2: '車', pinyin: 'tíng ... chē', hv: 'Đình ... xa', vi: 'đỗ xe' },
  { p1: '吃', p2: '飯', pinyin: 'chī ... fàn', hv: 'Ngật ... phạn', vi: 'ăn cơm' },
  { p1: '做', p2: '飯', pinyin: 'zuò ... fàn', hv: 'Tố ... phạn', vi: 'nấu cơm' },
  { p1: '喝', p2: '酒', pinyin: 'hē ... jiǔ', hv: 'Hát ... tửu', vi: 'uống rượu' },
  { p1: '寫', p2: '字', pinyin: 'xiě ... zì', hv: 'Tả ... tự', vi: 'viết chữ' },
  { p1: '看', p2: '書', pinyin: 'kàn ... shū', hv: 'Khán ... thư', vi: 'đọc sách' },
  { p1: '念', p2: '書', pinyin: 'niàn ... shū', hv: 'Niệm ... thư', vi: 'học bài, đọc sách' },
  { p1: '教', p2: '書', pinyin: 'jiāo ... shū', hv: 'Giáo ... thư', vi: 'dạy học' },
  { p1: '說', p2: '話', pinyin: 'shuō ... huà', hv: 'Thuyết ... thoại', vi: 'nói chuyện' },
  { p1: '聊', p2: '天', pinyin: 'liáo ... tiān', hv: 'Liêu ... thiên', vi: 'trò chuyện, tán gẫu' },
  { p1: '打', p2: '折', pinyin: 'dǎ ... zhé', hv: 'Đả ... chiết', vi: 'giảm giá' },
  { p1: '付', p2: '錢', pinyin: 'fù ... qián', hv: 'Phó ... tiền', vi: 'trả tiền' },
  { p1: '賺', p2: '錢', pinyin: 'zhuàn ... qián', hv: 'Trám ... tiền', vi: 'kiếm tiền' },
  { p1: '花', p2: '錢', pinyin: 'huā ... qián', hv: 'Hoa ... tiền', vi: 'tiêu tiền' },
  { p1: '存', p2: '錢', pinyin: 'cún ... qián', hv: 'Tồn ... tiền', vi: 'gửi tiết kiệm' },
  { p1: '領', p2: '錢', pinyin: 'lǐng ... qián', hv: 'Lĩnh ... tiền', vi: 'rút tiền' },
  { p1: '幫', p2: '忙', pinyin: 'bāng ... máng', hv: 'Bang ... mang', vi: 'giúp đỡ' },
  { p1: '道', p2: '歉', pinyin: 'dào ... qiàn', hv: 'Đạo ... khiểm', vi: 'xin lỗi' },
  { p1: '道', p2: '謝', pinyin: 'dào ... xiè', hv: 'Đạo ... tạ', vi: 'cảm ơn' },
  { p1: '握', p2: '手', pinyin: 'wò ... shǒu', hv: 'Ác ... thủ', vi: 'bắt tay' },
  { p1: '分', p2: '手', pinyin: 'fēn ... shǒu', hv: 'Phân ... thủ', vi: 'chia tay' },
  { p1: '理', p2: '髮', pinyin: 'lǐ ... fà', hv: 'Lý ... phát', vi: 'cắt tóc' },
  { p1: '上', p2: '課', pinyin: 'shàng ... kè', hv: 'Thượng ... khóa', vi: 'vào học, lên lớp' },
  { p1: '下', p2: '課', pinyin: 'xià ... kè', hv: 'Hạ ... khóa', vi: 'tan học' },
  { p1: '回', p2: '家', pinyin: 'huí ... jiā', hv: 'Hồi ... gia', vi: 'về nhà' },
  { p1: '搬', p2: '家', pinyin: 'bān ... jiā', hv: 'Ban ... gia', vi: 'chuyển nhà' },
  { p1: '出', p2: '差', pinyin: 'chū ... chāi', hv: 'Xuất ... sai', vi: 'đi công tác' },
  { p1: '出', p2: '國', pinyin: 'chū ... guó', hv: 'Xuất ... quốc', vi: 'ra nước ngoài' },
  { p1: '留', p2: '學', pinyin: 'liú ... xué', hv: 'Lưu ... học', vi: 'du học' },
  { p1: '畢', p2: '業', pinyin: 'bì ... yè', hv: 'Tất ... nghiệp', vi: 'tốt nghiệp' },
  { p1: '開', p2: '學', pinyin: 'kāi ... xué', hv: 'Khai ... học', vi: 'khai giảng' },
  { p1: '放', p2: '學', pinyin: 'fàng ... xué', hv: 'Phóng ... học', vi: 'tan trường' },
  { p1: '排', p2: '隊', pinyin: 'pái ... duì', hv: 'Bài ... đội', vi: 'xếp hàng' },
  { p1: '轉', p2: '彎', pinyin: 'zhuǎn ... wān', hv: 'Chuyển ... loan', vi: 'rẽ, quẹo' },
  { p1: '爬', p2: '山', pinyin: 'pá ... shān', hv: 'Bà ... sơn', vi: 'leo núi' },
  { p1: '游', p2: '泳', pinyin: 'yóu ... yǒng', hv: 'Du ... vịnh', vi: 'bơi lội' },
  { p1: '打', p2: '球', pinyin: 'dǎ ... qiú', hv: 'Đả ... cầu', vi: 'chơi bóng (bằng tay/vợt)' },
  { p1: '踢', p2: '球', pinyin: 'tī ... qiú', hv: 'Thích ... cầu', vi: 'đá bóng' },
  { p1: '減', p2: '肥', pinyin: 'jiǎn ... féi', hv: 'Giảm ... phì', vi: 'giảm cân' },
  { p1: '發', p2: '燒', pinyin: 'fā ... shāo', hv: 'Phát ... thiêu', vi: 'bị sốt' },
  { p1: '感', p2: '冒', pinyin: 'gǎn ... mào', hv: 'Cảm ... mạo', vi: 'bị cảm' },
  { p1: '看', p2: '病', pinyin: 'kàn ... bìng', hv: 'Khán ... bệnh', vi: 'khám bệnh' },
  { p1: '開', p2: '刀', pinyin: 'kāi ... dāo', hv: 'Khai ... đao', vi: 'phẫu thuật, mổ' },
  { p1: '住', p2: '院', pinyin: 'zhù ... yuàn', hv: 'Trụ ... viện', vi: 'nhập viện' },
  { p1: '出', p2: '院', pinyin: 'chū ... yuàn', hv: 'Xuất ... viện', vi: 'xuất viện' },
  { p1: '打', p2: '針', pinyin: 'dǎ ... zhēn', hv: 'Đả ... châm', vi: 'tiêm thuốc' },
  { p1: '刷', p2: '牙', pinyin: 'shuā ... yá', hv: 'Xoát ... nha', vi: 'đánh răng' },
  { p1: '洗', p2: '臉', pinyin: 'xǐ ... liǎn', hv: 'Tẩy ... liễm', vi: 'rửa mặt' },
  { p1: '化', p2: '妝', pinyin: 'huà ... zhuāng', hv: 'Hóa ... trang', vi: 'trang điểm' },
  { p1: '點', p2: '菜', pinyin: 'diǎn ... cài', hv: 'Điểm ... thái', vi: 'gọi món' },
  { p1: '煮', p2: '菜', pinyin: 'zhǔ ... cài', hv: 'Chử ... thái', vi: 'nấu ăn' },
  { p1: '種', p2: '菜', pinyin: 'zhòng ... cài', hv: 'Chủng ... thái', vi: 'trồng rau' },
  { p1: '結', p2: '帳', pinyin: 'jié ... zhàng', hv: 'Kết ... trướng', vi: 'tính tiền, thanh toán' },
  { p1: '買', p2: '單', pinyin: 'mǎi ... dān', hv: 'Mãi ... đơn', vi: 'thanh toán hóa đơn' },
  { p1: '退', p2: '貨', pinyin: 'tuì ... huò', hv: 'Thoái ... hóa', vi: 'trả lại hàng' },
  { p1: '寄', p2: '信', pinyin: 'jì ... xìn', hv: 'Ký ... tín', vi: 'gửi thư' },
  { p1: '寫', p2: '信', pinyin: 'xiě ... xìn', hv: 'Tả ... tín', vi: 'viết thư' },
  { p1: '上', p2: '網', pinyin: 'shàng ... wǎng', hv: 'Thượng ... võng', vi: 'lên mạng' },
  { p1: '開', p2: '會', pinyin: 'kāi ... huì', hv: 'Khai ... hội', vi: 'họp' },
  { p1: '簽', p2: '名', pinyin: 'qiān ... míng', hv: 'Thiêm ... danh', vi: 'ký tên' },
  { p1: '報', p2: '名', pinyin: 'bào ... míng', hv: 'Báo ... danh', vi: 'đăng ký' },
  { p1: '考', p2: '試', pinyin: 'kǎo ... shì', hv: 'Khảo ... thí', vi: 'thi cử, kiểm tra' },
  { p1: '交', p2: '卷', pinyin: 'jiāo ... juàn', hv: 'Giao ... quyển', vi: 'nộp bài' },
  { p1: '做', p2: '夢', pinyin: 'zuò ... mèng', hv: 'Tố ... mộng', vi: 'nằm mơ' },
  { p1: '熬', p2: '夜', pinyin: 'áo ... yè', hv: 'Ngao ... dạ', vi: 'thức khuya' },
  { p1: '起', p2: '床', pinyin: 'qǐ ... chuáng', hv: 'Khởi ... sàng', vi: 'thức dậy' },
  { p1: '吹', p2: '牛', pinyin: 'chuī ... niú', hv: 'Xuy ... ngưu', vi: 'nói khoác' },
  { p1: '吃', p2: '醋', pinyin: 'chī ... cù', hv: 'Ngật ... thố', vi: 'ghen tuông' },
  { p1: '丟', p2: '臉', pinyin: 'diū ... liǎn', hv: 'Đâu ... liễm', vi: 'mất mặt' },
  { p1: '放', p2: '心', pinyin: 'fàng ... xīn', hv: 'Phóng ... tâm', vi: 'yên tâm' },
  { p1: '擔', p2: '心', pinyin: 'dān ... xīn', hv: 'Đảm ... tâm', vi: 'lo lắng' },
  { p1: '傷', p2: '心', pinyin: 'shāng ... xīn', hv: 'Thương ... tâm', vi: 'đau lòng, buồn' },
  { p1: '偷', p2: '懶', pinyin: 'tōu ... lǎn', hv: 'Thâu ... lãn', vi: 'lười biếng, trốn việc' },
  { p1: '讓', p2: '步', pinyin: 'ràng ... bù', hv: 'Nhượng ... bộ', vi: 'nhượng bộ' },
  { p1: '講', p2: '價', pinyin: 'jiǎng ... jià', hv: 'Giảng ... giá', vi: 'mặc cả' },
  { p1: '刷', p2: '卡', pinyin: 'shuā ... kǎ', hv: 'Xoát ... tạp', vi: 'quẹt thẻ' },
  { p1: '送', p2: '禮', pinyin: 'sòng ... lǐ', hv: 'Tống ... lễ', vi: 'tặng quà' },
  { p1: '許', p2: '願', pinyin: 'xǔ ... yuàn', hv: 'Hứa ... nguyện', vi: 'ước nguyện' },
  { p1: '吃', p2: '虧', pinyin: 'chī ... kuī', hv: 'Ngật ... khuy', vi: 'chịu thiệt' },
  { p1: '吵', p2: '架', pinyin: 'chǎo ... jià', hv: 'Sảo ... giá', vi: 'cãi nhau' },
  { p1: '打', p2: '架', pinyin: 'dǎ ... jià', hv: 'Đả ... giá', vi: 'đánh nhau' },
  { p1: '請', p2: '客', pinyin: 'qǐng ... kè', hv: 'Thỉnh ... khách', vi: 'mời khách, đãi khách' },
  { p1: '問', p2: '路', pinyin: 'wèn ... lù', hv: 'Vấn ... lộ', vi: 'hỏi đường' },
  { p1: '迷', p2: '路', pinyin: 'mí ... lù', hv: 'Mê ... lộ', vi: 'lạc đường' },
  { p1: '下', p2: '雨', pinyin: 'xià ... yǔ', hv: 'Hạ ... vũ', vi: 'trời mưa' },
  { p1: '下', p2: '雪', pinyin: 'xià ... xuě', hv: 'Hạ ... tuyết', vi: 'tuyết rơi' },
  { p1: '刮', p2: '風', pinyin: 'guā ... fēng', hv: 'Quát ... phong', vi: 'thổi gió' },
  { p1: '受', p2: '傷', pinyin: 'shòu ... shāng', hv: 'Thụ ... thương', vi: 'bị thương' },
  { p1: '漲', p2: '價', pinyin: 'zhǎng ... jià', hv: 'Trướng ... giá', vi: 'tăng giá' },
  { p1: '降', p2: '價', pinyin: 'jiàng ... jià', hv: 'Giáng ... giá', vi: 'giảm giá' },
  { p1: '退', p2: '休', pinyin: 'tuì ... xiū', hv: 'Thoái ... hưu', vi: 'nghỉ hưu' },
  { p1: '辭', p2: '職', pinyin: 'cí ... zhí', hv: 'Từ ... chức', vi: 'từ chức, nghỉ việc' },
  { p1: '報', p2: '警', pinyin: 'bào ... jǐng', hv: 'Báo ... cảnh', vi: 'báo cảnh sát' },
  { p1: '罰', p2: '款', pinyin: 'fá ... kuǎn', hv: 'Phạt ... khoản', vi: 'phạt tiền' },
  { p1: '約', p2: '會', pinyin: 'yuē ... huì', hv: 'Ước ... hội', vi: 'hẹn hò' },
  { p1: '開', p2: '張', pinyin: 'kāi ... zhāng', hv: 'Khai ... trương', vi: 'khai trương' },
  { p1: '打', p2: '烊', pinyin: 'dǎ ... yáng', hv: 'Đả ... dương', vi: 'đóng cửa tiệm' },
];

// [Bản vá QA #3] Bổ sung các động từ ly hợp phổ biến bị thiếu
const EXTRA_SEPARABLE_VERBS = [
  { p1: '打', p2: '電話', pinyin: 'dǎ ... diàn huà', hv: 'Đả ... điện thoại', vi: 'gọi điện thoại' },
  { p1: '開', p2: '玩笑', pinyin: 'kāi ... wán xiào', hv: 'Khai ... ngoạn tiếu', vi: 'đùa, nói đùa' },
  { p1: '發', p2: '脾氣', pinyin: 'fā ... pí qì', hv: 'Phát ... tỳ khí', vi: 'nổi nóng, nổi cáu' },
];
const ALL_SEPARABLE_VERBS = [...BUILT_IN_SEPARABLE_VERBS, ...EXTRA_SEPARABLE_VERBS];

// Các cặp liên từ / cấu trúc liên kết (關聯詞) phổ biến
const BUILT_IN_CORRELATIVE_PAIRS = [
  { p1: '因為', p2: '所以', pinyin: 'yīn wèi ... suǒ yǐ', hv: 'Nhân vi ... sở dĩ', vi: 'bởi vì ... cho nên' },
  { p1: '由於', p2: '因此', pinyin: 'yóu yú ... yīn cǐ', hv: 'Do ư ... nhân thử', vi: 'do ... cho nên' },
  { p1: '雖然', p2: '但是', pinyin: 'suī rán ... dàn shì', hv: 'Tuy nhiên ... đán thị', vi: 'tuy ... nhưng' },
  { p1: '雖然', p2: '可是', pinyin: 'suī rán ... kě shì', hv: 'Tuy nhiên ... khả thị', vi: 'tuy ... nhưng' },
  { p1: '雖然', p2: '不過', pinyin: 'suī rán ... bù guò', hv: 'Tuy nhiên ... bất quá', vi: 'tuy ... nhưng' },
  { p1: '不但', p2: '而且', pinyin: 'bù dàn ... ér qiě', hv: 'Bất đán ... nhi thả', vi: 'không những ... mà còn' },
  { p1: '不僅', p2: '而且', pinyin: 'bù jǐn ... ér qiě', hv: 'Bất cẩn ... nhi thả', vi: 'không chỉ ... mà còn' },
  { p1: '除了', p2: '以外', pinyin: 'chú le ... yǐ wài', hv: 'Trừ liễu ... dĩ ngoại', vi: 'ngoài ... ra' },
  { p1: '一邊', p2: '一邊', pinyin: 'yì biān ... yì biān', hv: 'Nhất biên ... nhất biên', vi: 'vừa ... vừa' },
  { p1: '只要', p2: '就', pinyin: 'zhǐ yào ... jiù', hv: 'Chỉ yếu ... tựu', vi: 'chỉ cần ... thì' },
  { p1: '只有', p2: '才', pinyin: 'zhǐ yǒu ... cái', hv: 'Chỉ hữu ... tài', vi: 'chỉ có ... mới' },
  { p1: '無論', p2: '都', pinyin: 'wú lùn ... dōu', hv: 'Vô luận ... đô', vi: 'bất kể ... đều' },
  { p1: '不管', p2: '都', pinyin: 'bù guǎn ... dōu', hv: 'Bất quản ... đô', vi: 'bất kể ... đều' },
  { p1: '不管', p2: '還是', pinyin: 'bù guǎn ... hái shì', hv: 'Bất quản ... hoàn thị', vi: 'dù ... hay là' },
  { p1: '即使', p2: '也', pinyin: 'jí shǐ ... yě', hv: 'Tức sử ... dã', vi: 'cho dù ... cũng' },
  { p1: '就算', p2: '也', pinyin: 'jiù suàn ... yě', hv: 'Tựu toán ... dã', vi: 'cho dù ... cũng' },
  { p1: '如果', p2: '就', pinyin: 'rú guǒ ... jiù', hv: 'Như quả ... tựu', vi: 'nếu ... thì' },
  { p1: '要是', p2: '就', pinyin: 'yào shì ... jiù', hv: 'Yếu thị ... tựu', vi: 'nếu như ... thì' },
  { p1: '既然', p2: '就', pinyin: 'jì rán ... jiù', hv: 'Ký nhiên ... tựu', vi: 'đã ... thì' },
  { p1: '寧可', p2: '也不', pinyin: 'nìng kě ... yě bù', hv: 'Ninh khả ... dã bất', vi: 'thà ... còn hơn không' },
  { p1: '與其', p2: '不如', pinyin: 'yǔ qí ... bù rú', hv: 'Dữ kỳ ... bất như', vi: 'thà rằng ... chẳng bằng' },
  { p1: '不是', p2: '就是', pinyin: 'bú shì ... jiù shì', hv: 'Bất thị ... tựu thị', vi: 'không phải ... thì là' },
  { p1: '不是', p2: '而是', pinyin: 'bú shì ... ér shì', hv: 'Bất thị ... nhi thị', vi: 'không phải ... mà là' },
  { p1: '連', p2: '也', pinyin: 'lián ... yě', hv: 'Liên ... dã', vi: 'ngay cả ... cũng' },
  { p1: '連', p2: '都', pinyin: 'lián ... dōu', hv: 'Liên ... đô', vi: 'ngay cả ... đều' },
  { p1: '越', p2: '越', pinyin: 'yuè ... yuè', hv: 'Việt ... việt', vi: 'càng ... càng' },
  { p1: '又', p2: '又', pinyin: 'yòu ... yòu', hv: 'Hựu ... hựu', vi: 'vừa ... vừa' },
  { p1: '既', p2: '又', pinyin: 'jì ... yòu', hv: 'Ký ... hựu', vi: 'vừa ... vừa' },
  { p1: '一', p2: '就', pinyin: 'yī ... jiù', hv: 'Nhất ... tựu', vi: 'hễ ... là / vừa ... đã' },
];

// Danh sách từ ghép dễ bị nhận nhầm thành mảnh của từ ly hợp
const COMPOUND_GUARD_WORDS = new Set([
  '放棄', '放心', '放下', '開放', '解放', '播放', '擺放', '發放', '釋放', '安放',
  '存放', '放置', '放射', '放寬', '放鬆', '放慢', '放手', '放大', '放映', '度假',
  '假期', '假如', '假設', '假裝', '真假', '虛假', '寒假', '暑假', '請假', '班長',
  '班級', '航班', '早班', '晚班', '值班', '歌手', '歌詞', '歌曲', '歌聲', '面子',
  '面積', '對面', '外面', '裡面', '前面', '後面', '下面', '上面', '畫面', '書面',
  '見解', '意見', '看見', '聽見', '遇見', '天氣', '生氣', '空氣', '客氣', '力氣',
  '脾氣', '運氣', '語氣', '氣溫', '氣氛', '心情', '擔心', '開心', '小心', '關心',
  '傷心', '專心', '熱心', '信心', '中心', '核心', '決心', '用心', '細心', '粗心',
  '洗澡', '澡堂', '書本', '圖書', '秘書', '證書', '教科書', '作業', '學校', '學生',
  '學習', '數學', '科學', '大學', '中學', '小學', '同學', '獎學金', '文學', '語言',
  '說話', '電話', '會話', '普通話', '飯館', '飯店', '米飯', '早飯', '午飯', '晚飯',
  '汽車', '公車', '火車', '計程車', '腳踏車', '電車', '機車', '單車', '太陽能車',
  '時間', '時候', '開始', '開車', '打開', '離開', '盛開', '公開', '照片', '照顧',
  '按照', '護照', '執照', '價錢', '零錢', '金錢', '錢包', '名單', '名字', '有名',
  '著名', '簽名', '點名', '隊伍', '足球隊', '籃球隊', '路邊', '馬路', '道路', '鐵路',
  '線路', '思路', '雨衣', '雨傘', '大雨', '小雨', '雷雨', '雪山', '風俗', '風景',
  '感冒', '運動', '比賽', '機會', '社會', '會議', '開會', '聚會', '晚會', '見面',
  '公司', '家人', '國家', '專家', '大家', '作家', '畫家', '買賣', '菜市場', '蔬菜',
  '有機菜', '白酒', '啤酒', '紅酒', '酒精', '酒店', '字母', '文字', '漢字', '數字',
]);

// Tập âm tiết Hanyu Pinyin chuẩn (bỏ thanh điệu, ü -> v)
const PINYIN_SYLLABLE_SET = new Set([
  'a','ai','an','ang','ao','ba','bai','ban','bang','bao','bei','ben','beng','bi','bian',
  'biao','bie','bin','bing','bo','bu','ca','cai','can','cang','cao','ce','cen','ceng',
  'cha','chai','chan','chang','chao','che','chen','cheng','chi','chong','chou','chu',
  'chua','chuai','chuan','chuang','chui','chun','chuo','ci','cong','cou','cu','cuan',
  'cui','cun','cuo','da','dai','dan','dang','dao','de','dei','den','deng','di','dia',
  'dian','diao','die','ding','diu','dong','dou','du','duan','dui','dun','duo','e','ei',
  'en','eng','er','fa','fan','fang','fei','fen','feng','fiao','fo','fou','fu','ga','gai',
  'gan','gang','gao','ge','gei','gen','geng','gong','gou','gu','gua','guai','guan',
  'guang','gui','gun','guo','ha','hai','han','hang','hao','he','hei','hen','heng','hong',
  'hou','hu','hua','huai','huan','huang','hui','hun','huo','ji','jia','jian','jiang',
  'jiao','jie','jin','jing','jiong','jiu','ju','juan','jue','jun','ka','kai','kan',
  'kang','kao','ke','kei','ken','keng','kong','kou','ku','kua','kuai','kuan','kuang',
  'kui','kun','kuo','la','lai','lan','lang','lao','le','lei','leng','li','lia','lian',
  'liang','liao','lie','lin','ling','liu','lo','long','lou','lu','luan','lue','lun',
  'luo','lv','lve','ma','mai','man','mang','mao','me','mei','men','meng','mi','mian',
  'miao','mie','min','ming','miu','mo','mou','mu','na','nai','nan','nang','nao','ne',
  'nei','nen','neng','ni','nian','niang','niao','nie','nin','ning','niu','nong','nou',
  'nu','nuan','nue','nun','nuo','nv','nve','o','ou','pa','pai','pan','pang','pao','pei',
  'pen','peng','pi','pian','piao','pie','pin','ping','po','pou','pu','qi','qia','qian',
  'qiang','qiao','qie','qin','qing','qiong','qiu','qu','quan','que','qun','ran','rang',
  'rao','re','ren','reng','ri','rong','rou','ru','rua','ruan','rui','run','ruo','sa',
  'sai','san','sang','sao','se','sen','seng','sha','shai','shan','shang','shao','she',
  'shei','shen','sheng','shi','shou','shu','shua','shuai','shuan','shuang','shui',
  'shun','shuo','si','song','sou','su','suan','sui','sun','suo','ta','tai','tan','tang',
  'tao','te','tei','teng','ti','tian','tiao','tie','ting','tong','tou','tu','tuan',
  'tui','tun','tuo','wa','wai','wan','wang','wei','wen','weng','wo','wu','xi','xia',
  'xian','xiang','xiao','xie','xin','xing','xiong','xiu','xu','xuan','xue','xun','ya',
  'yan','yang','yao','ye','yi','yin','ying','yo','yong','you','yu','yuan','yue','yun',
  'za','zai','zan','zang','zao','ze','zei','zen','zeng','zha','zhai','zhan','zhang',
  'zhao','zhe','zhei','zhen','zheng','zhi','zhong','zhou','zhu','zhua','zhuai','zhuan',
  'zhuang','zhui','zhun','zhuo','zi','zong','zou','zu','zuan','zui','zun','zuo',
]);

// Ánh xạ nguyên âm có dấu thanh điệu
const TONE_VOWEL_MAP = {
  a: ['a', 'ā', 'á', 'ǎ', 'à'],
  e: ['e', 'ē', 'é', 'ě', 'è'],
  i: ['i', 'ī', 'í', 'ǐ', 'ì'],
  o: ['o', 'ō', 'ó', 'ǒ', 'ò'],
  u: ['u', 'ū', 'ú', 'ǔ', 'ù'],
  v: ['ü', 'ǖ', 'ǘ', 'ǚ', 'ǜ'],
};

const CIRCLED_ALPHA_MAP = {
  'ⓐ': 'Ⓐ', 'ⓑ': 'Ⓑ', 'ⓒ': 'Ⓒ', 'ⓓ': 'Ⓓ', 'ⓔ': 'Ⓔ', 'ⓕ': 'Ⓕ',
};

// [Bản vá QA #2] Tách regex KHÔNG có cờ /g cho .test() và hỗ trợ chữ Phồn thể hiếm CJK Ext B–H (/u)
const PUNCT_CHAR_CLASS =
  '[\\s\\u00a0\\u200b-\\u200f\\ufeff\\u3000.,!?，。！？；：:;、"\'‘’“”「」『』《》〈〉()（）\\[\\]【】{}—–\\-_~～…·•\\/／\\\\|｜*+=#@$%^&<>]';
const STRIP_PUNCT_RE = new RegExp(PUNCT_CHAR_CLASS, 'g');
const IS_PUNCT_CHAR_RE = new RegExp(`^${PUNCT_CHAR_CLASS}$`);

const HAN_CHAR_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u{20000}-\u{323af}]/u;
const HAN_SINGLE_RE = /^[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u{20000}-\u{323af}]$/u;
const HAN_GLOBAL_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u{20000}-\u{323af}]+/gu;
const NON_HAN_GLOBAL_RE = /[^\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u{20000}-\u{323af}]/gu;

// ============================================================================
// 2. HÀM TIỆN ÍCH CỐT LÕI, CHUẨN HÓA KHÓA & LỌC TỪ VỰNG
// ============================================================================

// [Bản vá QA #6] Kiểm tra plain object an toàn, tránh crash null / array / primitive
function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

// [Bản vá QA #2] Dùng cờ /u để nhận diện đúng cả chữ Phồn thể hiếm ngoài BMP (CJK Ext B–H)
function hasHanChar(str) {
  return HAN_CHAR_RE.test(String(str || ''));
}

function isHanChar(ch) {
  return HAN_SINGLE_RE.test(String(ch || ''));
}

function countHanChars(str) {
  let c = 0;
  for (const ch of Array.from(String(str || ''))) {
    if (isHanChar(ch)) c += 1;
  }
  return c;
}

// Chuyển chữ Giản thể (nếu model lỡ trả sót) về Phồn thể để so khớp chuẩn hóa
function toCanonicalTraditional(str) {
  let out = '';
  for (const ch of Array.from(String(str || ''))) {
    out += REVERSE_SIMPLIFIED_MAP[ch] || ch;
  }
  return out;
}

function compactKey(str) {
  return String(str || '')
    .normalize('NFC')
    .replace(STRIP_PUNCT_RE, '')
    .toLowerCase();
}

// Khóa chuẩn hóa chuyên dùng khi đối chiếu từ vựng (không phân biệt dấu câu, khoảng trắng hay giản/phồn)
function normalizeVocabKey(str) {
  return toCanonicalTraditional(
    String(str || '')
      .normalize('NFC')
      .replace(STRIP_PUNCT_RE, '')
  ).toLowerCase();
}

// Chỉ giữ lại các ký tự Hán (bao gồm CJK Ext B–H) để so khớp câu đối chiếu
function hanOnlyKey(str) {
  return toCanonicalTraditional(String(str || '').normalize('NFC')).replace(
    NON_HAN_GLOBAL_RE,
    ''
  );
}

// Bỏ nhãn câu hỏi / đáp án / tên người nói ở đầu dòng (vd: "5. ", "Ⓐ ", "A. ", "A: ", "(A) ", "[A] ", "女：", "Question:")
function stripLeadingLabel(str) {
  let out = String(str || '').trim();
  const labelRe =
    /^\s*(?:(?:\d{1,3}|[一二三四五六七八九十]{1,3})\s*[.、)\]:：]|[（(\[]\s*\d{1,3}\s*[）)\]]|[Ⓐ-ⓩ①-⑳⑴-⒇🅐-🅩](?:\s*[.、)\]:：–—-]\s*)?|[（(\[]\s*[A-Fa-f]\s*[）)\]]\s*(?:[:：–—-]\s*)?|[A-Fa-f]\s*(?:[.、)\]:：]|[-–—]\s+))\s*/u;
  for (let i = 0; i < 3; i += 1) {
    const next = out.replace(labelRe, '').trim();
    if (!next || next === out) break;
    out = next;
  }
  return out;
}

// Bỏ nhãn phương án bị lặp ở đầu nghĩa Tiếng Việt (kể cả dạng trần "A từng cái", "B cá nhân", "Ⓐ A. ...")
// Chỉ áp dụng riêng cho phương án trắc nghiệm để không ảnh hưởng câu văn thường.
function stripOptionTranslationLabel(viText, optionLabel = '') {
  let out = stripLeadingLabel(viText);
  if (!out) return '';

  const rawLabel = String(optionLabel || '').trim();
  const isLetterOption = !rawLabel || /[Ⓐ-ⓩ🅐-🅩A-Fa-f]/u.test(rawLabel);

  if (isLetterOption) {
    const bareLetterRe = /^[A-FＡ-Ｆ]\s+(?=\S)/;
    // Bảo vệ các từ tiếng Việt thực sự bắt đầu bằng "A " / "E " (vd: "A lô", "A di đà", "E ngại", "E rằng", "E dè", "E sợ")
    const viWordGuardRe =
      /^(?:A\s+(?:lô|lo|di\s*đà|men|ha|đam)|E\s+(?:ngại|rằng|thẹn|dè|sợ))(?=\s|$|[.,!?;:()\[\]"'“”‘’—–-])/i;

    for (let i = 0; i < 2; i += 1) {
      if (!bareLetterRe.test(out)) break;
      if (viWordGuardRe.test(out)) break;
      const next = out.replace(bareLetterRe, '').trim();
      if (!next || next === out) break;
      out = stripLeadingLabel(next);
    }
  }

  return out;
}

function stripSpeakerPrefix(str) {
  return stripLeadingLabel(str)
    .replace(/^\s*(?:[男女甲乙丙丁]|Question|Q|Answer|A|問|答|題目|對話)\s*[：:]\s*/i, '')
    .trim();
}

function extractUniqueHanChars(text) {
  const seen = new Set();
  const out = [];
  for (const ch of Array.from(String(text || ''))) {
    if (isHanChar(ch) && !seen.has(ch)) {
      seen.add(ch);
      out.push(ch);
    }
  }
  return out;
}

function detectSimplifiedChars(text) {
  const found = [];
  const seen = new Set();
  for (const ch of Array.from(String(text || ''))) {
    if (SIMPLIFIED_CHECK_MAP[ch] && !seen.has(ch)) {
      seen.add(ch);
      found.push({ simplified: ch, traditional: SIMPLIFIED_CHECK_MAP[ch] });
    }
  }
  return found;
}

function normalizePosToVi(pos) {
  const raw = String(pos || '').trim();
  if (!raw) return 'Từ vựng';
  const cleaned = raw.replace(/[()（）\[\]【】]/g, '').trim();
  if (POS_ZH_TO_VI_MAP[cleaned]) return POS_ZH_TO_VI_MAP[cleaned];

  const parts = cleaned
    .split(/\s*[\/、,，;；]\s*/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => POS_ZH_TO_VI_MAP[p] || p);
  const joined = parts.join(' / ');

  if (hasHanChar(joined)) {
    const stripped = joined
      .replace(HAN_GLOBAL_RE, '')
      .replace(/[\/,\s]+$/g, '')
      .replace(/^[\/,\s]+/g, '')
      .trim();
    return stripped || 'Từ vựng';
  }
  return joined || 'Từ vựng';
}

function extractLinkedParts(term) {
  const raw = String(term || '').trim();
  if (!raw) return [];
  if (!/(?:……|\.{2,}|…+|～|~|—{1,}|–|-|\s+\/\s+)/.test(raw)) {
    return [];
  }
  const parts = raw
    .split(LINKED_SPLIT_RE)
    .map((p) => p.trim())
    .filter((p) => p && hasHanChar(p));
  return parts.length >= 2 ? parts : [];
}

function isPlaceholderMeaning(meaning) {
  const m = String(meaning || '').trim();
  if (!m) return true;
  return /^(chưa có nghĩa|—|-|n\/a|\?)$/i.test(m) || /Chưa có nghĩa chi tiết/i.test(m);
}

function isMeaningfulVocabEntry(entry) {
  if (!isPlainObject(entry)) return false;
  const term = String(entry.term || entry.word || entry.t || '').trim();
  if (!term || !hasHanChar(term)) return false;
  const pos = String(entry.pos || entry.type || entry.l || '').trim();
  if (pos && SKIP_VOCAB_POS_RE.test(pos)) return false;
  if (/^[\s\dA-Za-zⒶ-Ⓕⓐ-ⓖ①-⑳.,!?;:()（）\[\]【】「」『』、，。！？；：—–\-…"']+$/.test(term)) {
    return false;
  }
  return true;
}

function isVocabNeedingViFix(entry) {
  if (!isPlainObject(entry)) return false;
  const hv = String(entry.han_viet || '').trim();
  const pos = String(entry.pos || entry.type || '').trim();
  return hasHanChar(hv) || hasHanChar(pos);
}

function isVocabEntryIncomplete(entry) {
  if (!isPlainObject(entry)) return true;
  if (isPlaceholderMeaning(entry.meaning)) return true;
  if (!String(entry.pinyin || '').trim()) return true;
  const hv = String(entry.han_viet || '').trim();
  if (!hv || hv === '—' || hasHanChar(hv)) return true;
  return false;
}

// Chuẩn hóa 1 entry từ vựng (tương thích cả Schema mới `word/type/example` lẫn dữ liệu cũ `t/l/m`)
function normalizeSingleVocabEntry(item) {
  if (!isPlainObject(item)) return null;
  const rawTerm = String(item.word ?? item.term ?? item.t ?? '').trim();
  const term = rawTerm
    .replace(/^[\s"'“”‘’「」『』《》〈〉()（）\[\]【】.,!?，。！？；：:;、]+/, '')
    .replace(/[\s"'“”‘’「」『』《》〈〉()（）\[\]【】.,!?，。！？；：:;、]+$/, '')
    .trim();

  const posRaw = String(item.type ?? item.pos ?? item.l ?? '').trim();
  const pinyin = String(item.pinyin ?? item.p ?? '').trim();
  const hanViet = String(item.han_viet ?? item.hanViet ?? item.h ?? '').trim();
  const meaning = String(item.meaning ?? item.m ?? item.mean ?? '').trim();
  const example = String(item.example ?? item.e ?? '').trim();
  const linkedRaw = item.linked_parts ?? item.parts ?? item.lp ?? null;
  const linkedGroup = String(item.linked_group ?? item.lg ?? '').trim();
  const baseForm = String(item.baseForm ?? '').trim();
  const sepNote = String(item.sepNote ?? '').trim();

  const candidate = {
    word: term,
    term,
    pinyin,
    han_viet: hanViet,
    type: normalizePosToVi(posRaw),
    pos: normalizePosToVi(posRaw),
    meaning,
    example,
    linked_parts: Array.isArray(linkedRaw)
      ? linkedRaw.map((p) => String(p ?? '').trim()).filter((p) => hasHanChar(p))
      : extractLinkedParts(term),
    linked_group: linkedGroup,
    isLinked: Boolean(item.isLinked || (Array.isArray(linkedRaw) && linkedRaw.length >= 2) || extractLinkedParts(term).length >= 2),
    baseForm,
    sepNote,
  };

  return isMeaningfulVocabEntry(candidate) ? candidate : null;
}

function normalizeVocabList(rawList) {
  if (!Array.isArray(rawList)) return [];
  const out = [];
  const indexByKey = new Map();

  for (const item of rawList) {
    const candidate = normalizeSingleVocabEntry(item);
    if (!candidate) continue;
    const key = `${normalizeVocabKey(candidate.term)}__${candidate.linked_parts.map(normalizeVocabKey).join('|')}`;
    const existingIdx = indexByKey.get(key);
    if (existingIdx === undefined) {
      indexByKey.set(key, out.length);
      out.push(candidate);
    } else {
      const prev = out[existingIdx];
      out[existingIdx] = {
        ...prev,
        pinyin: prev.pinyin || candidate.pinyin,
        han_viet: !hasHanChar(prev.han_viet) && prev.han_viet ? prev.han_viet : candidate.han_viet || prev.han_viet,
        pos: !hasHanChar(prev.pos) && prev.pos && prev.pos !== 'Từ vựng' ? prev.pos : candidate.pos || prev.pos,
        type: !hasHanChar(prev.type) && prev.type && prev.type !== 'Từ vựng' ? prev.type : candidate.type || prev.type,
        meaning: !isPlaceholderMeaning(prev.meaning) ? prev.meaning : candidate.meaning || prev.meaning,
        example: prev.example || candidate.example || '',
        linked_parts: prev.linked_parts?.length >= 2 ? prev.linked_parts : candidate.linked_parts || [],
        linked_group: prev.linked_group || candidate.linked_group || '',
        isLinked: Boolean(prev.isLinked || candidate.isLinked),
        baseForm: prev.baseForm || candidate.baseForm || '',
        sepNote: prev.sepNote || candidate.sepNote || '',
      };
    }
  }
  return out;
}

function mergeVocabLists(existing, additions) {
  const base = normalizeVocabList(existing);
  const extra = normalizeVocabList(additions);
  const map = new Map();
  for (const item of base) {
    map.set(normalizeVocabKey(item.term), item);
  }
  for (const item of extra) {
    const k = normalizeVocabKey(item.term);
    const prev = map.get(k);
    if (!prev) {
      map.set(k, item);
    } else {
      map.set(k, {
        ...prev,
        word: prev.word || item.word || item.term,
        term: prev.term || item.term,
        pinyin: prev.pinyin || item.pinyin,
        han_viet: !hasHanChar(prev.han_viet) && prev.han_viet ? prev.han_viet : item.han_viet || prev.han_viet,
        pos: !hasHanChar(prev.pos) && prev.pos && prev.pos !== 'Từ vựng' ? prev.pos : item.pos || prev.pos,
        type: !hasHanChar(prev.type) && prev.type && prev.type !== 'Từ vựng' ? prev.type : item.type || prev.type,
        meaning: !isPlaceholderMeaning(prev.meaning) ? prev.meaning : item.meaning || prev.meaning,
        example: prev.example || item.example || '',
        linked_parts: prev.linked_parts?.length >= 2 ? prev.linked_parts : item.linked_parts || [],
        linked_group: prev.linked_group || item.linked_group || '',
        isLinked: Boolean(prev.isLinked || item.isLinked),
        baseForm: prev.baseForm || item.baseForm || '',
        sepNote: prev.sepNote || item.sepNote || '',
      });
    }
  }
  return Array.from(map.values());
}

// Tìm kiếm từ vựng đa tầng có chuẩn hóa (khớp trực tiếp -> mảnh liên kết)
function lookupVocabEntry(queryTerm, vocabList) {
  const qKey = normalizeVocabKey(queryTerm);
  if (!qKey || !Array.isArray(vocabList) || vocabList.length === 0) return null;

  for (const v of vocabList) {
    if (!isPlainObject(v)) continue;
    if (normalizeVocabKey(v.term) === qKey) return v;
  }

  for (const v of vocabList) {
    if (!isPlainObject(v)) continue;
    if (Array.isArray(v.linked_parts) && v.linked_parts.length >= 2) {
      if (normalizeVocabKey(v.linked_parts.join('')) === qKey) return v;
    }
  }

  return null;
}

function findContainingCompoundVocab(singleChar, vocabList) {
  const ck = normalizeVocabKey(singleChar);
  if (!ck || Array.from(ck).length !== 1 || !Array.isArray(vocabList)) return null;
  return (
    vocabList.find((v) => {
      if (!isPlainObject(v)) return false;
      const vk = normalizeVocabKey(v.term);
      return Array.from(vk).length >= 2 && vk.includes(ck) && !isPlaceholderMeaning(v.meaning);
    }) || null
  );
}

function computeVocabCoverage(rawText, vocabList) {
  const allChars = extractUniqueHanChars(rawText);
  if (allChars.length === 0) return { covered: 0, total: 0, percent: 100, missing: [] };
  const coveredSet = new Set();
  for (const v of vocabList || []) {
    if (!isPlainObject(v)) continue;
    for (const ch of Array.from(toCanonicalTraditional(v.term || ''))) {
      if (isHanChar(ch)) coveredSet.add(ch);
    }
    if (Array.isArray(v.linked_parts)) {
      for (const p of v.linked_parts) {
        for (const ch of Array.from(toCanonicalTraditional(p || ''))) {
          if (isHanChar(ch)) coveredSet.add(ch);
        }
      }
    }
  }
  const missing = allChars.filter((ch) => !coveredSet.has(toCanonicalTraditional(ch)));
  const covered = allChars.length - missing.length;
  return {
    covered,
    total: allChars.length,
    percent: Math.round((covered / allChars.length) * 100),
    missing,
  };
}

// ============================================================================
// 3. PHÂN TÍCH BỐ CỤC, KIỂM TRA ĐỘ ĐẦY ĐỦ DỊCH & SO LE TIẾNG VIỆT
// ============================================================================

function normalizeCircledChars(text) {
  return String(text || '').replace(/[ⓐ-ⓕ]/g, (m) => CIRCLED_ALPHA_MAP[m] || m);
}

function formatQuizLines(input) {
  let text = normalizeCircledChars(String(input || '').replace(/\r\n/g, '\n'));
  if (!text.trim()) return '';

  text = text.replace(
    /([。？！；\sⒶ-Ⓕ])\s*((?:(?:\d{1,3})\s*[.、)\]]|\(\s*\d{1,3}\s*\))\s*)(?=[Ⓐ-Ⓕ(A-Za-z\u3400-\u9fff\u{20000}-\u{323af}])/gu,
    (m, prev, num) => {
      if (prev.trim() === '' && m.startsWith('\n')) return m;
      return `${prev.trimEnd()}\n\n${num.trim()} `;
    }
  );
  text = text.replace(/([^\n\s])\s*([Ⓐ-Ⓕ])\s*/g, '$1\n$2 ');
  text = text.replace(/(\d{1,3}\s*[.、)\]])\s*\n+([Ⓐ-Ⓕ])/g, '$1 $2');
  text = text.replace(/([^\n])\s+(\(\s*[A-Fa-f]\s*\))\s*/g, '$1\n$2 ');
  text = text.replace(/([^\nA-Za-z])\s+([A-F][.)、])\s+(?=[\u3400-\u9fff\u{20000}-\u{323af}])/gu, '$1\n$2 ');

  return text
    .split('\n')
    .map((l) => l.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function isQuizQuestionStart(line) {
  return /^\s*(?:\d{1,3}\s*[.、)\]]|\(\s*\d{1,3}\s*\))(?:\s|$|[Ⓐ-Ⓕ])/.test(line);
}

function isQuizOptionLine(line) {
  return /^\s*(?:[Ⓐ-Ⓕ]|\(\s*[A-Fa-f]\s*\)|[A-F]\s*[.)、]|①|②|③|④)\s*/.test(line);
}

function splitQuizQuestionLabel(line) {
  const m = String(line || '').match(
    /^\s*((?:\d{1,3}\s*[.、)\]]|\(\s*\d{1,3}\s*\)))\s*([\s\S]*)$/
  );
  if (!m) return { label: '', rest: String(line || '').trim() };
  return { label: m[1].trim(), rest: m[2].trim() };
}

function splitQuizOptionLabel(line) {
  const m = String(line || '').match(
    /^\s*([Ⓐ-Ⓕ]|\(\s*[A-Fa-f]\s*\)|[A-F]\s*[.)、]|①|②|③|④)\s*([\s\S]*)$/
  );
  if (!m) return { label: '', rest: String(line || '').trim() };
  return { label: m[1].trim(), rest: m[2].trim() };
}

// Chuyển văn bản thô thành các khối có cấu trúc
function parseStructuredBlocks(rawText) {
  const text = normalizeCircledChars(String(rawText || '').replace(/\r\n/g, '\n')).trim();
  if (!text) return [];

  const lines = text.split('\n');
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i += 1;
      continue;
    }

    // 1. Bảng markdown dùng dấu "|"
    if (line.includes('|') && line.split('|').filter((c) => c.trim()).length >= 2) {
      const tableRows = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (!cur || !cur.includes('|')) break;
        if (/^\|?[\s:-]+\|[\s|:-]+\|?$/.test(cur)) {
          i += 1;
          continue;
        }
        const cells = cur
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => c.trim());
        if (cells.length >= 2) tableRows.push(cells);
        i += 1;
      }
      if (tableRows.length > 0) {
        blocks.push({ type: 'table', rows: tableRows });
        continue;
      }
    }

    // 2. Nhóm câu hỏi trắc nghiệm
    if (isQuizQuestionStart(line)) {
      const questions = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (!cur) {
          let j = i + 1;
          while (j < lines.length && !lines[j].trim()) j += 1;
          if (j < lines.length && isQuizQuestionStart(lines[j].trim())) {
            i = j;
            continue;
          }
          break;
        }
        if (!isQuizQuestionStart(cur)) break;

        const { label, rest } = splitQuizQuestionLabel(cur);
        let stem = '';
        const options = [];
        if (rest) {
          if (isQuizOptionLine(rest)) {
            options.push(splitQuizOptionLabel(rest));
          } else {
            stem = rest;
          }
        }
        i += 1;
        while (i < lines.length) {
          const next = lines[i].trim();
          if (!next) {
            i += 1;
            break;
          }
          if (isQuizQuestionStart(next)) break;
          if (isQuizOptionLine(next)) {
            options.push(splitQuizOptionLabel(next));
          } else if (options.length > 0) {
            options[options.length - 1].rest += next;
          } else {
            stem = stem ? `${stem}\n${next}` : next;
          }
          i += 1;
        }
        questions.push({ label, stem, options });
      }
      if (questions.length > 0) {
        const hasOpts = questions.some((q) => q.options.length >= 2);
        blocks.push({
          type: 'quiz_group',
          columns: hasOpts && questions.length >= 2 ? 2 : 1,
          questions,
        });
        continue;
      }
    }

    // 3. Cặp nhãn - giá trị
    if (/^[\u3400-\u9fff\u{20000}-\u{323af}A-Za-z0-9\s]{1,8}[：:]\s*\S+/u.test(line) && !isQuizOptionLine(line)) {
      const items = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (!cur) break;
        const m = cur.match(/^([^：:]{1,12})[：:]\s*(.+)$/);
        if (!m || isQuizQuestionStart(cur) || isQuizOptionLine(cur)) break;
        items.push({ key: m[1].trim(), value: m[2].trim() });
        i += 1;
      }
      if (items.length >= 2) {
        blocks.push({ type: 'kv_list', items });
        continue;
      }
      if (items.length === 1) {
        blocks.push({ type: 'paragraph', text: line });
        i += 1;
        continue;
      }
    }

    // 4. Đoạn văn thường
    const paraLines = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (!cur) {
        i += 1;
        break;
      }
      if (paraLines.length > 0 && (isQuizQuestionStart(cur) || cur.includes('|'))) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', text: paraLines.join('\n') });
    }
  }

  return blocks;
}

// Tách câu Tiếng Trung giữ nguyên dấu câu cuối
function splitChineseSentences(text) {
  const s = String(text || '').trim();
  if (!s) return [];
  const matches = s.match(/[^。？！；\n]+[。？！；]*[」』”’）\)]*/g);
  if (!matches) return [s];
  return matches.map((m) => m.trim()).filter(Boolean);
}

// Tách câu Tiếng Việt tương ứng
function splitVietnameseSentences(text) {
  const s = String(text || '').trim();
  if (!s) return [];
  const matches = s.match(/[^.?!;\n]+[.?!;]*["'”’)\]]*/g);
  if (!matches) return [s];
  return matches.map((m) => m.trim()).filter(Boolean);
}

// Trích xuất toàn bộ danh sách câu/đoạn tiếng Trung cần có bản dịch tiếng Việt từ rawText
function extractExpectedUnitsForTranslation(rawText) {
  const clean = normalizeCircledChars(String(rawText || '').replace(/\r\n/g, '\n')).trim();
  if (!clean) return [];

  const units = [];
  const seen = new Set();

  for (const rawLine of clean.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.includes('|') && !/^\|?[\s:-]+\|[\s|:-]+\|?$/.test(line)) {
      const cells = line
        .replace(/^\||\|$/g, '')
        .split('|')
        .map((c) => c.trim())
        .filter((c) => hasHanChar(c));
      for (const cell of cells) {
        for (const sent of splitChineseSentences(cell)) {
          const hk = hanOnlyKey(sent);
          if (hk && !seen.has(hk)) {
            seen.add(hk);
            units.push(sent);
          }
        }
      }
      continue;
    }

    const strippedLine = stripLeadingLabel(line);
    if (!hasHanChar(strippedLine)) continue;

    const sents = splitChineseSentences(strippedLine);
    for (const sent of sents) {
      const cleanedSent = sent.trim();
      if (!hasHanChar(cleanedSent)) continue;
      const hk = hanOnlyKey(cleanedSent);
      if (hk && !seen.has(hk)) {
        seen.add(hk);
        units.push(cleanedSent);
      }
    }
  }

  return units;
}

// Kiểm tra 1 chuỗi tiếng Việt có thực sự là bản dịch hợp lệ (không rỗng, không copy nguyên chữ Hán)
function isValidVietnameseText(viText) {
  const s = String(viText || '').trim();
  if (!s) return false;
  const hanCount = countHanChars(s);
  const nonSpaceLen = Array.from(s.replace(/\s+/g, '')).length;
  if (nonSpaceLen === 0) return false;
  if (hanCount > 0 && hanCount / nonSpaceLen > 0.65) return false;
  return true;
}

// Tự kiểm tra độ đầy đủ bản dịch: so sánh số câu tiếng Trung trích xuất với số câu có nghĩa Việt
function checkTranslationCompleteness(rawText, translation, finishReason = '') {
  const truncated = finishReason === 'MAX_TOKENS' || finishReason === 'length';
  const expectedUnits = extractExpectedUnitsForTranslation(rawText);
  const segments = Array.isArray(translation?.aligned_segments)
    ? translation.aligned_segments.filter(isPlainObject)
    : [];

  if (expectedUnits.length === 0) {
    return {
      isComplete: !truncated,
      truncated,
      expectedCount: 0,
      matchedCount: 0,
      missingUnits: [],
      coverageRatio: truncated ? 0 : 1,
    };
  }

  const validSegKeys = [];
  for (const seg of segments) {
    const vi = String(seg.vietnamese ?? seg.v ?? '').trim();
    if (!isValidVietnameseText(vi)) continue;
    const zh = String(seg.traditional ?? seg.t ?? '').trim();
    const hk = hanOnlyKey(zh);
    const sk = hanOnlyKey(stripSpeakerPrefix(zh));
    if (hk) validSegKeys.push({ hk, sk, len: Array.from(hk).length });
  }

  const missingUnits = [];
  let matchedCount = 0;

  for (const unit of expectedUnits) {
    const uHk = hanOnlyKey(unit);
    const uSk = hanOnlyKey(stripSpeakerPrefix(unit));
    const uLen = Array.from(uSk || uHk).length;
    const uSkLen = Array.from(uSk).length;

    const matched = validSegKeys.some((item) => {
      if (item.hk === uHk || (uSk && item.sk === uSk)) return true;
      if (uLen >= 4 && item.hk.includes(uHk)) return true;
      if (uSkLen >= 4 && item.sk.includes(uSk)) return true;
      const itemSkLen = Array.from(item.sk).length;
      if (itemSkLen >= 4 && uSkLen >= 4 && uSk.includes(item.sk)) {
        return itemSkLen / uSkLen >= 0.85;
      }
      return false;
    });

    if (matched) matchedCount += 1;
    else missingUnits.push(unit);
  }

  const coverageRatio = matchedCount / expectedUnits.length;
  return {
    isComplete: !truncated && missingUnits.length === 0,
    truncated,
    expectedCount: expectedUnits.length,
    matchedCount,
    missingUnits,
    coverageRatio,
  };
}

// [Bản vá QA #5] Chặn ghi đè bản cũ khi bản mới tụt mạnh số chữ Hán (trừ khi vừa Crop ảnh: allowShorter = true)
function validateTranslationPayload(result, previousRawText = '', { allowShorter = false } = {}) {
  if (!isPlainObject(result)) {
    return { valid: false, reason: 'Dữ liệu trả về không đúng định dạng đối tượng.' };
  }
  const rawText = String(result.rawText || '').trim();
  const tr = result.translation;
  if (!rawText) {
    return { valid: false, reason: 'Văn bản trích xuất bị rỗng.' };
  }

  const prevHanCount = countHanChars(previousRawText);
  const nextHanCount = countHanChars(rawText);
  if (prevHanCount >= 5 && nextHanCount === 0) {
    return { valid: false, reason: 'Kết quả mới không chứa ký tự tiếng Trung nào.' };
  }
  if (!allowShorter && prevHanCount >= 40 && nextHanCount < Math.round(prevHanCount * 0.45)) {
    return {
      valid: false,
      reason: `Kết quả mới bị thiếu nghiêm trọng (${nextHanCount}/${prevHanCount} chữ Hán). Đã giữ nguyên bản cũ.`,
    };
  }
  if (!isPlainObject(tr) || !Array.isArray(tr.aligned_segments) || tr.aligned_segments.length === 0) {
    return { valid: false, reason: 'Thiếu hoàn toàn mảng câu dịch đối chiếu.' };
  }
  const validViCount = tr.aligned_segments.filter(
    (s) => isPlainObject(s) && isValidVietnameseText(s.vietnamese ?? s.v ?? '')
  ).length;
  if (validViCount === 0) {
    return { valid: false, reason: 'Không có câu nào chứa bản dịch tiếng Việt hợp lệ.' };
  }
  if (result.truncated && validViCount < 1) {
    return { valid: false, reason: 'JSON phản hồi bị cắt cụt do giới hạn token.' };
  }
  return { valid: true, reason: '' };
}

// Tạo chỉ mục tìm kiếm nhanh trên aligned_segments
function buildSegmentIndex(segments) {
  const segList = Array.isArray(segments) ? segments.filter(isPlainObject) : [];
  const byCompact = new Map();
  const byHan = new Map();
  const bySpeakerStrippedHan = new Map();

  for (const seg of segList) {
    const zh = String(seg.traditional ?? seg.t ?? '').trim();
    if (!zh) continue;
    const ck = compactKey(zh);
    const hk = hanOnlyKey(zh);
    const sk = hanOnlyKey(stripSpeakerPrefix(zh));
    if (ck && !byCompact.has(ck)) byCompact.set(ck, seg);
    if (hk && !byHan.has(hk)) byHan.set(hk, seg);
    if (sk && !bySpeakerStrippedHan.has(sk)) bySpeakerStrippedHan.set(sk, seg);
  }

  return { segList, byCompact, byHan, bySpeakerStrippedHan };
}

function findBestSegmentForSentence(sentence, idx) {
  const clean = String(sentence || '').trim();
  if (!clean) return null;
  const ck = compactKey(clean);
  const hk = hanOnlyKey(clean);
  const sk = hanOnlyKey(stripSpeakerPrefix(clean));

  if (ck && idx.byCompact.has(ck)) return idx.byCompact.get(ck);
  if (hk && idx.byHan.has(hk)) return idx.byHan.get(hk);
  if (sk && idx.bySpeakerStrippedHan.has(sk)) return idx.bySpeakerStrippedHan.get(sk);

  const skLen = Array.from(sk).length;
  if (skLen >= 4) {
    let best = null;
    let bestScore = 0;
    for (const seg of idx.segList) {
      const segSk = hanOnlyKey(stripSpeakerPrefix(seg.traditional ?? seg.t ?? ''));
      const segSkLen = Array.from(segSk).length;
      if (!segSk || segSkLen < 3) continue;
      if (segSk === sk) return seg;
      if (segSk.includes(sk)) {
        const ratio = skLen / segSkLen;
        if (ratio >= 0.7 && ratio > bestScore) {
          best = seg;
          bestScore = ratio;
        }
      } else if (sk.includes(segSk)) {
        const ratio = segSkLen / skLen;
        if (ratio >= 0.7 && ratio > bestScore) {
          best = seg;
          bestScore = ratio;
        }
      }
    }
    if (best) return best;
  }

  return null;
}

// Tìm các cặp (câu Tiếng Trung, Pinyin, dòng dịch Tiếng Việt) SO LE cho mọi đoạn / đề dẫn nhiều câu
function findParagraphSegmentMatches(paraText, segments) {
  const cleanPara = String(paraText || '').trim();
  if (!cleanPara) return [];

  const idx = buildSegmentIndex(segments);
  const lines = cleanPara
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const out = [];
  for (const line of lines) {
    const zhSents = splitChineseSentences(line);
    const wholeSeg = findBestSegmentForSentence(line, idx);

    if (zhSents.length > 1) {
      const perSentMatches = zhSents.map((zs) => findBestSegmentForSentence(zs, idx));
      const matchedCount = perSentMatches.filter((m) =>
        isValidVietnameseText(m?.vietnamese ?? m?.v ?? '')
      ).length;

      if (matchedCount === zhSents.length) {
        for (let i = 0; i < zhSents.length; i += 1) {
          const m = perSentMatches[i];
          out.push({
            zh: zhSents[i],
            pinyin: m?.pinyin ?? m?.p ?? '',
            vi: m?.vietnamese ?? m?.v ?? '',
          });
        }
        continue;
      }

      if (wholeSeg && isValidVietnameseText(wholeSeg.vietnamese ?? wholeSeg.v ?? '')) {
        const viSents = splitVietnameseSentences(wholeSeg.vietnamese ?? wholeSeg.v ?? '');
        if (viSents.length === zhSents.length) {
          for (let i = 0; i < zhSents.length; i += 1) {
            out.push({
              zh: zhSents[i],
              pinyin: '',
              vi: viSents[i] || '',
            });
          }
          continue;
        }
        const wSk = hanOnlyKey(stripSpeakerPrefix(wholeSeg.traditional ?? wholeSeg.t ?? ''));
        const lSk = hanOnlyKey(stripSpeakerPrefix(line));
        if (lSk && Array.from(wSk).length >= Array.from(lSk).length * 0.75) {
          for (let i = 0; i < zhSents.length - 1; i += 1) {
            const pm = perSentMatches[i];
            out.push({
              zh: zhSents[i],
              pinyin: pm?.pinyin ?? pm?.p ?? '',
              vi: '',
            });
          }
          out.push({
            zh: zhSents[zhSents.length - 1],
            pinyin: '',
            vi: wholeSeg.vietnamese ?? wholeSeg.v ?? '',
          });
          continue;
        }
      }

      if (matchedCount > 0) {
        for (let i = 0; i < zhSents.length; i += 1) {
          const pm = perSentMatches[i];
          out.push({
            zh: zhSents[i],
            pinyin: pm?.pinyin ?? pm?.p ?? '',
            vi: pm?.vietnamese ?? pm?.v ?? '',
            missingVi: !isValidVietnameseText(pm?.vietnamese ?? pm?.v ?? ''),
          });
        }
        continue;
      }

      for (let i = 0; i < zhSents.length; i += 1) {
        out.push({
          zh: zhSents[i],
          pinyin: '',
          vi: '',
          missingVi: true,
        });
      }
      continue;
    }

    const matched = wholeSeg || findBestSegmentForSentence(line, idx);
    const vi = matched?.vietnamese ?? matched?.v ?? '';
    out.push({
      zh: line,
      pinyin: matched?.pinyin ?? matched?.p ?? '',
      vi,
      missingVi: hasHanChar(line) && !isValidVietnameseText(vi),
    });
  }

  return out;
}

// Tìm nghĩa Việt cho 1 dòng ngắn duy nhất (truyền thêm optionLabel khi gọi cho phương án trắc nghiệm)
function findSingleLineTranslation(lineText, segments, optionLabel = null) {
  const clean = String(lineText || '').trim();
  if (!clean) return '';
  const idx = buildSegmentIndex(segments);
  const cleanLabel = (txt) =>
    optionLabel !== null
      ? stripOptionTranslationLabel(txt, optionLabel)
      : stripLeadingLabel(txt);

  const direct = findBestSegmentForSentence(clean, idx);
  if (direct) {
    return cleanLabel(direct.vietnamese ?? direct.v ?? '');
  }

  const sents = splitChineseSentences(clean);
  if (sents.length > 1) {
    const parts = sents
      .map((s) => findBestSegmentForSentence(s, idx))
      .map((m) => cleanLabel(m?.vietnamese ?? m?.v ?? ''))
      .filter(Boolean);
    if (parts.length > 0) return parts.join(' ');
  }

  return '';
}

function deriveRawFromSegments(segments) {
  if (!Array.isArray(segments) || segments.length === 0) return '';
  return formatQuizLines(
    segments
      .filter(isPlainObject)
      .map((s) => String(s.traditional || s.t || '').trim())
      .filter(Boolean)
      .join('\n')
  );
}

// [Bản vá QA #1] Chia nhỏ văn bản dài (tự hạ xuống mức dấu phẩy / độ dài cứng nếu 1 câu quá dài không dấu chấm)
function splitTextIntoTranslationChunks(rawText, maxCharsPerChunk = 420) {
  const clean = String(rawText || '').trim();
  if (!clean) return [];
  const safeMax = Math.max(80, maxCharsPerChunk);
  const paragraphs = clean.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const chunks = [];
  let buf = '';

  const pushByClauseOrLength = (sent) => {
    const clauses = sent.match(/[^，,、；;]+[，,、；;]*/g) || [sent];
    for (const cl of clauses) {
      if ((buf + cl).length > safeMax && buf.trim()) {
        chunks.push(buf.trim());
        buf = '';
      }
      if (cl.length > safeMax) {
        const chars = Array.from(cl);
        for (let idx = 0; idx < chars.length; idx += safeMax) {
          const piece = chars.slice(idx, idx + safeMax).join('');
          if ((buf + piece).length > safeMax && buf.trim()) {
            chunks.push(buf.trim());
            buf = '';
          }
          buf += piece;
        }
      } else {
        buf += cl;
      }
    }
  };

  const pushPieces = (text) => {
    const lines = text.split('\n');
    for (const ln of lines) {
      if ((buf + '\n' + ln).length > safeMax && buf.trim()) {
        chunks.push(buf.trim());
        buf = '';
      }
      if (ln.length > safeMax) {
        const sents = splitChineseSentences(ln);
        for (const s of sents) {
          if ((buf + s).length > safeMax && buf.trim()) {
            chunks.push(buf.trim());
            buf = '';
          }
          if (s.length > safeMax) {
            pushByClauseOrLength(s);
          } else {
            buf += (buf ? ' ' : '') + s;
          }
        }
      } else {
        buf += (buf ? '\n' : '') + ln;
      }
    }
  };

  for (const para of paragraphs) {
    if ((buf + '\n\n' + para).length > safeMax && buf.trim()) {
      chunks.push(buf.trim());
      buf = '';
    }
    if (para.length > safeMax) {
      pushPieces(para);
    } else {
      buf += (buf ? '\n\n' : '') + para;
    }
  }
  if (buf.trim()) chunks.push(buf.trim());
  return chunks;
}

// Gộp các segment bổ sung vào danh sách aligned_segments gốc, giữ thứ tự câu theo rawText
function mergeAlignedSegments(rawText, existingSegments, additionSegments) {
  const pool = [...(Array.isArray(existingSegments) ? existingSegments.filter(isPlainObject) : [])];
  const extras = Array.isArray(additionSegments) ? additionSegments.filter(isPlainObject) : [];

  for (const add of extras) {
    const zh = normalizeCircledChars(String(add.traditional ?? add.t ?? '').trim());
    const py = String(add.pinyin ?? add.p ?? '').trim();
    const vi = String(add.vietnamese ?? add.v ?? '').trim();
    if (!zh && !vi) continue;

    const addSk = hanOnlyKey(stripSpeakerPrefix(zh));
    const existIdx = pool.findIndex((seg) => {
      const sSk = hanOnlyKey(stripSpeakerPrefix(seg.traditional ?? seg.t ?? ''));
      return addSk && sSk && addSk === sSk;
    });

    if (existIdx !== -1) {
      const prev = pool[existIdx];
      pool[existIdx] = {
        traditional: prev.traditional || zh,
        pinyin: prev.pinyin || py,
        vietnamese: isValidVietnameseText(vi) ? vi : prev.vietnamese || vi,
      };
    } else {
      pool.push({ traditional: zh, pinyin: py, vietnamese: vi });
    }
  }

  const expected = extractExpectedUnitsForTranslation(rawText);
  if (expected.length === 0) return pool;

  const orderMap = new Map();
  expected.forEach((u, i) => {
    const sk = hanOnlyKey(stripSpeakerPrefix(u));
    if (sk && !orderMap.has(sk)) orderMap.set(sk, i);
  });

  return pool
    .map((seg, origIdx) => {
      const sk = hanOnlyKey(stripSpeakerPrefix(seg.traditional || ''));
      let pos = orderMap.has(sk) ? orderMap.get(sk) : 100000 + origIdx;
      if (pos >= 100000 && Array.from(sk).length >= 4) {
        const hit = expected.findIndex((u) => hanOnlyKey(stripSpeakerPrefix(u)).includes(sk));
        if (hit !== -1) pos = hit;
      }
      return { seg, pos };
    })
    .sort((a, b) => a.pos - b.pos)
    .map((x) => x.seg);
}

// ============================================================================
// 4. BỘ TÁCH ÂM TIẾT & GHÉP PINYIN NGỮ CẢNH
// ============================================================================

function convertToneNumberToMark(syllable) {
  const m = String(syllable || '').match(/^([a-zA-ZüÜvV:]+)([1-5])$/);
  if (!m) return syllable;
  let base = m[1].toLowerCase().replace(/u:/g, 'v').replace(/ü/g, 'v');
  const tone = parseInt(m[2], 10);
  if (tone === 5) return base.replace(/v/g, 'ü');

  let targetIdx = -1;
  if (base.includes('a')) targetIdx = base.indexOf('a');
  else if (base.includes('e')) targetIdx = base.indexOf('e');
  else if (base.includes('ou')) targetIdx = base.indexOf('o');
  else {
    for (let i = base.length - 1; i >= 0; i -= 1) {
      if ('iouv'.includes(base[i])) {
        targetIdx = i;
        break;
      }
    }
  }
  if (targetIdx === -1) return base.replace(/v/g, 'ü');
  const ch = base[targetIdx];
  const marked = TONE_VOWEL_MAP[ch]?.[tone] || ch;
  return (base.slice(0, targetIdx) + marked + base.slice(targetIdx + 1)).replace(/v/g, 'ü');
}

function stripToneToBase(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[āáǎà]/g, 'a')
    .replace(/[ēéěè]/g, 'e')
    .replace(/[īíǐì]/g, 'i')
    .replace(/[ōóǒò]/g, 'o')
    .replace(/[ūúǔù]/g, 'u')
    .replace(/[ǖǘǚǜü]/g, 'v')
    .replace(/u:/g, 'v')
    .replace(/[1-5]/g, '');
}

function splitConcatenatedPinyinToken(rawToken) {
  const token = String(rawToken || '')
    .trim()
    .replace(/^[.,!?;:'"“”‘’()（）\[\]【】「」『』、，。！？；：—–…·]+/, '')
    .replace(/[.,!?;:'"“”‘’()（）\[\]【】「」『』、，。！？；：—–…·]+$/, '');
  if (!token) return [];

  if (/['’\-]/.test(token)) {
    return token.split(/['’\-]+/).flatMap((part) => splitConcatenatedPinyinToken(part));
  }

  if (/[1-5]/.test(token) && /^[a-zA-ZüÜvV:1-5]+$/.test(token)) {
    const parts = token.match(/[a-zA-ZüÜvV:]+[1-5]?/g) || [];
    if (parts.length > 0) return parts.map(convertToneNumberToMark);
  }

  const base = stripToneToBase(token);
  if (!/^[a-zv]+$/.test(base)) return [];
  if (PINYIN_SYLLABLE_SET.has(base)) return [token.replace(/v/gi, 'ü')];

  const n = base.length;
  const dp = new Array(n + 1).fill(null);
  dp[0] = [];
  for (let i = 0; i < n; i += 1) {
    if (!dp[i]) continue;
    for (let len = Math.min(6, n - i); len >= 1; len -= 1) {
      const sub = base.slice(i, i + len);
      const isValid = PINYIN_SYLLABLE_SET.has(sub) || (sub === 'r' && i > 0);
      if (isValid) {
        const nextArr = [...dp[i], token.slice(i, i + len)];
        if (!dp[i + len] || nextArr.length < dp[i + len].length) {
          dp[i + len] = nextArr;
        }
      }
    }
  }

  if (dp[n] && dp[n].length > 0) {
    return dp[n].map((x) => x.replace(/v/gi, 'ü'));
  }
  return [];
}

function splitPinyinSyllables(pinyinStr) {
  const cleaned = String(pinyinStr || '')
    .replace(/([a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜü])\s*([.,!?;:，。！？；：、（）()])/g, '$1 $2')
    .trim();
  if (!cleaned) return [];
  const rawTokens = cleaned.split(/\s+/);
  const out = [];
  for (const tk of rawTokens) {
    out.push(...splitConcatenatedPinyinToken(tk));
  }
  return out;
}

function buildContextualPinyinData(rawText, translation) {
  const segments = Array.isArray(translation?.aligned_segments)
    ? translation.aligned_segments.filter(isPlainObject)
    : [];
  const vocabList = Array.isArray(translation?.vocabulary_breakdown)
    ? translation.vocabulary_breakdown.filter(isPlainObject)
    : [];
  const extraCharMap = isPlainObject(translation?.pinyin_char_map)
    ? translation.pinyin_char_map
    : {};

  const lineSyllablesMap = new Map();
  const charFreq = new Map();

  const recordCharPinyin = (ch, py) => {
    if (!isHanChar(ch) || !py) return;
    if (!charFreq.has(ch)) charFreq.set(ch, new Map());
    const m = charFreq.get(ch);
    m.set(py, (m.get(py) || 0) + 1);
  };

  for (const seg of segments) {
    const zh = String(seg.traditional || seg.t || '').trim();
    const py = String(seg.pinyin || seg.p || '').trim();
    if (!zh || !py) continue;
    const hanChars = Array.from(zh).filter(isHanChar);
    const syllables = splitPinyinSyllables(py);
    if (hanChars.length > 0 && syllables.length === hanChars.length) {
      const k = compactKey(zh);
      if (k) lineSyllablesMap.set(k, { hanChars, syllables });
      const stripped = stripLeadingLabel(zh);
      const strippedHan = Array.from(stripped).filter(isHanChar);
      const sk = compactKey(stripped);
      if (sk && strippedHan.length > 0) {
        lineSyllablesMap.set(sk, {
          hanChars: strippedHan,
          syllables: syllables.slice(syllables.length - strippedHan.length),
        });
      }
      for (let i = 0; i < hanChars.length; i += 1) {
        recordCharPinyin(hanChars[i], syllables[i]);
      }
    }
  }

  const vocabPinyinMap = new Map();
  for (const v of vocabList) {
    const term = String(v.term || v.word || '').trim();
    const py = String(v.pinyin || '').trim();
    if (!term || !py) continue;
    const parts = extractLinkedParts(term);
    if (parts.length >= 2) {
      const pyParts = py.split(LINKED_SPLIT_RE).map((s) => s.trim()).filter(Boolean);
      if (pyParts.length === parts.length) {
        for (let idx = 0; idx < parts.length; idx += 1) {
          const chars = Array.from(parts[idx]).filter(isHanChar);
          const syls = splitPinyinSyllables(pyParts[idx]);
          if (chars.length === syls.length && chars.length > 0) {
            vocabPinyinMap.set(normalizeVocabKey(parts[idx]), syls);
            chars.forEach((c, i) => recordCharPinyin(c, syls[i]));
          }
        }
      }
      continue;
    }
    const chars = Array.from(term).filter(isHanChar);
    const syls = splitPinyinSyllables(py);
    if (chars.length > 0 && chars.length === syls.length) {
      vocabPinyinMap.set(normalizeVocabKey(term), syls);
      chars.forEach((c, i) => recordCharPinyin(c, syls[i]));
    }
  }

  const fallbackCharMap = new Map();
  for (const [ch, counts] of charFreq.entries()) {
    let bestPy = '';
    let bestCount = -1;
    for (const [py, cnt] of counts.entries()) {
      if (cnt > bestCount) {
        bestCount = cnt;
        bestPy = py;
      }
    }
    if (bestPy) fallbackCharMap.set(ch, bestPy);
  }
  for (const [ch, py] of Object.entries(extraCharMap)) {
    if (isHanChar(ch) && typeof py === 'string' && py.trim()) {
      fallbackCharMap.set(ch, py.trim());
    }
  }

  const getPinyinForLine = (lineText, knownLinePinyin = '') => {
    const clean = String(lineText || '').trim();
    const hanChars = Array.from(clean).filter(isHanChar);
    if (hanChars.length === 0) return [];

    if (knownLinePinyin) {
      const syls = splitPinyinSyllables(knownLinePinyin);
      if (syls.length === hanChars.length) return syls;
    }

    const k = compactKey(clean);
    const sk = compactKey(stripLeadingLabel(clean));
    const exact = lineSyllablesMap.get(k) || (sk ? lineSyllablesMap.get(sk) : null);
    if (exact && exact.syllables.length === hanChars.length) {
      return exact.syllables;
    }

    const result = new Array(hanChars.length).fill('');
    let idx = 0;
    while (idx < hanChars.length) {
      let matched = false;
      for (let len = Math.min(6, hanChars.length - idx); len >= 2; len -= 1) {
        const sub = hanChars.slice(idx, idx + len).join('');
        const syls = vocabPinyinMap.get(normalizeVocabKey(sub));
        if (syls && syls.length === len) {
          for (let j = 0; j < len; j += 1) result[idx + j] = syls[j];
          idx += len;
          matched = true;
          break;
        }
      }
      if (!matched) {
        const ch = hanChars[idx];
        const single = vocabPinyinMap.get(normalizeVocabKey(ch))?.[0] || fallbackCharMap.get(ch) || '';
        result[idx] = single;
        idx += 1;
      }
    }
    return result;
  };

  const uniqueChars = extractUniqueHanChars(rawText);
  let coveredCount = 0;
  const missingChars = [];
  for (const ch of uniqueChars) {
    if (fallbackCharMap.get(ch) || vocabPinyinMap.get(normalizeVocabKey(ch))?.[0]) {
      coveredCount += 1;
    } else {
      missingChars.push(ch);
    }
  }

  return {
    getPinyinForLine,
    fallbackCharMap,
    coverage: {
      covered: coveredCount,
      total: uniqueChars.length,
      percent: uniqueChars.length === 0 ? 100 : Math.round((coveredCount / uniqueChars.length) * 100),
      missing: missingChars,
    },
  };
}

function buildSelectablePinyinLine(lineText, knownPinyin, getPinyinForLine) {
  const clean = String(lineText || '').trim();
  if (!clean) return '';
  const chars = Array.from(clean);
  const hanChars = chars.filter(isHanChar);
  if (hanChars.length === 0) return '';

  const direct = knownPinyin ? splitPinyinSyllables(knownPinyin) : [];
  const syls = direct.length === hanChars.length ? direct : getPinyinForLine(clean, knownPinyin);

  let hIdx = 0;
  let out = '';
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    if (isHanChar(ch)) {
      const py = syls[hIdx] || '';
      hIdx += 1;
      if (py) {
        if (out && !/[\s(（「『“‘]$/.test(out)) out += ' ';
        out += py;
      }
    } else if (/[，,、；;。．.？！?!：:」』”’）\)]/.test(ch)) {
      const puncMap = {
        '，': ', ',
        '、': ', ',
        '；': '; ',
        '。': '.',
        '．': '.',
        '？': '?',
        '！': '!',
        '：': ': ',
      };
      const mapped = puncMap[ch] !== undefined ? puncMap[ch] : ch;
      out = out.replace(/ +$/, '') + mapped;
    } else if (/[「『“‘（(]/.test(ch)) {
      if (out && !/\s$/.test(out)) out += ' ';
      out += ch;
    } else if (/[A-Za-z0-9]/.test(ch)) {
      if (out && /[^\sA-Za-z0-9(（「『“‘]/.test(out[out.length - 1])) out += ' ';
      out += ch;
    }
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}

// ============================================================================
// 5. XỬ LÝ ẢNH (ĐỌC TỆP, BẢO VỆ ĐỘ NÉT ẢNH DỌC, XOAY/LẬT TRƯỚC KHI CẮT)
// ============================================================================

function isImageFile(file) {
  if (!file) return false;
  if (file.type && file.type.startsWith('image/')) return true;
  return /\.(png|jpe?g|webp|gif|bmp|heic|heif)$/i.test(file.name || '');
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh này.'));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể nạp dữ liệu hình ảnh.'));
    img.src = src;
  });
}

function dataUrlToBase64Parts(dataUrl) {
  const m = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/);
  if (!m) throw new Error('Dữ liệu ảnh không hợp lệ (không tìm thấy Base64).');
  return { mimeType: m[1], base64: m[2] };
}

// [Bản vá QA #4] Giữ nét chữ Phồn thể mảnh ở ảnh chụp màn hình dài & tránh nén JPEG 2 lần
async function compressImageForApi(
  dataUrl,
  maxLongDim = 3072,
  maxPixels = 3200000,
  quality = 0.92
) {
  try {
    const { mimeType, base64 } = dataUrlToBase64Parts(dataUrl);
    if (mimeType === 'image/png' && base64.length < 2900000) {
      return { mimeType, base64 };
    }
    const img = await loadHtmlImage(dataUrl);
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return { mimeType, base64 };

    const scaleByEdge = Math.min(1, maxLongDim / Math.max(w, h));
    const scaleByArea = Math.min(1, Math.sqrt(maxPixels / (w * h)));
    const scale = Math.min(scaleByEdge, scaleByArea);
    const targetW = Math.max(1, Math.round(w * scale));
    const targetH = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const outMime = w <= 1200 && h <= 2400 ? 'image/png' : 'image/jpeg';
    const outUrl =
      outMime === 'image/png'
        ? canvas.toDataURL('image/png')
        : canvas.toDataURL('image/jpeg', quality);
    return dataUrlToBase64Parts(outUrl);
  } catch {
    return dataUrlToBase64Parts(dataUrl);
  }
}

// [Bản vá QA #4] Xoay/lật/chỉnh bộ lọc RA CANVAS TRUNG GIAN TRƯỚC rồi mới CROP đúng tọa độ màn hình
async function transformImageDataUrl(
  dataUrl,
  { rotate = 0, flipH = false, brightness = 100, contrast = 100, grayscale = false, crop = null } = {}
) {
  const img = await loadHtmlImage(dataUrl);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  const normRot = ((rotate % 360) + 360) % 360;
  const swap = normRot === 90 || normRot === 270;
  const rotW = swap ? srcH : srcW;
  const rotH = swap ? srcW : srcH;

  // Bước A: vẽ ảnh đã xoay + lật + chỉnh sáng/tương phản
  const midCanvas = document.createElement('canvas');
  midCanvas.width = rotW;
  midCanvas.height = rotH;
  const mctx = midCanvas.getContext('2d');
  mctx.fillStyle = '#ffffff';
  mctx.fillRect(0, 0, rotW, rotH);
  mctx.filter = `brightness(${brightness}%) contrast(${contrast}%)${
    grayscale ? ' grayscale(100%)' : ''
  }`;
  mctx.translate(rotW / 2, rotH / 2);
  mctx.rotate((normRot * Math.PI) / 180);
  if (flipH) mctx.scale(-1, 1);
  mctx.drawImage(img, -srcW / 2, -srcH / 2);

  // Bước B: cắt đúng tọa độ hiển thị trên ảnh đã xoay/lật
  const cx = crop ? clamp(crop.x, 0, 0.99) : 0;
  const cy = crop ? clamp(crop.y, 0, 0.99) : 0;
  const cw = crop ? clamp(crop.w, 0.01, 1 - cx) : 1;
  const ch = crop ? clamp(crop.h, 0.01, 1 - cy) : 1;

  const sx = Math.round(cx * rotW);
  const sy = Math.round(cy * rotH);
  const sw = Math.max(1, Math.round(cw * rotW));
  const sh = Math.max(1, Math.round(ch * rotH));

  const outCanvas = document.createElement('canvas');
  outCanvas.width = sw;
  outCanvas.height = sh;
  const octx = outCanvas.getContext('2d');
  octx.fillStyle = '#ffffff';
  octx.fillRect(0, 0, sw, sh);
  octx.drawImage(midCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

  // Giữ PNG không suy hao để OCR chữ Phồn thể mảnh nét
  return outCanvas.toDataURL('image/png');
}

// ============================================================================
// 6. INDEXEDDB — LƯU TRỮ LỊCH SỬ & THƯ MỤC ĐỢT
// ============================================================================

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Trình duyệt không hỗ trợ IndexedDB.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_BATCHES)) {
        db.createObjectStore(STORE_BATCHES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_FOLDERS)) {
        db.createObjectStore(STORE_FOLDERS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Không thể mở IndexedDB.'));
  });
}

async function idbGetAll(storeName) {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function idbPut(storeName, value) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}

async function idbDelete(storeName, key) {
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}

const loadAllBatches = () => idbGetAll(STORE_BATCHES);
const saveBatchToDb = (batch) => idbPut(STORE_BATCHES, batch);
const deleteBatchFromDb = (id) => idbDelete(STORE_BATCHES, id);
const loadAllFolders = () => idbGetAll(STORE_FOLDERS);
const saveFolderToDb = (folder) => idbPut(STORE_FOLDERS, folder);
const deleteFolderFromDb = (id) => idbDelete(STORE_FOLDERS, id);

// ============================================================================
// 7. XUẤT TỆP (.MD / .TXT)
// ============================================================================

function buildBatchMarkdown(batch) {
  const lines = [`# ${batch.title || 'Đợt dịch'}`, ''];
  (batch.images || []).forEach((img, idx) => {
    lines.push(`## Ảnh ${idx + 1}`);
    lines.push('');
    lines.push('### Văn bản Phồn thể gốc & Đối chiếu');
    lines.push('');
    const segs = Array.isArray(img.translation?.aligned_segments)
      ? img.translation.aligned_segments.filter(isPlainObject)
      : [];
    if (segs.length > 0) {
      segs.forEach((seg) => {
        lines.push(`**${seg.traditional || ''}**`);
        if (seg.pinyin) lines.push(`*${seg.pinyin}*`);
        if (seg.vietnamese) lines.push(`> ${seg.vietnamese}`);
        lines.push('');
      });
    } else if (img.rawText) {
      lines.push(img.rawText);
      lines.push('');
    } else {
      lines.push('*(Chưa có nội dung)*');
      lines.push('');
    }
    const vocab = normalizeVocabList(img.translation?.vocabulary_breakdown || []);
    if (vocab.length > 0) {
      lines.push('### Từ & cụm từ đã tra');
      lines.push('');
      lines.push('| Từ / Cụm từ | Pinyin | Hán-Việt | Từ loại | Nghĩa trong ngữ cảnh | Ví dụ |');
      lines.push('| --- | --- | --- | --- | --- | --- |');
      vocab.forEach((v) => {
        lines.push(
          `| ${v.word || v.term} | ${v.pinyin} | ${v.han_viet} | ${v.type || v.pos} | ${v.meaning} | ${v.example || ''} |`
        );
      });
      lines.push('');
    }
  });
  return lines.join('\n');
}

function buildBatchPlainText(batch) {
  return (batch.images || [])
    .map((img, idx) => `=== Ảnh ${idx + 1} ===\n${img.rawText || '(Chưa có văn bản)'}`)
    .join('\n\n');
}

function triggerDownloadFile(content, filename, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ============================================================================
// 8. STRUCTURED OUTPUTS (JSON SCHEMA) & TẦNG GỌI AI CHỐNG CẮT CỤT / ABORT
// ============================================================================

const geminiStrategyCache = new Map();
let globalApiCooldownUntil = 0;

function createUserAbortError() {
  const err = new Error('Yêu cầu đã bị hủy.');
  err.name = 'AbortError';
  err.isUserAbort = true;
  return err;
}

// [Bản vá QA #5] sleep có thể hủy ngay khi người dùng xóa ảnh
function sleep(ms, signal = null) {
  if (ms <= 0) return Promise.resolve();
  if (signal?.aborted) return Promise.reject(createUserAbortError());
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(createUserAbortError());
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });
  });
}

// [Bản vá QA #5] Gộp AbortSignal người dùng + timeout timer (không phụ thuộc AbortSignal.any)
function mergeAbortSignals(externalSignal, timeoutMs) {
  const controller = new AbortController();
  let timedOut = false;
  let externalAborted = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => {
    externalAborted = true;
    clearTimeout(timer);
    controller.abort();
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      externalAborted = true;
      clearTimeout(timer);
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    wasTimeout: () => timedOut,
    wasExternalAbort: () => externalAborted,
    cleanup: () => {
      clearTimeout(timer);
      if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
    },
  };
}

function makeCacheBustToken(attempt = 1) {
  return `r${attempt}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

// Schema chuẩn OpenAPI 3.0 cho Gemini Structured Outputs
const SEGMENT_ITEM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    traditional: {
      type: 'STRING',
      description: 'Nguyên văn 1 câu hoặc 1 phương án Tiếng Trung Phồn thể.',
    },
    pinyin: {
      type: 'STRING',
      description: 'Pinyin đầy đủ mọi chữ Hán, bắt buộc cách dấu cách giữa từng âm tiết.',
    },
    vietnamese: {
      type: 'STRING',
      description: 'Bản dịch Tiếng Việt ĐẦY ĐỦ 100% câu này, tuyệt đối không tóm tắt hay lược bỏ.',
    },
  },
  required: ['traditional', 'pinyin', 'vietnamese'],
};

const VOCAB_ITEM_SCHEMA = {
  type: 'OBJECT',
  properties: {
    word: {
      type: 'STRING',
      description: 'Từ/cụm từ Phồn thể. Nếu là từ ly hợp hoặc cặp liên từ ghi dạng A……B.',
    },
    pinyin: {
      type: 'STRING',
      description: 'Pinyin có dấu thanh điệu, cách dấu cách giữa từng âm tiết (từ ly hợp ghi "a ... b").',
    },
    han_viet: {
      type: 'STRING',
      description: 'Âm Hán-Việt 100% bằng chữ Tiếng Việt (không chứa chữ Hán).',
    },
    type: {
      type: 'STRING',
      description: 'Từ loại 100% Tiếng Việt (VD: Danh từ, Động từ, Động từ ly hợp, Tính từ, Phó từ...).',
    },
    meaning: {
      type: 'STRING',
      description: 'Nghĩa Tiếng Việt chính xác theo ngữ cảnh.',
    },
    linked_parts: {
      type: 'ARRAY',
      items: { type: 'STRING' },
      description: 'Mảng các mảnh rời nếu là từ ly hợp / cặp liên từ; nếu không phải để mảng rỗng [].',
    },
  },
  required: ['word', 'pinyin', 'han_viet', 'type', 'meaning', 'linked_parts'],
};

const LAYOUT_BLOCK_SCHEMA = {
  type: 'OBJECT',
  properties: {
    ty: {
      type: 'STRING',
      enum: ['heading', 'paragraph', 'columns', 'table', 'kv_list', 'quiz_group'],
    },
    cols: { type: 'INTEGER' },
    txt: { type: 'STRING' },
    items: { type: 'ARRAY', items: { type: 'STRING' } },
    rows: {
      type: 'ARRAY',
      items: { type: 'ARRAY', items: { type: 'STRING' } },
    },
    kv: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          k: { type: 'STRING' },
          v: { type: 'STRING' },
        },
        required: ['k', 'v'],
      },
    },
    qs: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          lb: { type: 'STRING' },
          stem: { type: 'STRING' },
          opts: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                lb: { type: 'STRING' },
                txt: { type: 'STRING' },
              },
              required: ['lb', 'txt'],
            },
          },
        },
        required: ['lb', 'stem', 'opts'],
      },
    },
  },
  required: ['ty'],
};

const COMBINED_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    raw: {
      type: 'STRING',
      description: 'Toàn bộ văn bản Phồn thể trích xuất từ ảnh, giữ nguyên bố cục xuống dòng.',
    },
    layout_blocks: {
      type: 'ARRAY',
      items: LAYOUT_BLOCK_SCHEMA,
    },
    aligned_segments: {
      type: 'ARRAY',
      items: SEGMENT_ITEM_SCHEMA,
      description: 'Mảng dịch đối chiếu ĐẦY ĐỦ 100% từng câu/phương án, tuyệt đối không sót bất kỳ câu nào.',
    },
    vocabulary_breakdown: {
      type: 'ARRAY',
      items: VOCAB_ITEM_SCHEMA,
      description: 'Danh sách đầy đủ tất cả từ và cụm từ có nghĩa từ dòng đầu đến dòng cuối.',
    },
  },
  required: ['raw', 'aligned_segments', 'vocabulary_breakdown'],
};

const TRANSLATE_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    aligned_segments: {
      type: 'ARRAY',
      items: SEGMENT_ITEM_SCHEMA,
    },
    vocabulary_breakdown: {
      type: 'ARRAY',
      items: VOCAB_ITEM_SCHEMA,
    },
  },
  required: ['aligned_segments', 'vocabulary_breakdown'],
};

const COMPLETION_SEGMENTS_SCHEMA = {
  type: 'OBJECT',
  properties: {
    aligned_segments: {
      type: 'ARRAY',
      items: SEGMENT_ITEM_SCHEMA,
    },
  },
  required: ['aligned_segments'],
};

const OCR_ONLY_SCHEMA = {
  type: 'OBJECT',
  properties: {
    raw: {
      type: 'STRING',
      description: 'Toàn bộ chữ Phồn thể trích xuất từ ảnh, giữ đúng xuống dòng và ký hiệu.',
    },
  },
  required: ['raw'],
};

const VOCAB_LIST_SCHEMA = {
  type: 'OBJECT',
  properties: {
    vocabulary_breakdown: {
      type: 'ARRAY',
      items: VOCAB_ITEM_SCHEMA,
    },
  },
  required: ['vocabulary_breakdown'],
};

const QUICK_WORD_SCHEMA = {
  type: 'OBJECT',
  properties: {
    entry: VOCAB_ITEM_SCHEMA,
  },
  required: ['entry'],
};

const PINYIN_MAP_SCHEMA = {
  type: 'OBJECT',
  properties: {
    entries: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          char: { type: 'STRING' },
          pinyin: { type: 'STRING' },
        },
        required: ['char', 'pinyin'],
      },
    },
  },
  required: ['entries'],
};

const FIX_VI_SCHEMA = {
  type: 'OBJECT',
  properties: {
    items: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          word: { type: 'STRING' },
          han_viet: { type: 'STRING' },
          type: { type: 'STRING' },
        },
        required: ['word', 'han_viet', 'type'],
      },
    },
  },
  required: ['items'],
};

function buildFriendlyApiError(status, message = '') {
  const msg = String(message || '').trim();
  if (status === 400) return `Yêu cầu không hợp lệ (400). ${msg || 'Vui lòng kiểm tra model hoặc ảnh.'}`;
  if (status === 401 || status === 403) {
    return 'API Key không hợp lệ hoặc không có quyền truy cập (401/403). Vui lòng kiểm tra trong Cài đặt AI.';
  }
  if (status === 404) {
    return `Không tìm thấy model AI (404). ${msg || 'Hãy chọn lại model trong Cài đặt AI.'}`;
  }
  if (status === 429) return 'Vượt giới hạn tốc độ / quota API (429). Vui lòng thử lại sau giây lát.';
  if (status === 503 || status === 500 || status === 502 || status === 504) {
    return `Máy chủ AI đang bận (${status}). Vui lòng thử lại sau giây lát.`;
  }
  return msg || `Lỗi kết nối AI (HTTP ${status || 'network'}).`;
}

// [Bản vá QA #6] State-machine chỉ sửa dấu phẩy thừa NGOÀI chuỗi và escape ký tự điều khiển TRONG chuỗi
function repairJsonString(input) {
  let out = '';
  let inString = false;
  let escaped = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        out += ch;
        escaped = true;
        continue;
      }
      if (ch === '"') {
        out += ch;
        inString = false;
        continue;
      }
      if (ch === '\n') out += '\\n';
      else if (ch === '\r') out += '\\r';
      else if (ch === '\t') out += '\\t';
      else if (ch.charCodeAt(0) < 0x20) out += ' ';
      else out += ch;
    } else {
      if (ch === '"') {
        inString = true;
        out += ch;
      } else if (ch === ',') {
        let j = i + 1;
        while (j < input.length && /\s/.test(input[j])) j += 1;
        if (input[j] === '}' || input[j] === ']') continue;
        out += ch;
      } else {
        out += ch;
      }
    }
  }
  return out;
}

// [Bản vá QA #6] Kiểm tra kết quả parse JSON luôn là plain object trước khi sử dụng
function safeParseAiJson(rawText, { finishReason = '' } = {}) {
  let s = String(rawText || '').trim();
  if (!s) throw new Error('AI trả về nội dung rỗng.');
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  const tryParse = (txt) => {
    const parsed = JSON.parse(txt);
    if (!isPlainObject(parsed)) {
      throw new Error('JSON phản hồi không phải object chuẩn.');
    }
    return parsed;
  };

  try {
    return tryParse(s);
  } catch (err) {
    const first = s.indexOf('{');
    const last = s.lastIndexOf('}');
    if (first !== -1 && last > first) {
      const sliced = s.slice(first, last + 1);
      try {
        return tryParse(sliced);
      } catch {
        // Thử sửa lỗi định dạng an toàn bằng state-machine
      }
      try {
        return tryParse(repairJsonString(sliced));
      } catch {
        // Rơi xuống báo lỗi chi tiết bên dưới
      }
    }
    if (finishReason === 'MAX_TOKENS' || finishReason === 'length') {
      const truncErr = new Error('Phản hồi JSON bị cắt cụt do chạm giới hạn token đầu ra (MAX_TOKENS).');
      truncErr.code = 'MAX_TOKENS';
      truncErr.finishReason = finishReason;
      truncErr.rawPartial = s;
      throw truncErr;
    }
    throw new Error(`Không thể phân tích JSON hợp lệ từ AI (${err?.message || 'parse error'}).`);
  }
}

function trySalvageRawFromPartialJson(partialStr) {
  const m = String(partialStr || '').match(/"raw"\s*:\s*"((?:[^"\\]|\\.)*)"/);
  if (!m) return '';
  try {
    return JSON.parse(`"${m[1]}"`);
  } catch {
    return '';
  }
}

function buildCombinedSystemPrompt(isSequential = false, forceRefresh = false) {
  return `Bạn là chuyên gia OCR & Dịch thuật Tiếng Trung Phồn thể (繁體中文 -> Tiếng Việt).
Nhiệm vụ bắt buộc: Đọc chính xác 100% văn bản trong ảnh, giữ nguyên bố cục, tạo Pinyin từng âm tiết, dịch Tiếng Việt ĐẦY ĐỦ 100% từng câu/đoạn/phương án, và phân tích ĐẦY ĐỦ từ/cụm từ từ đầu ảnh tới cuối ảnh.

=== QUY TẮC BẮT BUỘC #1: OCR & BỐ CỤC ===
1. CHỈ xuất chữ Phồn thể (繁體中文). Chú ý phân biệt: 已/己/巳, 未/末, 土/士, 問/間, 晴/睛, 候/侯, 買/賣, 種/重.
2. CẨN THẬN ký hiệu phương án tròn nền xám: TUYỆT ĐỐI không đọc nhầm Ⓓ thành Ⓔ!
3. Với đề trắc nghiệm nhiều cột (1.|2., 3.|4. hoặc 19.|20.|21.), đọc TRỌN từng câu hỏi và các phương án Ⓐ Ⓑ Ⓒ Ⓓ; mỗi phương án xuống dòng riêng (\\n), giữa các câu cách 1 dòng trống (\\n\\n).
4. Bảng biểu dùng cú pháp Markdown "| cột 1 | cột 2 |".
5. Nếu tạo mảng "layout_blocks", dùng các "ty": heading, paragraph, columns (cols, items[]), table (rows[][]), kv_list (kv:[{k,v}]), quiz_group (cols, qs:[{lb,stem,opts:[{lb,txt}]}]).${isSequential ? '\nLưu ý: Đây là trang liên tiếp của cùng tài liệu, hãy giữ thuật ngữ đồng nhất.' : ''}

=== QUY TẮC BẮT BUỘC #2: CHỐNG DỊCH THIẾU / CẮT CỤT ===
6. TRONG MẢNG "aligned_segments":
   - PHẢI dịch ĐẦY ĐỦ 100% MỌI CÂU, MỌI LƯỢT THOẠI (女：, 男：, Question：), MỌI TIÊU ĐỀ VÀ MỌI PHƯƠNG ÁN (Ⓐ–Ⓕ) đã trích xuất trong "raw".
   - TUYỆT ĐỐI KHÔNG TÓM TẮT, KHÔNG LƯỢC BỎ, KHÔNG CHỈ DỊCH CÂU ĐẦU RỒI DỪNG LẠI.
   - TÁCH RIÊNG TỪNG CÂU theo dấu kết thúc câu (。？！；) — nếu 1 đề dẫn có 4 câu thì "aligned_segments" PHẢI có đủ 4 phần tử tương ứng theo đúng thứ tự.
   - "pinyin": đủ mọi chữ Hán, BẮT BUỘC cách dấu cách giữa từng âm tiết (VD đúng: "Tái wān xià tiān").
   - "vietnamese": dịch tự nhiên, đầy đủ trọn vẹn nội dung của câu đó.

=== QUY TẮC BẮT BUỘC #3: TỪ VỰNG POPUP ĐẦY ĐỦ (KHÔNG ĐƯỢC BỎ SÓT) ===
7. TRONG MẢNG "vocabulary_breakdown":
   - PHẢI bao phủ TẤT CẢ từ/cụm từ có nghĩa xuất hiện từ dòng đầu tiên đến dòng cuối cùng của ảnh, KỂ CẢ TOÀN BỘ các từ trong phương án trắc nghiệm (VD: 19. Ⓐ 文具, Ⓑ 工具, Ⓒ 家具, Ⓓ 餐具... đều PHẢI có mặt đầy đủ).
   - Bỏ qua dấu câu, số thứ tự đánh câu (1., 2.) và nhãn đáp án (Ⓐ–Ⓕ, A–D).
   - "word": từ Phồn thể (từ ly hợp/cặp liên từ ghi dạng "放……假" kèm "linked_parts":["放","假"]; nếu không phải từ ly hợp thì "linked_parts":[]).
   - "pinyin": tách dấu cách từng âm tiết.
   - "han_viet": ÂM HÁN-VIỆT 100% CHỮ TIẾNG VIỆT (VD: "Hoàn bảo", "Đa ma"; TUYỆT ĐỐI không lặp chữ Hán).
   - "type": TỪ LOẠI 100% TIẾNG VIỆT (VD: Danh từ, Động từ, Động từ ly hợp, Tính từ, Phó từ, Lượng từ, Đại từ, Giới từ, Liên từ, Trợ từ, Cặp từ liên kết; TUYỆT ĐỐI không viết 副/動/名/形/量).
   - "meaning": nghĩa Tiếng Việt ngắn gọn chính xác theo ngữ cảnh.${forceRefresh ? '\n\nLƯU Ý QUÉT LẠI MỚI: Người dùng yêu cầu QUÉT VÀ DỊCH LẠI hoàn toàn từ ảnh gốc. Hãy đọc kỹ từng góc ảnh và dịch lại độc lập, không rút gọn.' : ''}`;
}

const SYSTEM_PROMPT_OCR_ONLY = `Bạn là chuyên gia OCR Tiếng Trung Phồn thể (繁體中文).
Đọc chính xác 100% chữ Phồn thể từ dòng đầu đến dòng cuối ảnh, giữ đúng bố cục xuống dòng, bảng biểu ("|"), mỗi câu hỏi và đáp án (Ⓐ Ⓑ Ⓒ Ⓓ) tách dòng riêng, chú ý KHÔNG nhầm Ⓓ thành Ⓔ, phân biệt 已/己/巳, 未/末, 土/士, 問/間, 買/賣, 種/重.`;

const SYSTEM_PROMPT_TRANSLATE = `Bạn là chuyên gia dịch thuật Tiếng Trung Phồn thể -> Tiếng Việt.
YÊU CẦU NGHIÊM NGẶT:
1. Dịch ĐẦY ĐỦ 100% từng câu/lượt thoại/tiêu đề/phương án (Ⓐ–Ⓕ) trong văn bản đầu vào vào mảng "aligned_segments". TUYỆT ĐỐI không tóm tắt, không lược bỏ bất kỳ câu nào.
2. Tách riêng từng câu theo 。？！；. Trường "pinyin" phải đủ mọi chữ Hán và cách dấu cách giữa từng âm tiết.
3. Liệt kê ĐẦY ĐỦ tất cả từ/cụm từ có nghĩa từ đầu đến cuối vào "vocabulary_breakdown" với đầy đủ: word, pinyin, han_viet (100% tiếng Việt), type (100% tiếng Việt), meaning, linked_parts.`;

const SYSTEM_PROMPT_COMPLETE_MISSING = `Bạn là chuyên gia dịch thuật Tiếng Trung Phồn thể -> Tiếng Việt.
Dưới đây là các câu/đoạn tiếng Trung bị THIẾU bản dịch ở lượt trước.
Hãy dịch ĐẦY ĐỦ 100% TẤT CẢ các câu trong danh sách cần dịch bù, giữ nguyên "traditional" giống chính xác từng câu được yêu cầu, cung cấp "pinyin" đủ âm tiết cách dấu cách và "vietnamese" tự nhiên, đầy đủ, tuyệt đối không tóm tắt.`;

const SYSTEM_PROMPT_MISSING_VOCAB = `Phân tích đầy đủ các chữ/từ Phồn thể CÒN THIẾU trong bảng từ vựng của văn bản.
Bỏ qua dấu câu, số thứ tự và ký hiệu đáp án. Mọi mục PHẢI có đủ: word, pinyin, han_viet (100% tiếng Việt), type (100% tiếng Việt), meaning, linked_parts.`;

const SYSTEM_PROMPT_QUICK_WORD = `Bạn là từ điển Tiếng Trung Phồn thể - Việt chuyên sâu.
Hãy phân tích CHÍNH XÁC 1 từ/cụm từ tiếng Trung Phồn thể được hỏi trong ngữ cảnh câu đi kèm.
BẮT BUỘC điền đầy đủ mọi trường:
- word: giữ đúng từ/cụm từ Phồn thể (nếu là từ ly hợp ghi A……B)
- pinyin: chuẩn thanh điệu, cách dấu cách từng âm tiết
- han_viet: âm Hán-Việt 100% bằng chữ Tiếng Việt (không chứa chữ Hán)
- type: từ loại 100% Tiếng Việt
- meaning: giải nghĩa rõ ràng, chuẩn ngữ cảnh (kể cả nghĩa gốc nếu có)
- linked_parts: mảng các mảnh tách nếu là từ ly hợp/cặp liên từ, ngược lại để []`;

const SYSTEM_PROMPT_MISSING_PINYIN = `Cung cấp Pinyin chuẩn có dấu thanh điệu (đúng ngữ cảnh văn bản) cho các chữ Phồn thể đang thiếu Pinyin.
Trả về mảng "entries" gồm { "char": "字", "pinyin": "zì" }.`;

const SYSTEM_PROMPT_FIX_VOCAB_VI = `Chuẩn hóa trường Hán-Việt ("han_viet") và Từ loại ("type") sang 100% TIẾNG VIỆT (TUYỆT ĐỐI không sót chữ Hán, không dùng viết tắt 副/動/名/形/量). Giữ nguyên "word".`;

function normalizeAiLayoutBlocks(rawBlocks) {
  if (!Array.isArray(rawBlocks)) return [];
  const out = [];
  for (const b of rawBlocks) {
    if (!isPlainObject(b)) continue;
    const ty = String(b.ty || b.type || '').trim();
    if (ty === 'heading' && (b.txt || b.text)) {
      out.push({ type: 'heading', text: String(b.txt || b.text).trim() });
    } else if (ty === 'paragraph' && (b.txt || b.text)) {
      out.push({ type: 'paragraph', text: String(b.txt || b.text).trim() });
    } else if (ty === 'columns' && Array.isArray(b.items) && b.items.length >= 2) {
      out.push({
        type: 'columns',
        columns: clamp(parseInt(b.cols || b.columns || b.items.length, 10) || 2, 2, 4),
        items: b.items.map((x) => String(x ?? '').trim()).filter(Boolean),
      });
    } else if (ty === 'table' && Array.isArray(b.rows) && b.rows.length > 0) {
      out.push({
        type: 'table',
        rows: b.rows
          .filter(Array.isArray)
          .map((r) => r.map((c) => String(c ?? '').trim())),
      });
    } else if (ty === 'kv_list') {
      const src = Array.isArray(b.kv) ? b.kv : Array.isArray(b.items) ? b.items : [];
      const items = src
        .filter(isPlainObject)
        .map((it) => ({
          key: String(it.k || it.key || '').trim(),
          value: String(it.v || it.value || '').trim(),
        }))
        .filter((it) => it.key || it.value);
      if (items.length > 0) out.push({ type: 'kv_list', items });
    } else if (ty === 'quiz_group' && Array.isArray(b.qs || b.questions)) {
      const qs = (b.qs || b.questions)
        .filter(isPlainObject)
        .map((q) => ({
          label: String(q.lb || q.label || '').trim(),
          stem: String(q.stem || '').trim(),
          options: Array.isArray(q.opts || q.options)
            ? (q.opts || q.options)
                .filter(isPlainObject)
                .map((o) => ({
                  label: normalizeCircledChars(String(o.lb || o.label || '').trim()),
                  rest: String(o.txt || o.text || o.rest || '').trim(),
                }))
            : [],
        }));
      if (qs.length > 0) {
        out.push({
          type: 'quiz_group',
          columns: clamp(parseInt(b.cols || b.columns || 2, 10) || 2, 1, 3),
          questions: qs,
        });
      }
    }
  }
  return out;
}

// [Bản vá QA #6] Lọc phần tử null / không phải object ở mọi mảng dữ liệu từ AI
function normalizeTranslationPayload(parsed, finishReason = '') {
  const safeParsed = isPlainObject(parsed) ? parsed : {};
  const segRaw = safeParsed.aligned_segments || safeParsed.s || [];
  const aligned_segments = Array.isArray(segRaw)
    ? segRaw
        .filter(isPlainObject)
        .map((seg) => ({
          traditional: normalizeCircledChars(String(seg.traditional ?? seg.t ?? '').trim()),
          pinyin: String(seg.pinyin ?? seg.p ?? '').trim(),
          vietnamese: String(seg.vietnamese ?? seg.v ?? '').trim(),
        }))
        .filter((seg) => seg.traditional || seg.vietnamese)
    : [];

  const vocabRaw = safeParsed.vocabulary_breakdown || safeParsed.w || [];
  const vocabulary_breakdown = normalizeVocabList(vocabRaw);
  const layout_blocks = normalizeAiLayoutBlocks(safeParsed.layout_blocks || safeParsed.lb || []);

  let rawText = String(safeParsed.raw || safeParsed.rawText || '').trim();
  if (rawText) {
    rawText = formatQuizLines(rawText);
  } else if (aligned_segments.length > 0) {
    rawText = deriveRawFromSegments(aligned_segments);
  }

  return {
    rawText,
    finishReason,
    truncated: finishReason === 'MAX_TOKENS' || finishReason === 'length',
    vocabTruncated: false,
    translation: {
      aligned_segments,
      vocabulary_breakdown,
      layout_blocks,
      pinyin_char_map: {},
    },
  };
}

// Xác định thinkingConfig hợp lệ cho từng dòng model (TUYỆT ĐỐI không gửi thinkingBudget: 0 cho 2.5-pro!)
function buildThinkingConfig(activeModel, { preferFast = false, retryBoost = false } = {}) {
  const id = String(activeModel || '').toLowerCase();
  if (id.includes('2.5-pro')) {
    return null;
  }
  if (id.includes('2.5-flash')) {
    if (preferFast && !retryBoost) return { thinkingBudget: 0 };
    return null;
  }
  if (id.includes('3.5-flash-lite')) {
    return { thinkingLevel: retryBoost ? 'medium' : preferFast ? 'minimal' : 'low' };
  }
  if (id.includes('gemini-3')) {
    return { thinkingLevel: retryBoost ? 'low' : 'minimal' };
  }
  return null;
}

// Gọi Gemini REST API có Structured Outputs, AbortSignal thật & kiểm tra MAX_TOKENS
async function callGeminiJson({
  apiKey,
  model,
  systemPrompt,
  userText,
  imagePart = null,
  responseSchema = null,
  maxOutputTokens = GEMINI_MAX_OUTPUT_TOKENS,
  temperature = 0.25,
  preferFast = false,
  retryBoost = false,
  bypassStrategyCache = false,
  onStatus = null,
  allowFallback = true,
  signal = null,
}) {
  if (signal?.aborted) throw createUserAbortError();
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) throw new Error('Chưa nhập API Key. Vui lòng mở "Cài đặt AI" để dán khóa Gemini.');

  const primaryModel = String(model || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;
  const modelChain = allowFallback
    ? [primaryModel, ...GEMINI_FALLBACK_MODELS.filter((m) => m !== primaryModel)]
    : [primaryModel];

  const userParts = [{ text: userText }];
  if (imagePart) {
    userParts.push({
      inline_data: {
        mime_type: imagePart.mimeType,
        data: imagePart.base64,
      },
    });
  }

  let lastErr = null;

  for (let mIdx = 0; mIdx < modelChain.length; mIdx += 1) {
    if (signal?.aborted) throw createUserAbortError();
    const activeModel = modelChain[mIdx];
    if (bypassStrategyCache) {
      geminiStrategyCache.delete(activeModel);
    }

    const strategies = [
      ...(responseSchema
        ? [
            { id: 'schema_think', useSchema: true, useJsonMime: true, useThinking: true },
            { id: 'schema_default', useSchema: true, useJsonMime: true, useThinking: false },
          ]
        : []),
      { id: 'json_think', useSchema: false, useJsonMime: true, useThinking: true },
      { id: 'json_default', useSchema: false, useJsonMime: true, useThinking: false },
      { id: 'plain', useSchema: false, useJsonMime: false, useThinking: false },
    ];

    const cachedId = bypassStrategyCache ? null : geminiStrategyCache.get(activeModel);
    const orderedStrategies = cachedId
      ? [
          strategies.find((st) => st.id === cachedId),
          ...strategies.filter((st) => st.id !== cachedId),
        ].filter(Boolean)
      : strategies;

    const maxRetriesPerModel = mIdx === 0 ? 3 : 2;
    let shouldSwitchModel = false;

    for (let attempt = 0; attempt < maxRetriesPerModel; attempt += 1) {
      if (signal?.aborted) throw createUserAbortError();

      const waitCooldown = globalApiCooldownUntil - Date.now();
      if (waitCooldown > 0) {
        onStatus?.(`Đang chờ máy chủ rảnh (${Math.ceil(waitCooldown / 1000)}s)...`);
        await sleep(waitCooldown, signal);
      }

      if (mIdx > 0 && attempt === 0) {
        onStatus?.(`Chuyển model dự phòng: ${activeModel}...`);
      } else if (attempt > 0) {
        const delay = Math.min(8000, 1100 * Math.pow(1.9, attempt) + Math.random() * 600);
        onStatus?.(`Máy chủ đang bận, tự thử lại lần ${attempt + 1}...`);
        await sleep(delay, signal);
      }

      let tokenLadderIdx = Math.max(
        0,
        TOKEN_DOWNGRADE_LADDER.findIndex((v) => v <= maxOutputTokens)
      );
      let activeMaxTokens = maxOutputTokens;

      for (let sIdx = 0; sIdx < orderedStrategies.length; sIdx += 1) {
        if (signal?.aborted) throw createUserAbortError();
        const st = orderedStrategies[sIdx];
        const generationConfig = {
          maxOutputTokens: activeMaxTokens,
        };

        // Lưu ý (QA #5): Model mặc định gemini-3.5-flash-lite bỏ qua tham số temperature tùy chỉnh;
        // do đó cơ chế làm mới khi bấm "Quét & Dịch lại" dựa vào refreshTag + thinkingLevel: 'medium' + cache: 'no-store'.
        if (typeof temperature === 'number' && !activeModel.includes('3.5-flash-lite')) {
          generationConfig.temperature = clamp(temperature, 0, 1);
        }

        if (st.useJsonMime) {
          generationConfig.responseMimeType = 'application/json';
        }
        if (st.useSchema && responseSchema) {
          generationConfig.responseSchema = responseSchema;
        }
        if (st.useThinking) {
          const tc = buildThinkingConfig(activeModel, { preferFast, retryBoost });
          if (tc) generationConfig.thinkingConfig = tc;
        }

        const merged = mergeAbortSignals(signal, REQUEST_TIMEOUT_MS);

        try {
          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            activeModel
          )}:generateContent?key=${encodeURIComponent(cleanKey)}`;

          const res = await fetch(endpoint, {
            method: 'POST',
            cache: 'no-store',
            headers: {
              'Content-Type': 'application/json',
            },
            signal: merged.signal,
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: userParts }],
              generationConfig,
            }),
          });
          merged.cleanup();

          const dataRaw = await res.json().catch(() => ({}));
          const data = isPlainObject(dataRaw) ? dataRaw : {};

          if (!res.ok) {
            const errMsg = isPlainObject(data.error) ? data.error.message || '' : '';
            if (
              res.status === 400 &&
              /max[_ ]?output[_ ]?tokens|output token/i.test(errMsg) &&
              tokenLadderIdx < TOKEN_DOWNGRADE_LADDER.length - 1
            ) {
              tokenLadderIdx += 1;
              activeMaxTokens = TOKEN_DOWNGRADE_LADDER[tokenLadderIdx];
              sIdx -= 1;
              continue;
            }
            if (res.status === 400 && sIdx < orderedStrategies.length - 1) {
              continue;
            }
            if (res.status === 401 || res.status === 403) {
              throw Object.assign(new Error(buildFriendlyApiError(res.status, errMsg)), {
                fatal: true,
              });
            }
            if (res.status === 404) {
              lastErr = new Error(buildFriendlyApiError(res.status, errMsg));
              shouldSwitchModel = true;
              break;
            }
            if ([429, 500, 502, 503, 504].includes(res.status)) {
              globalApiCooldownUntil = Date.now() + (res.status === 429 ? 3500 : 1800);
              lastErr = new Error(buildFriendlyApiError(res.status, errMsg));
              break;
            }
            throw new Error(buildFriendlyApiError(res.status, errMsg));
          }

          geminiStrategyCache.set(activeModel, st.id);

          const candidates = Array.isArray(data.candidates) ? data.candidates : [];
          const candidate = isPlainObject(candidates[0]) ? candidates[0] : {};
          const finishReason = String(candidate.finishReason || '');
          const parts = Array.isArray(candidate.content?.parts) ? candidate.content.parts : [];
          const textPart = parts
            .filter((p) => isPlainObject(p) && !p.thought && typeof p.text === 'string')
            .map((p) => p.text)
            .join('');

          if (!textPart.trim()) {
            const blockReason = data.promptFeedback?.blockReason || finishReason;
            throw new Error(
              blockReason
                ? `AI không thể trả kết quả (${blockReason}).`
                : 'AI trả về phản hồi rỗng.'
            );
          }

          const parsed = safeParseAiJson(textPart, { finishReason });
          return {
            parsed,
            finishReason,
            truncated: finishReason === 'MAX_TOKENS',
            modelUsed: activeModel,
          };
        } catch (err) {
          const wasExternal = merged.wasExternalAbort();
          const wasTimeout = merged.wasTimeout();
          merged.cleanup();

          if (wasExternal || err?.isUserAbort || signal?.aborted) {
            throw createUserAbortError();
          }
          if (err?.fatal || err?.code === 'MAX_TOKENS') throw err;
          if (wasTimeout || err?.name === 'AbortError') {
            lastErr = new Error('Quá thời gian chờ phản hồi từ AI (timeout).');
            break;
          }
          lastErr = err;
          if (sIdx === orderedStrategies.length - 1) break;
        }
      }

      if (shouldSwitchModel) break;
    }
  }

  throw lastErr || new Error('Không thể kết nối tới máy chủ AI.');
}

// Gọi OpenAI-compatible Chat Completions (hỗ trợ AbortSignal thật)
async function callOpenAiCompatibleJson({
  apiKey,
  model,
  customBaseUrl,
  systemPrompt,
  userText,
  imagePart = null,
  maxOutputTokens = OPENAI_MAX_OUTPUT_TOKENS,
  temperature = 0.25,
  signal = null,
}) {
  if (signal?.aborted) throw createUserAbortError();
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) throw new Error('Chưa nhập API Key.');
  const baseUrl = String(customBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');

  const userContent = imagePart
    ? [
        { type: 'text', text: userText },
        {
          type: 'image_url',
          image_url: { url: `data:${imagePart.mimeType};base64,${imagePart.base64}` },
        },
      ]
    : userText;

  const merged = mergeAbortSignals(signal, REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cleanKey}`,
      },
      signal: merged.signal,
      body: JSON.stringify({
        model: model || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent },
        ],
        response_format: { type: 'json_object' },
        temperature: clamp(temperature, 0, 1),
        max_tokens: maxOutputTokens,
      }),
    });
    merged.cleanup();

    const dataRaw = await res.json().catch(() => ({}));
    const data = isPlainObject(dataRaw) ? dataRaw : {};
    if (!res.ok) {
      const errMsg = isPlainObject(data.error) ? data.error.message || '' : '';
      throw new Error(buildFriendlyApiError(res.status, errMsg));
    }
    const choices = Array.isArray(data.choices) ? data.choices : [];
    const choice = isPlainObject(choices[0]) ? choices[0] : {};
    const finishReason = String(choice.finish_reason || '');
    const text = isPlainObject(choice.message) ? String(choice.message.content || '') : '';
    const parsed = safeParseAiJson(text, { finishReason });
    return {
      parsed,
      finishReason,
      truncated: finishReason === 'length',
      modelUsed: model || 'gpt-4o-mini',
    };
  } catch (err) {
    const wasExternal = merged.wasExternalAbort();
    const wasTimeout = merged.wasTimeout();
    merged.cleanup();

    if (wasExternal || err?.isUserAbort || signal?.aborted) {
      throw createUserAbortError();
    }
    if (wasTimeout || err?.name === 'AbortError') {
      throw new Error('Quá thời gian chờ phản hồi từ API (timeout).');
    }
    throw err;
  }
}

async function callAiJson(settings, params) {
  if (settings.provider === 'openai') {
    return callOpenAiCompatibleJson({
      apiKey: settings.apiKey,
      model: settings.model,
      customBaseUrl: settings.customBaseUrl,
      ...params,
      maxOutputTokens: Math.min(
        params.maxOutputTokens || OPENAI_MAX_OUTPUT_TOKENS,
        OPENAI_MAX_OUTPUT_TOKENS
      ),
    });
  }
  return callGeminiJson({
    apiKey: settings.apiKey,
    model: settings.model,
    ...params,
  });
}

async function fetchAvailableGeminiModels(apiKey) {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) throw new Error('Vui lòng nhập Gemini API Key trước.');
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(cleanKey)}`,
    { cache: 'no-store' }
  );
  const dataRaw = await res.json().catch(() => ({}));
  const data = isPlainObject(dataRaw) ? dataRaw : {};
  if (!res.ok) {
    const errMsg = isPlainObject(data.error) ? data.error.message || '' : '';
    throw new Error(buildFriendlyApiError(res.status, errMsg));
  }
  const models = (Array.isArray(data.models) ? data.models : [])
    .filter(
      (m) =>
        isPlainObject(m) &&
        Array.isArray(m.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes('generateContent')
    )
    .map((m) => String(m.name || '').replace(/^models\//, ''))
    .filter(
      (id) =>
        id.startsWith('gemini-') &&
        !/(tts|image|live|audio|embedding|aqa|imagen|veo|learnlm|robotics|computer-use)/i.test(id)
    )
    .sort((a, b) => {
      if (a === DEFAULT_GEMINI_MODEL) return -1;
      if (b === DEFAULT_GEMINI_MODEL) return 1;
      return b.localeCompare(a);
    });
  return Array.from(new Set([DEFAULT_GEMINI_MODEL, ...models]));
}

// API riêng: dịch bù danh sách các câu/đoạn bị thiếu nghĩa Việt
async function callCompleteMissingSegmentsApi(
  fullRawText,
  missingUnits,
  settings,
  { temperature = 0.4, onStatus = null, bypassStrategyCache = false, signal = null } = {}
) {
  if (!Array.isArray(missingUnits) || missingUnits.length === 0) return [];
  const numbered = missingUnits.map((u, i) => `${i + 1}. ${u}`).join('\n');
  const { parsed } = await callAiJson(settings, {
    systemPrompt: SYSTEM_PROMPT_COMPLETE_MISSING,
    userText: `Văn bản đầy đủ để hiểu ngữ cảnh:\n${fullRawText}\n\nDANH SÁCH ${missingUnits.length} CÂU BẮT BUỘC DỊCH BÙ ĐẦY ĐỦ 100% (không được bỏ câu nào):\n${numbered}`,
    responseSchema: COMPLETION_SEGMENTS_SCHEMA,
    maxOutputTokens: 24576,
    temperature,
    retryBoost: true,
    bypassStrategyCache,
    onStatus,
    signal,
  });

  if (!isPlainObject(parsed)) return [];
  const segRaw = parsed.aligned_segments || parsed.s || [];
  return Array.isArray(segRaw)
    ? segRaw
        .filter(isPlainObject)
        .map((seg) => ({
          traditional: normalizeCircledChars(String(seg.traditional ?? seg.t ?? '').trim()),
          pinyin: String(seg.pinyin ?? seg.p ?? '').trim(),
          vietnamese: String(seg.vietnamese ?? seg.v ?? '').trim(),
        }))
        .filter((s) => s.traditional && isValidVietnameseText(s.vietnamese))
    : [];
}

async function callOcrOnlyApi(
  imageDataUrl,
  settings,
  { onStatus, forceRefresh = false, retryAttempt = 0, signal = null } = {}
) {
  // Dùng chiến lược nén bảo toàn độ nét mặc định (3072 / 3.2MP / 0.92)
  const imagePart = await compressImageForApi(imageDataUrl);
  const refreshTag = forceRefresh ? `\n[Lượt quét mới: ${makeCacheBustToken(retryAttempt)}]` : '';
  const { parsed } = await callAiJson(settings, {
    systemPrompt: SYSTEM_PROMPT_OCR_ONLY,
    userText: `Trích xuất chính xác 100% toàn bộ chữ Phồn thể trong ảnh và giữ nguyên bố cục xuống dòng.${refreshTag}`,
    imagePart,
    responseSchema: OCR_ONLY_SCHEMA,
    maxOutputTokens: 16384,
    temperature: forceRefresh ? clamp(0.35 + retryAttempt * 0.1, 0.35, 0.6) : 0.15,
    retryBoost: forceRefresh,
    bypassStrategyCache: forceRefresh,
    onStatus,
    signal,
  });
  if (!isPlainObject(parsed)) return '';
  return formatQuizLines(String(parsed.raw ?? parsed.text ?? ''));
}

// [Bản vá QA #1] Đường thoát cuối khi văn bản quá dày từ vựng: chỉ dịch trọn 100% câu
async function callTranslateSegmentsOnlyApi(
  rawText,
  settings,
  { onStatus, temperature = 0.25, signal = null } = {}
) {
  const { parsed, finishReason } = await callAiJson(settings, {
    systemPrompt:
      'Dịch ĐẦY ĐỦ 100% từng câu sang Tiếng Việt vào mảng "aligned_segments". KHÔNG tạo bảng từ vựng để tránh tràn token.',
    userText: rawText,
    responseSchema: COMPLETION_SEGMENTS_SCHEMA,
    maxOutputTokens: 16384,
    temperature,
    onStatus,
    signal,
  });
  const res = normalizeTranslationPayload(
    { ...(isPlainObject(parsed) ? parsed : {}), raw: rawText, vocabulary_breakdown: [] },
    finishReason
  );
  if (!res.rawText) res.rawText = formatQuizLines(rawText);
  return { ...res, vocabTruncated: true };
}

// [Bản vá QA #1] Chống đệ quy vô hạn MAX_TOKENS bằng depth guard & giảm dần chunkSize
async function callTranslateTextApi(
  rawText,
  settings,
  {
    onStatus,
    forceRefresh = false,
    retryAttempt = 0,
    autoComplete = true,
    depth = 0,
    signal = null,
  } = {}
) {
  const refreshTag = forceRefresh ? `\n[Mã làm mới: ${makeCacheBustToken(retryAttempt)}]` : '';
  const baseTemp = forceRefresh ? clamp(0.5 + retryAttempt * 0.08, 0.5, 0.7) : 0.25;

  let res;
  try {
    const resp = await callAiJson(settings, {
      systemPrompt: SYSTEM_PROMPT_TRANSLATE,
      userText: `Dịch ĐẦY ĐỦ 100% văn bản sau (tuyệt đối không tóm tắt, không lược bỏ câu nào) và phân tích đầy đủ từ vựng:\n\n${rawText}${refreshTag}`,
      responseSchema: TRANSLATE_RESPONSE_SCHEMA,
      maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS,
      temperature: baseTemp,
      retryBoost: forceRefresh,
      bypassStrategyCache: forceRefresh,
      onStatus,
      signal,
    });
    res = normalizeTranslationPayload(
      { ...(isPlainObject(resp.parsed) ? resp.parsed : {}), raw: rawText },
      resp.finishReason
    );
  } catch (err) {
    if (err?.isUserAbort || signal?.aborted) throw createUserAbortError();
    if (err?.code === 'MAX_TOKENS') {
      if (depth < 3 && rawText.length > 140) {
        const nextChunkSize = depth === 0 ? 320 : depth === 1 ? 200 : 120;
        onStatus?.(`Văn bản dài, tự động chia nhỏ (${nextChunkSize} ký tự/phần)...`);
        return callChunkedTranslateApi(rawText, settings, {
          onStatus,
          forceRefresh,
          retryAttempt,
          chunkSize: nextChunkSize,
          depth: depth + 1,
          signal,
        });
      }
      onStatus?.('Văn bản quá dày từ vựng, đang ưu tiên dịch trọn 100% câu...');
      return callTranslateSegmentsOnlyApi(rawText, settings, {
        onStatus,
        temperature: baseTemp,
        signal,
      });
    }
    throw err;
  }

  if (!res.rawText) res.rawText = formatQuizLines(rawText);
  if (autoComplete) {
    res = await ensureTranslationCompleteness(res, settings, { onStatus, forceRefresh, signal });
  }
  return res;
}

// [Bản vá QA #1] Dịch theo từng chunk an toàn, phân tách rõ truncated vs vocabTruncated
async function callChunkedTranslateApi(
  rawText,
  settings,
  {
    onStatus,
    forceRefresh = false,
    retryAttempt = 0,
    chunkSize = 420,
    depth = 0,
    signal = null,
  } = {}
) {
  const chunks = splitTextIntoTranslationChunks(rawText, chunkSize);
  let mergedSegments = [];
  let mergedVocab = [];
  let anyVocabIncomplete = false;

  for (let i = 0; i < chunks.length; i += 1) {
    if (signal?.aborted) throw createUserAbortError();
    onStatus?.(`Đang dịch đủ phần ${i + 1}/${chunks.length}...`);
    const partial = await callTranslateTextApi(chunks[i], settings, {
      onStatus,
      forceRefresh,
      retryAttempt,
      autoComplete: false,
      depth: depth + 1,
      signal,
    });
    if (partial.truncated || partial.vocabTruncated) anyVocabIncomplete = true;
    mergedSegments = mergeAlignedSegments(
      rawText,
      mergedSegments,
      partial.translation.aligned_segments
    );
    mergedVocab = mergeVocabLists(mergedVocab, partial.translation.vocabulary_breakdown);
  }

  const combined = {
    rawText: formatQuizLines(rawText),
    finishReason: anyVocabIncomplete ? 'MAX_TOKENS_VOCAB_ONLY' : 'STOP',
    truncated: false,
    vocabTruncated: anyVocabIncomplete,
    translation: {
      aligned_segments: mergedSegments,
      vocabulary_breakdown: mergedVocab,
      layout_blocks: [],
      pinyin_char_map: {},
    },
  };
  return ensureTranslationCompleteness(combined, settings, { onStatus, forceRefresh, signal });
}

// [Bản vá QA #1] Không giữ cờ truncated kẹt vĩnh viễn khi câu dịch đã đủ 100% (chỉ cắt mảng từ vựng)
async function ensureTranslationCompleteness(
  result,
  settings,
  { onStatus, forceRefresh = false, signal = null } = {}
) {
  let cur = result;
  for (let pass = 1; pass <= 2; pass += 1) {
    if (signal?.aborted) throw createUserAbortError();
    const check = checkTranslationCompleteness(cur.rawText, cur.translation, cur.finishReason);
    if (check.isComplete) break;

    if (check.missingUnits.length === 0) {
      if (cur.finishReason === 'MAX_TOKENS' || cur.finishReason === 'length') {
        cur = { ...cur, finishReason: 'STOP', truncated: false, vocabTruncated: true };
      }
      break;
    }

    onStatus?.(`Phát hiện thiếu ${check.missingUnits.length} câu dịch, đang dịch bù (lần ${pass})...`);
    try {
      const additions = await callCompleteMissingSegmentsApi(
        cur.rawText,
        check.missingUnits,
        settings,
        {
          temperature: pass === 1 ? 0.4 : 0.55,
          onStatus,
          bypassStrategyCache: forceRefresh && pass === 1,
          signal,
        }
      );
      if (additions.length === 0) break;
      const nextSegs = mergeAlignedSegments(
        cur.rawText,
        cur.translation.aligned_segments,
        additions
      );
      const afterCheck = checkTranslationCompleteness(
        cur.rawText,
        { ...cur.translation, aligned_segments: nextSegs },
        ''
      );
      const vocabWasCut =
        Boolean(cur.vocabTruncated) ||
        cur.finishReason === 'MAX_TOKENS' ||
        cur.finishReason === 'length' ||
        cur.finishReason === 'MAX_TOKENS_VOCAB_ONLY';
      cur = {
        ...cur,
        finishReason: afterCheck.missingUnits.length === 0 ? 'STOP' : cur.finishReason,
        truncated: false,
        vocabTruncated: vocabWasCut,
        translation: { ...cur.translation, aligned_segments: nextSegs },
      };
    } catch (err) {
      if (err?.isUserAbort || signal?.aborted) throw createUserAbortError();
      break;
    }
  }
  return cur;
}

// Gọi gộp 1 lượt: OCR + Dịch đủ 100% + Schema chặt + Completeness Check + Fallback 2 bước
async function callCombinedOcrAndTranslateApi(
  imageDataUrl,
  settings,
  isSequential,
  { onStatus = null, forceRefresh = false, retryAttempt = 0, signal = null } = {}
) {
  // Dùng chiến lược nén bảo toàn độ nét mặc định (3072 / 3.2MP / 0.92)
  const imagePart = await compressImageForApi(imageDataUrl);
  const refreshTemp = forceRefresh
    ? clamp(0.5 + Math.max(0, retryAttempt - 1) * 0.1, 0.5, 0.7)
    : 0.25;
  const refreshTag = forceRefresh
    ? `\n\n[LÀM MỚI #${retryAttempt || 1} • Token: ${makeCacheBustToken(retryAttempt)}]: Hãy quét lại toàn bộ ảnh từ đầu, KHÔNG lặp lại bản dịch lỗi cũ và đảm bảo dịch đầy đủ 100% từng câu + từ vựng.`
    : '';

  let result;
  try {
    const resp = await callAiJson(settings, {
      systemPrompt: buildCombinedSystemPrompt(isSequential, forceRefresh),
      userText: `Hãy đọc chính xác 100% chữ Phồn thể trong ảnh, giữ đúng bố cục, tạo Pinyin từng âm tiết, dịch Tiếng Việt ĐẦY ĐỦ 100% mọi câu/lượt thoại/phương án (tuyệt đối không tóm tắt) và phân tích đầy đủ từ vựng từ đầu tới cuối.${refreshTag}`,
      imagePart,
      responseSchema: COMBINED_RESPONSE_SCHEMA,
      maxOutputTokens: GEMINI_MAX_OUTPUT_TOKENS,
      temperature: refreshTemp,
      retryBoost: forceRefresh,
      bypassStrategyCache: forceRefresh,
      onStatus,
      signal,
    });
    result = normalizeTranslationPayload(resp.parsed, resp.finishReason);

    if (result.truncated && result.rawText) {
      onStatus?.('Phản hồi dài bị cắt token, tự động chuyển sang hoàn thiện bản dịch...');
      result = await ensureTranslationCompleteness(result, settings, {
        onStatus,
        forceRefresh,
        signal,
      });
    }
  } catch (err) {
    if (err?.isUserAbort || signal?.aborted) throw createUserAbortError();
    if (err?.code === 'MAX_TOKENS') {
      onStatus?.(
        'Ảnh nhiều chữ bị chạm giới hạn token, đang chuyển sang chế độ 2 bước để dịch đủ 100%...'
      );
      let ocrText = trySalvageRawFromPartialJson(err.rawPartial || '');
      if (!ocrText || countHanChars(ocrText) < 5) {
        ocrText = await callOcrOnlyApi(imageDataUrl, settings, {
          onStatus,
          forceRefresh,
          retryAttempt,
          signal,
        });
      }
      if (!ocrText) throw err;
      return callChunkedTranslateApi(ocrText, settings, {
        onStatus,
        forceRefresh,
        retryAttempt,
        chunkSize: 420,
        depth: 0,
        signal,
      });
    }
    throw err;
  }

  result = await ensureTranslationCompleteness(result, settings, {
    onStatus,
    forceRefresh,
    signal,
  });
  return result;
}

async function callMissingVocabApi(rawText, missingChars, settings, onStatus, signal = null) {
  const { parsed } = await callAiJson(settings, {
    systemPrompt: SYSTEM_PROMPT_MISSING_VOCAB,
    userText: `Văn bản gốc:\n${rawText}\n\nCác chữ Hán đang thiếu trong bảng từ vựng: ${missingChars.join(' ')}\nHãy trả về phân tích đầy đủ (word, pinyin, han_viet, type, meaning, linked_parts).`,
    responseSchema: VOCAB_LIST_SCHEMA,
    maxOutputTokens: 16384,
    temperature: 0.25,
    onStatus,
    signal,
  });
  if (!isPlainObject(parsed)) return [];
  return normalizeVocabList(parsed.vocabulary_breakdown || parsed.w || []);
}

async function callQuickWordLookupApi(word, contextSentence, settings, signal = null) {
  const cleanWord = String(word || '').trim();
  if (!cleanWord) throw new Error('Không xác định được từ cần tra.');

  const { parsed } = await callAiJson(settings, {
    systemPrompt: SYSTEM_PROMPT_QUICK_WORD,
    userText: `Từ cần tra: "${cleanWord}"\nNgữ cảnh câu: "${contextSentence || cleanWord}"\nHãy trả về đầy đủ word, pinyin, han_viet, type, meaning, linked_parts.`,
    responseSchema: QUICK_WORD_SCHEMA,
    maxOutputTokens: 2048,
    temperature: 0.2,
    preferFast: true,
    signal,
  });

  if (!isPlainObject(parsed)) {
    throw new Error('AI không trả về dữ liệu hợp lệ cho từ này.');
  }
  const rawEntry = isPlainObject(parsed.entry) ? parsed.entry : parsed;
  const normalized = normalizeSingleVocabEntry({
    ...rawEntry,
    word: rawEntry.word || rawEntry.term || cleanWord,
  });
  if (!normalized) {
    throw new Error('AI không trả về dữ liệu hợp lệ cho từ này.');
  }
  return normalized;
}

async function callMissingPinyinApi(rawText, missingChars, settings, onStatus, signal = null) {
  const { parsed } = await callAiJson(settings, {
    systemPrompt: SYSTEM_PROMPT_MISSING_PINYIN,
    userText: `Văn bản gốc:\n${rawText}\n\nCác chữ cần bổ sung Pinyin: ${missingChars.join(' ')}`,
    responseSchema: PINYIN_MAP_SCHEMA,
    maxOutputTokens: 8192,
    temperature: 0.15,
    preferFast: true,
    onStatus,
    signal,
  });

  const map = {};
  if (!isPlainObject(parsed)) return map;
  if (Array.isArray(parsed.entries)) {
    for (const item of parsed.entries) {
      if (!isPlainObject(item)) continue;
      if (item.char && item.pinyin && isHanChar(String(item.char).trim())) {
        map[String(item.char).trim()] = String(item.pinyin).trim();
      }
    }
  } else if (isPlainObject(parsed.map)) {
    for (const [k, v] of Object.entries(parsed.map)) {
      if (isHanChar(k) && typeof v === 'string' && v.trim()) {
        map[k] = v.trim();
      }
    }
  }
  return map;
}

async function callFixVocabViApi(badEntries, settings, onStatus, signal = null) {
  const slim = badEntries.filter(isPlainObject).map((v) => ({
    word: v.word || v.term,
    han_viet: v.han_viet,
    type: v.type || v.pos,
    meaning: v.meaning,
  }));
  if (slim.length === 0) return [];
  const { parsed } = await callAiJson(settings, {
    systemPrompt: SYSTEM_PROMPT_FIX_VOCAB_VI,
    userText: JSON.stringify(slim),
    responseSchema: FIX_VI_SCHEMA,
    maxOutputTokens: 8192,
    temperature: 0.15,
    preferFast: true,
    onStatus,
    signal,
  });
  if (!isPlainObject(parsed) || !Array.isArray(parsed.items)) return [];
  return parsed.items.filter(isPlainObject);
}

// ============================================================================
// 9. COMPONENT GIAO DIỆN DÙNG CHUNG
// ============================================================================

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Đã xảy ra lỗi không xác định.' };
  }
  componentDidCatch(err) {
    console.error('ErrorBoundary caught:', err);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-rose-500/40 bg-slate-900 p-6 space-y-4">
            <div className="flex items-center gap-2 text-rose-400 font-bold text-lg">
              <AlertTriangle className="w-5 h-5" />
              Ứng dụng gặp sự cố hiển thị
            </div>
            <p className="text-sm text-slate-300 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold cursor-pointer"
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function ToastBanner({ toast, onClose }) {
  if (!toast) return null;
  const styles =
    toast.type === 'error'
      ? 'bg-rose-600 text-white border-rose-400'
      : toast.type === 'warning'
      ? 'bg-amber-500 text-slate-950 border-amber-300'
      : 'bg-emerald-600 text-white border-emerald-400';

  return (
    <div className="fixed bottom-5 right-5 z-[60] max-w-sm no-print">
      <div
        className={`flex items-start gap-2.5 px-4 py-3 rounded-2xl border shadow-2xl text-sm font-medium ${styles}`}
      >
        <span className="flex-1 leading-snug">{toast.message}</span>
        <button
          type="button"
          onClick={onClose}
          className="opacity-80 hover:opacity-100 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

function ConfirmModal({ state, onCancel, onConfirm, isDark }) {
  if (!state?.open) return null;
  return (
    <div
      className="fixed inset-0 z-[70] bg-black/70 flex items-center justify-center p-4 no-print"
      onClick={onCancel}
    >
      <div
        className={`w-full max-w-sm rounded-2xl border-2 p-5 shadow-2xl space-y-4 ${
          isDark
            ? 'bg-slate-900 border-slate-700 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 font-bold text-base">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          <span>{state.title || 'Xác nhận thao tác'}</span>
        </div>
        <p className="text-sm opacity-85 leading-relaxed">{state.message}</p>
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${
              isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
            }`}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl text-sm font-semibold bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
          >
            {state.confirmText || 'Xác nhận'}
          </button>
        </div>
      </div>
    </div>
  );
}

// Hộp thoại phóng to xem ảnh gốc
function ImageLightboxModal({ image, onClose, onEdit }) {
  const [zoom, setZoom] = useState(1);
  const [natSize, setNatSize] = useState({ width: 0, height: 0 });
  const [fitSize, setFitSize] = useState({ width: 0, height: 0 });
  const [isPanning, setIsPanning] = useState(false);

  const viewerRef = useRef(null);
  const imgRef = useRef(null);
  const zoomAnchorRef = useRef(null);
  const panRef = useRef(null);
  const suppressBackdropClickRef = useRef(false);

  const recomputeFitSize = useCallback((naturalW, naturalH) => {
    const viewer = viewerRef.current;
    if (!viewer || !naturalW || !naturalH) return;
    const availW = Math.max(120, viewer.clientWidth - 32);
    const availH = Math.max(120, viewer.clientHeight - 32);
    const scale = Math.min(availW / naturalW, availH / naturalH, 1);
    setFitSize({
      width: Math.max(1, Math.round(naturalW * scale)),
      height: Math.max(1, Math.round(naturalH * scale)),
    });
  }, []);

  const applyZoom = useCallback((updater, clientX = null, clientY = null) => {
    const img = imgRef.current;
    const viewer = viewerRef.current;
    if (img && viewer) {
      const imgRect = img.getBoundingClientRect();
      if (imgRect.width > 0 && imgRect.height > 0) {
        const vRect = viewer.getBoundingClientRect();
        const cx = clientX !== null ? clientX : vRect.left + vRect.width / 2;
        const cy = clientY !== null ? clientY : vRect.top + vRect.height / 2;
        const fx = Math.max(0, Math.min(1, (cx - imgRect.left) / imgRect.width));
        const fy = Math.max(0, Math.min(1, (cy - imgRect.top) / imgRect.height));
        zoomAnchorRef.current = { fx, fy, clientX: cx, clientY: cy };
      }
    }
    setZoom((prev) => {
      const rawNext = typeof updater === 'function' ? updater(prev) : updater;
      return Math.max(0.5, Math.min(5, Number(rawNext.toFixed(2))));
    });
  }, []);

  // [Bản vá QA #4] Khóa cuộn nền khi mở lightbox phóng to ảnh
  useEffect(() => {
    if (!image) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [image]);

  useEffect(() => {
    setZoom(1);
    setNatSize({ width: 0, height: 0 });
    setFitSize({ width: 0, height: 0 });
    setIsPanning(false);
    zoomAnchorRef.current = null;
    suppressBackdropClickRef.current = false;
  }, [image?.id]);

  useEffect(() => {
    if (!image || !natSize.width || !natSize.height) return;
    const handleResize = () => recomputeFitSize(natSize.width, natSize.height);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [image, natSize.width, natSize.height, recomputeFitSize]);

  useLayoutEffect(() => {
    const anchor = zoomAnchorRef.current;
    const viewer = viewerRef.current;
    const img = imgRef.current;
    if (!anchor || !viewer || !img) return;
    zoomAnchorRef.current = null;
    const nextRect = img.getBoundingClientRect();
    if (nextRect.width <= 0 || nextRect.height <= 0) return;
    const targetX = nextRect.left + anchor.fx * nextRect.width;
    const targetY = nextRect.top + anchor.fy * nextRect.height;
    viewer.scrollLeft += targetX - anchor.clientX;
    viewer.scrollTop += targetY - anchor.clientY;
  }, [zoom]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!image || !viewer) return;

    const handleWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const rawDelta =
        e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * 300 : e.deltaY;
      if (rawDelta === 0) return;
      const dir = rawDelta < 0 ? 1 : -1;
      const step =
        Math.abs(rawDelta) >= 40
          ? 0.25
          : Math.max(0.05, Math.min(0.25, Math.abs(rawDelta) * 0.008));
      applyZoom((z) => z + dir * step, e.clientX, e.clientY);
    };

    viewer.addEventListener('wheel', handleWheel, { passive: false });
    return () => viewer.removeEventListener('wheel', handleWheel);
  }, [image, applyZoom]);

  useEffect(() => {
    if (!image) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
      else if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        applyZoom((z) => z + 0.25);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        applyZoom((z) => z - 0.25);
      } else if (e.key === '0') {
        e.preventDefault();
        setZoom(1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [image, onClose, applyZoom]);

  // [Bản vá QA #4] Chỉ kích hoạt kéo bằng chuột, tránh xung đột cảm ứng cuộn/zoom trên di động
  const handleImgPointerDown = (e) => {
    if (e.button !== 0 || e.pointerType !== 'mouse') return;
    const viewer = viewerRef.current;
    if (!viewer) return;
    const canPan =
      viewer.scrollWidth > viewer.clientWidth + 1 ||
      viewer.scrollHeight > viewer.clientHeight + 1;
    if (!canPan) return;

    e.preventDefault();
    e.stopPropagation();
    panRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: viewer.scrollLeft,
      scrollTop: viewer.scrollTop,
      moved: false,
    };
    setIsPanning(true);

    const onMove = (ev) => {
      const st = panRef.current;
      if (!st || !viewerRef.current) return;
      const dx = ev.clientX - st.startX;
      const dy = ev.clientY - st.startY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) st.moved = true;
      viewerRef.current.scrollLeft = st.scrollLeft - dx;
      viewerRef.current.scrollTop = st.scrollTop - dy;
    };

    const onUp = () => {
      if (panRef.current?.moved) {
        suppressBackdropClickRef.current = true;
        setTimeout(() => {
          suppressBackdropClickRef.current = false;
        }, 0);
      }
      panRef.current = null;
      setIsPanning(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  if (!image) return null;

  const hasFit = fitSize.width > 0 && fitSize.height > 0;
  const imgStyle = hasFit
    ? {
        width: `${Math.round(fitSize.width * zoom)}px`,
        height: `${Math.round(fitSize.height * zoom)}px`,
        maxWidth: 'none',
        maxHeight: 'none',
      }
    : {
        maxWidth: zoom <= 1 ? '100%' : 'none',
        maxHeight: zoom <= 1 ? '100%' : 'none',
        width: zoom === 1 ? 'auto' : `${Math.round(zoom * 100)}%`,
        height: 'auto',
      };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 flex flex-col no-print" onClick={onClose}>
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-slate-950/95 border-b border-slate-800 text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 min-w-0">
          <ImageIcon className="w-4 h-4 text-indigo-400 shrink-0" />
          <span
            className="text-sm font-bold truncate max-w-[220px] sm:max-w-md"
            title={image.name}
          >
            {image.name}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="hidden md:inline text-[11px] text-slate-400 mr-1">
            Cuộn chuột để phóng to / thu nhỏ
          </span>
          <button
            type="button"
            onClick={() => applyZoom((z) => z - 0.25)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
            title="Thu nhỏ (-)"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs font-mono w-12 text-center select-none">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => applyZoom((z) => z + 0.25)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 cursor-pointer"
            title="Phóng to (+)"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 cursor-pointer"
            title="Đặt lại vừa khung (0)"
          >
            Vừa khung
          </button>
          {onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(image);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
            >
              <Crop className="w-3.5 h-3.5" />
              Cắt / Chỉnh ảnh
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 cursor-pointer ml-1"
            title="Đóng (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={viewerRef}
        className="flex-1 overflow-auto p-4 flex select-none"
        onClick={() => {
          if (suppressBackdropClickRef.current) return;
          onClose?.();
        }}
      >
        <img
          ref={imgRef}
          src={image.dataUrl}
          alt={image.name}
          draggable={false}
          onLoad={(e) => {
            const nw = e.currentTarget.naturalWidth;
            const nh = e.currentTarget.naturalHeight;
            setNatSize({ width: nw, height: nh });
            recomputeFitSize(nw, nh);
          }}
          onPointerDown={handleImgPointerDown}
          onDoubleClick={(e) => {
            e.stopPropagation();
            applyZoom((z) => (z > 1.2 ? 1 : 2), e.clientX, e.clientY);
          }}
          onClick={(e) => e.stopPropagation()}
          className={`m-auto block shrink-0 rounded-lg shadow-2xl ${
            isPanning ? 'cursor-grabbing' : zoom > 1 ? 'cursor-grab' : 'cursor-zoom-in'
          }`}
          style={imgStyle}
        />
      </div>
    </div>
  );
}

// [Bản vá QA #4] Hộp thoại Cắt & Chỉnh sửa ảnh: bake preview xoay/lật để không bao giờ tràn khung,
// gộp đủ bộ lọc/xoay/lật khi bấm "Áp dụng cắt"
function ImageEditorModal({ image, isDark, allowRescan, onClose, onSave }) {
  const [workingUrl, setWorkingUrl] = useState(image?.dataUrl || '');
  const [previewUrl, setPreviewUrl] = useState(image?.dataUrl || '');
  const [isBakingPreview, setIsBakingPreview] = useState(false);
  const [rotate, setRotate] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [grayscale, setGrayscale] = useState(false);
  const [crop, setCrop] = useState(null);
  const [natSize, setNatSize] = useState({ w: 0, h: 0 });
  const [applying, setApplying] = useState(false);

  const imgBoxRef = useRef(null);
  const dragRef = useRef(null);

  useEffect(() => {
    if (!image) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [image]);

  useEffect(() => {
    if (!image) return;
    setWorkingUrl(image.dataUrl);
    setPreviewUrl(image.dataUrl);
    setRotate(0);
    setFlipH(false);
    setBrightness(100);
    setContrast(100);
    setGrayscale(false);
    setCrop(null);
  }, [image?.id, image?.dataUrl]);

  // Bake xoay/lật ra previewUrl riêng để ảnh chữ nhật quay 90°/270° luôn nằm gọn trong khung cắt
  useEffect(() => {
    if (!image) return;
    if (rotate === 0 && !flipH) {
      setPreviewUrl(workingUrl);
      setIsBakingPreview(false);
      return;
    }
    let cancelled = false;
    setIsBakingPreview(true);
    transformImageDataUrl(workingUrl, {
      rotate,
      flipH,
      brightness: 100,
      contrast: 100,
      grayscale: false,
      crop: null,
    })
      .then((url) => {
        if (!cancelled) {
          setPreviewUrl(url);
          setIsBakingPreview(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPreviewUrl(workingUrl);
          setIsBakingPreview(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [image, workingUrl, rotate, flipH]);

  if (!image) return null;

  const getRelPoint = (clientX, clientY) => {
    const rect = imgBoxRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return { x: 0, y: 0 };
    return {
      x: clamp((clientX - rect.left) / rect.width, 0, 1),
      y: clamp((clientY - rect.top) / rect.height, 0, 1),
    };
  };

  const startDrag = (mode, e) => {
    if (isBakingPreview || applying) return;
    e.preventDefault();
    e.stopPropagation();
    const pt = getRelPoint(e.clientX, e.clientY);
    dragRef.current = {
      mode,
      startPt: pt,
      startCrop: crop ? { ...crop } : { x: pt.x, y: pt.y, w: 0, h: 0 },
    };

    const onMove = (ev) => {
      const st = dragRef.current;
      if (!st) return;
      const cur = getRelPoint(ev.clientX, ev.clientY);
      const dx = cur.x - st.startPt.x;
      const dy = cur.y - st.startPt.y;
      const sc = st.startCrop;

      if (st.mode === 'draw') {
        const x = Math.min(st.startPt.x, cur.x);
        const y = Math.min(st.startPt.y, cur.y);
        const w = Math.abs(dx);
        const h = Math.abs(dy);
        if (w > 0.02 && h > 0.02) setCrop({ x, y, w, h });
      } else if (st.mode === 'move') {
        const x = clamp(sc.x + dx, 0, 1 - sc.w);
        const y = clamp(sc.y + dy, 0, 1 - sc.h);
        setCrop({ ...sc, x, y });
      } else if (st.mode === 'nw') {
        const nx = clamp(sc.x + dx, 0, sc.x + sc.w - 0.05);
        const ny = clamp(sc.y + dy, 0, sc.y + sc.h - 0.05);
        setCrop({ x: nx, y: ny, w: sc.x + sc.w - nx, h: sc.y + sc.h - ny });
      } else if (st.mode === 'ne') {
        const ny = clamp(sc.y + dy, 0, sc.y + sc.h - 0.05);
        const nw = clamp(sc.w + dx, 0.05, 1 - sc.x);
        setCrop({ x: sc.x, y: ny, w: nw, h: sc.y + sc.h - ny });
      } else if (st.mode === 'sw') {
        const nx = clamp(sc.x + dx, 0, sc.x + sc.w - 0.05);
        const nh = clamp(sc.h + dy, 0.05, 1 - sc.y);
        setCrop({ x: nx, y: sc.y, w: sc.x + sc.w - nx, h: nh });
      } else if (st.mode === 'se') {
        const nw = clamp(sc.w + dx, 0.05, 1 - sc.x);
        const nh = clamp(sc.h + dy, 0.05, 1 - sc.y);
        setCrop({ x: sc.x, y: sc.y, w: nw, h: nh });
      }
    };

    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Gộp đầy đủ xoay, lật, độ sáng, tương phản, đen trắng vào ảnh đã cắt rồi reset về mặc định
  const applyCropNow = async () => {
    if (!crop) return;
    setApplying(true);
    try {
      const nextUrl = await transformImageDataUrl(workingUrl, {
        rotate,
        flipH,
        brightness,
        contrast,
        grayscale,
        crop,
      });
      setWorkingUrl(nextUrl);
      setPreviewUrl(nextUrl);
      setRotate(0);
      setFlipH(false);
      setBrightness(100);
      setContrast(100);
      setGrayscale(false);
      setCrop(null);
    } finally {
      setApplying(false);
    }
  };

  const handleCommit = async (rescanAfter = false) => {
    setApplying(true);
    try {
      const outUrl = await transformImageDataUrl(workingUrl, {
        rotate,
        flipH,
        brightness,
        contrast,
        grayscale,
        crop,
      });
      await onSave(outUrl, rescanAfter);
      onClose();
    } finally {
      setApplying(false);
    }
  };

  const resetAll = () => {
    setWorkingUrl(image.dataUrl);
    setPreviewUrl(image.dataUrl);
    setRotate(0);
    setFlipH(false);
    setBrightness(100);
    setContrast(100);
    setGrayscale(false);
    setCrop(null);
  };

  const cropPx =
    crop && natSize.w > 0
      ? `${Math.round(crop.w * natSize.w)} × ${Math.round(crop.h * natSize.h)} px`
      : '';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-2 sm:p-4 no-print"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-5xl max-h-[95vh] rounded-2xl border-2 shadow-2xl flex flex-col overflow-hidden ${
          isDark
            ? 'bg-slate-900 border-slate-700 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex items-center justify-between gap-2 px-4 py-3 border-b ${
            isDark ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Crop className="w-4 h-4 text-indigo-400 shrink-0" />
            <h3 className="font-bold text-sm sm:text-base truncate" title={image.name}>
              Cắt &amp; Chỉnh sửa ảnh — {image.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-rose-600/20 hover:text-rose-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 flex flex-col items-center justify-center bg-black/40 rounded-xl p-3 min-h-[260px]">
            <div
              ref={imgBoxRef}
              onPointerDown={(e) => startDrag('draw', e)}
              className="relative inline-block max-w-full max-h-[60vh] select-none touch-none cursor-crosshair overflow-hidden rounded-lg"
            >
              <img
                src={previewUrl || workingUrl}
                alt={image.name}
                draggable={false}
                onLoad={(e) =>
                  setNatSize({
                    w: e.currentTarget.naturalWidth,
                    h: e.currentTarget.naturalHeight,
                  })
                }
                className="block w-auto h-auto max-w-full max-h-[60vh]"
                style={{
                  filter: `brightness(${brightness}%) contrast(${contrast}%)${
                    grayscale ? ' grayscale(100%)' : ''
                  }`,
                }}
              />

              {isBakingPreview && (
                <div className="absolute inset-0 bg-black/45 flex items-center justify-center text-white text-xs gap-2 pointer-events-none">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Đang cập nhật hướng ảnh...
                </div>
              )}

              {crop && (
                <div
                  className="absolute border-2 border-indigo-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.55)] cursor-move"
                  style={{
                    left: `${crop.x * 100}%`,
                    top: `${crop.y * 100}%`,
                    width: `${crop.w * 100}%`,
                    height: `${crop.h * 100}%`,
                  }}
                  onPointerDown={(e) => startDrag('move', e)}
                >
                  <div className="absolute inset-0 pointer-events-none grid grid-cols-3 grid-rows-3">
                    <div className="border-r border-b border-white/30" />
                    <div className="border-r border-b border-white/30" />
                    <div className="border-b border-white/30" />
                    <div className="border-r border-b border-white/30" />
                    <div className="border-r border-b border-white/30" />
                    <div className="border-b border-white/30" />
                    <div className="border-r border-white/30" />
                    <div className="border-r border-white/30" />
                    <div />
                  </div>
                  {['nw', 'ne', 'sw', 'se'].map((corner) => (
                    <div
                      key={corner}
                      onPointerDown={(e) => startDrag(corner, e)}
                      className={`absolute w-4 h-4 bg-indigo-500 border-2 border-white rounded-full ${
                        corner === 'nw'
                          ? '-top-2 -left-2 cursor-nwse-resize'
                          : corner === 'ne'
                          ? '-top-2 -right-2 cursor-nesw-resize'
                          : corner === 'sw'
                          ? '-bottom-2 -left-2 cursor-nesw-resize'
                          : '-bottom-2 -right-2 cursor-nwse-resize'
                      }`}
                    />
                  ))}
                  {cropPx && (
                    <span className="absolute -top-6 left-0 px-1.5 py-0.5 rounded bg-indigo-600 text-white text-[10px] font-mono whitespace-nowrap pointer-events-none">
                      {cropPx}
                    </span>
                  )}
                </div>
              )}
            </div>
            <p className="text-[11px] opacity-70 mt-2 text-center">
              Kéo chuột hoặc ngón tay trực tiếp lên ảnh để khoanh vùng cần cắt (ảnh xuất PNG sắc nét).
            </p>
          </div>

          <div className="lg:col-span-4 space-y-4 text-xs">
            <div className="space-y-2">
              <div className="font-bold uppercase tracking-wider opacity-70">Cắt nhanh</div>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { label: 'Toàn ảnh', val: null },
                  { label: 'Nửa trái', val: { x: 0, y: 0, w: 0.5, h: 1 } },
                  { label: 'Nửa phải', val: { x: 0.5, y: 0, w: 0.5, h: 1 } },
                  { label: 'Nửa trên', val: { x: 0, y: 0, w: 1, h: 0.5 } },
                  { label: 'Nửa dưới', val: { x: 0, y: 0.5, w: 1, h: 0.5 } },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setCrop(preset.val)}
                    className={`px-2 py-1.5 rounded-lg font-semibold cursor-pointer ${
                      isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
                {crop && (
                  <button
                    type="button"
                    disabled={applying || isBakingPreview}
                    onClick={applyCropNow}
                    className="px-2 py-1.5 rounded-lg font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-60"
                  >
                    Áp dụng cắt
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-bold uppercase tracking-wider opacity-70">Xoay &amp; Lật</div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setRotate((r) => (r - 90 + 360) % 360);
                    setCrop(null);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                    isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Trái 90°
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRotate((r) => (r + 90) % 360);
                    setCrop(null);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                    isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5" /> Phải 90°
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFlipH((f) => !f);
                    setCrop(null);
                  }}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                    flipH
                      ? 'bg-indigo-600 text-white'
                      : isDark
                      ? 'bg-slate-800 hover:bg-slate-700'
                      : 'bg-slate-100 hover:bg-slate-200'
                  }`}
                >
                  Lật ngang
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <div className="font-bold uppercase tracking-wider opacity-70">Tối ưu độ nét OCR</div>
              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span>Độ sáng</span>
                  <span className="font-mono">{brightness}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={180}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </label>
              <label className="block space-y-1">
                <div className="flex justify-between">
                  <span>Độ tương phản</span>
                  <span className="font-mono">{contrast}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={200}
                  value={contrast}
                  onChange={(e) => setContrast(Number(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={grayscale}
                  onChange={(e) => setGrayscale(e.target.checked)}
                  className="accent-indigo-500 w-4 h-4"
                />
                <span>Chuyển ảnh đen trắng (tăng rõ chữ in mờ)</span>
              </label>
            </div>

            <button
              type="button"
              onClick={resetAll}
              className={`w-full py-2 rounded-xl font-semibold cursor-pointer ${
                isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
              }`}
            >
              Khôi phục ảnh gốc ban đầu
            </button>
          </div>
        </div>

        <div
          className={`flex flex-wrap items-center justify-end gap-2 px-4 py-3 border-t ${
            isDark ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${
              isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-200 hover:bg-slate-300'
            }`}
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={applying || isBakingPreview}
            onClick={() => handleCommit(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-60"
          >
            {applying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Lưu ảnh
          </button>
          {allowRescan && (
            <button
              type="button"
              disabled={applying || isBakingPreview}
              onClick={() => handleCommit(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              Lưu &amp; Quét dịch lại
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// Hộp thoại Cài đặt AI
function SettingsModal({ open, settings, isDark, onClose, onSave, onToast }) {
  const [draft, setDraft] = useState(settings);
  const [showKey, setShowKey] = useState(false);
  const [checking, setChecking] = useState(false);
  const [fetchedModels, setFetchedModels] = useState([]);

  useEffect(() => {
    if (open) setDraft(settings);
  }, [open, settings]);

  if (!open) return null;

  const modelList =
    fetchedModels.length > 0
      ? fetchedModels.map((id) => ({ id, label: id }))
      : GEMINI_MODEL_OPTIONS;

  const handleCheckModels = async () => {
    setChecking(true);
    try {
      const list = await fetchAvailableGeminiModels(draft.apiKey);
      setFetchedModels(list);
      onToast?.(`Kết nối thành công! Đã tìm thấy ${list.length} model Gemini khả dụng.`, 'success');
    } catch (err) {
      onToast?.(err.message || 'Không thể kiểm tra API Key.', 'error');
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 no-print"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border-2 p-5 shadow-2xl space-y-5 ${
          isDark
            ? 'bg-slate-900 border-slate-700 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-lg">
            <Settings className="w-5 h-5 text-indigo-400" />
            Cài đặt AI &amp; Hiển thị
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-rose-500/20 hover:text-rose-400 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider opacity-70">
            Nhà cung cấp API
          </label>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'gemini', label: 'Google Gemini (Khuyên dùng)' },
              { id: 'openai', label: 'OpenAI-Compatible' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() =>
                  setDraft((d) => ({
                    ...d,
                    provider: p.id,
                    model: p.id === 'gemini' ? DEFAULT_GEMINI_MODEL : 'gpt-4o-mini',
                  }))
                }
                className={`px-3 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                  draft.provider === p.id
                    ? 'bg-indigo-600 text-white border-indigo-400'
                    : isDark
                    ? 'bg-slate-800 border-slate-700'
                    : 'bg-slate-100 border-slate-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider opacity-70 flex items-center gap-1.5">
            <Key className="w-3.5 h-3.5" /> API Key (chỉ lưu trong trình duyệt máy này)
          </label>
          <div className="flex gap-2">
            <input
              type={showKey ? 'text' : 'password'}
              value={draft.apiKey}
              onChange={(e) => setDraft((d) => ({ ...d, apiKey: e.target.value }))}
              placeholder={draft.provider === 'gemini' ? 'AIzaSy...' : 'sk-...'}
              className={`flex-1 px-3 py-2 rounded-xl border text-sm font-mono outline-none ${
                isDark
                  ? 'bg-slate-950 border-slate-700 focus:border-indigo-500'
                  : 'bg-slate-50 border-slate-300 focus:border-indigo-500'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              className={`px-3 rounded-xl border cursor-pointer ${
                isDark ? 'bg-slate-800 border-slate-700' : 'bg-slate-100 border-slate-300'
              }`}
              title={showKey ? 'Ẩn khóa' : 'Hiện khóa'}
            >
              {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {draft.provider === 'openai' && (
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider opacity-70">Base URL</label>
            <input
              type="text"
              value={draft.customBaseUrl}
              onChange={(e) => setDraft((d) => ({ ...d, customBaseUrl: e.target.value }))}
              className={`w-full px-3 py-2 rounded-xl border text-sm font-mono outline-none ${
                isDark
                  ? 'bg-slate-950 border-slate-700 focus:border-indigo-500'
                  : 'bg-slate-50 border-slate-300 focus:border-indigo-500'
              }`}
            />
          </div>
        )}

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="text-xs font-bold uppercase tracking-wider opacity-70">Model AI</label>
            {draft.provider === 'gemini' && (
              <button
                type="button"
                disabled={checking}
                onClick={handleCheckModels}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer disabled:opacity-60"
              >
                {checking ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <RefreshCw className="w-3 h-3" />
                )}
                Kiểm tra &amp; Lấy model
              </button>
            )}
          </div>
          {draft.provider === 'gemini' ? (
            <select
              value={draft.model}
              onChange={(e) => setDraft((d) => ({ ...d, model: e.target.value }))}
              className={`w-full px-3 py-2 rounded-xl border text-sm outline-none ${
                isDark
                  ? 'bg-slate-950 border-slate-700 focus:border-indigo-500'
                  : 'bg-slate-50 border-slate-300 focus:border-indigo-500'
              }`}
            >
              {!modelList.some((m) => m.id === draft.model) && (
                <option value={draft.model}>{draft.model}</option>
              )}
              {modelList.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              value={draft.model}
              onChange={(e) => setDraft((d) => ({ ...d, model: e.target.value }))}
              className={`w-full px-3 py-2 rounded-xl border text-sm outline-none ${
                isDark
                  ? 'bg-slate-950 border-slate-700 focus:border-indigo-500'
                  : 'bg-slate-50 border-slate-300 focus:border-indigo-500'
              }`}
            />
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-wider opacity-70">
              Số ảnh xử lý song song
            </span>
            <span className="font-mono font-bold text-indigo-400">
              {draft.concurrency} ảnh/lượt
            </span>
          </div>
          <input
            type="range"
            min={1}
            max={6}
            value={draft.concurrency}
            onChange={(e) => setDraft((d) => ({ ...d, concurrency: Number(e.target.value) }))}
            className="w-full accent-indigo-500"
          />
          <p className="text-[11px] opacity-70">
            Mặc định <strong>3 ảnh/lượt</strong>. Đã bật Structured Outputs (JSON Schema), giới hạn <strong>65.536 token đầu ra</strong> và tự động dịch bù khi phát hiện câu thiếu.
          </p>
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-700/40">
          <div className="text-xs font-bold uppercase tracking-wider opacity-70">
            Hiển thị mặc định ở mục Đối chiếu
          </div>
          <div className="flex flex-wrap gap-3 text-sm">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.showPinyin}
                onChange={(e) => setDraft((d) => ({ ...d, showPinyin: e.target.checked }))}
                className="accent-indigo-500 w-4 h-4"
              />
              <span>Hiện Pinyin</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.showTranslation}
                onChange={(e) => setDraft((d) => ({ ...d, showTranslation: e.target.checked }))}
                className="accent-emerald-500 w-4 h-4"
              />
              <span>Hiện nghĩa Việt</span>
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2 rounded-xl text-sm font-semibold cursor-pointer ${
              isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
            }`}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
          >
            <Check className="w-4 h-4" />
            Lưu cài đặt
          </button>
        </div>
      </div>
    </div>
  );
}

// Hộp thoại Lịch sử & Thư mục Đợt
function HistoryModal({
  open,
  batches,
  savedBatchIds,
  folders,
  activeBatchId,
  isDark,
  saveHistoryEnabled,
  draftBatch,
  onClose,
  onSelectBatch,
  onDeleteBatch,
  onRenameBatch,
  onTogglePinBatch,
  onMoveBatchFolder,
  onCreateFolder,
  onDeleteFolder,
  onExportBackup,
  onImportBackup,
}) {
  const [search, setSearch] = useState('');
  const [selectedFolder, setSelectedFolder] = useState('ALL');
  const [newFolderName, setNewFolderName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editingTitle, setEditingTitle] = useState('');
  const fileRef = useRef(null);

  if (!open) return null;

  const visibleBatches = (batches || [])
    .filter((b) => savedBatchIds.has(b.id))
    .filter((b) => {
      if (selectedFolder === 'UNASSIGNED') return !b.folderId;
      if (selectedFolder !== 'ALL') return b.folderId === selectedFolder;
      return true;
    })
    .filter((b) => {
      if (!search.trim()) return true;
      const q = search.trim().toLowerCase();
      return (
        (b.title || '').toLowerCase().includes(q) ||
        (b.images || []).some((im) => (im.rawText || '').toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-4 no-print"
      onClick={onClose}
    >
      <div
        className={`w-full max-w-3xl max-h-[90vh] rounded-2xl border-2 shadow-2xl flex flex-col overflow-hidden ${
          isDark
            ? 'bg-slate-900 border-slate-700 text-slate-100'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b ${
            isDark ? 'border-slate-800 bg-slate-950' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center gap-2 font-bold text-base">
            <History className="w-5 h-5 text-indigo-400" />
            Lịch sử đã lưu ({savedBatchIds.size})
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onExportBackup}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-200 hover:bg-slate-300'
              }`}
            >
              <FileJson className="w-3.5 h-3.5" />
              Xuất JSON
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-200 hover:bg-slate-300'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              Nhập JSON
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackup(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-rose-500/20 hover:text-rose-400 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-3 flex-1 overflow-y-auto">
          {draftBatch && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
                saveHistoryEnabled
                  ? isDark
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : isDark
                  ? 'bg-slate-800/80 border-slate-700 text-slate-300'
                  : 'bg-slate-100 border-slate-300 text-slate-700'
              }`}
            >
              <div className="min-w-0 leading-snug">
                Đợt đang làm <strong>{draftBatch.title}</strong> ({draftBatch.images?.length || 0} ảnh) đang{' '}
                {saveHistoryEnabled ? (
                  <strong className={isDark ? 'text-emerald-400' : 'text-emerald-700'}>
                    chờ LƯU vào lịch sử
                  </strong>
                ) : (
                  <strong>ở chế độ KHÔNG LƯU</strong>
                )}{' '}
                — quyết định cuối cùng được chốt khi bạn bấm <strong>Đợt mới</strong>.
              </div>
              {activeBatchId !== draftBatch.id && (
                <button
                  type="button"
                  onClick={() => {
                    onSelectBatch(draftBatch.id);
                    onClose();
                  }}
                  className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer shrink-0"
                >
                  Quay lại {draftBatch.title}
                </button>
              )}
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 opacity-50" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên đợt hoặc chữ Hán..."
                className={`w-full pl-9 pr-3 py-2 rounded-xl border text-sm outline-none ${
                  isDark
                    ? 'bg-slate-950 border-slate-700 focus:border-indigo-500'
                    : 'bg-slate-50 border-slate-300 focus:border-indigo-500'
                }`}
              />
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newFolderName.trim()) {
                    onCreateFolder(newFolderName.trim());
                    setNewFolderName('');
                  }
                }}
                placeholder="Tên thư mục mới..."
                className={`w-36 sm:w-44 px-3 py-2 rounded-xl border text-xs outline-none ${
                  isDark
                    ? 'bg-slate-950 border-slate-700 focus:border-indigo-500'
                    : 'bg-slate-50 border-slate-300 focus:border-indigo-500'
                }`}
              />
              <button
                type="button"
                onClick={() => {
                  if (!newFolderName.trim()) return;
                  onCreateFolder(newFolderName.trim());
                  setNewFolderName('');
                }}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                Tạo
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'ALL', label: `Tất cả (${savedBatchIds.size})` },
              {
                id: 'UNASSIGNED',
                label: `Chưa phân loại (${batches.filter((b) => savedBatchIds.has(b.id) && !b.folderId).length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedFolder(tab.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                  selectedFolder === tab.id
                    ? 'bg-indigo-600 text-white'
                    : isDark
                    ? 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
            {(folders || []).map((f) => (
              <div
                key={f.id}
                className={`inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full text-xs font-semibold ${
                  selectedFolder === f.id
                    ? 'bg-indigo-600 text-white'
                    : isDark
                    ? 'bg-slate-800 text-slate-300'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedFolder(f.id)}
                  className="inline-flex items-center gap-1 cursor-pointer"
                >
                  <Folder className="w-3 h-3" />
                  {f.name}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteFolder(f.id);
                    if (selectedFolder === f.id) setSelectedFolder('ALL');
                  }}
                  className="p-0.5 rounded-full hover:bg-black/25 cursor-pointer"
                  title="Xóa thư mục"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          {visibleBatches.length === 0 ? (
            <div
              className={`rounded-2xl border border-dashed p-8 text-center text-sm opacity-70 ${
                isDark ? 'border-slate-700' : 'border-slate-300'
              }`}
            >
              Chưa có đợt dịch nào được lưu trong mục này.
            </div>
          ) : (
            <div className="space-y-2">
              {visibleBatches.map((b) => {
                const isActive = b.id === activeBatchId;
                const doneCount = (b.images || []).filter((im) => im.status === 'done').length;
                return (
                  <div
                    key={b.id}
                    className={`rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2 transition ${
                      isActive
                        ? isDark
                          ? 'bg-indigo-500/15 border-indigo-400/70'
                          : 'bg-indigo-50 border-indigo-400'
                        : isDark
                        ? 'bg-slate-950/60 border-slate-800 hover:border-slate-600'
                        : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div
                      className="flex-1 min-w-[200px] cursor-pointer"
                      onClick={() => {
                        onSelectBatch(b.id);
                        onClose();
                      }}
                    >
                      {editingId === b.id ? (
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <input
                            autoFocus
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                onRenameBatch(b.id, editingTitle.trim() || b.title);
                                setEditingId(null);
                              } else if (e.key === 'Escape') setEditingId(null);
                            }}
                            className={`px-2 py-1 rounded border text-sm font-bold flex-1 ${
                              isDark ? 'bg-slate-900 border-indigo-500' : 'bg-white border-indigo-500'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onRenameBatch(b.id, editingTitle.trim() || b.title);
                              setEditingId(null);
                            }}
                            className="p-1 rounded bg-emerald-600 text-white cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          {b.pinned && <Pin className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                          <span className="font-bold text-sm truncate">{b.title}</span>
                          {isActive && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-indigo-600 text-white">
                              Đang mở
                            </span>
                          )}
                        </div>
                      )}
                      <div className="text-[11px] opacity-65 mt-0.5">
                        {b.images?.length || 0} ảnh • {doneCount} đã dịch •{' '}
                        {new Date(b.updatedAt || b.createdAt || Date.now()).toLocaleString('vi-VN')}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      <select
                        value={b.folderId || ''}
                        onChange={(e) => onMoveBatchFolder(b.id, e.target.value || null)}
                        className={`px-2 py-1 rounded-lg text-[11px] border outline-none cursor-pointer ${
                          isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'
                        }`}
                      >
                        <option value="">Không thư mục</option>
                        {(folders || []).map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => onTogglePinBatch(b.id)}
                        className={`p-1.5 rounded-lg cursor-pointer ${
                          b.pinned
                            ? 'text-amber-400 bg-amber-500/15'
                            : isDark
                            ? 'hover:bg-slate-800'
                            : 'hover:bg-slate-200'
                        }`}
                        title={b.pinned ? 'Bỏ ghim' : 'Ghim lên đầu'}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(b.id);
                          setEditingTitle(b.title);
                        }}
                        className={`p-1.5 rounded-lg cursor-pointer ${
                          isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-200'
                        }`}
                        title="Đổi tên đợt"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteBatch(b.id)}
                        className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/20 cursor-pointer"
                        title="Xóa đợt khỏi lịch sử"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 10. CỬA SỔ POPUP TRA CỨU TỪ VỰNG (NỀN ĐẶC 100%, GIẢI THÍCH TÁCH TỪ, RESIZE)
// ============================================================================

function VocabPopupWindow({
  popup,
  liveEntry,
  suggestedCompound,
  isDark,
  isLookingUp,
  lookupError,
  onClose,
  onQuickLookup,
  onSelectCompound,
  onCopy,
}) {
  const [size, setSize] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.popupSize) || 'null');
      if (saved && saved.w >= 260 && saved.h >= 190) return saved;
    } catch {}
    return { w: 350, h: 310 };
  });
  const [pos, setPos] = useState({ x: 24, y: 24 });
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1024,
    h: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));
  const dragRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!popup) return;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
    const pw = Math.min(size.w, vw - 16);
    const ph = Math.min(size.h, vh - 16);

    let x = (popup.rect?.left ?? vw / 2 - pw / 2) + (popup.rect?.width ?? 0) / 2 - pw / 2;
    x = clamp(x, 8, Math.max(8, vw - pw - 8));

    let y = (popup.rect?.bottom ?? vh / 2) + 10;
    if (y + ph > vh - 12) {
      const above = (popup.rect?.top ?? vh / 2) - ph - 10;
      y = above >= 12 ? above : Math.max(12, vh - ph - 12);
    }
    setPos({ x, y });
  }, [popup?.id]);

  if (!popup) return null;

  const entry = liveEntry || popup.entry || {};
  const displayTerm = entry.word || entry.term || '';
  const hasRealMeaning = !isPlaceholderMeaning(entry.meaning);
  const missingDetails = isVocabEntryIncomplete(entry);
  const cleanPos = normalizePosToVi(entry.type || entry.pos || '');
  const cleanHv =
    entry.han_viet && !hasHanChar(entry.han_viet) && entry.han_viet !== '—'
      ? entry.han_viet
      : '';

  // Tính kích thước hiển thị thực tế và hệ số co giãn chữ/khoảng cách (không dùng transform: scale)
  const renderedW = Math.max(200, Math.min(size.w, viewport.w - 16));
  const renderedH = Math.max(150, Math.min(size.h, viewport.h - 24));
  const scale = clamp(Math.sqrt((renderedW / 350) * (renderedH / 310)), 0.85, 1.85);
  const headerScale = clamp(1 + (scale - 1) * 0.25, 0.92, 1.2);
  const sPx = (base) => `${(base * scale).toFixed(1)}px`;
  const hPx = (base) => `${(base * headerScale).toFixed(1)}px`;

  const startMove = (e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    e.preventDefault();
    dragRef.current = {
      type: 'move',
      sx: e.clientX,
      sy: e.clientY,
      ox: pos.x,
      oy: pos.y,
    };
    const onMove = (ev) => {
      const st = dragRef.current;
      if (!st) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      setPos({
        x: clamp(st.ox + (ev.clientX - st.sx), 4, Math.max(4, vw - size.w - 4)),
        y: clamp(st.oy + (ev.clientY - st.sy), 4, Math.max(4, vh - size.h - 4)),
      });
    };
    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResize = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = {
      type: 'resize',
      sx: e.clientX,
      sy: e.clientY,
      ow: size.w,
      oh: size.h,
    };
    const onMove = (ev) => {
      const st = dragRef.current;
      if (!st) return;
      const next = {
        w: clamp(st.ow + (ev.clientX - st.sx), 260, Math.min(600, window.innerWidth - 16)),
        h: clamp(st.oh + (ev.clientY - st.sy), 190, Math.min(560, window.innerHeight - 24)),
      };
      setSize(next);
      try {
        localStorage.setItem(STORAGE_KEYS.popupSize, JSON.stringify(next));
      } catch {}
    };
    const onUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    // [Bản vá QA #2] Dùng bg-slate-900 / bg-white đặc 100% (tương thích Tailwind v3 & v4)
    <div
      data-vocab-popup="true"
      className={`fixed z-[80] rounded-2xl border-2 shadow-2xl flex flex-col overflow-hidden no-print ${
        isDark
          ? 'bg-slate-900 border-indigo-400/70 text-slate-100'
          : 'bg-white border-indigo-500 text-slate-900'
      }`}
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        width: `${renderedW}px`,
        height: `${renderedH}px`,
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
    >
      <div
        onPointerDown={startMove}
        className={`flex items-center justify-between border-b cursor-move select-none shrink-0 ${
          isDark
            ? 'bg-indigo-950/70 border-indigo-500/30'
            : 'bg-indigo-50 border-indigo-200'
        }`}
        style={{ padding: `${hPx(8)} ${hPx(12)}`, gap: hPx(8) }}
      >
        <div className="flex items-center min-w-0" style={{ gap: hPx(6) }}>
          <Move
            className="text-indigo-400 shrink-0"
            style={{ width: hPx(14), height: hPx(14) }}
          />
          <span
            className="font-bold tracking-wide text-indigo-400 truncate"
            style={{ fontSize: hPx(12) }}
          >
            {entry.isLinked ? 'Cụm từ liên kết / Ly hợp' : 'Tra cứu từ vựng'}
          </span>
        </div>
        <div className="flex items-center shrink-0" style={{ gap: hPx(4) }}>
          <button
            type="button"
            onClick={() =>
              onCopy?.(
                `${displayTerm}${entry.baseForm && entry.baseForm !== displayTerm ? ` [Gốc: ${entry.baseForm}]` : ''} (${entry.pinyin || ''})${cleanHv ? ` • Hán-Việt: ${cleanHv}` : ''} — ${entry.meaning || ''}`
              )
            }
            className="rounded-lg hover:bg-indigo-500/20 cursor-pointer"
            style={{ padding: hPx(4) }}
            title="Sao chép thông tin từ"
          >
            <Copy style={{ width: hPx(14), height: hPx(14) }} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg hover:bg-rose-500/20 hover:text-rose-400 cursor-pointer"
            style={{ padding: hPx(4) }}
            title="Đóng (Esc)"
          >
            <X style={{ width: hPx(14), height: hPx(14) }} />
          </button>
        </div>
      </div>

      <div
        className={`flex-1 overflow-y-auto flex flex-col vocab-popup-scroll ${
          isDark ? 'vocab-popup-scroll-dark' : 'vocab-popup-scroll-light'
        }`}
        style={{ padding: sPx(14), gap: sPx(10) }}
      >
        <div
          className="flex items-baseline justify-between flex-wrap"
          style={{ gap: sPx(8) }}
        >
          <span
            className="font-extrabold font-serif tracking-wide break-words"
            style={{ fontSize: sPx(24), lineHeight: 1.25 }}
          >
            {displayTerm}
          </span>
          <span
            className={`rounded-full font-bold ${
              entry.isLinked
                ? isDark
                  ? 'bg-purple-500/25 text-purple-200 border border-purple-400/40'
                  : 'bg-purple-100 text-purple-800 border border-purple-300'
                : isDark
                ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-400/30'
                : 'bg-indigo-100 text-indigo-800 border border-indigo-200'
            }`}
            style={{
              padding: `${sPx(2)} ${sPx(8)}`,
              fontSize: sPx(11),
              lineHeight: 1.35,
            }}
          >
            {cleanPos}
          </span>
        </div>

        {/* [Bản vá QA #3] Hiển thị rõ dạng gốc liền & giải thích cách tách từ cho động từ ly hợp */}
        {entry.sepNote && (
          <div
            className={`leading-relaxed border ${
              isDark
                ? 'bg-purple-500/10 border-purple-400/30 text-purple-200'
                : 'bg-purple-50 border-purple-200 text-purple-900'
            }`}
            style={{
              padding: `${sPx(8)} ${sPx(12)}`,
              fontSize: sPx(11),
              lineHeight: 1.55,
              borderRadius: sPx(12),
            }}
          >
            {entry.baseForm && (
              <div className="font-bold" style={{ marginBottom: sPx(2) }}>
                Dạng gốc:{' '}
                <span className="font-serif" style={{ fontSize: sPx(14) }}>
                  {entry.baseForm}
                </span>
              </div>
            )}
            {entry.sepNote}
          </div>
        )}

        {suggestedCompound &&
          normalizeVocabKey(suggestedCompound.term) !== normalizeVocabKey(displayTerm) && (
            <button
              type="button"
              onClick={() => onSelectCompound?.(suggestedCompound)}
              className={`w-full text-left border flex items-center justify-between cursor-pointer transition ${
                isDark
                  ? 'bg-sky-500/10 border-sky-400/30 text-sky-200 hover:bg-sky-500/20'
                  : 'bg-sky-50 border-sky-300 text-sky-900 hover:bg-sky-100'
              }`}
              style={{
                padding: `${sPx(6)} ${sPx(10)}`,
                fontSize: sPx(11),
                gap: sPx(8),
                borderRadius: sPx(12),
                lineHeight: 1.4,
              }}
            >
              <span className="truncate">
                Thuộc từ ghép:{' '}
                <strong className="font-serif" style={{ fontSize: sPx(12) }}>
                  {suggestedCompound.term}
                </strong>{' '}
                — {suggestedCompound.meaning}
              </span>
              <ArrowRight
                className="shrink-0"
                style={{ width: sPx(14), height: sPx(14) }}
              />
            </button>
          )}

        <div className="grid grid-cols-2" style={{ gap: sPx(8) }}>
          <div
            className={isDark ? 'bg-slate-800/80' : 'bg-slate-100'}
            style={{ padding: `${sPx(6)} ${sPx(10)}`, borderRadius: sPx(12) }}
          >
            <div
              className="uppercase tracking-wider opacity-60 font-bold"
              style={{ fontSize: sPx(10), lineHeight: 1.3 }}
            >
              Pinyin
            </div>
            <div
              className="font-mono font-bold text-indigo-400 break-words"
              style={{ fontSize: sPx(12), marginTop: sPx(2), lineHeight: 1.35 }}
            >
              {entry.pinyin || (isLookingUp ? 'Đang tải...' : '—')}
            </div>
          </div>
          <div
            className={isDark ? 'bg-slate-800/80' : 'bg-slate-100'}
            style={{ padding: `${sPx(6)} ${sPx(10)}`, borderRadius: sPx(12) }}
          >
            <div
              className="uppercase tracking-wider opacity-60 font-bold"
              style={{ fontSize: sPx(10), lineHeight: 1.3 }}
            >
              Hán-Việt
            </div>
            <div
              className={`font-bold break-words ${isDark ? 'text-amber-300' : 'text-amber-700'}`}
              style={{ fontSize: sPx(12), marginTop: sPx(2), lineHeight: 1.35 }}
            >
              {cleanHv || (isLookingUp ? 'Đang tải...' : '—')}
            </div>
          </div>
        </div>

        <div
          className={
            isDark
              ? 'bg-emerald-500/10 border border-emerald-500/25'
              : 'bg-emerald-50 border border-emerald-200'
          }
          style={{
            padding: `${sPx(8)} ${sPx(12)}`,
            borderRadius: sPx(12),
            lineHeight: 1.55,
          }}
        >
          <div
            className="uppercase tracking-wider font-bold text-emerald-500"
            style={{ fontSize: sPx(10), marginBottom: sPx(2), lineHeight: 1.3 }}
          >
            Nghĩa trong ngữ cảnh
          </div>
          {isLookingUp ? (
            <div
              className="flex items-center opacity-85"
              style={{
                gap: sPx(8),
                fontSize: sPx(12),
                paddingTop: sPx(4),
                paddingBottom: sPx(4),
              }}
            >
              <Loader2
                className="animate-spin text-indigo-400 shrink-0"
                style={{ width: sPx(14), height: sPx(14) }}
              />
              Đang tra nhanh từ “{displayTerm}” theo ngữ cảnh...
            </div>
          ) : hasRealMeaning ? (
            <div className="font-medium break-words" style={{ fontSize: sPx(14) }}>
              {entry.meaning}
            </div>
          ) : (
            <div className="opacity-85 italic" style={{ fontSize: sPx(12) }}>
              Chưa có nghĩa chi tiết cho từ này trong dữ liệu ban đầu. Hãy bấm nút{' '}
              <strong>Tra nhanh từ này</strong> bên dưới.
            </div>
          )}
        </div>

        {lookupError && !isLookingUp && (
          <div
            className="bg-rose-500/15 border border-rose-500/40 text-rose-300"
            style={{
              padding: `${sPx(6)} ${sPx(10)}`,
              fontSize: sPx(11),
              borderRadius: sPx(12),
              lineHeight: 1.4,
            }}
          >
            {lookupError}
          </div>
        )}

        <div className="flex items-center" style={{ gap: sPx(8), paddingTop: sPx(2) }}>
          <button
            type="button"
            disabled={isLookingUp}
            onClick={() => onQuickLookup?.(displayTerm, popup.contextSentence || '', true)}
            className={`inline-flex items-center justify-center font-semibold cursor-pointer transition disabled:opacity-60 ${
              missingDetails || !hasRealMeaning
                ? 'flex-1 bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm'
                : isDark
                ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300'
            }`}
            style={{
              gap: sPx(6),
              padding: `${sPx(6)} ${sPx(12)}`,
              fontSize: sPx(12),
              borderRadius: sPx(12),
              lineHeight: 1.35,
            }}
          >
            {isLookingUp ? (
              <Loader2
                className="animate-spin shrink-0"
                style={{ width: sPx(14), height: sPx(14) }}
              />
            ) : (
              <Sparkles
                className="shrink-0"
                style={{ width: sPx(14), height: sPx(14) }}
              />
            )}
            {missingDetails || !hasRealMeaning ? 'Tra nhanh từ này' : 'Tra lại từ này'}
          </button>
        </div>

        {entry.isLinked && (
          <p
            className="opacity-70 flex items-start"
            style={{ fontSize: sPx(11), gap: sPx(6), lineHeight: 1.4 }}
          >
            <Link2
              className="shrink-0 text-purple-400"
              style={{ width: sPx(14), height: sPx(14), marginTop: sPx(2) }}
            />
            Các mảnh của cụm này đang được gạch chân nét đứt tím; bấm vào mảnh nào cũng sẽ mở cùng nghĩa đầy đủ.
          </p>
        )}
      </div>

      <div
        onPointerDown={startResize}
        className="w-4 h-4 absolute right-0.5 bottom-0.5 cursor-nwse-resize flex items-end justify-end p-0.5 opacity-50 hover:opacity-100"
        title="Kéo để thay đổi kích thước ô popup"
      >
        <div className="w-2.5 h-2.5 border-r-2 border-b-2 border-indigo-400 rounded-br-sm" />
      </div>
    </div>
  );
}

// ============================================================================
// 11. PHẦN HIỂN THỊ VĂN BẢN PHỒN THỂ GỐC & ĐỐI CHIẾU
// ============================================================================

function SectionOneDisplay({
  rawText,
  translation,
  settings,
  isDark,
  activeVocabTerm,
  linkedHoverGroup,
  setLinkedHoverGroup,
  onOpenVocab,
  onPatchMissingVocab,
  onPatchMissingPinyin,
  onCompleteMissingTranslation,
  isCompletingTranslation,
  isPatchingVocab,
  isPatchingPinyin,
  completeness,
  pinyinData,
  vocabCoverage,
  vocabTruncated,
}) {
  const showPinyin = settings.showPinyin;
  const pinyinDisplay = settings.pinyinDisplay || 'line';
  const showTranslation = settings.showTranslation;
  const fontSize = clamp(settings.fontSize || 26, 14, 34);
  const layoutMode = settings.layoutMode || 'auto';

  const vocabList = useMemo(
    () => normalizeVocabList(translation?.vocabulary_breakdown || []),
    [translation?.vocabulary_breakdown]
  );

  const singleVocabSorted = useMemo(() => {
    return vocabList
      .filter((v) => !extractLinkedParts(v.term).length && (!v.linked_parts || v.linked_parts.length < 2))
      .sort((a, b) => Array.from(normalizeVocabKey(b.term)).length - Array.from(normalizeVocabKey(a.term)).length);
  }, [vocabList]);

  const singleVocabMap = useMemo(() => {
    const m = new Map();
    for (const v of singleVocabSorted) {
      const nk = normalizeVocabKey(v.term);
      if (nk && !m.has(nk)) m.set(nk, v);
    }
    return m;
  }, [singleVocabSorted]);

  const linkedPatterns = useMemo(() => {
    const list = [];
    const seen = new Set();

    const pushPat = (pat) => {
      if (!pat || !pat.p1 || !pat.p2) return;
      const key = `${normalizeVocabKey(pat.p1)}||${normalizeVocabKey(pat.p2)}`;
      if (seen.has(key)) return;
      seen.add(key);
      list.push(pat);
    };

    for (const v of vocabList) {
      const parts = v.linked_parts?.length >= 2 ? v.linked_parts : extractLinkedParts(v.term);
      if (parts.length >= 2) {
        const isCorr = Array.from(parts[0]).length >= 2 || /liên|cặp|liên kết/i.test(v.pos || v.type || '');
        pushPat({
          groupKey: `ai_${normalizeVocabKey(parts[0])}_${normalizeVocabKey(parts[1])}`,
          p1: parts[0],
          p2: parts[1],
          term: v.term || `${parts[0]}……${parts[1]}`,
          pinyin: v.pinyin || '',
          han_viet: v.han_viet || '',
          pos: v.type || v.pos || (isCorr ? 'Cặp từ liên kết' : 'Động từ ly hợp'),
          meaning: v.meaning || '',
          example: v.example || '',
          maxGap: isCorr ? 60 : 12,
        });
      }
    }

    // [Bản vá QA #3] Sử dụng ALL_SEPARABLE_VERBS gồm cả 打電話, 開玩笑, 發脾氣
    for (const sv of ALL_SEPARABLE_VERBS) {
      pushPat({
        groupKey: `sep_${sv.p1}_${sv.p2}`,
        p1: sv.p1,
        p2: sv.p2,
        term: `${sv.p1}……${sv.p2}`,
        pinyin: sv.pinyin,
        han_viet: sv.hv,
        pos: 'Động từ ly hợp',
        meaning: sv.vi,
        example: '',
        maxGap: 12,
      });
    }

    for (const cp of BUILT_IN_CORRELATIVE_PAIRS) {
      pushPat({
        groupKey: `cor_${cp.p1}_${cp.p2}`,
        p1: cp.p1,
        p2: cp.p2,
        term: `${cp.p1}……${cp.p2}`,
        pinyin: cp.pinyin,
        han_viet: cp.hv,
        pos: 'Cặp từ liên kết',
        meaning: cp.vi,
        example: '',
        maxGap: 60,
      });
    }

    return list;
  }, [vocabList]);

  const blocks = useMemo(() => {
    const parsed = parseStructuredBlocks(rawText);
    if (layoutMode === 'raw') {
      return String(rawText || '')
        .split(/\n{2,}/)
        .map((t) => t.trim())
        .filter(Boolean)
        .map((txt) => ({ type: 'paragraph', text: txt }));
    }
    if (parsed.length > 0) return parsed;
    return translation?.layout_blocks || [];
  }, [rawText, translation?.layout_blocks, layoutMode]);

  const isInsideCompoundGuard = (text, idx, partLen) => {
    for (let start = Math.max(0, idx - 2); start <= idx; start += 1) {
      for (let len = 2; len <= 4; len += 1) {
        const end = start + len;
        if (end <= idx + partLen - 1 || end > text.length) continue;
        if (end < idx + partLen && start === idx) continue;
        const sub = text.slice(start, end);
        if (sub.length > partLen && COMPOUND_GUARD_WORDS.has(sub)) return true;
      }
    }
    return false;
  };

  // [Bản vá QA #3] Ngắt mệnh đề ở dấu phẩy/chấm câu, chọn p1 gần p2 nhất, hỗ trợ lặp AA-B (幫幫忙/聊聊天),
  // và cho phép 早飯/暑假 khi phía trước có trợ từ động thái/số lượng
  const buildLinkedOccurrencesForScope = (scopeText) => {
    const occs = [];
    const adjacentPairs = [];
    const text = String(scopeText || '');
    if (!text) return { occs, adjacentPairs };
    const usedRanges = [];
    const overlaps = (s, e) => usedRanges.some(([a, b]) => s < b && e > a);

    const isHardBreak = (between, maxGap) =>
      maxGap <= 15 ? /[。？！；，,、\n]/.test(between) : /\n/.test(between);

    // Lượt 1: Dạng lặp động từ ly hợp AA-B (VD: 幫幫忙, 聊聊天, 散散步)
    for (const pat of linkedPatterns) {
      if (pat.p1.length === 1 && pat.maxGap <= 15) {
        const dup = `${pat.p1}${pat.p1}${pat.p2}`;
        let dFrom = 0;
        while ((dFrom = text.indexOf(dup, dFrom)) !== -1) {
          if (!overlaps(dFrom, dFrom + dup.length)) {
            const baseForm = `${pat.p1}${pat.p2}`;
            const entry = {
              word: baseForm,
              term: baseForm,
              baseForm,
              sepNote: `Dạng lặp động từ ly hợp (AA-B): "${dup}" từ dạng gốc "${baseForm}".`,
              pinyin: pat.pinyin,
              han_viet: pat.han_viet,
              pos: pat.pos,
              type: pat.pos,
              meaning: pat.meaning,
              example: pat.example || '',
              isLinked: true,
            };
            adjacentPairs.push({ start: dFrom, len: dup.length, entry });
            usedRanges.push([dFrom, dFrom + dup.length]);
          }
          dFrom += dup.length;
        }
      }
    }

    // Lượt 2: Duyệt theo vị trí p2 trước, chọn p1 GẦN p2 NHẤT trong cùng mệnh đề
    for (const pat of linkedPatterns) {
      let p2From = 0;
      while (p2From < text.length) {
        const i2 = text.indexOf(pat.p2, p2From);
        if (i2 === -1) break;
        p2From = i2 + 1;
        if (overlaps(i2, i2 + pat.p2.length)) continue;

        const prefixBeforeP2 = text.slice(Math.max(0, i2 - pat.maxGap - pat.p1.length), i2);
        const hasAspectOrMeasure = /[了過著個次頓場張天點小時分位句段下]/.test(prefixBeforeP2);
        if (
          pat.p2.length === 1 &&
          !hasAspectOrMeasure &&
          isInsideCompoundGuard(text, i2, pat.p2.length)
        ) {
          continue;
        }

        const minStart = Math.max(0, i2 - pat.maxGap - pat.p1.length);
        let searchEnd = i2 - pat.p1.length;
        let matchedI1 = -1;

        while (searchEnd >= minStart) {
          const candI1 = text.lastIndexOf(pat.p1, searchEnd);
          if (candI1 === -1 || candI1 < minStart) break;
          const end1 = candI1 + pat.p1.length;
          const between = text.slice(end1, i2);
          if (isHardBreak(between, pat.maxGap)) break;

          if (
            overlaps(candI1, end1) ||
            (pat.p1.length === 1 && isInsideCompoundGuard(text, candI1, pat.p1.length))
          ) {
            searchEnd = candI1 - 1;
            continue;
          }
          matchedI1 = candI1;
          break;
        }

        if (matchedI1 === -1) continue;
        const end1 = matchedI1 + pat.p1.length;
        const between = text.slice(end1, i2);
        const baseForm = `${pat.p1}${pat.p2}`;
        const instanceId = `${pat.groupKey}_${matchedI1}_${i2}`;
        const sepNote =
          pat.maxGap <= 15
            ? `Động từ ly hợp tách rời: "${pat.p1} [${between}] ${pat.p2}". Dạng gốc là "${baseForm}" — không đặt tân ngữ/trợ từ "了/過" ra sau "${baseForm}".`
            : `Cặp từ liên kết: "${pat.p1} ... ${pat.p2}" nối hai vế câu.`;

        const entry = {
          word: `${pat.p1}……${pat.p2}`,
          term: `${pat.p1}……${pat.p2}`,
          baseForm,
          sepNote,
          pinyin: pat.pinyin,
          han_viet: pat.han_viet,
          pos: pat.pos,
          type: pat.pos,
          meaning: pat.meaning,
          example: pat.example || '',
          isLinked: true,
          linkedGroup: instanceId,
        };

        if (end1 === i2) {
          adjacentPairs.push({
            start: matchedI1,
            len: baseForm.length,
            entry: {
              ...entry,
              word: baseForm,
              term: baseForm,
              pinyin: (pat.pinyin || '').replace(/\s*\.\.\.\s*/g, ' ').trim(),
              han_viet: (pat.han_viet || '').replace(/\s*\.\.\.\s*/g, ' ').trim(),
              isLinked: false,
              sepNote:
                pat.maxGap <= 15
                  ? `Động từ ly hợp dạng gốc "${baseForm}" (có thể tách chèn trợ từ/số lượng giữa "${pat.p1}" và "${pat.p2}").`
                  : '',
            },
          });
          usedRanges.push([matchedI1, i2 + pat.p2.length]);
        } else {
          occs.push({ start: matchedI1, len: pat.p1.length, entry, groupId: instanceId });
          occs.push({ start: i2, len: pat.p2.length, entry, groupId: instanceId });
          usedRanges.push([matchedI1, end1], [i2, i2 + pat.p2.length]);
        }
      }
    }

    return { occs, adjacentPairs };
  };

  // [Bản vá QA #2] Duyệt token theo mảng code point (Array.from) kèm ánh xạ UTF-16 chính xác,
  // dùng IS_PUNCT_CHAR_RE (không cờ /g) và gắn data-vocab-token="true"
  const renderInteractiveLine = (
    lineText,
    { knownLinePinyin = '', forceInlinePinyin = null, isShortOption = false } = {}
  ) => {
    const clean = String(lineText || '');
    if (!clean) return null;

    const effectiveShowPinyin = forceInlinePinyin !== null ? forceInlinePinyin : showPinyin;
    const isRuby = effectiveShowPinyin && pinyinDisplay === 'ruby';
    const isLineMode = effectiveShowPinyin && pinyinDisplay !== 'ruby';

    const hanPinyins = effectiveShowPinyin
      ? pinyinData.getPinyinForLine(clean, knownLinePinyin)
      : [];

    const selectablePinyin = isLineMode
      ? buildSelectablePinyinLine(clean, knownLinePinyin, pinyinData.getPinyinForLine)
      : '';

    const { occs: linkedOccs, adjacentPairs } = buildLinkedOccurrencesForScope(clean);
    const linkedByStart = new Map();
    for (const o of linkedOccs) linkedByStart.set(o.start, o);
    const adjacentByStart = new Map();
    for (const ap of adjacentPairs) adjacentByStart.set(ap.start, ap);

    const charEntries = [];
    {
      let utf16Pos = 0;
      for (const ch of clean) {
        charEntries.push({ ch, start: utf16Pos, end: utf16Pos + ch.length });
        utf16Pos += ch.length;
      }
    }

    const trimmedStr = clean.trim();
    const trimmedHanLen = countHanChars(trimmedStr);
    const isWholeShortWord =
      isShortOption &&
      trimmedHanLen >= 2 &&
      trimmedHanLen <= 4 &&
      trimmedHanLen === Array.from(trimmedStr).length;
    const wholeShortWordEntry = isWholeShortWord
      ? lookupVocabEntry(trimmedStr, vocabList)
      : null;

    const tokens = [];
    let ci = 0;
    let hIdx = 0;
    const consumeHanPinyins = (str) => {
      const arr = [];
      for (const ch of Array.from(str)) {
        if (isHanChar(ch)) {
          arr.push(hanPinyins[hIdx] || '');
          hIdx += 1;
        } else {
          arr.push('');
        }
      }
      return arr;
    };

    const advancePastUtf16 = (fromCi, targetUtf16End) => {
      let nextCi = fromCi;
      while (nextCi < charEntries.length && charEntries[nextCi].start < targetUtf16End) {
        nextCi += 1;
      }
      return nextCi > fromCi ? nextCi : fromCi + 1;
    };

    while (ci < charEntries.length) {
      const utf16Start = charEntries[ci].start;

      const lo = linkedByStart.get(utf16Start);
      if (lo) {
        const txt = clean.slice(utf16Start, utf16Start + lo.len);
        tokens.push({
          kind: 'linked',
          text: txt,
          pinyins: consumeHanPinyins(txt),
          entry: lo.entry,
          groupId: lo.groupId,
        });
        ci = advancePastUtf16(ci, utf16Start + lo.len);
        continue;
      }

      const ap = adjacentByStart.get(utf16Start);
      if (ap) {
        const txt = clean.slice(utf16Start, utf16Start + ap.len);
        const aiOverride = singleVocabMap.get(normalizeVocabKey(txt));
        const mergedEntry =
          aiOverride && !isPlaceholderMeaning(aiOverride.meaning)
            ? {
                ...aiOverride,
                isLinked: Boolean(ap.entry.isLinked || aiOverride.isLinked),
                baseForm: ap.entry.baseForm || aiOverride.baseForm || '',
                sepNote: ap.entry.sepNote || aiOverride.sepNote || '',
              }
            : ap.entry;
        tokens.push({
          kind: ap.entry.isLinked ? 'linked' : 'vocab',
          text: txt,
          pinyins: consumeHanPinyins(txt),
          entry: mergedEntry,
          groupId: ap.entry.linkedGroup || '',
        });
        ci = advancePastUtf16(ci, utf16Start + ap.len);
        continue;
      }

      let matchedVocab = null;
      let matchedLen = 0;
      const maxProbe = Math.min(8, charEntries.length - ci);
      for (let len = maxProbe; len >= 1; len -= 1) {
        const sliceChars = charEntries.slice(ci, ci + len).map((e) => e.ch);
        const firstCh = sliceChars[0];
        const lastCh = sliceChars[sliceChars.length - 1];
        if (IS_PUNCT_CHAR_RE.test(firstCh) || IS_PUNCT_CHAR_RE.test(lastCh)) continue;
        const slice = sliceChars.join('');
        if (!hasHanChar(slice)) continue;
        const found = singleVocabMap.get(normalizeVocabKey(slice));
        if (found) {
          matchedVocab = found;
          matchedLen = len;
          break;
        }
      }

      if (matchedVocab && matchedLen > 0) {
        const txt = charEntries.slice(ci, ci + matchedLen).map((e) => e.ch).join('');
        tokens.push({
          kind: 'vocab',
          text: txt,
          pinyins: consumeHanPinyins(txt),
          entry: matchedVocab,
        });
        ci += matchedLen;
        continue;
      }

      if (isWholeShortWord && ci === 0 && !wholeShortWordEntry) {
        const pys = consumeHanPinyins(trimmedStr);
        tokens.push({
          kind: 'han_miss',
          text: trimmedStr,
          pinyins: pys,
          entry: {
            word: trimmedStr,
            term: trimmedStr,
            pinyin: pys.filter(Boolean).join(' '),
            han_viet: '',
            pos: 'Từ vựng',
            type: 'Từ vựng',
            meaning: '',
            example: '',
          },
        });
        ci = charEntries.length;
        continue;
      }

      const ch = charEntries[ci].ch;
      if (isHanChar(ch)) {
        const py = hanPinyins[hIdx] || pinyinData.fallbackCharMap.get(ch) || '';
        hIdx += 1;
        tokens.push({
          kind: 'han_miss',
          text: ch,
          pinyins: [py],
          entry: {
            word: ch,
            term: ch,
            pinyin: py,
            han_viet: '',
            pos: 'Từ vựng',
            type: 'Từ vựng',
            meaning: '',
            example: '',
          },
        });
      } else {
        tokens.push({ kind: 'plain', text: ch });
      }
      ci += 1;
    }

    const activeKey = normalizeVocabKey(activeVocabTerm);

    const hanContent = (
      <div
        className={`font-serif tracking-wide ${isRuby ? 'leading-[2.15]' : 'leading-relaxed'}`}
        style={{ fontSize: `${fontSize}px` }}
      >
        {tokens.map((tk, idx) => {
          if (tk.kind === 'plain') {
            return <span key={idx}>{tk.text}</span>;
          }
          const isLinked = tk.kind === 'linked';
          const isHoveredLinked = isLinked && tk.groupId && linkedHoverGroup && linkedHoverGroup === tk.groupId;
          const isActivePopup = activeKey && normalizeVocabKey(tk.entry?.term) === activeKey;
          const isVocabMissing = tk.kind === 'han_miss' || isVocabEntryIncomplete(tk.entry);

          const wordContent = isRuby
            ? Array.from(tk.text).map((ch, cIdx) => {
                if (!isHanChar(ch)) return <span key={cIdx}>{ch}</span>;
                const py = tk.pinyins[cIdx] || pinyinData.fallbackCharMap.get(ch) || '';
                return (
                  <ruby
                    key={cIdx}
                    className="inline-flex flex-col-reverse items-center align-baseline mx-[0.04em] leading-none"
                  >
                    <span className="leading-snug">{ch}</span>
                    {py ? (
                      <rt
                        className={`text-[0.44em] font-sans font-medium tracking-tight leading-none mb-[0.16em] select-text ${
                          isDark ? 'text-indigo-300' : 'text-indigo-600'
                        }`}
                      >
                        {py}
                      </rt>
                    ) : (
                      <rt className="text-[0.44em] leading-none mb-[0.16em] opacity-0">·</rt>
                    )}
                  </ruby>
                );
              })
            : tk.text;

          return (
            <span
              key={idx}
              data-vocab-token="true"
              role="button"
              tabIndex={0}
              onMouseEnter={() => {
                if (isLinked && tk.groupId) setLinkedHoverGroup(tk.groupId);
              }}
              onMouseLeave={() => {
                if (isLinked && tk.groupId) setLinkedHoverGroup(null);
              }}
              onClick={(e) => {
                e.stopPropagation();
                onOpenVocab(tk.entry, e.currentTarget.getBoundingClientRect(), clean);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenVocab(tk.entry, e.currentTarget.getBoundingClientRect(), clean);
                }
              }}
              className={`cursor-pointer rounded transition-colors inline-baseline px-[1px] ${
                isLinked
                  ? isHoveredLinked || isActivePopup
                    ? isDark
                      ? 'bg-purple-500/35 text-purple-100 underline decoration-dashed decoration-purple-300 decoration-2 underline-offset-4'
                      : 'bg-purple-200 text-purple-950 underline decoration-dashed decoration-purple-600 decoration-2 underline-offset-4'
                    : isDark
                    ? 'underline decoration-dashed decoration-purple-400/80 decoration-2 underline-offset-4 hover:bg-purple-500/20'
                    : 'underline decoration-dashed decoration-purple-600/80 decoration-2 underline-offset-4 hover:bg-purple-100'
                  : isActivePopup
                  ? isDark
                    ? 'bg-indigo-500/35 text-white ring-1 ring-indigo-400'
                    : 'bg-indigo-200 text-indigo-950 ring-1 ring-indigo-500'
                  : tk.kind === 'vocab' && !isVocabMissing
                  ? isDark
                    ? 'hover:bg-indigo-500/25 decoration-dotted underline decoration-slate-500/70 underline-offset-4'
                    : 'hover:bg-indigo-100 decoration-dotted underline decoration-slate-400 underline-offset-4'
                  : isDark
                  ? 'hover:bg-amber-500/25 decoration-dotted underline decoration-amber-500/50 underline-offset-4'
                  : 'hover:bg-amber-100 decoration-dotted underline decoration-amber-500/60 underline-offset-4'
              }`}
              title={
                isLinked
                  ? `Cụm liên kết: ${tk.entry.term} — bấm để xem nghĩa`
                  : tk.kind === 'han_miss'
                  ? `Bấm để tra nhanh "${tk.text}"`
                  : `${tk.entry.term}${tk.entry.meaning ? `: ${tk.entry.meaning}` : ''}`
              }
            >
              {wordContent}
            </span>
          );
        })}
      </div>
    );

    if (isLineMode && selectablePinyin) {
      return (
        <div>
          <div
            className={`font-sans font-medium select-text mb-0.5 leading-snug tracking-wide ${
              isDark ? 'text-indigo-300/95' : 'text-indigo-600'
            }`}
            style={{ fontSize: `${Math.max(12, Math.round(fontSize * 0.56))}px` }}
          >
            {selectablePinyin}
          </div>
          {hanContent}
        </div>
      );
    }

    return hanContent;
  };

  // [Bản vá QA #7] Gắn data-anchor-id vào từng dòng câu để neo cuộn đúng chỗ đang đọc
  const renderStaggeredText = (paraText, options = {}, anchorPrefix = 'blk') => {
    const pairs = findParagraphSegmentMatches(paraText, translation?.aligned_segments);
    if (pairs.length === 0) {
      return <div data-anchor-id={anchorPrefix}>{renderInteractiveLine(paraText, options)}</div>;
    }

    return (
      <div className="space-y-2.5">
        {pairs.map((pair, idx) => (
          <div key={idx} data-anchor-id={`${anchorPrefix}_s${idx}`} className="space-y-0.5">
            {renderInteractiveLine(pair.zh, {
              ...options,
              knownLinePinyin: pair.pinyin,
            })}
            {showTranslation &&
              (pair.vi ? (
                <div
                  className={`pl-3 border-l-2 leading-relaxed select-text ${
                    isDark
                      ? 'text-emerald-300/95 border-emerald-500/50'
                      : 'text-emerald-800 border-emerald-500/70'
                  }`}
                  style={{ fontSize: `${Math.max(13, Math.round(fontSize * 0.62))}px` }}
                >
                  {pair.vi}
                </div>
              ) : pair.missingVi ? (
                <div className="pl-3 border-l-2 border-amber-500/50 text-xs text-amber-400 italic">
                  (Câu này chưa có bản dịch Việt — bấm “Dịch bù câu thiếu” ở thanh trên)
                </div>
              ) : null)}
          </div>
        ))}
      </div>
    );
  };

  const getQuizGridClass = (blockCols) => {
    if (layoutMode === '1col') return 'grid-cols-1';
    if (layoutMode === '2col') return 'grid-cols-1 md:grid-cols-2';
    if (layoutMode === '3col') return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
    if (blockCols >= 3) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
    if (blockCols === 2) return 'grid-cols-1 md:grid-cols-2';
    return 'grid-cols-1';
  };

  const missingVocabCount = vocabCoverage.missing.length;
  const missingPinyinCount = pinyinData.coverage.missing.length;
  const missingTransCount = completeness?.missingUnits?.length || 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] no-print">
        <div className="flex flex-wrap items-center gap-1.5">
          {completeness && completeness.expectedCount > 0 && (
            <span
              className={`px-2 py-0.5 rounded-full font-semibold ${
                missingTransCount === 0
                  ? isDark
                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                    : 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                  : isDark
                  ? 'bg-rose-500/15 text-rose-300 border border-rose-500/40'
                  : 'bg-rose-50 text-rose-700 border border-rose-300'
              }`}
            >
              Dịch {Math.round(completeness.coverageRatio * 100)}% ({completeness.matchedCount}/
              {completeness.expectedCount} câu)
            </span>
          )}
          <span
            className={`px-2 py-0.5 rounded-full font-semibold ${
              missingPinyinCount === 0
                ? isDark
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-emerald-50 text-emerald-700 border border-emerald-300'
                : isDark
                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                : 'bg-amber-50 text-amber-700 border border-amber-300'
            }`}
          >
            Pinyin {pinyinData.coverage.percent}% ({pinyinData.coverage.covered}/{pinyinData.coverage.total})
          </span>
          <span
            className={`px-2 py-0.5 rounded-full font-semibold ${
              missingVocabCount === 0
                ? isDark
                  ? 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/30'
                  : 'bg-indigo-50 text-indigo-700 border border-indigo-300'
                : isDark
                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                : 'bg-amber-50 text-amber-700 border border-amber-300'
            }`}
          >
            Từ vựng {vocabCoverage.percent}% ({vocabCoverage.covered}/{vocabCoverage.total})
          </span>
          {vocabTruncated && (
            <span
              className={`px-2 py-0.5 rounded-full font-semibold ${
                isDark
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  : 'bg-amber-50 text-amber-800 border border-amber-300'
              }`}
              title="Câu dịch đã đủ 100%, nhưng bảng từ vựng ban đầu bị cắt do bài dài."
            >
              Từ vựng rút gọn
            </span>
          )}
          <span className="hidden sm:inline opacity-65 ml-1">
            Bấm chữ để mở popup (tự tra nhanh nếu thiếu) • Nét đứt tím là từ ly hợp/liên kết
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {missingTransCount > 0 && (
            <button
              type="button"
              disabled={isCompletingTranslation}
              onClick={onCompleteMissingTranslation}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer disabled:opacity-60"
            >
              {isCompletingTranslation ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Languages className="w-3 h-3" />
              )}
              Dịch bù ({missingTransCount} câu)
            </button>
          )}
          {missingVocabCount > 0 && (
            <button
              type="button"
              disabled={isPatchingVocab}
              onClick={onPatchMissingVocab}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold cursor-pointer disabled:opacity-60"
            >
              {isPatchingVocab ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Wand2 className="w-3 h-3" />
              )}
              Bổ sung từ ({missingVocabCount} chữ)
            </button>
          )}
          {missingPinyinCount > 0 && (
            <button
              type="button"
              disabled={isPatchingPinyin}
              onClick={onPatchMissingPinyin}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer disabled:opacity-60"
            >
              {isPatchingPinyin ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Sparkles className="w-3 h-3" />
              )}
              Bổ sung Pinyin
            </button>
          )}
        </div>
      </div>

      <div className="space-y-5">
        {blocks.map((block, bIdx) => {
          if (block.type === 'heading') {
            return (
              <div
                key={bIdx}
                className={`border-b pb-2 font-bold ${isDark ? 'border-slate-700' : 'border-slate-300'}`}
              >
                {renderStaggeredText(block.text, {}, `b${bIdx}`)}
              </div>
            );
          }

          if (block.type === 'table') {
            return (
              <div key={bIdx} className="overflow-x-auto">
                <table
                  className={`w-full border-collapse text-left rounded-xl overflow-hidden ${
                    isDark ? 'border border-slate-700' : 'border border-slate-300'
                  }`}
                >
                  <tbody>
                    {(block.rows || []).map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className={
                          rIdx === 0
                            ? isDark
                              ? 'bg-slate-800/90 font-bold'
                              : 'bg-slate-100 font-bold'
                            : isDark
                            ? 'border-t border-slate-800'
                            : 'border-t border-slate-200'
                        }
                      >
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`px-3 py-2 align-top ${
                              isDark
                                ? 'border-r border-slate-800 last:border-r-0'
                                : 'border-r border-slate-200 last:border-r-0'
                            }`}
                          >
                            {renderStaggeredText(cell, {}, `b${bIdx}_r${rIdx}_c${cIdx}`)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }

          if (block.type === 'kv_list') {
            return (
              <div
                key={bIdx}
                className={`rounded-xl border p-3.5 space-y-2.5 ${
                  isDark ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-50 border-slate-200'
                }`}
              >
                {(block.items || []).map((it, idx) => (
                  <div key={idx} className="space-y-0.5">
                    {renderStaggeredText(`${it.key}：${it.value}`, {}, `b${bIdx}_kv${idx}`)}
                  </div>
                ))}
              </div>
            );
          }

          if (block.type === 'columns') {
            const colsClass =
              layoutMode === '1col'
                ? 'grid-cols-1'
                : block.columns >= 3
                ? 'grid-cols-1 md:grid-cols-3'
                : 'grid-cols-1 md:grid-cols-2';
            return (
              <div key={bIdx} className={`grid ${colsClass} gap-4`}>
                {(block.items || []).map((colText, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl border p-3.5 ${
                      isDark ? 'bg-slate-950/40 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    {renderStaggeredText(colText, {}, `b${bIdx}_col${idx}`)}
                  </div>
                ))}
              </div>
            );
          }

          if (block.type === 'quiz_group') {
            return (
              <div key={bIdx} className={`grid ${getQuizGridClass(block.columns)} gap-3.5`}>
                {(block.questions || []).map((q, qIdx) => {
                  const hasStem = Boolean(q.stem && q.stem.trim());
                  return (
                    <div
                      key={qIdx}
                      className={`rounded-2xl border p-3.5 space-y-2 ${
                        isDark ? 'bg-slate-950/45 border-slate-800' : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {q.label && (
                          <span
                            className={`font-sans font-extrabold shrink-0 mt-0.5 ${
                              isDark ? 'text-indigo-400' : 'text-indigo-600'
                            }`}
                            style={{ fontSize: `${Math.max(15, Math.round(fontSize * 0.72))}px` }}
                          >
                            {q.label}
                          </span>
                        )}
                        <div className="flex-1 min-w-0 space-y-2">
                          {hasStem && (
                            <div>
                              {renderStaggeredText(q.stem, {}, `b${bIdx}_q${qIdx}_stem`)}
                            </div>
                          )}
                          {q.options?.length > 0 && (
                            <div className="space-y-2">
                              {q.options.map((opt, oIdx) => {
                                const optSents = splitChineseSentences(opt.rest);
                                const isMultiSentOpt = optSents.length > 1;
                                const optVi = !isMultiSentOpt
                                  ? findSingleLineTranslation(
                                      `${opt.label} ${opt.rest}`,
                                      translation?.aligned_segments,
                                      opt.label
                                    ) ||
                                    findSingleLineTranslation(
                                      opt.rest,
                                      translation?.aligned_segments,
                                      opt.label
                                    )
                                  : '';
                                const optAnchor = `b${bIdx}_q${qIdx}_o${oIdx}`;
                                return (
                                  <div
                                    key={oIdx}
                                    data-anchor-id={isMultiSentOpt ? undefined : optAnchor}
                                    className="space-y-0.5"
                                  >
                                    <div className="flex items-start gap-2">
                                      <span
                                        className={`font-sans font-bold shrink-0 leading-snug ${
                                          isDark ? 'text-slate-300' : 'text-slate-700'
                                        }`}
                                        style={{
                                          fontSize: `${Math.max(16, Math.round(fontSize * 0.85))}px`,
                                          marginTop: showPinyin ? '0.9em' : '0',
                                        }}
                                      >
                                        {opt.label}
                                      </span>
                                      <div className="flex-1 min-w-0">
                                        {isMultiSentOpt
                                          ? renderStaggeredText(opt.rest, {}, optAnchor)
                                          : renderInteractiveLine(opt.rest, {
                                              isShortOption: true,
                                            })}
                                      </div>
                                    </div>
                                    {showTranslation && !isMultiSentOpt && optVi && (
                                      <div
                                        className={`pl-7 leading-snug select-text ${
                                          isDark ? 'text-emerald-300/95' : 'text-emerald-800'
                                        }`}
                                        style={{ fontSize: `${Math.max(13, Math.round(fontSize * 0.6))}px` }}
                                      >
                                        {optVi}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          }

          return <div key={bIdx}>{renderStaggeredText(block.text, {}, `b${bIdx}`)}</div>;
        })}
      </div>
    </div>
  );
}

// ============================================================================
// 12. ỨNG DỤNG CHÍNH (3 BƯỚC: NẠP ẢNH -> DUYỆT OCR -> DỊCH & TRA CỨU)
// ============================================================================

function MainApp() {
  const [settings, setSettings] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.settings) || '{}');
      const merged = { ...DEFAULT_SETTINGS, ...(isPlainObject(saved) ? saved : {}) };
      if (!merged.model || DEPRECATED_MODELS.has(merged.model)) {
        merged.model = DEFAULT_GEMINI_MODEL;
      }
      if (!localStorage.getItem(STORAGE_KEYS.concurrencyMigratedV3)) {
        merged.concurrency = 3;
        localStorage.setItem(STORAGE_KEYS.concurrencyMigratedV3, '1');
      }
      if (!localStorage.getItem(STORAGE_KEYS.fontSizeMigratedV26)) {
        merged.fontSize = 26;
        localStorage.setItem(STORAGE_KEYS.fontSizeMigratedV26, '1');
      }
      return merged;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  const isDark = settings.theme !== 'light';

  const createEmptyBatch = useCallback(
    (num = 1) => ({
      id: uid('batch'),
      title: `Đợt ${num}`,
      folderId: null,
      pinned: false,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      images: [],
    }),
    []
  );

  const [batches, setBatches] = useState([]);
  const [savedBatchIds, setSavedBatchIds] = useState(() => new Set());
  const [saveHistoryEnabled, setSaveHistoryEnabled] = useState(false);
  const [folders, setFolders] = useState([]);
  const [activeBatchId, setActiveBatchId] = useState(null);
  const [step, setStep] = useState(1);
  const [activeImageId, setActiveImageId] = useState(null);
  const [dbReady, setDbReady] = useState(false);

  const [isDraggingUpload, setIsDraggingUpload] = useState(false);
  // [Bản vá QA #7] Đếm tác vụ song song thay vì chuỗi đơn busyAction
  const [busyCounts, setBusyCounts] = useState({ ocr: 0, translate: 0 });
  const beginJob = useCallback((kind) => {
    setBusyCounts((c) => ({ ...c, [kind]: (c[kind] || 0) + 1 }));
  }, []);
  const endJob = useCallback((kind) => {
    setBusyCounts((c) => ({ ...c, [kind]: Math.max(0, (c[kind] || 0) - 1) }));
  }, []);
  const isBusyOcr = busyCounts.ocr > 0;
  const isBusyTranslate = busyCounts.translate > 0;
  const isBusyAny = isBusyOcr || isBusyTranslate;

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [editorTarget, setEditorTarget] = useState(null);
  const [toast, setToast] = useState(null);
  const [confirmState, setConfirmState] = useState({ open: false });

  const [vocabPopup, setVocabPopup] = useState(null);
  const [linkedHoverGroup, setLinkedHoverGroup] = useState(null);
  const [isLookingUpWord, setIsLookingUpWord] = useState(false);
  const [lookupError, setLookupError] = useState('');

  const [showScrollTop, setShowScrollTop] = useState(false);
  const [editingBatchTitle, setEditingBatchTitle] = useState(false);
  const [batchTitleDraft, setBatchTitleDraft] = useState('');

  // [Bản vá QA #7] Dùng Set theo imageId cho trạng thái Bổ sung từ / Pinyin / Dịch bù
  const [patchingVocabIds, setPatchingVocabIds] = useState(() => new Set());
  const [patchingPinyinIds, setPatchingPinyinIds] = useState(() => new Set());
  const [completingTransIds, setCompletingTransIds] = useState(() => new Set());

  // Refs đồng bộ & cache theo từng ảnh
  const batchesRef = useRef(batches);
  batchesRef.current = batches;
  const savedBatchIdsRef = useRef(savedBatchIds);
  savedBatchIdsRef.current = savedBatchIds;
  const saveHistoryRef = useRef(saveHistoryEnabled);
  saveHistoryRef.current = saveHistoryEnabled;

  const autoFixedViImagesRef = useRef(new Set());
  const wordLookupCacheRef = useRef(new Map());
  const failedLookupKeysRef = useRef(new Set());
  const imageResultCacheRef = useRef(new Map());
  const rescanCountRef = useRef(new Map());

  // [Bản vá QA #2 & #5] Chặn race condition tra từ & hủy request thật theo từng imageId
  const lookupReqIdRef = useRef(0);
  const inFlightControllersRef = useRef(new Map());

  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const headerRef = useRef(null);
  const step3ToolbarRef = useRef(null);
  const cardTopRefs = useRef(new Map());
  const scrollAnchorRef = useRef(null);

  const [headerHeight, setHeaderHeight] = useState(64);
  const [toolbarHeight, setToolbarHeight] = useState(64);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast?.id]);

  // Hủy toàn bộ request nền nếu component unmount
  useEffect(() => {
    return () => {
      for (const ctrl of inFlightControllersRef.current.values()) {
        ctrl.abort();
      }
      inFlightControllersRef.current.clear();
    };
  }, []);

  const invalidateImageCaches = useCallback(
    (imageId) => {
      if (!imageId) return;
      autoFixedViImagesRef.current.delete(imageId);
      imageResultCacheRef.current.delete(imageId);

      const prefix = `${imageId}::`;
      for (const k of Array.from(wordLookupCacheRef.current.keys())) {
        if (k.startsWith(prefix)) wordLookupCacheRef.current.delete(k);
      }
      for (const k of Array.from(failedLookupKeysRef.current.values())) {
        if (k.startsWith(prefix)) failedLookupKeysRef.current.delete(k);
      }

      try {
        for (let i = localStorage.length - 1; i >= 0; i -= 1) {
          const lk = localStorage.key(i);
          if (lk && lk.includes(imageId)) localStorage.removeItem(lk);
        }
      } catch {}

      geminiStrategyCache.delete(settings.model || DEFAULT_GEMINI_MODEL);
      for (const fm of GEMINI_FALLBACK_MODELS) {
        geminiStrategyCache.delete(fm);
      }
    },
    [settings.model]
  );

  // [Bản vá QA #2] Bỏ qua click trên data-vocab-token để không nhấp nháy đóng-rồi-mở popup
  useEffect(() => {
    if (!vocabPopup) return;
    const handleGlobalPointerDown = (e) => {
      const target = e.target;
      if (target && typeof target.closest === 'function') {
        if (
          target.closest('[data-vocab-popup="true"]') ||
          target.closest('[data-vocab-token="true"]')
        ) {
          return;
        }
      }
      setVocabPopup(null);
      setLinkedHoverGroup(null);
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setVocabPopup(null);
        setLinkedHoverGroup(null);
      }
    };
    window.addEventListener('pointerdown', handleGlobalPointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handleGlobalPointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [vocabPopup]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {}
  }, [settings]);

  // Nạp dữ liệu IndexedDB khi mở trang
  useEffect(() => {
    (async () => {
      const [loadedBatches, loadedFolders] = await Promise.all([
        loadAllBatches(),
        loadAllFolders(),
      ]);
      const validBatches = (loadedBatches || []).filter(
        (b) => isPlainObject(b) && b.id && Array.isArray(b.images)
      );
      const sorted = validBatches.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      setFolders((loadedFolders || []).filter((f) => isPlainObject(f) && f.id && f.name));
      const nextSaved = new Set(sorted.map((b) => b.id));
      savedBatchIdsRef.current = new Set(nextSaved);
      setSavedBatchIds(nextSaved);

      const fresh = createEmptyBatch(sorted.length + 1);
      setBatches([fresh, ...sorted]);
      setActiveBatchId(fresh.id);
      setSaveHistoryEnabled(false);
      setDbReady(true);
    })();
  }, [createEmptyBatch]);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 360);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const measure = () => {
      if (headerRef.current) setHeaderHeight(headerRef.current.offsetHeight || 64);
      if (step3ToolbarRef.current) setToolbarHeight(step3ToolbarRef.current.offsetHeight || 64);
    };
    measure();
    window.addEventListener('resize', measure);
    const t = setTimeout(measure, 120);
    return () => {
      window.removeEventListener('resize', measure);
      clearTimeout(t);
    };
  }, [step, settings.stickyToolbar, settings.pinyinDisplay, settings.showPinyin]);

  const activeBatch = useMemo(
    () => batches.find((b) => b.id === activeBatchId) || batches[0] || null,
    [batches, activeBatchId]
  );

  const activeImages = activeBatch?.images || [];
  const activeImage = useMemo(() => {
    if (!activeImages.length) return null;
    return activeImages.find((im) => im.id === activeImageId) || activeImages[0];
  }, [activeImages, activeImageId]);

  const draftBatch = useMemo(
    () => batches.find((b) => !savedBatchIds.has(b.id)) || null,
    [batches, savedBatchIds]
  );

  const isViewingSavedBatch = Boolean(activeBatch && savedBatchIds.has(activeBatch.id));

  const activePinyinData = useMemo(
    () => buildContextualPinyinData(activeImage?.rawText || '', activeImage?.translation),
    [activeImage?.rawText, activeImage?.translation, activeImage?.revision]
  );

  const activeVocabCoverage = useMemo(
    () =>
      computeVocabCoverage(
        activeImage?.rawText || '',
        normalizeVocabList(activeImage?.translation?.vocabulary_breakdown || [])
      ),
    [activeImage?.rawText, activeImage?.translation?.vocabulary_breakdown, activeImage?.revision]
  );

  const activeCompleteness = useMemo(
    () =>
      checkTranslationCompleteness(
        activeImage?.rawText || '',
        activeImage?.translation,
        activeImage?.finishReason || ''
      ),
    [activeImage?.rawText, activeImage?.translation, activeImage?.finishReason, activeImage?.revision]
  );

  const updateBatchById = useCallback((batchId, updater) => {
    setBatches((prev) =>
      prev.map((b) => {
        if (b.id !== batchId) return b;
        const updated = {
          ...(typeof updater === 'function' ? updater(b) : updater),
          updatedAt: Date.now(),
        };
        if (savedBatchIdsRef.current.has(batchId)) {
          queueMicrotask(() => {
            saveBatchToDb(updated);
          });
        }
        return updated;
      })
    );
  }, []);

  const updateImageInBatch = useCallback(
    (batchId, imageId, patch) => {
      updateBatchById(batchId, (b) => ({
        ...b,
        images: (b.images || []).map((im) => {
          if (im.id !== imageId) return im;
          const next = typeof patch === 'function' ? patch(im) : patch;
          return { ...im, ...next };
        }),
      }));
    },
    [updateBatchById]
  );

  // [Bản vá QA #7] Neo cuộn vào DÒNG/ĐOẠN ĐẦU TIÊN nhìn thấy dưới thanh sticky
  const updateSettingsWithAnchor = useCallback(
    (patch) => {
      if (step === 3 && activeImage) {
        const stickyBottom =
          (settings.stickyToolbar ? headerHeight + toolbarHeight : headerHeight) + 8;
        const candidates = Array.from(document.querySelectorAll('[data-anchor-id]'));
        const firstVisible = candidates.find((el) => {
          const r = el.getBoundingClientRect();
          return r.bottom > stickyBottom && r.top < window.innerHeight;
        });
        if (firstVisible) {
          scrollAnchorRef.current = {
            anchorId: firstVisible.getAttribute('data-anchor-id'),
            topBefore: firstVisible.getBoundingClientRect().top,
          };
        } else {
          const cardEl = cardTopRefs.current.get(activeImage.id);
          if (cardEl) {
            scrollAnchorRef.current = {
              fallbackImageId: activeImage.id,
              topBefore: cardEl.getBoundingClientRect().top,
            };
          }
        }
      }
      setSettings((prev) => ({ ...prev, ...(typeof patch === 'function' ? patch(prev) : patch) }));
    },
    [step, activeImage, settings.stickyToolbar, headerHeight, toolbarHeight]
  );

  useLayoutEffect(() => {
    const anchor = scrollAnchorRef.current;
    if (!anchor) return;
    scrollAnchorRef.current = null;
    let el = null;
    if (anchor.anchorId) {
      const escapedId =
        typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
          ? CSS.escape(anchor.anchorId)
          : String(anchor.anchorId).replace(/["\\]/g, '\\$&');
      el = document.querySelector(`[data-anchor-id="${escapedId}"]`);
    } else if (anchor.fallbackImageId) {
      el = cardTopRefs.current.get(anchor.fallbackImageId);
    }
    if (!el) return;
    const delta = el.getBoundingClientRect().top - anchor.topBefore;
    if (Math.abs(delta) > 1) {
      window.scrollBy({ top: delta, behavior: 'instant' });
    }
  }, [
    settings.layoutMode,
    settings.showPinyin,
    settings.pinyinDisplay,
    settings.showTranslation,
    settings.fontSize,
  ]);

  // Nạp ảnh từ File/Paste/Camera
  const handleAddFiles = useCallback(
    async (fileList) => {
      if (!activeBatch) return;
      const files = Array.from(fileList || []).filter(isImageFile);
      if (files.length === 0) {
        showToast('Không tìm thấy tệp ảnh hợp lệ nào.', 'warning');
        return;
      }
      const remain = MAX_IMAGES_PER_BATCH - (activeBatch.images?.length || 0);
      if (remain <= 0) {
        showToast(`Mỗi đợt tối đa ${MAX_IMAGES_PER_BATCH} ảnh. Hãy tạo Đợt mới!`, 'warning');
        return;
      }
      const slice = files.slice(0, remain);
      const newItems = [];
      for (const file of slice) {
        try {
          const dataUrl = await readFileAsDataUrl(file);
          newItems.push({
            id: uid('img'),
            name: file.name || `Anh_${Date.now()}.png`,
            dataUrl,
            rawText: '',
            translation: null,
            status: 'idle',
            isRefreshing: false,
            vocabTruncated: false,
            revision: 0,
            lastRescanAt: null,
            finishReason: '',
            statusNote: '',
            errorMsg: '',
          });
        } catch (err) {
          showToast(err.message || 'Lỗi đọc ảnh.', 'error');
        }
      }
      if (newItems.length > 0) {
        updateBatchById(activeBatch.id, (b) => ({
          ...b,
          images: [...(b.images || []), ...newItems],
        }));
        if (!activeImageId) setActiveImageId(newItems[0].id);
        showToast(`Đã nạp ${newItems.length} ảnh vào ${activeBatch.title}.`, 'success');
      }
    },
    [activeBatch, activeImageId, showToast, updateBatchById]
  );

  // Dán ảnh Ctrl+V
  useEffect(() => {
    const onPaste = (e) => {
      if (step !== 1) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const items = Array.from(e.clipboardData?.items || []);
      const imgFiles = items
        .filter((it) => it.kind === 'file' && it.type.startsWith('image/'))
        .map((it) => it.getAsFile())
        .filter(Boolean);
      if (imgFiles.length > 0) {
        e.preventDefault();
        handleAddFiles(imgFiles);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [step, handleAddFiles]);

  // [Bản vá QA #7] Đồng bộ savedBatchIdsRef NGAY LẬP TỨC trước await saveBatchToDb
  const handleNewBatch = async () => {
    const curDraft = batchesRef.current.find((b) => !savedBatchIdsRef.current.has(b.id));
    const nextSaved = new Set(savedBatchIdsRef.current);
    let keptBatches = batchesRef.current.filter((b) => savedBatchIdsRef.current.has(b.id));

    if (curDraft && (curDraft.images?.length || 0) > 0 && saveHistoryRef.current) {
      nextSaved.add(curDraft.id);
      savedBatchIdsRef.current = new Set(nextSaved);
      await saveBatchToDb(curDraft);
      keptBatches = [curDraft, ...keptBatches];
      showToast(`Đã lưu "${curDraft.title}" vào lịch sử và mở đợt mới.`, 'success');
    } else if (curDraft && (curDraft.images?.length || 0) > 0 && !saveHistoryRef.current) {
      // Hủy mọi tác vụ nền của đợt nháp sắp bị bỏ
      for (const im of curDraft.images || []) {
        inFlightControllersRef.current.get(im.id)?.abort();
        inFlightControllersRef.current.delete(im.id);
      }
      showToast(`Đã bỏ qua "${curDraft.title}" (không lưu) và mở đợt mới.`, 'warning');
    }

    const fresh = createEmptyBatch(nextSaved.size + 1);
    savedBatchIdsRef.current = new Set(nextSaved);
    saveHistoryRef.current = false;
    setSavedBatchIds(nextSaved);
    setBatches([fresh, ...keptBatches]);
    setActiveBatchId(fresh.id);
    setActiveImageId(null);
    setSaveHistoryEnabled(false);
    setStep(1);
    setVocabPopup(null);
  };

  const handleToggleSaveHistory = () => {
    setSaveHistoryEnabled((prev) => {
      const next = !prev;
      saveHistoryRef.current = next;
      showToast(
        next
          ? 'Đã đánh dấu LƯU: Đợt này sẽ được lưu vào lịch sử khi bấm "Đợt mới".'
          : 'Đã chuyển sang KHÔNG LƯU: Đợt này sẽ không được lưu khi bấm "Đợt mới".',
        next ? 'success' : 'warning'
      );
      return next;
    });
  };

  const ensureApiKey = () => {
    if (!settings.apiKey?.trim()) {
      showToast('Vui lòng nhập API Key trong "Cài đặt AI" trước khi quét & dịch.', 'warning');
      setSettingsOpen(true);
      return false;
    }
    return true;
  };

  const runWithConcurrency = async (items, limit, worker) => {
    const safeLimit = Math.max(1, Math.min(limit || 3, items.length || 1));
    let cursor = 0;
    const workers = Array.from({ length: safeLimit }, async () => {
      while (cursor < items.length) {
        const idx = cursor;
        cursor += 1;
        await worker(items[idx], idx);
      }
    });
    await Promise.all(workers);
  };

  // Bước 2: OCR toàn bộ hoặc 1 ảnh (có đếm tác vụ song song & AbortController)
  const handleRunOcrAll = async (onlyImageId = null, forceRefresh = false, overrideDataUrl = null) => {
    if (!activeBatch || !ensureApiKey()) return;
    const targets = onlyImageId
      ? activeImages.filter((im) => im.id === onlyImageId)
      : activeImages.filter((im) => !im.rawText?.trim() || forceRefresh);

    if (targets.length === 0) {
      setStep(2);
      return;
    }

    beginJob('ocr');
    if (!onlyImageId) setStep(2);
    const bId = activeBatch.id;
    let okCount = 0;

    try {
      await runWithConcurrency(targets, settings.concurrency || 3, async (im) => {
        if (forceRefresh) invalidateImageCaches(im.id);
        const attempt = forceRefresh ? (rescanCountRef.current.get(im.id) || 0) + 1 : 0;
        if (forceRefresh) rescanCountRef.current.set(im.id, attempt);

        inFlightControllersRef.current.get(im.id)?.abort();
        const jobCtrl = new AbortController();
        inFlightControllersRef.current.set(im.id, jobCtrl);

        updateImageInBatch(bId, im.id, {
          status: im.rawText ? im.status : 'processing',
          isRefreshing: true,
          statusNote: forceRefresh ? 'Đang quét OCR lại...' : 'Đang quét OCR...',
          errorMsg: '',
        });
        try {
          const text = await callOcrOnlyApi(overrideDataUrl || im.dataUrl, settings, {
            forceRefresh,
            retryAttempt: attempt,
            signal: jobCtrl.signal,
            onStatus: (note) => {
              if (!jobCtrl.signal.aborted) updateImageInBatch(bId, im.id, { statusNote: note });
            },
          });
          if (jobCtrl.signal.aborted) return;
          if (!text.trim()) throw new Error('Không trích xuất được chữ nào từ ảnh.');
          updateImageInBatch(bId, im.id, {
            rawText: text,
            status: im.translation ? 'done' : 'idle',
            isRefreshing: false,
            statusNote: '',
            errorMsg: '',
          });
          okCount += 1;
        } catch (err) {
          if (jobCtrl.signal.aborted || err?.isUserAbort) return;
          updateImageInBatch(bId, im.id, {
            status: im.translation ? 'done' : im.rawText ? 'idle' : 'error',
            isRefreshing: false,
            statusNote: '',
            errorMsg: err.message || 'Lỗi OCR.',
          });
        } finally {
          if (inFlightControllersRef.current.get(im.id) === jobCtrl) {
            inFlightControllersRef.current.delete(im.id);
          }
        }
      });

      if (okCount > 0 || targets.length > 0) {
        showToast(
          `Hoàn tất quét OCR ${okCount}/${targets.length} ảnh.`,
          okCount > 0 ? 'success' : 'error'
        );
      }
    } finally {
      endJob('ocr');
    }
  };

  // Gộp 1 lượt: OCR + Dịch đủ 100% + Completeness Check + AbortController + Validation + allowShorter
  const handleRunTranslateAll = async (
    onlyImageId = null,
    preferExistingRaw = false,
    { forceRefresh = false, overrideDataUrl = null, allowShorter = false } = {}
  ) => {
    if (!activeBatch || !ensureApiKey()) return;
    const isSingle = Boolean(onlyImageId);
    const targets = isSingle
      ? activeImages.filter((im) => im.id === onlyImageId)
      : activeImages.filter((im) => im.status !== 'done' || !im.translation || forceRefresh);

    const listToRun = targets.length > 0 ? targets : isSingle ? [] : activeImages;

    if (listToRun.length === 0) {
      setStep(3);
      return;
    }

    beginJob('translate');
    if (!isSingle) setStep(3);
    const bId = activeBatch.id;
    const isSequential = activeImages.length > 1;
    let okCount = 0;

    if (isSingle && !activeImageId) setActiveImageId(onlyImageId);

    try {
      await runWithConcurrency(listToRun, settings.concurrency || 3, async (im) => {
        const hasValidOld = Boolean(im.translation && im.rawText?.trim());
        const nextRetryCount = forceRefresh ? (rescanCountRef.current.get(im.id) || 0) + 1 : 0;

        if (forceRefresh) {
          invalidateImageCaches(im.id);
          rescanCountRef.current.set(im.id, nextRetryCount);
          if (vocabPopup?.imageId === im.id) {
            setVocabPopup(null);
          }
        }

        // [Bản vá QA #5] Hủy request cũ của ảnh này nếu còn chạy và cấp AbortController mới
        inFlightControllersRef.current.get(im.id)?.abort();
        const jobCtrl = new AbortController();
        inFlightControllersRef.current.set(im.id, jobCtrl);

        updateImageInBatch(bId, im.id, {
          status: hasValidOld ? 'done' : 'processing',
          isRefreshing: true,
          statusNote: forceRefresh
            ? `Đang quét & dịch lại (lần ${nextRetryCount})...`
            : preferExistingRaw && im.rawText?.trim()
            ? 'Đang dịch đầy đủ 100%...'
            : 'Đang quét & dịch đủ câu...',
          errorMsg: '',
        });

        try {
          const useRaw = preferExistingRaw && !forceRefresh && Boolean(im.rawText?.trim());
          const sourceDataUrl = overrideDataUrl || im.dataUrl;

          const res = useRaw
            ? await callTranslateTextApi(im.rawText, settings, {
                forceRefresh,
                retryAttempt: nextRetryCount,
                signal: jobCtrl.signal,
                onStatus: (note) => {
                  if (!jobCtrl.signal.aborted) updateImageInBatch(bId, im.id, { statusNote: note });
                },
              })
            : await callCombinedOcrAndTranslateApi(sourceDataUrl, settings, isSequential, {
                forceRefresh,
                retryAttempt: nextRetryCount,
                signal: jobCtrl.signal,
                onStatus: (note) => {
                  if (!jobCtrl.signal.aborted) updateImageInBatch(bId, im.id, { statusNote: note });
                },
              });

          if (jobCtrl.signal.aborted) return;

          // Khi vừa Crop ảnh nhỏ hơn (allowShorter = true), không áp ngưỡng giữ 45% số chữ Hán cũ
          const checkValid = validateTranslationPayload(
            res,
            hasValidOld && !allowShorter ? im.rawText : '',
            { allowShorter }
          );
          if (!checkValid.valid) {
            throw new Error(`Kết quả mới không hợp lệ (${checkValid.reason}).`);
          }

          const completeness = checkTranslationCompleteness(
            res.rawText,
            res.translation,
            res.finishReason
          );

          const nextRev = (im.revision || 0) + 1;
          imageResultCacheRef.current.set(im.id, {
            revision: nextRev,
            rawText: res.rawText,
            translation: res.translation,
            updatedAt: Date.now(),
          });

          updateImageInBatch(bId, im.id, {
            rawText: res.rawText || im.rawText,
            translation: res.translation,
            status: 'done',
            isRefreshing: false,
            vocabTruncated: Boolean(res.vocabTruncated),
            revision: nextRev,
            lastRescanAt: Date.now(),
            finishReason: res.finishReason || 'STOP',
            statusNote: '',
            errorMsg: '',
          });

          if (isSingle) {
            const vocabCnt = res.translation.vocabulary_breakdown?.length || 0;
            const pct = Math.round(completeness.coverageRatio * 100);
            showToast(
              `${forceRefresh ? 'Đã quét & dịch lại thành công' : 'Hoàn tất'}: ${completeness.matchedCount}/${completeness.expectedCount} câu (${pct}%) • ${vocabCnt} từ vựng.`,
              completeness.isComplete ? 'success' : 'warning'
            );
          }

          okCount += 1;
        } catch (err) {
          if (jobCtrl.signal.aborted || err?.isUserAbort) return;
          updateImageInBatch(bId, im.id, {
            status: hasValidOld ? 'done' : 'error',
            isRefreshing: false,
            statusNote: '',
            errorMsg: err.message || 'Lỗi xử lý AI.',
          });
          if (isSingle) {
            showToast(err.message || 'Không thể quét & dịch lại ảnh này.', 'error');
          }
        } finally {
          if (inFlightControllersRef.current.get(im.id) === jobCtrl) {
            inFlightControllersRef.current.delete(im.id);
          }
        }
      });

      if (!isSingle && okCount > 0) {
        showToast(`Đã hoàn tất dịch ${okCount}/${listToRun.length} ảnh.`, 'success');
      }
      if (!isSingle && activeImages[0] && !activeImageId) setActiveImageId(activeImages[0].id);
    } finally {
      endJob('translate');
    }
  };

  // [Bản vá QA #7] Dịch bù theo từng imageId độc lập (Set)
  const handleCompleteMissingTranslation = async (imageId) => {
    if (!activeBatch || !ensureApiKey()) return;
    const reqBatchId = activeBatch.id;
    const im = activeImages.find((x) => x.id === imageId);
    if (!im || !im.rawText || completingTransIds.has(im.id)) return;

    const comp = checkTranslationCompleteness(im.rawText, im.translation, im.finishReason || '');
    if (comp.missingUnits.length === 0) {
      showToast('Tất cả câu đã được dịch đầy đủ.', 'success');
      return;
    }

    const reqImageId = im.id;
    setCompletingTransIds((prev) => {
      const next = new Set(prev);
      next.add(reqImageId);
      return next;
    });
    try {
      const additions = await callCompleteMissingSegmentsApi(
        im.rawText,
        comp.missingUnits,
        settings,
        {
          temperature: 0.45,
          bypassStrategyCache: true,
        }
      );
      if (additions.length === 0) {
        showToast('AI chưa trả về câu dịch bù nào mới, hãy thử bấm "Quét & Dịch lại".', 'warning');
        return;
      }
      const nextSegs = mergeAlignedSegments(
        im.rawText,
        im.translation?.aligned_segments || [],
        additions
      );
      updateImageInBatch(reqBatchId, reqImageId, (prev) => ({
        finishReason: 'STOP',
        revision: (prev.revision || 0) + 1,
        translation: {
          ...(prev.translation || {}),
          aligned_segments: nextSegs,
        },
      }));
      showToast(`Đã dịch bù thành công ${additions.length} câu còn thiếu!`, 'success');
    } catch (err) {
      showToast(err.message || 'Lỗi khi dịch bù câu thiếu.', 'error');
    } finally {
      setCompletingTransIds((prev) => {
        const next = new Set(prev);
        next.delete(reqImageId);
        return next;
      });
    }
  };

  // [Bản vá QA #2 & #3] Chặn race condition bằng lookupReqIdRef & giữ nguyên isLinked / baseForm / sepNote
  const handleQuickWordLookup = useCallback(
    async (rawWord, contextSentence = '', isManualForce = false) => {
      if (!activeBatch || !activeImage) return;
      const reqImageId = activeImage.id;
      const reqBatchId = activeBatch.id;
      const word = String(rawWord || '').trim();
      const normKey = normalizeVocabKey(word);
      if (!normKey) return;

      const cacheKey = `${reqImageId}::${normKey}`;
      if (
        !isManualForce &&
        (wordLookupCacheRef.current.has(cacheKey) || failedLookupKeysRef.current.has(cacheKey))
      ) {
        return;
      }
      if (!settings.apiKey?.trim()) {
        setLookupError('Chưa có API Key — mở Cài đặt AI để tra nhanh từ này.');
        return;
      }

      const reqId = ++lookupReqIdRef.current;
      setIsLookingUpWord(true);
      setLookupError('');

      try {
        const freshEntry = await callQuickWordLookupApi(word, contextSentence || word, settings);
        wordLookupCacheRef.current.set(cacheKey, freshEntry);
        failedLookupKeysRef.current.delete(cacheKey);
        updateImageInBatch(reqBatchId, reqImageId, (prev) => ({
          translation: {
            ...(prev.translation || {}),
            vocabulary_breakdown: mergeVocabLists(prev.translation?.vocabulary_breakdown || [], [
              freshEntry,
            ]),
          },
        }));
        setVocabPopup((prev) => {
          if (
            !prev ||
            prev.imageId !== reqImageId ||
            normalizeVocabKey(prev.entry?.term) !== normKey
          ) {
            return prev;
          }
          return {
            ...prev,
            entry: {
              ...freshEntry,
              word: prev.entry?.isLinked ? prev.entry.word || freshEntry.word : freshEntry.word,
              term: prev.entry?.isLinked ? prev.entry.term || freshEntry.term : freshEntry.term,
              isLinked: Boolean(
                prev.entry?.isLinked || freshEntry.isLinked || freshEntry.linked_parts?.length >= 2
              ),
              baseForm: prev.entry?.baseForm || freshEntry.baseForm || '',
              sepNote: prev.entry?.sepNote || freshEntry.sepNote || '',
            },
          };
        });
      } catch (err) {
        failedLookupKeysRef.current.add(cacheKey);
        if (lookupReqIdRef.current === reqId) {
          setLookupError(err.message || 'Không thể tra nhanh từ này.');
        }
      } finally {
        if (lookupReqIdRef.current === reqId) {
          setIsLookingUpWord(false);
        }
      }
    },
    [activeBatch, activeImage, settings, updateImageInBatch]
  );

  // Mở popup tra cứu từ — giữ nguyên cờ isLinked/baseForm/sepNote & chống stale spinner
  const handleOpenVocab = useCallback(
    (entry, rect, contextSentence = '') => {
      if (!entry || !activeImage) return;
      const term = entry.word || entry.term || '';
      const normKey = normalizeVocabKey(term);
      const cacheKey = `${activeImage.id}::${normKey}`;
      const cached = wordLookupCacheRef.current.get(cacheKey);
      const liveFromList = lookupVocabEntry(term, activeImage.translation?.vocabulary_breakdown || []);
      const mergedBase = cached || liveFromList || entry;
      const bestEntry = {
        ...mergedBase,
        word: entry.isLinked ? entry.word || mergedBase.word : mergedBase.word || mergedBase.term,
        term: entry.isLinked ? entry.term || mergedBase.term : mergedBase.term || mergedBase.word,
        isLinked: Boolean(
          entry.isLinked || mergedBase.isLinked || mergedBase.linked_parts?.length >= 2
        ),
        baseForm: entry.baseForm || mergedBase.baseForm || '',
        sepNote: entry.sepNote || mergedBase.sepNote || '',
      };

      // Hủy hiệu ứng spinner/lỗi của lượt tra trước nếu đang mở từ mới
      lookupReqIdRef.current += 1;
      setIsLookingUpWord(false);
      setLookupError('');
      setVocabPopup({
        id: uid('pop'),
        imageId: activeImage.id,
        entry: bestEntry,
        rect,
        contextSentence: contextSentence || term,
      });

      if (
        isVocabEntryIncomplete(bestEntry) &&
        !failedLookupKeysRef.current.has(cacheKey) &&
        settings.apiKey?.trim()
      ) {
        handleQuickWordLookup(term, contextSentence || term, false);
      }
    },
    [activeImage, settings.apiKey, handleQuickWordLookup]
  );

  // Tự động chuẩn hóa các mục Hán-Việt / Từ loại còn sót chữ Hán
  useEffect(() => {
    if (step !== 3 || !activeBatch || !activeImage || activeImage.status !== 'done') return;
    if (!settings.apiKey?.trim()) return;
    if (autoFixedViImagesRef.current.has(activeImage.id)) return;

    const vocab = activeImage.translation?.vocabulary_breakdown || [];
    const badEntries = vocab.filter(isVocabNeedingViFix);
    if (badEntries.length === 0) return;

    autoFixedViImagesRef.current.add(activeImage.id);
    const bId = activeBatch.id;
    const imId = activeImage.id;

    (async () => {
      try {
        const fixed = await callFixVocabViApi(badEntries, settings);
        if (!Array.isArray(fixed) || fixed.length === 0) return;
        const fixMap = new Map(
          fixed
            .filter((it) => isPlainObject(it) && (it.word || it.t))
            .map((it) => [normalizeVocabKey(it.word || it.t), it])
        );
        updateImageInBatch(bId, imId, (prev) => {
          const curVocab = Array.isArray(prev.translation?.vocabulary_breakdown)
            ? prev.translation.vocabulary_breakdown
            : [];
          const nextVocab = curVocab.map((v) => {
            if (!isPlainObject(v)) return v;
            const rep = fixMap.get(normalizeVocabKey(v.word || v.term));
            if (!rep) return v;
            const hv = String(rep.han_viet || rep.h || '').trim();
            const pos = normalizePosToVi(rep.type || rep.l || v.pos);
            return {
              ...v,
              han_viet: hv && !hasHanChar(hv) ? hv : v.han_viet,
              pos,
              type: pos,
            };
          });
          return {
            translation: { ...prev.translation, vocabulary_breakdown: nextVocab },
          };
        });
      } catch {
        // Bỏ qua lỗi chuẩn hóa nền
      }
    })();
  }, [step, activeBatch?.id, activeImage?.id, activeImage?.status, settings.apiKey, updateImageInBatch]);

  // [Bản vá QA #7] Bổ sung từ vựng theo Set imageId
  const handlePatchMissingVocab = async (targetImageId = null) => {
    if (!activeBatch || !ensureApiKey()) return;
    const im = targetImageId
      ? activeImages.find((x) => x.id === targetImageId)
      : activeImage;
    if (!im || patchingVocabIds.has(im.id)) return;

    const cov = computeVocabCoverage(
      im.rawText || '',
      normalizeVocabList(im.translation?.vocabulary_breakdown || [])
    );
    if (cov.missing.length === 0) {
      showToast('Tất cả chữ Hán trong ảnh đã có trong bảng từ vựng.', 'success');
      return;
    }

    const reqBatchId = activeBatch.id;
    const reqImageId = im.id;
    setPatchingVocabIds((prev) => {
      const next = new Set(prev);
      next.add(reqImageId);
      return next;
    });
    try {
      const additions = await callMissingVocabApi(im.rawText, cov.missing, settings);
      updateImageInBatch(reqBatchId, reqImageId, (prev) => ({
        vocabTruncated: false,
        translation: {
          ...(prev.translation || {}),
          vocabulary_breakdown: mergeVocabLists(
            prev.translation?.vocabulary_breakdown || [],
            additions
          ),
        },
      }));
      showToast(`Đã bổ sung ${additions.length} từ/cụm từ còn thiếu.`, 'success');
    } catch (err) {
      showToast(err.message || 'Không thể bổ sung từ thiếu.', 'error');
    } finally {
      setPatchingVocabIds((prev) => {
        const next = new Set(prev);
        next.delete(reqImageId);
        return next;
      });
    }
  };

  // [Bản vá QA #7] Bổ sung Pinyin theo Set imageId
  const handlePatchMissingPinyin = async (targetImageId = null) => {
    if (!activeBatch || !ensureApiKey()) return;
    const im = targetImageId
      ? activeImages.find((x) => x.id === targetImageId)
      : activeImage;
    if (!im || patchingPinyinIds.has(im.id)) return;

    const pyData = buildContextualPinyinData(im.rawText || '', im.translation);
    if (pyData.coverage.missing.length === 0) {
      showToast('Đã có đủ Pinyin 100% chữ Hán.', 'success');
      return;
    }

    const reqBatchId = activeBatch.id;
    const reqImageId = im.id;
    setPatchingPinyinIds((prev) => {
      const next = new Set(prev);
      next.add(reqImageId);
      return next;
    });
    try {
      const extraMap = await callMissingPinyinApi(im.rawText, pyData.coverage.missing, settings);
      const count = Object.keys(extraMap).length;
      updateImageInBatch(reqBatchId, reqImageId, (prev) => ({
        translation: {
          ...(prev.translation || {}),
          pinyin_char_map: {
            ...(prev.translation?.pinyin_char_map || {}),
            ...extraMap,
          },
        },
      }));
      showToast(`Đã bổ sung Pinyin cho ${count} chữ.`, 'success');
    } catch (err) {
      showToast(err.message || 'Không thể bổ sung Pinyin.', 'error');
    } finally {
      setPatchingPinyinIds((prev) => {
        const next = new Set(prev);
        next.delete(reqImageId);
        return next;
      });
    }
  };

  const handleCopyText = async (txt, label = 'Đã sao chép vào khay nhớ tạm.') => {
    try {
      await navigator.clipboard.writeText(txt);
      showToast(label, 'success');
    } catch {
      showToast('Trình duyệt chặn thao tác sao chép.', 'warning');
    }
  };

  // [Bản vá QA #5] Xóa ảnh đồng thời hủy thật AbortController đang chạy của ảnh đó
  const handleDeleteImage = (imgId) => {
    if (!activeBatch) return;
    setConfirmState({
      open: true,
      title: 'Xóa ảnh khỏi đợt',
      message: 'Bạn có chắc muốn xóa ảnh này khỏi đợt hiện tại?',
      confirmText: 'Xóa ảnh',
      onConfirm: () => {
        inFlightControllersRef.current.get(imgId)?.abort();
        inFlightControllersRef.current.delete(imgId);
        invalidateImageCaches(imgId);
        updateBatchById(activeBatch.id, (b) => ({
          ...b,
          images: (b.images || []).filter((im) => im.id !== imgId),
        }));
        if (activeImageId === imgId) setActiveImageId(null);
        if (vocabPopup?.imageId === imgId) setVocabPopup(null);
        setConfirmState({ open: false });
      },
    });
  };

  const handleMoveImage = (idx, dir) => {
    if (!activeBatch) return;
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= activeImages.length) return;
    updateBatchById(activeBatch.id, (b) => {
      const arr = [...(b.images || [])];
      const [moved] = arr.splice(idx, 1);
      arr.splice(targetIdx, 0, moved);
      return { ...b, images: arr };
    });
  };

  const handleSelectBatch = (bId) => {
    setActiveBatchId(bId);
    const target = batches.find((b) => b.id === bId);
    setActiveImageId(target?.images?.[0]?.id || null);
    setVocabPopup(null);
    if (target?.images?.some((im) => im.status === 'done' && im.translation)) {
      setStep(3);
    } else if (target?.images?.some((im) => im.rawText?.trim())) {
      setStep(2);
    } else {
      setStep(1);
    }
  };

  const handleDeleteBatch = (bId) => {
    setConfirmState({
      open: true,
      title: 'Xóa đợt khỏi lịch sử',
      message: 'Thao tác này sẽ xóa vĩnh viễn đợt dịch đã lưu khỏi bộ nhớ trình duyệt.',
      confirmText: 'Xóa vĩnh viễn',
      onConfirm: async () => {
        const target = batchesRef.current.find((b) => b.id === bId);
        for (const im of target?.images || []) {
          inFlightControllersRef.current.get(im.id)?.abort();
          inFlightControllersRef.current.delete(im.id);
        }
        await deleteBatchFromDb(bId);
        const nextSaved = new Set(savedBatchIdsRef.current);
        nextSaved.delete(bId);
        savedBatchIdsRef.current = new Set(nextSaved);
        setSavedBatchIds(nextSaved);
        setBatches((prev) => prev.filter((b) => b.id !== bId));
        if (activeBatchId === bId) {
          const draft = batchesRef.current.find(
            (b) => !savedBatchIdsRef.current.has(b.id) && b.id !== bId
          );
          if (draft) {
            setActiveBatchId(draft.id);
            setActiveImageId(draft.images?.[0]?.id || null);
          } else {
            const fresh = createEmptyBatch(1);
            setBatches((prev) => [fresh, ...prev]);
            setActiveBatchId(fresh.id);
            setActiveImageId(null);
            setStep(1);
          }
        }
        setConfirmState({ open: false });
        showToast('Đã xóa đợt dịch khỏi lịch sử.', 'success');
      },
    });
  };

  const handleExportBackup = () => {
    const saved = batches.filter((b) => savedBatchIds.has(b.id));
    const payload = { version: 1, exportedAt: Date.now(), folders, batches: saved };
    triggerDownloadFile(
      JSON.stringify(payload, null, 2),
      `dich-phon-the-backup-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json'
    );
    showToast(`Đã xuất sao lưu ${saved.length} đợt đã lưu.`, 'success');
  };

  // [Bản vá QA #6] Validate từng phần tử null / sai cấu trúc khi nhập file backup JSON
  const handleImportBackup = async (file) => {
    try {
      const txt = await file.text();
      const data = JSON.parse(txt);
      if (!isPlainObject(data)) {
        throw new Error('Cấu trúc tệp backup không phải đối tượng JSON hợp lệ.');
      }
      const importedFolders = Array.isArray(data.folders)
        ? data.folders.filter((f) => isPlainObject(f) && f.id && f.name)
        : [];
      const importedBatches = Array.isArray(data.batches)
        ? data.batches
            .filter((b) => isPlainObject(b) && b.id && Array.isArray(b.images))
            .map((b) => ({
              ...b,
              images: b.images.filter((im) => isPlainObject(im) && im.id),
            }))
        : [];

      if (importedFolders.length === 0 && importedBatches.length === 0) {
        showToast('Không tìm thấy dữ liệu đợt dịch hoặc thư mục hợp lệ trong tệp JSON.', 'warning');
        return;
      }

      for (const f of importedFolders) await saveFolderToDb(f);
      for (const b of importedBatches) await saveBatchToDb(b);
      setFolders((prev) => {
        const m = new Map(prev.map((x) => [x.id, x]));
        importedFolders.forEach((f) => m.set(f.id, f));
        return Array.from(m.values());
      });
      const nextSaved = new Set(savedBatchIdsRef.current);
      importedBatches.forEach((b) => nextSaved.add(b.id));
      savedBatchIdsRef.current = new Set(nextSaved);
      setSavedBatchIds(nextSaved);
      setBatches((prev) => {
        const m = new Map(prev.map((x) => [x.id, x]));
        importedBatches.forEach((b) => m.set(b.id, b));
        return Array.from(m.values());
      });
      showToast(`Đã nhập ${importedBatches.length} đợt dịch vào lịch sử.`, 'success');
    } catch {
      showToast('Tệp JSON sao lưu không hợp lệ.', 'error');
    }
  };

  // [Bản vá QA #3] Giữ nguyên cờ isLinked, baseForm & sepNote sau khi bấm "Tra lại / Bổ sung ví dụ"
  const popupLiveEntry = useMemo(() => {
    if (!vocabPopup || !activeImage) return null;
    const normKey = normalizeVocabKey(vocabPopup.entry?.term);
    const cacheKey = `${activeImage.id}::${normKey}`;
    const fromCache = wordLookupCacheRef.current.get(cacheKey);
    const match = lookupVocabEntry(
      vocabPopup.entry?.term,
      activeImage.translation?.vocabulary_breakdown || []
    );
    const best = fromCache || match || vocabPopup.entry;
    if (!best) return null;
    return {
      ...best,
      word: vocabPopup.entry?.isLinked ? vocabPopup.entry.word || best.word : best.word,
      term: vocabPopup.entry?.isLinked ? vocabPopup.entry.term || best.term : best.term,
      isLinked: Boolean(
        vocabPopup.entry?.isLinked || best.isLinked || best.linked_parts?.length >= 2
      ),
      baseForm: vocabPopup.entry?.baseForm || best.baseForm || '',
      sepNote: vocabPopup.entry?.sepNote || best.sepNote || '',
    };
  }, [vocabPopup, activeImage]);

  const popupSuggestedCompound = useMemo(() => {
    if (!vocabPopup || !activeImage) return null;
    return findContainingCompoundVocab(
      vocabPopup.entry?.term,
      activeImage.translation?.vocabulary_breakdown || []
    );
  }, [vocabPopup, activeImage]);

  const activeImageIdx = activeImages.findIndex((im) => im.id === activeImage?.id);
  const activeSimplifiedWarnings = useMemo(
    () => detectSimplifiedChars(activeImage?.rawText || ''),
    [activeImage?.rawText]
  );

  if (!dbReady || !activeBatch) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
        Đang khởi tạo {APP_NAME}...
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen transition-colors ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <style>{`
        @media print {
          .no-print { display: none !important; }
          body { background: #fff !important; color: #000 !important; }
        }
        ruby { ruby-position: over; }
        .vocab-popup-scroll::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .vocab-popup-scroll::-webkit-scrollbar-button,
        .vocab-popup-scroll::-webkit-scrollbar-button:single-button,
        .vocab-popup-scroll::-webkit-scrollbar-button:vertical:start:decrement,
        .vocab-popup-scroll::-webkit-scrollbar-button:vertical:end:increment,
        .vocab-popup-scroll::-webkit-scrollbar-button:horizontal:start:decrement,
        .vocab-popup-scroll::-webkit-scrollbar-button:horizontal:end:increment {
          display: none;
          width: 0;
          height: 0;
        }
        .vocab-popup-scroll::-webkit-scrollbar-corner {
          background: transparent;
        }
        .vocab-popup-scroll::-webkit-scrollbar-track {
          background: transparent;
          margin: 4px 0 14px 0;
        }
        .vocab-popup-scroll-dark {
          color-scheme: dark;
        }
        .vocab-popup-scroll-dark::-webkit-scrollbar-track {
          background: transparent;
        }
        .vocab-popup-scroll-dark::-webkit-scrollbar-thumb {
          background-color: #334155;
          border-radius: 9999px;
        }
        .vocab-popup-scroll-dark::-webkit-scrollbar-thumb:hover {
          background-color: #475569;
        }
        .vocab-popup-scroll-dark::-webkit-scrollbar-thumb:active {
          background-color: #64748b;
        }
        .vocab-popup-scroll-light {
          color-scheme: light;
        }
        .vocab-popup-scroll-light::-webkit-scrollbar-track {
          background: transparent;
        }
        .vocab-popup-scroll-light::-webkit-scrollbar-thumb {
          background-color: #cbd5e1;
          border-radius: 9999px;
        }
        .vocab-popup-scroll-light::-webkit-scrollbar-thumb:hover {
          background-color: #94a3b8;
        }
        .vocab-popup-scroll-light::-webkit-scrollbar-thumb:active {
          background-color: #64748b;
        }
        @supports not selector(::-webkit-scrollbar) {
          .vocab-popup-scroll-dark {
            scrollbar-width: thin;
            scrollbar-color: #334155 transparent;
          }
          .vocab-popup-scroll-light {
            scrollbar-width: thin;
            scrollbar-color: #cbd5e1 transparent;
          }
        }
      `}</style>

      {/* [Bản vá QA #2] HEADER CỐ ĐỊNH — dùng bg-slate-950/95 & bg-white/95 chuẩn Tailwind v3 */}
      <header
        ref={headerRef}
        className={`sticky top-0 z-30 border-b backdrop-blur-md no-print ${
          isDark
            ? 'bg-slate-950/95 border-slate-800'
            : 'bg-white/95 border-slate-200 shadow-sm'
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-serif font-extrabold text-lg shadow shrink-0">
              繁
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="font-extrabold text-sm sm:text-base tracking-tight truncate">
                  {APP_NAME}
                </h1>
                <span className="hidden md:inline-block px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-400 text-[10px] font-mono">
                  {settings.model}
                </span>
              </div>
              <div className="flex items-center gap-1 text-[11px] opacity-75">
                {editingBatchTitle ? (
                  <div className="flex items-center gap-1">
                    <input
                      autoFocus
                      value={batchTitleDraft}
                      onChange={(e) => setBatchTitleDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          updateBatchById(activeBatch.id, {
                            title: batchTitleDraft.trim() || activeBatch.title,
                          });
                          setEditingBatchTitle(false);
                        } else if (e.key === 'Escape') setEditingBatchTitle(false);
                      }}
                      className={`px-1.5 py-0.5 rounded border text-xs w-32 ${
                        isDark ? 'bg-slate-900 border-indigo-400' : 'bg-white border-indigo-500'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        updateBatchById(activeBatch.id, {
                          title: batchTitleDraft.trim() || activeBatch.title,
                        });
                        setEditingBatchTitle(false);
                      }}
                      className="p-0.5 text-emerald-400 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setBatchTitleDraft(activeBatch.title);
                      setEditingBatchTitle(true);
                    }}
                    className="inline-flex items-center gap-1 hover:text-indigo-400 cursor-pointer font-semibold truncate max-w-[140px]"
                    title="Nhấn để đổi tên đợt"
                  >
                    {activeBatch.title}
                    <Edit3 className="w-2.5 h-2.5 shrink-0 opacity-60" />
                  </button>
                )}
                <span>• {activeImages.length} ảnh</span>
              </div>
            </div>
          </div>

          {/* Thứ tự cụm nút: [A- số A+] [Không lưu / Đã lưu] [+ Đợt mới] [Lịch sử] [Cài đặt AI] [Sáng/Tối] */}
          <div className="flex flex-wrap items-center gap-1.5">
            <div
              className={`inline-flex items-center gap-1 rounded-xl border px-1.5 py-1 text-xs ${
                isDark
                  ? 'bg-slate-900 border-slate-700 text-slate-200'
                  : 'bg-white border-slate-300 text-slate-700'
              }`}
              title="Chỉnh cỡ chữ"
            >
              <button
                type="button"
                onClick={() =>
                  updateSettingsWithAnchor((s) => ({
                    fontSize: clamp((s.fontSize || 26) - 2, 14, 34),
                  }))
                }
                className="font-bold px-1 py-0.5 hover:text-indigo-400 cursor-pointer"
                title="Giảm cỡ chữ"
              >
                A-
              </button>
              <span className="font-mono text-[11px] font-bold w-6 text-center select-none">
                {settings.fontSize}
              </span>
              <button
                type="button"
                onClick={() =>
                  updateSettingsWithAnchor((s) => ({
                    fontSize: clamp((s.fontSize || 26) + 2, 14, 34),
                  }))
                }
                className="font-bold px-1 py-0.5 hover:text-indigo-400 cursor-pointer"
                title="Tăng cỡ chữ"
              >
                A+
              </button>
            </div>

            {isViewingSavedBatch ? (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border ${
                  isDark
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-emerald-50 border-emerald-300 text-emerald-700'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                Đã lưu
              </span>
            ) : (
              <button
                type="button"
                onClick={handleToggleSaveHistory}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                  saveHistoryEnabled
                    ? isDark
                      ? 'bg-emerald-600/25 border-emerald-400/60 text-emerald-200 hover:bg-emerald-600/35'
                      : 'bg-emerald-100 border-emerald-400 text-emerald-900 hover:bg-emerald-200'
                    : isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                    : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {saveHistoryEnabled ? (
                  <>
                    <Save className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="hidden sm:inline">Sẽ lưu</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5 opacity-60" />
                    <span className="hidden sm:inline">Không lưu</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleNewBatch}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Đợt mới</span>
            </button>

            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                isDark
                  ? 'bg-slate-900 border-slate-700 hover:bg-slate-800'
                  : 'bg-white border-slate-300 hover:bg-slate-100'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lịch sử</span>
              <span className="font-mono text-[10px] opacity-75">({savedBatchIds.size})</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                !settings.apiKey?.trim()
                  ? 'bg-amber-500 text-slate-950 border-amber-300 font-bold'
                  : isDark
                  ? 'bg-slate-900 border-slate-700 hover:bg-slate-800'
                  : 'bg-white border-slate-300 hover:bg-slate-100'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {settings.apiKey?.trim() ? 'Cài đặt AI' : 'Nhập API Key'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setSettings((s) => ({ ...s, theme: s.theme === 'light' ? 'dark' : 'light' }))
              }
              className={`p-1.5 rounded-xl border cursor-pointer ${
                isDark
                  ? 'bg-slate-900 border-slate-700 hover:bg-slate-800 text-amber-300'
                  : 'bg-white border-slate-300 hover:bg-slate-100 text-slate-700'
              }`}
              title={isDark ? 'Chuyển giao diện Sáng' : 'Chuyển giao diện Tối'}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Thanh 3 bước */}
        <div className="max-w-7xl mx-auto px-3 sm:px-5 pb-2 flex items-center gap-1.5 overflow-x-auto">
          {[
            { num: 1, label: '1. Nạp ảnh', icon: ImageIcon },
            { num: 2, label: '2. Duyệt chữ gốc (OCR)', icon: FileText },
            { num: 3, label: '3. Dịch & Tra từ', icon: BookOpen },
          ].map((item) => {
            const Icon = item.icon;
            const active = step === item.num;
            return (
              <button
                key={item.num}
                type="button"
                onClick={() => setStep(item.num)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition ${
                  active
                    ? 'bg-indigo-600 text-white shadow'
                    : isDark
                    ? 'bg-slate-900 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* NỘI DUNG CHÍNH */}
      <main className="max-w-7xl mx-auto px-3 sm:px-5 py-5 space-y-5">
        {/* ==================== BƯỚC 1: NẠP ẢNH ==================== */}
        {step === 1 && (
          <div className="space-y-5">
            {!settings.apiKey?.trim() && (
              <div
                className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                  isDark
                    ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
                }`}
              >
                <div className="flex items-center gap-2.5 text-sm">
                  <Key className="w-5 h-5 text-amber-400 shrink-0" />
                  <span>
                    Bạn chưa nhập API Key. Hãy mở <strong>Cài đặt AI</strong> để dán Gemini API Key.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Mở Cài đặt AI
                </button>
              </div>
            )}

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingUpload(true);
              }}
              onDragLeave={() => setIsDraggingUpload(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingUpload(false);
                handleAddFiles(e.dataTransfer?.files);
              }}
              className={`rounded-3xl border-2 border-dashed p-6 sm:p-10 text-center space-y-4 transition ${
                isDraggingUpload
                  ? 'border-indigo-400 bg-indigo-500/15 scale-[1.01]'
                  : isDark
                  ? 'border-slate-700 bg-slate-900/60'
                  : 'border-slate-300 bg-white'
              }`}
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
                <Upload className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg sm:text-xl font-extrabold">
                  Kéo thả ảnh tiếng Trung Phồn thể vào đây
                </h2>
                <p className="text-xs sm:text-sm opacity-70">
                  Hỗ trợ tối đa {MAX_IMAGES_PER_BATCH} ảnh/đợt • Dán nhanh bằng{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-700/40 font-mono text-[11px]">Ctrl + V</kbd>
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold cursor-pointer shadow"
                >
                  <Upload className="w-4 h-4" />
                  Chọn ảnh từ máy
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border cursor-pointer ${
                    isDark
                      ? 'bg-slate-800 border-slate-700 hover:bg-slate-700'
                      : 'bg-slate-100 border-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <Camera className="w-4 h-4" />
                  Chụp ảnh
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const items = await navigator.clipboard.read();
                      const files = [];
                      for (const it of items) {
                        const imgType = it.types.find((t) => t.startsWith('image/'));
                        if (imgType) {
                          const blob = await it.getType(imgType);
                          files.push(new File([blob], `clipboard_${Date.now()}.png`, { type: imgType }));
                        }
                      }
                      if (files.length > 0) handleAddFiles(files);
                      else showToast('Khay nhớ tạm chưa có ảnh.', 'warning');
                    } catch {
                      showToast('Hãy nhấn Ctrl+V trực tiếp để dán ảnh.', 'warning');
                    }
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border cursor-pointer ${
                    isDark
                      ? 'bg-slate-800 border-slate-700 hover:bg-slate-700'
                      : 'bg-slate-100 border-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <Clipboard className="w-4 h-4" />
                  Dán ảnh
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  handleAddFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  handleAddFiles(e.target.files);
                  e.target.value = '';
                }}
              />
            </div>

            {activeImages.length > 0 && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-sm font-bold">
                    Đã nạp <span className="text-indigo-400">{activeImages.length}</span>/{MAX_IMAGES_PER_BATCH} ảnh
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusyAny}
                      onClick={() => handleRunOcrAll(null, false)}
                      className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold border cursor-pointer disabled:opacity-60 ${
                        isDark
                          ? 'bg-slate-900 border-slate-700 hover:bg-slate-800'
                          : 'bg-white border-slate-300 hover:bg-slate-100'
                      }`}
                    >
                      <FileText className="w-4 h-4" />
                      Chỉ quét OCR (Duyệt trước)
                    </button>
                    <button
                      type="button"
                      disabled={isBusyAny}
                      onClick={() => handleRunTranslateAll(null, false)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-sm font-bold shadow-lg cursor-pointer disabled:opacity-60"
                    >
                      {isBusyTranslate ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Sparkles className="w-4 h-4" />
                      )}
                      Quét &amp; Dịch ngay ({activeImages.length} ảnh)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {activeImages.map((im, idx) => (
                    <div
                      key={im.id}
                      className={`rounded-2xl border overflow-hidden flex flex-col ${
                        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                      }`}
                    >
                      <div
                        className="relative aspect-[4/3] bg-black/40 cursor-zoom-in overflow-hidden group"
                        onClick={() => setLightboxImage(im)}
                      >
                        <img
                          src={im.dataUrl}
                          alt={im.name}
                          className="w-full h-full object-contain group-hover:scale-[1.02] transition"
                        />
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/70 text-white text-[11px] font-bold">
                          Ảnh {idx + 1}
                        </span>
                        {im.status === 'done' && (
                          <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> Đã dịch
                          </span>
                        )}
                        <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition bg-black/75 text-white p-1.5 rounded-lg">
                          <Maximize2 className="w-3.5 h-3.5" />
                        </div>
                      </div>
                      <div className="p-2.5 flex items-center justify-between gap-1.5">
                        <span className="text-xs font-medium truncate flex-1" title={im.name}>
                          {im.name}
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleMoveImage(idx, -1)}
                            disabled={idx === 0}
                            className="p-1 rounded hover:bg-slate-500/20 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveImage(idx, 1)}
                            disabled={idx === activeImages.length - 1}
                            className="p-1 rounded hover:bg-slate-500/20 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditorTarget(im)}
                            className="p-1 rounded hover:bg-indigo-500/20 text-indigo-400 cursor-pointer"
                            title="Cắt / Chỉnh sửa ảnh"
                          >
                            <Crop className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteImage(im.id)}
                            className="p-1 rounded hover:bg-rose-500/20 text-rose-400 cursor-pointer"
                            title="Xóa ảnh"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== BƯỚC 2: DUYỆT & CHỈNH SỬA CHỮ GỐC ==================== */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold">
                Duyệt &amp; sửa văn bản Phồn thể trích xuất trước khi dịch chi tiết
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isBusyAny}
                  onClick={() => handleRunOcrAll(null, true)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-60 ${
                    isDark
                      ? 'bg-slate-900 border-slate-700 hover:bg-slate-800'
                      : 'bg-white border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Quét lại OCR tất cả
                </button>
                <button
                  type="button"
                  disabled={isBusyAny || activeImages.length === 0}
                  onClick={() => handleRunTranslateAll(null, true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Dịch tất cả sang Bước 3
                </button>
              </div>
            </div>

            {activeImages.length === 0 ? (
              <div
                className={`rounded-2xl border border-dashed p-10 text-center text-sm opacity-75 ${
                  isDark ? 'border-slate-700' : 'border-slate-300'
                }`}
              >
                Chưa có ảnh nào. Hãy quay lại Bước 1 để nạp ảnh.
              </div>
            ) : (
              activeImages.map((im, idx) => {
                const simp = detectSimplifiedChars(im.rawText || '');
                return (
                  <div
                    key={im.id}
                    className={`rounded-2xl border p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 ${
                      isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                    }`}
                  >
                    <div className="lg:col-span-4 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span>Ảnh {idx + 1}: {im.name}</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditorTarget(im)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-500/15 text-indigo-400 hover:bg-indigo-500/25 cursor-pointer"
                          >
                            <Crop className="w-3 h-3" /> Cắt
                          </button>
                          <button
                            type="button"
                            onClick={() => setLightboxImage(im)}
                            className="p-1 rounded-lg hover:bg-slate-500/20 cursor-pointer"
                            title="Phóng to ảnh"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <div
                        className="rounded-xl overflow-hidden bg-black/40 cursor-zoom-in max-h-[340px] flex items-center justify-center"
                        onClick={() => setLightboxImage(im)}
                      >
                        <img src={im.dataUrl} alt={im.name} className="max-h-[340px] w-full object-contain" />
                      </div>
                    </div>

                    <div className="lg:col-span-8 flex flex-col gap-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold opacity-80">
                          Văn bản Phồn thể (có thể chỉnh sửa trực tiếp):
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {im.isRefreshing && (
                            <span className="inline-flex items-center gap-1 text-indigo-400">
                              <Loader2 className="w-3 h-3 animate-spin" /> {im.statusNote || 'Đang xử lý...'}
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={im.isRefreshing}
                            onClick={() => handleRunOcrAll(im.id, true)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                              isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                            }`}
                          >
                            <RefreshCw className="w-3 h-3" /> Quét OCR lại
                          </button>
                          <button
                            type="button"
                            disabled={im.isRefreshing}
                            onClick={() => {
                              setActiveImageId(im.id);
                              setStep(3);
                              handleRunTranslateAll(im.id, Boolean(im.rawText?.trim()), {
                                forceRefresh: false,
                              });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                          >
                            <Languages className="w-3 h-3" /> Dịch ảnh này
                          </button>
                        </div>
                      </div>

                      <textarea
                        value={im.rawText || ''}
                        onChange={(e) => updateImageInBatch(activeBatch.id, im.id, { rawText: e.target.value })}
                        rows={10}
                        placeholder="Nội dung Phồn thể sẽ hiện ở đây sau khi quét OCR..."
                        className={`w-full flex-1 rounded-xl border p-3 font-serif text-base leading-relaxed outline-none resize-y ${
                          isDark
                            ? 'bg-slate-950 border-slate-700 focus:border-indigo-500'
                            : 'bg-slate-50 border-slate-300 focus:border-indigo-500'
                        }`}
                      />

                      {im.errorMsg && (
                        <div className="text-xs text-rose-400 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          {im.errorMsg}
                        </div>
                      )}

                      {simp.length > 0 && (
                        <div
                          className={`rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
                            isDark
                              ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                              : 'bg-amber-50 border-amber-300 text-amber-900'
                          }`}
                        >
                          <span>
                            Phát hiện chữ Giản thể:{' '}
                            {simp.slice(0, 8).map((p) => `${p.simplified}→${p.traditional}`).join(', ')}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              let fixed = im.rawText || '';
                              simp.forEach((p) => {
                                fixed = fixed.split(p.simplified).join(p.traditional);
                              });
                              updateImageInBatch(activeBatch.id, im.id, { rawText: fixed });
                              showToast('Đã chuyển sang Phồn thể chuẩn.', 'success');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
                          >
                            Chuyển sang Phồn thể
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ==================== BƯỚC 3: DỊCH & TRA CỨU ==================== */}
        {step === 3 && (
          <div className="space-y-4">
            {activeImages.length === 0 ? (
              <div
                className={`rounded-2xl border border-dashed p-10 text-center text-sm opacity-75 ${
                  isDark ? 'border-slate-700' : 'border-slate-300'
                }`}
              >
                Chưa có ảnh nào. Hãy quay lại Bước 1 để nạp ảnh.
              </div>
            ) : (
              <>
                <div
                  ref={step3ToolbarRef}
                  className={`${settings.stickyToolbar ? 'sticky z-20' : ''} rounded-2xl border p-2.5 sm:p-3 space-y-2 backdrop-blur-md no-print ${
                    isDark
                      ? 'bg-slate-900/95 border-slate-700/80 shadow-lg'
                      : 'bg-white/95 border-slate-200 shadow-md'
                  }`}
                  style={settings.stickyToolbar ? { top: `${headerHeight}px` } : undefined}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 overflow-x-auto pb-0.5 max-w-full">
                      <button
                        type="button"
                        disabled={activeImageIdx <= 0}
                        onClick={() => {
                          if (activeImageIdx > 0) {
                            setActiveImageId(activeImages[activeImageIdx - 1].id);
                            setVocabPopup(null);
                          }
                        }}
                        className={`p-1.5 rounded-lg disabled:opacity-30 cursor-pointer shrink-0 ${
                          isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                        }`}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      {activeImages.map((im, idx) => {
                        const isCur = im.id === activeImage?.id;
                        return (
                          <button
                            key={im.id}
                            type="button"
                            onClick={() => {
                              setActiveImageId(im.id);
                              setVocabPopup(null);
                            }}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer shrink-0 transition ${
                              isCur
                                ? 'bg-indigo-600 text-white shadow'
                                : isDark
                                ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                            }`}
                          >
                            {im.isRefreshing ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : im.status === 'done' ? (
                              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                            ) : im.status === 'error' ? (
                              <AlertTriangle className="w-3 h-3 text-rose-400" />
                            ) : null}
                            Ảnh {idx + 1}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        disabled={activeImageIdx >= activeImages.length - 1}
                        onClick={() => {
                          if (activeImageIdx < activeImages.length - 1) {
                            setActiveImageId(activeImages[activeImageIdx + 1].id);
                            setVocabPopup(null);
                          }
                        }}
                        className={`p-1.5 rounded-lg disabled:opacity-30 cursor-pointer shrink-0 ${
                          isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                        }`}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          triggerDownloadFile(
                            buildBatchMarkdown(activeBatch),
                            `${activeBatch.title || 'dich-phon-the'}.md`,
                            'text/markdown;charset=utf-8'
                          )
                        }
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                        }`}
                      >
                        .MD
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          triggerDownloadFile(
                            buildBatchPlainText(activeBatch),
                            `${activeBatch.title || 'dich-phon-the'}.txt`,
                            'text/plain;charset=utf-8'
                          )
                        }
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                        }`}
                      >
                        .TXT
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                        }`}
                        title="In / Lưu PDF"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-700/30 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateSettingsWithAnchor((s) => ({ showPinyin: !s.showPinyin }))}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold cursor-pointer transition ${
                          settings.showPinyin
                            ? 'bg-indigo-600 text-white'
                            : isDark
                            ? 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {settings.showPinyin ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        Pinyin
                      </button>

                      {settings.showPinyin && (
                        <div
                          className={`inline-flex items-center rounded-lg p-0.5 ${
                            isDark ? 'bg-slate-800' : 'bg-slate-200'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => updateSettingsWithAnchor({ pinyinDisplay: 'line' })}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
                              settings.pinyinDisplay !== 'ruby'
                                ? 'bg-indigo-600 text-white'
                                : 'opacity-70 hover:opacity-100'
                            }`}
                          >
                            Dòng riêng
                          </button>
                          <button
                            type="button"
                            onClick={() => updateSettingsWithAnchor({ pinyinDisplay: 'ruby' })}
                            className={`px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ${
                              settings.pinyinDisplay === 'ruby'
                                ? 'bg-indigo-600 text-white'
                                : 'opacity-70 hover:opacity-100'
                            }`}
                          >
                            Trên chữ
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => updateSettingsWithAnchor((s) => ({ showTranslation: !s.showTranslation }))}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold cursor-pointer transition ${
                          settings.showTranslation
                            ? 'bg-emerald-600 text-white'
                            : isDark
                            ? 'bg-slate-800 text-slate-400 hover:bg-slate-700'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {settings.showTranslation ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        Nghĩa Việt
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1">
                      {[
                        { id: 'auto', label: 'Tự động' },
                        { id: '1col', label: '1 cột' },
                        { id: '2col', label: '2 cột' },
                        { id: '3col', label: '3 cột' },
                        { id: 'raw', label: 'Văn bản' },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => updateSettingsWithAnchor({ layoutMode: m.id })}
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                            settings.layoutMode === m.id
                              ? 'bg-indigo-600 text-white'
                              : isDark
                              ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}

                      <button
                        type="button"
                        onClick={() => setSettings((s) => ({ ...s, stickyToolbar: !s.stickyToolbar }))}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                          settings.stickyToolbar
                            ? isDark
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                              : 'bg-amber-100 text-amber-800 border border-amber-300'
                            : isDark
                            ? 'bg-slate-800 text-slate-400'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        <Pin className="w-3 h-3" />
                        {settings.stickyToolbar ? 'Đang ghim' : 'Ghim thanh'}
                      </button>
                    </div>
                  </div>
                </div>

                {activeImage && (
                  <div className="space-y-4">
                    <div
                      className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-16 h-16 rounded-xl overflow-hidden bg-black/40 border border-slate-700/60 cursor-zoom-in shrink-0"
                          onClick={() => setLightboxImage(activeImage)}
                        >
                          <img
                            src={activeImage.dataUrl}
                            alt={activeImage.name}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-sm truncate" title={activeImage.name}>
                            Ảnh {activeImageIdx + 1}: {activeImage.name}
                          </div>
                          <div className="text-[11px] opacity-65 mt-0.5">
                            Bấm vào ảnh để phóng to (cuộn chuột tại con trỏ).
                            {activeImage.revision ? ` • Bản #${activeImage.revision}` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 no-print">
                        <button
                          type="button"
                          onClick={() => setLightboxImage(activeImage)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                            isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                          }`}
                        >
                          <ZoomIn className="w-3.5 h-3.5" /> Phóng to
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditorTarget(activeImage)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                            isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                          }`}
                        >
                          <Crop className="w-3.5 h-3.5" /> Cắt ảnh
                        </button>
                        <button
                          type="button"
                          disabled={activeImage.isRefreshing || isBusyOcr}
                          onClick={() =>
                            handleRunTranslateAll(activeImage.id, false, { forceRefresh: true })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-60"
                        >
                          {activeImage.isRefreshing ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="w-3.5 h-3.5" />
                          )}
                          Quét &amp; Dịch lại
                        </button>
                      </div>
                    </div>

                    {activeImage.isRefreshing && activeImage.translation && (
                      <div className="rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-3.5 py-2 text-xs text-indigo-200 flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        <span>
                          {activeImage.statusNote || 'Đang quét & dịch lại ảnh này...'} (Bản cũ vẫn được giữ an toàn cho tới khi kết quả mới hợp lệ)
                        </span>
                      </div>
                    )}

                    {activeImage.errorMsg && activeImage.translation && !activeImage.isRefreshing && (
                      <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-300 flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4 shrink-0" />
                        <span>{activeImage.errorMsg}</span>
                      </div>
                    )}

                    <section
                      ref={(el) => {
                        if (el) cardTopRefs.current.set(activeImage.id, el);
                        else cardTopRefs.current.delete(activeImage.id);
                      }}
                      className={`rounded-2xl border p-4 sm:p-5 space-y-4 ${
                        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
                      }`}
                      style={{
                        scrollMarginTop: `${(settings.stickyToolbar ? headerHeight + toolbarHeight : headerHeight) + 12}px`,
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5 border-slate-700/40">
                        <div className="flex items-center gap-2 font-extrabold text-sm sm:text-base">
                          <AlignLeft className="w-4 h-4 text-indigo-400" />
                          <span>Văn bản Phồn thể gốc &amp; Đối chiếu</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopyText(activeImage.rawText || '', 'Đã sao chép văn bản gốc.')}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer no-print ${
                            isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                          }`}
                        >
                          <Copy className="w-3.5 h-3.5" /> Sao chép chữ gốc
                        </button>
                      </div>

                      {activeImage.status === 'processing' && !activeImage.translation ? (
                        <div className="py-12 flex flex-col items-center justify-center gap-3 text-center">
                          <Loader2 className="w-8 h-8 animate-spin text-indigo-400" />
                          <div className="text-sm font-bold">
                            {activeImage.statusNote || 'Đang quét & dịch bằng AI...'}
                          </div>
                          <div className="text-xs opacity-60">
                            Đang dùng JSON Schema nghiêm ngặt + tự động kiểm tra đủ câu.
                          </div>
                        </div>
                      ) : activeImage.status === 'error' && !activeImage.translation ? (
                        <div className="py-10 text-center space-y-3">
                          <AlertTriangle className="w-8 h-8 text-rose-400 mx-auto" />
                          <div className="text-sm font-bold text-rose-400">{activeImage.errorMsg}</div>
                          <button
                            type="button"
                            onClick={() =>
                              handleRunTranslateAll(activeImage.id, false, { forceRefresh: true })
                            }
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Thử quét &amp; dịch lại
                          </button>
                        </div>
                      ) : activeImage.status === 'done' && activeImage.translation ? (
                        <SectionOneDisplay
                          key={`${activeImage.id}_rev_${activeImage.revision || 0}`}
                          rawText={activeImage.rawText}
                          translation={activeImage.translation}
                          settings={settings}
                          isDark={isDark}
                          activeVocabTerm={popupLiveEntry?.term || vocabPopup?.entry?.term || ''}
                          linkedHoverGroup={linkedHoverGroup}
                          setLinkedHoverGroup={setLinkedHoverGroup}
                          onOpenVocab={handleOpenVocab}
                          onPatchMissingVocab={() => handlePatchMissingVocab(activeImage.id)}
                          onPatchMissingPinyin={() => handlePatchMissingPinyin(activeImage.id)}
                          onCompleteMissingTranslation={() => handleCompleteMissingTranslation(activeImage.id)}
                          isCompletingTranslation={completingTransIds.has(activeImage.id)}
                          isPatchingVocab={patchingVocabIds.has(activeImage.id)}
                          isPatchingPinyin={patchingPinyinIds.has(activeImage.id)}
                          completeness={activeCompleteness}
                          pinyinData={activePinyinData}
                          vocabCoverage={activeVocabCoverage}
                          vocabTruncated={Boolean(activeImage.vocabTruncated)}
                        />
                      ) : (
                        <div className="py-10 text-center space-y-3">
                          <div className="text-sm opacity-75">Ảnh này chưa được dịch.</div>
                          <button
                            type="button"
                            onClick={() =>
                              handleRunTranslateAll(activeImage.id, Boolean(activeImage.rawText?.trim()))
                            }
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
                          >
                            <Sparkles className="w-3.5 h-3.5" /> Quét &amp; Dịch ảnh này
                          </button>
                        </div>
                      )}
                    </section>

                    {activeSimplifiedWarnings.length > 0 && activeImage.status === 'done' && (
                      <div
                        className={`rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs no-print ${
                          isDark
                            ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                            : 'bg-amber-50 border-amber-300 text-amber-900'
                        }`}
                      >
                        <span>
                          Lưu ý có thể sót chữ Giản thể:{' '}
                          {activeSimplifiedWarnings.map((p) => `${p.simplified}→${p.traditional}`).join(', ')}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            let fixed = activeImage.rawText || '';
                            activeSimplifiedWarnings.forEach((p) => {
                              fixed = fixed.split(p.simplified).join(p.traditional);
                            });
                            updateImageInBatch(activeBatch.id, activeImage.id, { rawText: fixed });
                            showToast('Đã chuyển chữ Giản thể sang Phồn thể.', 'success');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
                        >
                          Sửa sang Phồn thể
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>

      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-5 left-5 z-40 p-2.5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white shadow-xl cursor-pointer no-print"
          title="Lên đầu trang"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      <VocabPopupWindow
        popup={vocabPopup}
        liveEntry={popupLiveEntry}
        suggestedCompound={popupSuggestedCompound}
        isDark={isDark}
        isLookingUp={isLookingUpWord}
        lookupError={lookupError}
        onClose={() => {
          lookupReqIdRef.current += 1;
          setIsLookingUpWord(false);
          setVocabPopup(null);
          setLinkedHoverGroup(null);
        }}
        onQuickLookup={handleQuickWordLookup}
        onSelectCompound={(compoundEntry) => {
          lookupReqIdRef.current += 1;
          setIsLookingUpWord(false);
          setLookupError('');
          setVocabPopup((prev) =>
            prev
              ? {
                  ...prev,
                  entry: compoundEntry,
                }
              : prev
          );
        }}
        onCopy={(txt) => handleCopyText(txt, 'Đã sao chép mục từ.')}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        isDark={isDark}
        onClose={() => setSettingsOpen(false)}
        onSave={(next) => {
          setSettings(next);
          showToast('Đã lưu cài đặt AI & hiển thị.', 'success');
        }}
        onToast={showToast}
      />

      <HistoryModal
        open={historyOpen}
        batches={batches}
        savedBatchIds={savedBatchIds}
        folders={folders}
        activeBatchId={activeBatch.id}
        isDark={isDark}
        saveHistoryEnabled={saveHistoryEnabled}
        draftBatch={draftBatch}
        onClose={() => setHistoryOpen(false)}
        onSelectBatch={handleSelectBatch}
        onDeleteBatch={handleDeleteBatch}
        onRenameBatch={(id, title) => updateBatchById(id, { title })}
        onTogglePinBatch={(id) => updateBatchById(id, (b) => ({ ...b, pinned: !b.pinned }))}
        onMoveBatchFolder={(id, folderId) => updateBatchById(id, { folderId })}
        onCreateFolder={async (name) => {
          const folder = { id: uid('fld'), name, createdAt: Date.now() };
          await saveFolderToDb(folder);
          setFolders((prev) => [...prev, folder]);
          showToast(`Đã tạo thư mục "${name}".`, 'success');
        }}
        onDeleteFolder={async (fId) => {
          await deleteFolderFromDb(fId);
          setFolders((prev) => prev.filter((f) => f.id !== fId));
          batches
            .filter((b) => b.folderId === fId)
            .forEach((b) => updateBatchById(b.id, { folderId: null }));
        }}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />

      <ImageLightboxModal
        image={lightboxImage}
        onClose={() => setLightboxImage(null)}
        onEdit={(img) => setEditorTarget(img)}
      />

      <ImageEditorModal
        image={editorTarget}
        isDark={isDark}
        allowRescan={Boolean(editorTarget && settings.apiKey?.trim())}
        onClose={() => setEditorTarget(null)}
        onSave={async (newUrl, rescanAfter) => {
          if (!editorTarget || !activeBatch) return;
          const targetId = editorTarget.id;
          invalidateImageCaches(targetId);
          updateImageInBatch(activeBatch.id, targetId, { dataUrl: newUrl });
          showToast('Đã cập nhật ảnh.', 'success');
          if (rescanAfter) {
            setStep(3);
            setActiveImageId(targetId);
            // Truyền allowShorter: true vì người dùng vừa Crop ảnh nhỏ lại
            await handleRunTranslateAll(targetId, false, {
              forceRefresh: true,
              overrideDataUrl: newUrl,
              allowShorter: true,
            });
          }
        }}
      />

      <ConfirmModal
        state={confirmState}
        isDark={isDark}
        onCancel={() => setConfirmState({ open: false })}
        onConfirm={() => confirmState.onConfirm?.()}
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
    </ErrorBoundary>
  );
}
