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
  Download,
  Printer,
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
  LayoutGrid,
  List,
  AlignLeft,
  Table,
  Loader2,
  CheckCircle2,
  Key,
  Search,
  Save,
  Database,
  SlidersHorizontal,
  Maximize2,
  Wand2,
  ArrowRight,
  ArrowLeft,
  ArrowUp,
  Info,
  ShieldAlert,
  FileJson,
  Link2,
} from 'lucide-react';

// ============================================================================
// 1. HẰNG SỐ, CẤU HÌNH MẶC ĐỊNH & TỪ ĐIỂN NỘI BỘ
// ============================================================================

const APP_NAME = 'Dịch Phồn Thể';
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';
const MAX_IMAGES_PER_BATCH = 15;
const REQUEST_TIMEOUT_MS = 90000;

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

// Danh sách model Gemini khuyên dùng (mặc định gemini-3.5-flash-lite)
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

// Cấu hình mặc định của ứng dụng (mặc định 3 ảnh/lượt)
const DEFAULT_SETTINGS = {
  provider: 'gemini', // 'gemini' | 'openai'
  apiKey: '',
  model: DEFAULT_GEMINI_MODEL,
  customBaseUrl: 'https://api.openai.com/v1',
  concurrency: 3, // Mặc định 3 ảnh/lượt cân bằng tốc độ & hiệu năng
  showPinyin: true,
  pinyinDisplay: 'line', // 'line' (dòng riêng dễ copy) | 'ruby' (trên từng chữ)
  showTranslation: true,
  layoutMode: 'auto', // 'auto' | '1col' | '2col' | '3col' | 'raw'
  stickyToolbar: true, // Đóng băng thanh điều hướng ảnh & công cụ Pinyin/Nghĩa khi cuộn
  theme: 'dark', // 'dark' | 'light'
  fontSize: 26, // 14 - 32
};

// Mẫu phát hiện từ loại không có nghĩa (dấu câu / ký hiệu / số đánh thứ tự)
const SKIP_VOCAB_POS_RE =
  /^(dấu câu|ký hiệu|punctuation|symbol|標點|标点|符號|符号|序號|序号|số thứ tự|nhãn câu|label)$/i;

// Tách các mảnh từ liên kết (từ ly hợp / cặp liên từ) — đã escape "/"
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

// Bản đồ kiểm tra chữ Giản thể (không trùng khóa, bỏ qua chữ dùng hợp lệ ở Đài Loan)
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
  增: '增', 赠: '贈', 张: '張', 账: '帳', 赵: '趙', 这: '這', 针: '針', 证: '證',
  郑: '鄭', 执: '執', 纸: '紙', 质: '質', 钟: '鐘', 种: '種', 众: '眾', 昼: '晝',
  专: '專', 转: '轉', 装: '裝', 庄: '莊', 状: '狀', 准: '準', 资: '資', 踪: '蹤',
  总: '總', 纵: '縱', 组: '組', 钻: '鑽',
};

// Gỡ chữ tự ánh xạ chính nó nếu có
delete SIMPLIFIED_CHECK_MAP['增'];

// Từ điển từ ly hợp (離合詞) phổ biến giúp tự động liên kết ngay cả khi AI trả rời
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
  '感冒', '運動', '比賽', '機會', '社會', '會議', '開會', '聚會', '機會', '晚會',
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
  'zhua','zhuang','zhui','zhun','zhuo','zi','zong','zou','zu','zuan','zui','zun','zuo',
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

// Ký hiệu vòng tròn đáp án
const CIRCLED_ALPHA_LIST = 'ⒶⒷⒸⒹⒺⒻ';
const CIRCLED_ALPHA_MAP = {
  'ⓐ': 'Ⓐ', 'ⓑ': 'Ⓑ', 'ⓒ': 'Ⓒ', 'ⓓ': 'Ⓓ', 'ⓔ': 'Ⓔ', 'ⓕ': 'Ⓕ',
};

// ============================================================================
// 2. HÀM TIỆN ÍCH CỐT LÕI, LỌC TỪ VỰNG & CHUẨN HÓA TIẾNG VIỆT
// ============================================================================

function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function hasHanChar(str) {
  return /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/.test(String(str || ''));
}

function isHanChar(ch) {
  return /^[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]$/.test(String(ch || ''));
}

function compactKey(str) {
  return String(str || '')
    .replace(/[\s\u3000.,!?，。！？；：:;、"'「」『』()（）\[\]【】]/g, '')
    .toLowerCase();
}

function stripLeadingLabel(str) {
  return String(str || '')
    .replace(
      /^\s*(?:(?:\d{1,3}|[一二三四五六七八九十]{1,3})\s*[.、)\]]|\(\s*\d{1,3}\s*\)|[Ⓐ-Ⓕⓐ-ⓖ①-⑳]|\(\s*[A-Fa-f]\s*\)|[A-Fa-f]\s*[.)、])\s*/,
      ''
    )
    .trim();
}

function extractUniqueHanChars(text) {
  const seen = new Set();
  const out = [];
  for (const ch of String(text || '')) {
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
  for (const ch of String(text || '')) {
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

  // Thử tách theo dấu "/" hoặc "," nếu AI trả nhiều từ loại
  const parts = cleaned
    .split(/\s*[\/、,，;；]\s*/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => POS_ZH_TO_VI_MAP[p] || p);
  const joined = parts.join(' / ');

  // Nếu vẫn sót ký tự Hán thì thay bằng cụm an toàn
  if (hasHanChar(joined)) {
    const stripped = joined.replace(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+/g, '').replace(/[\/,\s]+$/g, '').replace(/^[\/,\s]+/g, '').trim();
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

function isMeaningfulVocabEntry(entry) {
  if (!entry) return false;
  const term = String(entry.term || entry.t || '').trim();
  if (!term) return false;
  if (!hasHanChar(term)) return false;
  const pos = String(entry.pos || entry.l || '').trim();
  if (pos && SKIP_VOCAB_POS_RE.test(pos)) return false;
  // Loại các ký hiệu đơn lẻ đánh dấu như (A), A., 1.
  if (/^[\s\dA-Za-zⒶ-Ⓕⓐ-ⓖ①-⑳.,!?;:()（）\[\]【】「」『』、，。！？；：—–\-…"']+$/.test(term)) {
    return false;
  }
  return true;
}

function isVocabNeedingViFix(entry) {
  if (!entry) return false;
  const hv = String(entry.han_viet || '').trim();
  const pos = String(entry.pos || '').trim();
  if (hasHanChar(hv)) return true;
  if (hasHanChar(pos)) return true;
  return false;
}

function normalizeVocabList(rawList) {
  if (!Array.isArray(rawList)) return [];
  const out = [];
  const seen = new Set();

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const term = String(item.term ?? item.t ?? '').trim();
    const posRaw = String(item.pos ?? item.l ?? '').trim();
    const pinyin = String(item.pinyin ?? item.p ?? '').trim();
    const hanViet = String(item.han_viet ?? item.h ?? '').trim();
    const meaning = String(item.meaning ?? item.m ?? item.mean ?? '').trim();
    const linkedRaw = item.linked_parts ?? item.parts ?? item.lp ?? null;
    const linkedGroup = String(item.linked_group ?? item.lg ?? '').trim();

    const candidate = {
      term,
      pinyin,
      han_viet: hanViet,
      pos: normalizePosToVi(posRaw),
      meaning,
      linked_parts: Array.isArray(linkedRaw)
        ? linkedRaw.map((p) => String(p || '').trim()).filter((p) => hasHanChar(p))
        : extractLinkedParts(term),
      linked_group: linkedGroup,
    };

    if (!isMeaningfulVocabEntry(candidate)) continue;
    // Giữ lại khóa duy nhất theo term + nghĩa rút gọn
    const key = `${compactKey(candidate.term)}__${candidate.linked_parts.join('|')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(candidate);
  }
  return out;
}

function mergeVocabLists(existing, additions) {
  const base = normalizeVocabList(existing);
  const extra = normalizeVocabList(additions);
  const map = new Map();
  for (const item of base) {
    const k = compactKey(item.term);
    map.set(k, item);
  }
  for (const item of extra) {
    const k = compactKey(item.term);
    const prev = map.get(k);
    if (!prev) {
      map.set(k, item);
    } else {
      map.set(k, {
        ...prev,
        pinyin: prev.pinyin || item.pinyin,
        han_viet: !hasHanChar(prev.han_viet) && prev.han_viet ? prev.han_viet : item.han_viet || prev.han_viet,
        pos: !hasHanChar(prev.pos) && prev.pos && prev.pos !== 'Từ vựng' ? prev.pos : item.pos || prev.pos,
        meaning: prev.meaning || item.meaning,
        linked_parts:
          prev.linked_parts?.length >= 2 ? prev.linked_parts : item.linked_parts || [],
        linked_group: prev.linked_group || item.linked_group || '',
      });
    }
  }
  return Array.from(map.values());
}

function computeVocabCoverage(rawText, vocabList) {
  const allChars = extractUniqueHanChars(rawText);
  if (allChars.length === 0) return { covered: 0, total: 0, percent: 100, missing: [] };
  const coveredSet = new Set();
  for (const v of vocabList || []) {
    for (const ch of String(v.term || '')) {
      if (isHanChar(ch)) coveredSet.add(ch);
    }
    if (Array.isArray(v.linked_parts)) {
      for (const p of v.linked_parts) {
        for (const ch of String(p || '')) {
          if (isHanChar(ch)) coveredSet.add(ch);
        }
      }
    }
  }
  const missing = allChars.filter((ch) => !coveredSet.has(ch));
  const covered = allChars.length - missing.length;
  return {
    covered,
    total: allChars.length,
    percent: Math.round((covered / allChars.length) * 100),
    missing,
  };
}

// ============================================================================
// 3. BỘ PHÂN TÍCH BỐ CỤC, TÁCH CÂU HỎI/ĐÁP ÁN & SO LE TIẾNG VIỆT
// ============================================================================

function normalizeCircledChars(text) {
  return String(text || '').replace(/[ⓐ-ⓕ]/g, (m) => CIRCLED_ALPHA_MAP[m] || m);
}

function formatQuizLines(input) {
  let text = normalizeCircledChars(String(input || '').replace(/\r\n/g, '\n'));
  if (!text.trim()) return '';

  // Chèn xuống dòng trước số câu hỏi dính liền sau câu trước
  text = text.replace(/([。？！；\sⒶ-Ⓕ])\s*((?:(?:\d{1,3})\s*[.、)\]]|\(\s*\d{1,3}\s*\))\s*)(?=[Ⓐ-Ⓕ(A-Za-z\u3400-\u9fff])/g, (m, prev, num) => {
    if (prev.trim() === '' && m.startsWith('\n')) return m;
    return `${prev.trimEnd()}\n\n${num.trim()} `;
  });

  // Tách các phương án Ⓐ Ⓑ Ⓒ Ⓓ Ⓔ Ⓕ
  text = text.replace(/([^\n\s])\s*([Ⓐ-Ⓕ])\s*/g, '$1\n$2 ');
  text = text.replace(/(\d{1,3}\s*[.、)\]])\s*\n+([Ⓐ-Ⓕ])/g, '$1 $2');

  // Tách các phương án dạng (A) (B) (C) (D)
  text = text.replace(/([^\n])\s+(\(\s*[A-Fa-f]\s*\))\s*/g, '$1\n$2 ');

  // Tách các phương án dạng "A. " "B. " "C. " "D. " khi đứng sau dấu câu / khoảng trắng
  text = text.replace(/([^\nA-Za-z])\s+([A-F][.)、])\s+(?=[\u3400-\u9fff])/g, '$1\n$2 ');

  // Gom các dòng trống thừa
  text = text
    .split('\n')
    .map((l) => l.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  return text;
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

// Chuyển văn bản thô thành các khối có cấu trúc (quiz, bảng, cặp nhãn-giá trị, đoạn văn)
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
        // Bỏ dòng kẻ |---|---|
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

    // 2. Nhóm câu hỏi trắc nghiệm (1. Ⓐ ... Ⓑ ...)
    if (isQuizQuestionStart(line)) {
      const questions = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (!cur) {
          // Xem tiếp sau dòng trống có phải câu hỏi kế tiếp không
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
        // Mặc định đề trắc nghiệm >= 2 câu có phương án sẽ gợi ý xếp 2 cột giống sách
        const hasOpts = questions.some((q) => q.options.length >= 2);
        blocks.push({
          type: 'quiz_group',
          columns: hasOpts && questions.length >= 2 ? 2 : 1,
          questions,
        });
        continue;
      }
    }

    // 3. Cặp nhãn - giá trị (時間：..., 地點：...)
    if (/^[\u3400-\u9fffA-Za-z0-9\s]{1,8}[：:]\s*\S+/.test(line) && !isQuizOptionLine(line)) {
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

// Tách câu Tiếng Trung giữ nguyên dấu câu cuối (dùng cho dịch so le từng câu)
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

// Tìm các cặp (câu Tiếng Trung, dòng dịch Tiếng Việt) so le từ aligned_segments
function findParagraphSegmentMatches(paraText, segments) {
  const cleanPara = String(paraText || '').trim();
  if (!cleanPara) return [];

  const segList = Array.isArray(segments) ? segments : [];
  const lines = cleanPara
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // Tìm bản đồ khớp trực tiếp theo khóa rút gọn
  const segByCompact = new Map();
  for (const seg of segList) {
    const k = compactKey(seg.traditional || seg.t || '');
    if (k) segByCompact.set(k, seg);
  }

  const out = [];
  for (const line of lines) {
    const lineKey = compactKey(line);
    // 1. Thử tách từng câu trong dòng trước để luôn hiển thị so le
    const zhSents = splitChineseSentences(line);
    if (zhSents.length > 1) {
      const exactAll = zhSents.every((zs) => segByCompact.has(compactKey(zs)));
      if (exactAll) {
        for (const zs of zhSents) {
          const matched = segByCompact.get(compactKey(zs));
          out.push({
            zh: zs,
            pinyin: matched?.pinyin || matched?.p || '',
            vi: matched?.vietnamese || matched?.v || '',
          });
        }
        continue;
      }

      // Thử tìm segment nguyên đoạn rồi tách câu Việt song song nếu số câu khớp
      const wholeSeg =
        segByCompact.get(lineKey) ||
        segList.find((sg) => {
          const sk = compactKey(sg.traditional || sg.t || '');
          return sk && (sk === lineKey || (sk.length > 12 && lineKey.includes(sk)) || (lineKey.length > 12 && sk.includes(lineKey)));
        });

      if (wholeSeg) {
        const viSents = splitVietnameseSentences(wholeSeg.vietnamese || wholeSeg.v || '');
        if (viSents.length === zhSents.length) {
          for (let idx = 0; idx < zhSents.length; idx += 1) {
            out.push({
              zh: zhSents[idx],
              pinyin: '',
              vi: viSents[idx] || '',
            });
          }
          continue;
        }
      }

      // Nếu không tách khớp hoàn toàn từng câu, thử khớp con từng câu theo substring
      const partialMatches = zhSents.map((zs) => {
        const zk = compactKey(zs);
        return (
          segByCompact.get(zk) ||
          segList.find((sg) => {
            const sk = compactKey(sg.traditional || sg.t || '');
            return sk && zk && sk.length >= 4 && (zk.includes(sk) || sk.includes(zk));
          }) ||
          null
        );
      });
      const distinctViCount = new Set(
        partialMatches.filter(Boolean).map((m) => m.vietnamese || m.v || '')
      ).size;

      if (distinctViCount >= 2 || (wholeSeg && zhSents.length <= 1)) {
        for (let idx = 0; idx < zhSents.length; idx += 1) {
          const pm = partialMatches[idx];
          out.push({
            zh: zhSents[idx],
            pinyin: pm?.pinyin || pm?.p || '',
            vi: pm?.vietnamese || pm?.v || '',
          });
        }
        continue;
      }
    }

    // 2. Fallback: khớp cả dòng
    const matched =
      segByCompact.get(lineKey) ||
      segList.find((sg) => {
        const sk = compactKey(sg.traditional || sg.t || '');
        return sk && lineKey && (sk.includes(lineKey) || lineKey.includes(sk));
      }) ||
      null;

    out.push({
      zh: line,
      pinyin: matched?.pinyin || matched?.p || '',
      vi: matched?.vietnamese || matched?.v || '',
    });
  }

  return out;
}

function findSingleLineTranslation(lineText, segments) {
  const clean = String(lineText || '').trim();
  if (!clean) return '';
  const targetKey = compactKey(clean);
  const strippedKey = compactKey(stripLeadingLabel(clean));
  const segList = Array.isArray(segments) ? segments : [];

  for (const seg of segList) {
    const sk = compactKey(seg.traditional || seg.t || '');
    const ssk = compactKey(stripLeadingLabel(seg.traditional || seg.t || ''));
    if (!sk) continue;
    if (sk === targetKey || (strippedKey && (ssk === strippedKey || sk === strippedKey))) {
      return stripLeadingLabel(seg.vietnamese || seg.v || '');
    }
  }
  for (const seg of segList) {
    const sk = compactKey(seg.traditional || seg.t || '');
    if (sk && strippedKey && strippedKey.length >= 4 && (sk.includes(strippedKey) || strippedKey.includes(sk))) {
      return stripLeadingLabel(seg.vietnamese || seg.v || '');
    }
  }
  return '';
}

function deriveRawFromSegments(segments) {
  if (!Array.isArray(segments) || segments.length === 0) return '';
  return formatQuizLines(
    segments
      .map((s) => String(s.traditional || s.t || '').trim())
      .filter(Boolean)
      .join('\n')
  );
}

// ============================================================================
// 4. BỘ TÁCH ÂM TIẾT & GHÉP PINYIN NGỮ CẢNH (CHUẨN ĐA ÂM & COPY DỄ DÀNG)
// ============================================================================

function convertToneNumberToMark(syllable) {
  const m = String(syllable || '').match(/^([a-zA-ZüÜvV:]+)([1-5])$/);
  if (!m) return syllable;
  let base = m[1].toLowerCase().replace(/u:/g, 'v').replace(/ü/g, 'v');
  const tone = parseInt(m[2], 10);
  if (tone === 5) return base.replace(/v/g, 'ü');

  // Quy tắc đặt dấu: a/e ưu tiên trước, rồi ou (lên o), còn lại nguyên âm cuối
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

// Tách 1 token liền (như "Táiwān", "fāngfǎ", "Xī'ān") thành mảng các âm tiết Pinyin
function splitConcatenatedPinyinToken(rawToken) {
  const token = String(rawToken || '')
    .trim()
    .replace(/^[.,!?;:'"“”‘’()（）\[\]【】「」『』、，。！？；：—–…·]+/, '')
    .replace(/[.,!?;:'"“”‘’()（）\[\]【】「」『』、，。！？；：—–…·]+$/, '');
  if (!token) return [];

  // Tách theo dấu nháy đơn hoặc gạch nối
  if (/['’\-]/.test(token)) {
    return token.split(/['’\-]+/).flatMap((part) => splitConcatenatedPinyinToken(part));
  }

  // Hỗ trợ dạng số thanh điệu viết liền như zhong1guo2
  if (/[1-5]/.test(token) && /^[a-zA-ZüÜvV:1-5]+$/.test(token)) {
    const parts = token.match(/[a-zA-ZüÜvV:]+[1-5]?/g) || [];
    if (parts.length > 0) return parts.map(convertToneNumberToMark);
  }

  // Bỏ qua từ số hoặc ký hiệu ASCII không mang âm thanh điệu nếu là nhãn tiếng Anh dài
  const base = stripToneToBase(token);
  if (!/^[a-zv]+$/.test(base)) return [];
  if (PINYIN_SYLLABLE_SET.has(base)) return [token.replace(/v/gi, 'ü')];

  // Quy hoạch động tách từ tối ưu thành chuỗi âm tiết hợp lệ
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
    const pieces = splitConcatenatedPinyinToken(tk);
    out.push(...pieces);
  }
  return out;
}

// Xây dựng bản đồ Pinyin theo ngữ cảnh (ưu tiên từng câu đối chiếu -> từ vựng -> bản đồ bổ sung -> tần suất cao)
function buildContextualPinyinData(rawText, translation) {
  const segments = Array.isArray(translation?.aligned_segments)
    ? translation.aligned_segments
    : [];
  const vocabList = Array.isArray(translation?.vocabulary_breakdown)
    ? translation.vocabulary_breakdown
    : [];
  const extraCharMap = translation?.pinyin_char_map || {};

  // 1. Bản đồ Pinyin theo từng câu đối chiếu (khớp đúng ngữ cảnh chữ đa âm)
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
      const sk = compactKey(stripLeadingLabel(zh));
      if (sk) lineSyllablesMap.set(sk, { hanChars: Array.from(stripLeadingLabel(zh)).filter(isHanChar), syllables: syllables.slice(syllables.length - Array.from(stripLeadingLabel(zh)).filter(isHanChar).length) });
      for (let i = 0; i < hanChars.length; i += 1) {
        recordCharPinyin(hanChars[i], syllables[i]);
      }
    }
  }

  // 2. Bổ sung từ bảng từ vựng (xử lý cả từ ghép và từ ly hợp)
  const vocabPinyinMap = new Map();
  for (const v of vocabList) {
    const term = String(v.term || '').trim();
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
            vocabPinyinMap.set(parts[idx], syls);
            chars.forEach((c, i) => recordCharPinyin(c, syls[i]));
          }
        }
      }
      continue;
    }
    const chars = Array.from(term).filter(isHanChar);
    const syls = splitPinyinSyllables(py);
    if (chars.length > 0 && chars.length === syls.length) {
      vocabPinyinMap.set(term, syls);
      chars.forEach((c, i) => recordCharPinyin(c, syls[i]));
    }
  }

  // 3. Bổ sung từ pinyin_char_map do nút "Bổ sung Pinyin" quét bù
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

  // Hàm lấy mảng Pinyin theo từng chữ Hán của 1 đoạn/câu
  const getPinyinForLine = (lineText, knownLinePinyin = '') => {
    const clean = String(lineText || '').trim();
    const hanChars = Array.from(clean).filter(isHanChar);
    if (hanChars.length === 0) return [];

    // Ưu tiên 1: Pinyin truyền kèm theo segment đã khớp
    if (knownLinePinyin) {
      const syls = splitPinyinSyllables(knownLinePinyin);
      if (syls.length === hanChars.length) return syls;
    }

    // Ưu tiên 2: khớp cả câu trong lineSyllablesMap
    const k = compactKey(clean);
    const sk = compactKey(stripLeadingLabel(clean));
    const exact = lineSyllablesMap.get(k) || (sk ? lineSyllablesMap.get(sk) : null);
    if (exact && exact.syllables.length === hanChars.length) {
      return exact.syllables;
    }

    // Ưu tiên 3: khớp chuỗi con dài từ vocabPinyinMap (ưu tiên cụm 4 -> 1 chữ) + fallback
    const result = new Array(hanChars.length).fill('');
    let idx = 0;
    while (idx < hanChars.length) {
      let matched = false;
      for (let len = Math.min(6, hanChars.length - idx); len >= 2; len -= 1) {
        const sub = hanChars.slice(idx, idx + len).join('');
        const syls = vocabPinyinMap.get(sub);
        if (syls && syls.length === len) {
          for (let j = 0; j < len; j += 1) result[idx + j] = syls[j];
          idx += len;
          matched = true;
          break;
        }
      }
      if (!matched) {
        const ch = hanChars[idx];
        const single = vocabPinyinMap.get(ch)?.[0] || fallbackCharMap.get(ch) || '';
        result[idx] = single;
        idx += 1;
      }
    }
    return result;
  };

  // Tính % độ bao phủ Pinyin trên toàn bộ văn bản gốc
  const uniqueChars = extractUniqueHanChars(rawText);
  let coveredCount = 0;
  const missingChars = [];
  for (const ch of uniqueChars) {
    if (fallbackCharMap.get(ch) || vocabPinyinMap.get(ch)?.[0]) {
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

// Tạo dòng Pinyin liền mạch, sạch đẹp để người dùng dễ rê chuột & copy/paste
function buildSelectablePinyinLine(lineText, knownPinyin, getPinyinForLine) {
  const clean = String(lineText || '').trim();
  if (!clean) return '';
  const hanChars = Array.from(clean).filter(isHanChar);
  if (hanChars.length === 0) return '';

  const direct = knownPinyin ? splitPinyinSyllables(knownPinyin) : [];
  const syls =
    direct.length === hanChars.length ? direct : getPinyinForLine(clean, knownPinyin);

  // Chèn lại dấu câu và khoảng cách hợp lý khi ghép dòng Pinyin
  let hIdx = 0;
  let out = '';
  for (let i = 0; i < clean.length; i += 1) {
    const ch = clean[i];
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
// 5. XỬ LÝ ẢNH (ĐỌC TỆP, NÉN NHANH, CẮT & CHỈNH SỬA ẢNH)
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
  if (!m) {
    throw new Error('Dữ liệu ảnh không hợp lệ (không tìm thấy Base64).');
  }
  return { mimeType: m[1], base64: m[2] };
}

// Nén ảnh tối ưu cho tốc độ OCR mà vẫn giữ sắc nét nét chữ Phồn thể
async function compressImageForApi(dataUrl, maxDim = 1440, quality = 0.86) {
  try {
    const { mimeType, base64 } = dataUrlToBase64Parts(dataUrl);
    // Bỏ qua vẽ lại canvas nếu ảnh đã là JPEG nhỏ
    if (mimeType === 'image/jpeg' && base64.length < 360000) {
      return { mimeType, base64 };
    }
    const img = await loadHtmlImage(dataUrl);
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return { mimeType, base64 };

    const scale = Math.min(1, maxDim / Math.max(w, h));
    const targetW = Math.max(1, Math.round(w * scale));
    const targetH = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const outUrl = canvas.toDataURL('image/jpeg', quality);
    return dataUrlToBase64Parts(outUrl);
  } catch {
    return dataUrlToBase64Parts(dataUrl);
  }
}

// Biến đổi ảnh: cắt (crop theo tỉ lệ 0..1), xoay, lật ngang, độ sáng, tương phản, đen trắng
async function transformImageDataUrl(
  dataUrl,
  { rotate = 0, flipH = false, brightness = 100, contrast = 100, grayscale = false, crop = null } = {}
) {
  const img = await loadHtmlImage(dataUrl);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;

  // Bước 1: cắt trên ảnh gốc
  const cx = crop ? clamp(crop.x, 0, 0.99) : 0;
  const cy = crop ? clamp(crop.y, 0, 0.99) : 0;
  const cw = crop ? clamp(crop.w, 0.01, 1 - cx) : 1;
  const ch = crop ? clamp(crop.h, 0.01, 1 - cy) : 1;

  const sx = Math.round(cx * srcW);
  const sy = Math.round(cy * srcH);
  const sw = Math.max(1, Math.round(cw * srcW));
  const sh = Math.max(1, Math.round(ch * srcH));

  // Bước 2: xoay & áp bộ lọc
  const normRot = ((rotate % 360) + 360) % 360;
  const swap = normRot === 90 || normRot === 270;
  const outW = swap ? sh : sw;
  const outH = swap ? sw : sh;

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outW, outH);

  ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)${grayscale ? ' grayscale(100%)' : ''}`;
  ctx.translate(outW / 2, outH / 2);
  ctx.rotate((normRot * Math.PI) / 180);
  if (flipH) ctx.scale(-1, 1);
  ctx.drawImage(img, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);

  return canvas.toDataURL('image/jpeg', 0.92);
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
    const segs = img.translation?.aligned_segments || [];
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
      lines.push('| Từ / Cụm từ | Pinyin | Hán-Việt | Từ loại | Nghĩa trong ngữ cảnh |');
      lines.push('| --- | --- | --- | --- | --- |');
      vocab.forEach((v) => {
        lines.push(
          `| ${v.term} | ${v.pinyin} | ${v.han_viet} | ${v.pos} | ${v.meaning} |`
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
// 8. TẦNG GỌI AI (CHỐNG LỖI 503, GỘP 1 LƯỢT SIÊU TỐC, CHUẨN BỐ CỤC & TỪ LY HỢP)
// ============================================================================

const geminiStrategyCache = new Map();
let globalApiCooldownUntil = 0;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildFriendlyApiError(status, message = '') {
  const msg = String(message || '').trim();
  if (status === 400) return `Yêu cầu không hợp lệ (400). ${msg || 'Vui lòng kiểm tra model hoặc ảnh.'}`;
  if (status === 401 || status === 403)
    return 'API Key không hợp lệ hoặc không có quyền truy cập (401/403). Vui lòng kiểm tra trong Cài đặt AI.';
  if (status === 404)
    return `Không tìm thấy model AI (404). ${msg || 'Hãy chọn lại model trong Cài đặt AI.'}`;
  if (status === 429) return 'Vượt giới hạn tốc độ / quota API (429). Vui lòng thử lại sau giây lát.';
  if (status === 503 || status === 500 || status === 502 || status === 504)
    return `Máy chủ AI đang bận (${status}). Vui lòng thử lại sau giây lát.`;
  return msg || `Lỗi kết nối AI (HTTP ${status || 'network'}).`;
}

// Bộ phân tích JSON chịu lỗi khi AI lỡ bọc ```json hoặc thiếu ngoặc cuối
function safeParseAiJson(rawText) {
  let s = String(rawText || '').trim();
  if (!s) throw new Error('AI trả về nội dung rỗng.');
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();

  try {
    return JSON.parse(s);
  } catch {
    // Thử cắt từ dấu "{" đầu đến "}" cuối
    const first = s.indexOf('{');
    const last = s.lastIndexOf('}');
    if (first !== -1 && last > first) {
      const sliced = s.slice(first, last + 1);
      try {
        return JSON.parse(sliced);
      } catch {
        // Sửa dấu phẩy thừa trước "]" hoặc "}"
        const fixed = sliced.replace(/,\s*([}\]])/g, '$1');
        return JSON.parse(fixed);
      }
    }
    throw new Error('Không thể phân tích dữ liệu JSON từ phản hồi AI.');
  }
}

// Prompt gộp 1 lượt: OCR chuẩn xác + bố cục giống ảnh + Pinyin từng chữ + dịch so le + từ vựng đầy đủ & liên kết ly hợp
function buildCombinedSystemPrompt(isSequential = false) {
  return `Bạn là chuyên gia OCR & Dịch thuật Tiếng Trung Phồn thể (繁體中文 -> Tiếng Việt).
Nhiệm vụ: Đọc chính xác 100% văn bản trong ảnh, giữ nguyên bố cục gốc, tạo Pinyin từng âm tiết, dịch Tiếng Việt so le từng câu và phân tích TẤT CẢ từ/cụm từ có nghĩa.

QUY TẮC OCR & BỐ CỤC (CỰC KỲ QUAN TRỌNG):
1. CHỈ xuất chữ Phồn thể (繁體中文). Chú ý phân biệt các chữ dễ nhầm: 已/己/巳, 未/末, 土/士, 問/間, 晴/睛, 候/侯, 買/賣, 種/重.
2. CẨN THẬN ký hiệu phương án tròn nền xám: TUYỆT ĐỐI không đọc nhầm Ⓓ thành Ⓔ!
3. Nếu ảnh là đề trắc nghiệm 2 cột (vd: 1.|2., 3.|4., 5.), đọc TRỌN từng câu hỏi (từ trái sang phải theo hàng câu hỏi hoặc hết cột), mỗi phương án Ⓐ Ⓑ Ⓒ Ⓓ xuống dòng riêng (\\n), giữa các câu cách dòng trống (\\n\\n).
4. Nếu ảnh có bảng biểu, dùng cú pháp Markdown "| cột 1 | cột 2 |".
5. Tạo mảng "lb" (layout_blocks) phản ánh bố cục thị giác của ảnh:
   - {"ty":"heading","txt":"..."} cho tiêu đề
   - {"ty":"quiz_group","cols":2,"qs":[{"lb":"1.","stem":"","opts":[{"lb":"Ⓐ","txt":"..."}]}]} cho đề trắc nghiệm (cols=1/2/3 giống ảnh)
   - {"ty":"columns","cols":2,"items":["cột 1","cột 2"]} cho văn bản chia 2/3 cột
   - {"ty":"table","rows":[["h1","h2"],["d1","d2"]]} cho bảng
   - {"ty":"kv_list","items":[{"k":"時間","v":"..."}]} cho cặp nhãn-giá trị
   - {"ty":"paragraph","txt":"..."} cho đoạn văn${isSequential ? '\nLưu ý: Ảnh này là trang liên tiếp của cùng 1 tài liệu, giữ đồng nhất thuật ngữ.' : ''}

QUY TẮC PINYIN & DỊCH SO LE:
6. Mảng "s" (aligned_segments): TÁCH RIÊNG TỪNG CÂU (theo 。？！；) và TỪNG PHƯƠNG ÁN (Ⓐ, Ⓑ, Ⓒ, Ⓓ), TUYỆT ĐỐI không gộp cả đoạn văn dài vào 1 phần tử.
   - "t": câu/phương án Tiếng Trung Phồn thể
   - "p": Pinyin ĐỦ MỌI chữ Hán, BẮT BUỘC CÁCH DẤU CÁCH GIỮA TỪNG ÂM TIẾT (VD đúng: "Tái wān xià tiān"; SAI: "Táiwān xiàtiān").
   - "v": dịch Tiếng Việt tự nhiên, chuẩn ngữ cảnh (bỏ nhãn thừa "1.", "Ⓐ" nếu chỉ là số câu).

QUY TẮC TỪ VỰNG & TỪ LY HỢP:
7. Mảng "w" (vocabulary_breakdown):
   - Liệt kê ĐẦY ĐỦ tất cả từ/cụm từ có nghĩa xuất hiện trong ảnh (kể cả hư từ, trợ từ, lượng từ, động từ ly hợp, cặp liên từ) theo đúng thứ tự đọc.
   - TUYỆT ĐỐI KHÔNG liệt kê dấu câu (， , 。 ？ ！ ： ； 「 」), ký hiệu đáp án (Ⓐ–Ⓕ, A, B, C, D) hoặc số thứ tự đánh câu (1., 2., (1)).
   - "t": từ/cụm từ Phồn thể. Nếu là TỪ LY HỢP (VD: 放……假, 上……班, 唱……歌, 見……面, 洗……澡, 睡……覺, 種……菜) hoặc CẶP LIÊN TỪ (VD: 因為……所以, 一……就, 雖然……但是), PHẢI ghi dạng "放……假" kèm mảng "lp":["放","假"].
   - "p": Pinyin tách dấu cách từng âm tiết (với từ ly hợp ghi "fàng ... jià").
   - "h": ÂM HÁN-VIỆT BẰNG CHỮ TIẾNG VIỆT (VD ĐÚNG: "Đa ma", "Phóng giả", "Hoàn bảo"; TUYỆT ĐỐI KHÔNG lặp lại chữ Hán kiểu "多麼"!).
   - "l": TỪ LOẠI 100% TIẾNG VIỆT (VD: Danh từ, Động từ, Động từ ly hợp, Tính từ, Phó từ, Lượng từ, Đại từ, Giới từ, Liên từ, Trợ từ, Cặp từ liên kết; TUYỆT ĐỐI KHÔNG viết 副/動/名/形/量!).
   - "m": nghĩa Tiếng Việt ngắn gọn đúng ngữ cảnh (KHÔNG thêm ghi chú dài dòng).

Chỉ trả về JSON hợp lệ đúng cấu trúc:
{"raw":"văn bản Phồn thể đầy đủ có \\n giữ bố cục","lb":[...],"s":[{"t":"...","p":"...","v":"..."}],"w":[{"t":"...","p":"...","h":"...","l":"...","m":"...","lp":["..."]}]}`;
}

const SYSTEM_PROMPT_OCR_ONLY = `Bạn là chuyên gia OCR Tiếng Trung Phồn thể (繁體中文).
Đọc chính xác 100% chữ Phồn thể trong ảnh, giữ đúng bố cục xuống dòng, bảng biểu ("|"), mỗi câu hỏi và đáp án (Ⓐ Ⓑ Ⓒ Ⓓ) tách dòng riêng, chú ý KHÔNG nhầm Ⓓ thành Ⓔ, phân biệt 已/己/巳, 未/末, 土/士, 問/間, 買/賣, 種/重.
Chỉ trả về JSON: {"raw":"văn bản đầy đủ giữ xuống dòng"}`;

const SYSTEM_PROMPT_TRANSLATE = `Bạn là chuyên gia dịch thuật Tiếng Trung Phồn thể -> Tiếng Việt.
Dựa vào văn bản Phồn thể người dùng gửi, tạo Pinyin từng âm tiết, dịch Tiếng Việt so le từng câu, và liệt kê ĐẦY ĐỦ tất cả từ/cụm từ có nghĩa (kèm liên kết từ ly hợp dạng "放……假" với "lp":["放","假"] và cặp liên từ "因為……所以").
Quy tắc:
- "s": tách riêng từng câu (theo 。？！；) và từng phương án (Ⓐ–Ⓓ). "p" cách dấu cách từng âm tiết.
- "w": KHÔNG liệt kê dấu câu, A/B/C/D, Ⓐ–Ⓕ, số thứ tự. "h" (Hán-Việt) và "l" (Từ loại) phải 100% Tiếng Việt (không chữ Hán).
Chỉ trả về JSON: {"s":[{"t":"...","p":"...","v":"..."}],"w":[{"t":"...","p":"...","h":"...","l":"...","m":"...","lp":["..."]}]}`;

const SYSTEM_PROMPT_MISSING_VOCAB = `Phân tích các chữ/từ Phồn thể CÒN THIẾU trong danh sách từ vựng của văn bản sau.
Bỏ qua dấu câu, số thứ tự và ký hiệu đáp án. "h" (Hán-Việt) và "l" (Từ loại) BẮT BUỘC 100% bằng Tiếng Việt. Nếu là từ ly hợp/cặp liên kết thì ghi "t":"A……B","lp":["A","B"].
Chỉ trả về JSON: {"w":[{"t":"...","p":"...","h":"...","l":"...","m":"...","lp":["..."]}]}`;

const SYSTEM_PROMPT_MISSING_PINYIN = `Cung cấp Pinyin đúng ngữ cảnh (dạng có dấu thanh điệu chuẩn) cho các chữ Phồn thể đang thiếu Pinyin trong văn bản sau.
Chỉ trả về JSON: {"map":{"字":"zì"}}`;

const SYSTEM_PROMPT_FIX_VOCAB_VI = `Chuẩn hóa lại trường Hán-Việt ("h") và Từ loại ("l") sang 100% TIẾNG VIỆT (TUYỆT ĐỐI không còn ký tự Hán trong "h" hoặc "l"; không dùng viết tắt 副/動/名/形/量).
Ví dụ: 多麼 -> h:"Đa ma", l:"Phó từ"; 環保 -> h:"Hoàn bảo", l:"Danh từ".
Chỉ trả về JSON: {"items":[{"t":"từ gốc giữ nguyên","h":"Hán-Việt tiếng Việt","l":"Từ loại tiếng Việt"}]}`;

function normalizeAiLayoutBlocks(rawBlocks) {
  if (!Array.isArray(rawBlocks)) return [];
  const out = [];
  for (const b of rawBlocks) {
    if (!b || typeof b !== 'object') continue;
    const ty = String(b.ty || b.type || '').trim();
    if (ty === 'heading' && (b.txt || b.text)) {
      out.push({ type: 'heading', text: String(b.txt || b.text).trim() });
    } else if (ty === 'paragraph' && (b.txt || b.text)) {
      out.push({ type: 'paragraph', text: String(b.txt || b.text).trim() });
    } else if (ty === 'columns' && Array.isArray(b.items) && b.items.length >= 2) {
      out.push({
        type: 'columns',
        columns: clamp(parseInt(b.cols || b.columns || b.items.length, 10) || 2, 2, 4),
        items: b.items.map((x) => String(x || '').trim()).filter(Boolean),
      });
    } else if (ty === 'table' && Array.isArray(b.rows) && b.rows.length > 0) {
      out.push({
        type: 'table',
        rows: b.rows.map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '').trim()) : [])),
      });
    } else if (ty === 'kv_list' && Array.isArray(b.items) && b.items.length > 0) {
      out.push({
        type: 'kv_list',
        items: b.items
          .map((it) => ({
            key: String(it.k || it.key || '').trim(),
            value: String(it.v || it.value || '').trim(),
          }))
          .filter((it) => it.key || it.value),
      });
    } else if (ty === 'quiz_group' && Array.isArray(b.qs || b.questions)) {
      const qs = (b.qs || b.questions).map((q) => ({
        label: String(q.lb || q.label || '').trim(),
        stem: String(q.stem || '').trim(),
        options: Array.isArray(q.opts || q.options)
          ? (q.opts || q.options).map((o) => ({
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

function normalizeTranslationPayload(parsed) {
  const segRaw = parsed.s || parsed.aligned_segments || [];
  const aligned_segments = Array.isArray(segRaw)
    ? segRaw
        .map((seg) => ({
          traditional: normalizeCircledChars(String(seg.t ?? seg.traditional ?? '').trim()),
          pinyin: String(seg.p ?? seg.pinyin ?? '').trim(),
          vietnamese: String(seg.v ?? seg.vietnamese ?? '').trim(),
        }))
        .filter((seg) => seg.traditional || seg.vietnamese)
    : [];

  const vocabRaw = parsed.w || parsed.vocabulary_breakdown || [];
  const vocabulary_breakdown = normalizeVocabList(vocabRaw);

  const layout_blocks = normalizeAiLayoutBlocks(parsed.lb || parsed.layout_blocks || []);

  let rawText = String(parsed.raw || parsed.rawText || '').trim();
  if (rawText) {
    rawText = formatQuizLines(rawText);
  } else if (aligned_segments.length > 0) {
    rawText = deriveRawFromSegments(aligned_segments);
  }

  return {
    rawText,
    translation: {
      aligned_segments,
      vocabulary_breakdown,
      layout_blocks,
      pinyin_char_map: {},
    },
  };
}

// Gọi Gemini REST API với cache chiến lược tránh lỗi 400 + backoff chống lỗi 503/429 + fallback model
async function callGeminiJson({
  apiKey,
  model,
  systemPrompt,
  userText,
  imagePart = null,
  maxOutputTokens = 16384,
  onStatus = null,
  allowFallback = true,
}) {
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
    const activeModel = modelChain[mIdx];
    const strategies = [
      { id: 'json_no_think', useJsonMime: true, useThinkingZero: true },
      { id: 'json_default', useJsonMime: true, useThinkingZero: false },
      { id: 'plain', useJsonMime: false, useThinkingZero: false },
    ];
    const cachedId = geminiStrategyCache.get(activeModel);
    const orderedStrategies = cachedId
      ? [
          strategies.find((st) => st.id === cachedId),
          ...strategies.filter((st) => st.id !== cachedId),
        ].filter(Boolean)
      : strategies;

    const maxRetriesPerModel = mIdx === 0 ? 3 : 2;
    let shouldSwitchModel = false;

    for (let attempt = 0; attempt < maxRetriesPerModel; attempt += 1) {
      // Giãn nhịp chung nếu vừa dính 503/429
      const waitCooldown = globalApiCooldownUntil - Date.now();
      if (waitCooldown > 0) {
        onStatus?.(`Đang chờ máy chủ rảnh (${Math.ceil(waitCooldown / 1000)}s)...`);
        await sleep(waitCooldown);
      }

      if (mIdx > 0 && attempt === 0) {
        onStatus?.(`Chuyển model dự phòng: ${activeModel}...`);
      } else if (attempt > 0) {
        const delay = Math.min(8000, 1100 * Math.pow(1.9, attempt) + Math.random() * 600);
        onStatus?.(`Máy chủ đang bận, tự thử lại lần ${attempt + 1}...`);
        await sleep(delay);
      }

      for (let sIdx = 0; sIdx < orderedStrategies.length; sIdx += 1) {
        const st = orderedStrategies[sIdx];
        const generationConfig = { maxOutputTokens };
        if (st.useJsonMime) generationConfig.responseMimeType = 'application/json';
        if (st.useThinkingZero && !activeModel.includes('3.5-flash-lite')) {
          // Tắt suy nghĩ thừa để tăng tốc cho Gemini 2.5 / 3
          if (activeModel.includes('2.5')) {
            generationConfig.thinkingConfig = { thinkingBudget: 0 };
          } else if (activeModel.includes('gemini-3')) {
            generationConfig.thinkingConfig = { thinkingLevel: 'minimal' };
          }
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

        try {
          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            activeModel
          )}:generateContent?key=${encodeURIComponent(cleanKey)}`;

          const res = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              system_instruction: { parts: [{ text: systemPrompt }] },
              contents: [{ role: 'user', parts: userParts }],
              generationConfig,
            }),
          });
          clearTimeout(timer);

          const data = await res.json().catch(() => ({}));

          if (!res.ok) {
            const errMsg = data?.error?.message || '';
            // Nếu 400 -> thử hạ mức cấu hình (bỏ thinkingConfig / responseMimeType)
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
            if (res.status === 429 || res.status === 503 || res.status === 500 || res.status === 502 || res.status === 504) {
              globalApiCooldownUntil = Date.now() + (res.status === 429 ? 3500 : 1800);
              lastErr = new Error(buildFriendlyApiError(res.status, errMsg));
              break; // Thoát vòng strategy để retry backoff
            }
            throw new Error(buildFriendlyApiError(res.status, errMsg));
          }

          geminiStrategyCache.set(activeModel, st.id);

          const parts = data?.candidates?.[0]?.content?.parts || [];
          const textPart = parts
            .filter((p) => !p.thought && typeof p.text === 'string')
            .map((p) => p.text)
            .join('');

          if (!textPart.trim()) {
            const blockReason =
              data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason;
            throw new Error(
              blockReason
                ? `AI không thể trả kết quả (${blockReason}).`
                : 'AI trả về phản hồi rỗng.'
            );
          }

          return safeParseAiJson(textPart);
        } catch (err) {
          clearTimeout(timer);
          if (err?.fatal) throw err;
          if (err?.name === 'AbortError') {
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

// Gọi OpenAI-compatible Chat Completions (nếu người dùng đổi nhà cung cấp)
async function callOpenAiCompatibleJson({
  apiKey,
  model,
  customBaseUrl,
  systemPrompt,
  userText,
  imagePart = null,
  maxOutputTokens = 12000,
}) {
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

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${cleanKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: model || 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userContent },
        ],
        response_format: { type: 'json_object' },
        max_tokens: maxOutputTokens,
      }),
    });
    clearTimeout(timer);

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(buildFriendlyApiError(res.status, data?.error?.message || ''));
    }
    const text = data?.choices?.[0]?.message?.content || '';
    return safeParseAiJson(text);
  } catch (err) {
    clearTimeout(timer);
    if (err?.name === 'AbortError') {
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
    `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(cleanKey)}`
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(buildFriendlyApiError(res.status, data?.error?.message || ''));
  }
  const models = (data.models || [])
    .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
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

async function callCombinedOcrAndTranslateApi(imageDataUrl, settings, isSequential, onStatus) {
  const imagePart = await compressImageForApi(imageDataUrl, 1440, 0.86);
  const parsed = await callAiJson(settings, {
    systemPrompt: buildCombinedSystemPrompt(isSequential),
    userText: 'Hãy đọc chính xác toàn bộ chữ Phồn thể, giữ đúng bố cục ảnh, tạo Pinyin từng âm tiết, dịch Tiếng Việt so le từng câu và liệt kê đầy đủ từ/cụm từ (kèm liên kết từ ly hợp).',
    imagePart,
    maxOutputTokens: 24576,
    onStatus,
  });
  return normalizeTranslationPayload(parsed);
}

async function callOcrOnlyApi(imageDataUrl, settings, onStatus) {
  const imagePart = await compressImageForApi(imageDataUrl, 1536, 0.88);
  const parsed = await callAiJson(settings, {
    systemPrompt: SYSTEM_PROMPT_OCR_ONLY,
    userText: 'Trích xuất chính xác toàn bộ chữ Phồn thể trong ảnh và giữ nguyên bố cục xuống dòng.',
    imagePart,
    maxOutputTokens: 8192,
    onStatus,
  });
  return formatQuizLines(String(parsed.raw || parsed.text || ''));
}

async function callTranslateTextApi(rawText, settings, onStatus) {
  const parsed = await callAiJson(settings, {
    systemPrompt: SYSTEM_PROMPT_TRANSLATE,
    userText: rawText,
    maxOutputTokens: 24576,
    onStatus,
  });
  return normalizeTranslationPayload({ ...parsed, raw: rawText });
}

async function callMissingVocabApi(rawText, missingChars, settings, onStatus) {
  const parsed = await callAiJson(settings, {
    systemPrompt: SYSTEM_PROMPT_MISSING_VOCAB,
    userText: `Văn bản gốc:\n${rawText}\n\nCác chữ Hán đang thiếu trong bảng từ vựng: ${missingChars.join(' ')}`,
    maxOutputTokens: 8192,
    onStatus,
  });
  return normalizeVocabList(parsed.w || parsed.vocabulary_breakdown || []);
}

async function callMissingPinyinApi(rawText, missingChars, settings, onStatus) {
  const parsed = await callAiJson(settings, {
    systemPrompt: SYSTEM_PROMPT_MISSING_PINYIN,
    userText: `Văn bản gốc:\n${rawText}\n\nCác chữ cần bổ sung Pinyin: ${missingChars.join(' ')}`,
    maxOutputTokens: 4096,
    onStatus,
  });
  return parsed.map && typeof parsed.map === 'object' ? parsed.map : {};
}

async function callFixVocabViApi(badEntries, settings, onStatus) {
  const slim = badEntries.map((v) => ({ t: v.term, h: v.han_viet, l: v.pos, m: v.meaning }));
  const parsed = await callAiJson(settings, {
    systemPrompt: SYSTEM_PROMPT_FIX_VOCAB_VI,
    userText: JSON.stringify(slim),
    maxOutputTokens: 8192,
    onStatus,
  });
  return Array.isArray(parsed.items) ? parsed.items : [];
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

// Hộp thoại phóng to xem ảnh gốc — tích hợp cuộn con lăn chuột / touchpad tại vị trí con trỏ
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
      if (e.key === 'Escape') {
        onClose?.();
      } else if (e.key === '+' || e.key === '=') {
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

  const handleImgPointerDown = (e) => {
    if (e.button !== 0) return;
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
          <span
            className="text-xs font-mono w-12 text-center select-none"
            title="Cuộn con lăn chuột trên ảnh để phóng to / thu nhỏ"
          >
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

// Hộp thoại Cắt & Chỉnh sửa ảnh trực quan (kéo vẽ/di chuyển khung cắt, xoay, lật, sáng/tương phản/đen trắng)
function ImageEditorModal({ image, isDark, allowRescan, onClose, onSave }) {
  const [workingUrl, setWorkingUrl] = useState(image?.dataUrl || '');
  const [rotate, setRotate] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [grayscale, setGrayscale] = useState(false);
  const [crop, setCrop] = useState(null); // {x, y, w, h} normalized 0..1
  const [natSize, setNatSize] = useState({ w: 0, h: 0 });
  const [applying, setApplying] = useState(false);

  const imgBoxRef = useRef(null);
  const dragRef = useRef(null);

  useEffect(() => {
    if (!image) return;
    setWorkingUrl(image.dataUrl);
    setRotate(0);
    setFlipH(false);
    setBrightness(100);
    setContrast(100);
    setGrayscale(false);
    setCrop(null);
  }, [image?.id]);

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

  const applyCropNow = async () => {
    if (!crop) return;
    setApplying(true);
    try {
      const nextUrl = await transformImageDataUrl(workingUrl, {
        rotate: 0,
        flipH: false,
        brightness: 100,
        contrast: 100,
        grayscale: false,
        crop,
      });
      setWorkingUrl(nextUrl);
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
                src={workingUrl}
                alt={image.name}
                draggable={false}
                onLoad={(e) =>
                  setNatSize({
                    w: e.currentTarget.naturalWidth,
                    h: e.currentTarget.naturalHeight,
                  })
                }
                className="block max-w-full max-h-[60vh] object-contain"
                style={{
                  transform: `rotate(${rotate}deg) scaleX(${flipH ? -1 : 1})`,
                  filter: `brightness(${brightness}%) contrast(${contrast}%)${
                    grayscale ? ' grayscale(100%)' : ''
                  }`,
                }}
              />

              {crop && (
                <>
                  {/* Vùng tối ngoài khung cắt */}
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
                    {/* Lưới 1/3 */}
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
                    {/* 4 góc kéo kích thước */}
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
                </>
              )}
            </div>
            <p className="text-[11px] opacity-70 mt-2 text-center">
              Kéo chuột hoặc ngón tay trực tiếp lên ảnh để khoanh vùng cần cắt. (Lưu ý: Xoay/lật được áp dụng khi bấm Lưu.)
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
                    disabled={applying}
                    onClick={applyCropNow}
                    className="px-2 py-1.5 rounded-lg font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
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
                  onClick={() => setRotate((r) => (r - 90 + 360) % 360)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                    isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Trái 90°
                </button>
                <button
                  type="button"
                  onClick={() => setRotate((r) => (r + 90) % 360)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold cursor-pointer ${
                    isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                  }`}
                >
                  <RotateCw className="w-3.5 h-3.5" /> Phải 90°
                </button>
                <button
                  type="button"
                  onClick={() => setFlipH((f) => !f)}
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
            disabled={applying}
            onClick={() => handleCommit(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer disabled:opacity-60"
          >
            {applying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Lưu ảnh
          </button>
          {allowRescan && (
            <button
              type="button"
              disabled={applying}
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

        {/* Nhà cung cấp */}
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

        {/* API Key */}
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

        {/* Model */}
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

        {/* Số ảnh xử lý song song */}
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
            Mặc định <strong>3 ảnh/lượt</strong> giúp xử lý nhanh và cân bằng. Nếu gặp lỗi 503/429 khi mạng bận, ứng dụng sẽ tự động thử lại và chuyển model dự phòng (hoặc bạn có thể hạ xuống 1–2 ảnh/lượt).
          </p>
        </div>

        {/* Hiển thị mặc định ở mục Văn bản Phồn thể gốc & Đối chiếu */}
        <div className="space-y-2 pt-2 border-t border-slate-700/40">
          <div className="text-xs font-bold uppercase tracking-wider opacity-70">
            Hiển thị mặc định ở mục Văn bản Phồn thể gốc &amp; Đối chiếu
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

// Hộp thoại Lịch sử & Thư mục Đợt (CHỈ hiển thị các đợt đã thực sự lưu trong savedBatchIds)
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
              title="Sao lưu các đợt đã lưu ra tệp JSON"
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
          {/* Thông báo trạng thái đợt nháp hiện tại (chỉ chốt lưu hoặc bỏ khi bấm "Đợt mới") */}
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

          {/* Tìm kiếm & tạo thư mục */}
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
            <form
              className="flex gap-1.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newFolderName.trim()) return;
                onCreateFolder(newFolderName.trim());
                setNewFolderName('');
              }}
            >
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Tên thư mục mới..."
                className={`px-3 py-2 rounded-xl border text-sm outline-none w-36 sm:w-44 ${
                  isDark
                    ? 'bg-slate-950 border-slate-700 focus:border-indigo-500'
                    : 'bg-slate-50 border-slate-300 focus:border-indigo-500'
                }`}
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
              >
                <FolderPlus className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* Bộ lọc thư mục */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'ALL', name: 'Tất cả' },
              { id: 'UNASSIGNED', name: 'Chưa phân loại' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedFolder(f.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold cursor-pointer ${
                  selectedFolder === f.id
                    ? 'bg-indigo-600 text-white'
                    : isDark
                    ? 'bg-slate-800 hover:bg-slate-700'
                    : 'bg-slate-100 hover:bg-slate-200'
                }`}
              >
                {f.name}
              </button>
            ))}
            {folders.map((f) => (
              <div
                key={f.id}
                className={`inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full text-xs font-semibold ${
                  selectedFolder === f.id
                    ? 'bg-indigo-600 text-white'
                    : isDark
                    ? 'bg-slate-800'
                    : 'bg-slate-100'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedFolder(f.id)}
                  className="inline-flex items-center gap-1 cursor-pointer"
                >
                  <Folder className="w-3 h-3" /> {f.name}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedFolder === f.id) setSelectedFolder('ALL');
                    onDeleteFolder(f.id);
                  }}
                  className="p-0.5 rounded-full hover:bg-rose-500/30 cursor-pointer"
                  title="Xóa thư mục"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          {/* Danh sách đợt đã lưu */}
          {visibleBatches.length === 0 ? (
            <div className="py-12 text-center opacity-60 text-sm space-y-1">
              <Database className="w-8 h-8 mx-auto opacity-50" />
              <p>Chưa có đợt dịch nào được lưu trong mục này.</p>
              <p className="text-xs">
                {saveHistoryEnabled ? (
                  <>
                    Nút <strong>Lưu lịch sử</strong> đang BẬT. Đợt hiện tại sẽ được lưu vào đây khi bạn bấm <strong>Đợt mới</strong>.
                  </>
                ) : (
                  <>
                    Nút <strong>Lưu lịch sử</strong> đang TẮT. Bật nút đó lên trước khi bấm <strong>Đợt mới</strong> nếu bạn muốn lưu đợt dịch.
                  </>
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {visibleBatches.map((b) => (
                <div
                  key={b.id}
                  className={`flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border transition ${
                    b.id === activeBatchId
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : isDark
                      ? 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                      : 'border-slate-200 bg-slate-50 hover:border-slate-300'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    {editingId === b.id ? (
                      <form
                        className="flex gap-1.5"
                        onSubmit={(e) => {
                          e.preventDefault();
                          onRenameBatch(b.id, editingTitle.trim() || b.title);
                          setEditingId(null);
                        }}
                      >
                        <input
                          type="text"
                          autoFocus
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          className={`px-2 py-1 rounded-lg border text-sm flex-1 outline-none ${
                            isDark ? 'bg-slate-900 border-slate-600' : 'bg-white border-slate-300'
                          }`}
                        />
                        <button
                          type="submit"
                          className="px-2 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                        >
                          Lưu
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onSelectBatch(b.id);
                          onClose();
                        }}
                        className="text-left w-full cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 font-bold text-sm truncate">
                          {b.pinned && <Pin className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                          <span className="truncate">{b.title || 'Đợt dịch'}</span>
                        </div>
                        <div className="text-[11px] opacity-65 mt-0.5">
                          {b.images?.length || 0} ảnh •{' '}
                          {new Date(b.updatedAt || b.createdAt || Date.now()).toLocaleString(
                            'vi-VN'
                          )}
                        </div>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <select
                      value={b.folderId || ''}
                      onChange={(e) => onMoveBatchFolder(b.id, e.target.value || null)}
                      className={`text-[11px] rounded-lg px-2 py-1 border outline-none ${
                        isDark ? 'bg-slate-900 border-slate-700' : 'bg-white border-slate-300'
                      }`}
                      title="Chuyển thư mục"
                    >
                      <option value="">Chưa phân loại</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => onTogglePinBatch(b.id)}
                      className={`p-1.5 rounded-lg cursor-pointer ${
                        b.pinned ? 'text-amber-400 bg-amber-500/15' : 'opacity-65 hover:opacity-100'
                      }`}
                      title={b.pinned ? 'Bỏ ghim' : 'Ghim lên đầu'}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(b.id);
                        setEditingTitle(b.title || '');
                      }}
                      className="p-1.5 rounded-lg opacity-65 hover:opacity-100 cursor-pointer"
                      title="Đổi tên đợt"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBatch(b.id)}
                      className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                      title="Xóa đợt"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Cửa sổ nổi tra từ nhanh — NỀN ĐẶC 100%, kéo di chuyển, tự chỉnh kích cỡ, liên kết từ ly hợp
function VocabPopupWindow({
  popup,
  entry,
  pinned,
  pos,
  size,
  isDark,
  isFixingVi,
  onMove,
  onResize,
  onTogglePin,
  onReset,
  onClose,
  onCopyTerm,
}) {
  const dragRef = useRef(null);

  if (!popup || !entry) return null;

  const isLinked = Array.isArray(entry.linked_parts) && entry.linked_parts.length >= 2;
  const displayTerm = isLinked ? entry.linked_parts.join(' …… ') : entry.term;
  const displayHanViet = hasHanChar(entry.han_viet)
    ? isFixingVi
      ? 'Đang chuẩn hóa sang Tiếng Việt...'
      : '—'
    : entry.han_viet || '—';
  const displayPos = normalizePosToVi(entry.pos);

  const startMove = (e) => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    dragRef.current = {
      type: 'move',
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
    const onPointerMove = (ev) => {
      if (!dragRef.current) return;
      const nx = clamp(
        dragRef.current.origX + (ev.clientX - dragRef.current.startX),
        8,
        Math.max(8, window.innerWidth - size.w - 8)
      );
      const ny = clamp(
        dragRef.current.origY + (ev.clientY - dragRef.current.startY),
        8,
        Math.max(8, window.innerHeight - size.h - 8)
      );
      onMove({ x: nx, y: ny });
    };
    const onPointerUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  const startResize = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = {
      type: 'resize',
      startX: e.clientX,
      startY: e.clientY,
      origW: size.w,
      origH: size.h,
    };
    const onPointerMove = (ev) => {
      if (!dragRef.current) return;
      const nw = clamp(
        dragRef.current.origW + (ev.clientX - dragRef.current.startX),
        260,
        Math.min(640, window.innerWidth - 16)
      );
      const nh = clamp(
        dragRef.current.origH + (ev.clientY - dragRef.current.startY),
        220,
        Math.min(540, window.innerHeight - 16)
      );
      onResize({ w: nw, h: nh });
    };
    const onPointerUp = () => {
      dragRef.current = null;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  // Màu nền đặc 100% trực tiếp (chống trong suốt trên mọi phiên bản Tailwind)
  const solidBoxStyle = isDark
    ? { backgroundColor: '#0f172a', borderColor: '#6366f1', color: '#f1f5f9' }
    : { backgroundColor: '#ffffff', borderColor: '#4f46e5', color: '#0f172a' };

  const solidHeaderStyle = isDark
    ? { backgroundColor: '#1e293b', borderBottomColor: '#334155', color: '#e2e8f0' }
    : { backgroundColor: '#f1f5f9', borderBottomColor: '#cbd5e1', color: '#1e293b' };

  const solidMeaningStyle = isDark
    ? { backgroundColor: '#064e3b', borderColor: '#059669', color: '#ecfdf5' }
    : { backgroundColor: '#ecfdf5', borderColor: '#10b981', color: '#064e3b' };

  const solidPosStyle = isDark
    ? { backgroundColor: '#1e293b', borderColor: '#475569', color: '#e2e8f0' }
    : { backgroundColor: '#f1f5f9', borderColor: '#cbd5e1', color: '#1e293b' };

  return (
    <div
      data-vocab-popup="true"
      className="fixed z-40 rounded-2xl border-2 shadow-2xl flex flex-col overflow-hidden no-print"
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        width: `${size.w}px`,
        minHeight: `${size.h}px`,
        maxWidth: 'calc(100vw - 16px)',
        maxHeight: 'calc(100vh - 16px)',
        ...solidBoxStyle,
      }}
    >
      {/* Thanh tiêu đề kéo di chuyển */}
      <div
        onPointerDown={startMove}
        onDoubleClick={onReset}
        className="flex items-center justify-between gap-2 px-3 py-2 border-b select-none cursor-grab active:cursor-grabbing shrink-0"
        style={solidHeaderStyle}
      >
        <div className="flex items-center gap-1.5 text-xs font-bold min-w-0">
          <Move className="w-3.5 h-3.5 opacity-60 shrink-0" />
          <BookOpen className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          <span className="truncate text-indigo-400">
            {isLinked ? 'Từ ly hợp / Cặp liên kết' : 'Tra từ nhanh'}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onTogglePin}
            className={`p-1 rounded-lg cursor-pointer ${
              pinned ? 'bg-amber-500 text-slate-950' : 'opacity-70 hover:opacity-100'
            }`}
            title={pinned ? 'Bỏ ghim vị trí mở khung' : 'Ghim cố định vị trí mở khung'}
          >
            <Pin className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onReset}
            className="p-1 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
            title="Đặt lại kích thước mặc định"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg opacity-70 hover:opacity-100 hover:text-rose-400 cursor-pointer"
            title="Đóng (Esc)"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Nội dung tra từ */}
      <div className="p-3.5 space-y-3 overflow-y-auto flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div
              className="text-2xl font-extrabold leading-tight tracking-wide break-words"
              style={{ color: isDark ? '#a5b4fc' : '#3730a3' }}
            >
              {displayTerm}
            </div>
            {isLinked && (
              <div className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-600 text-white">
                <Link2 className="w-3 h-3" />
                {entry.linked_parts.join(' → ')}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => onCopyTerm(displayTerm)}
            className="p-1.5 rounded-lg border opacity-80 hover:opacity-100 cursor-pointer shrink-0"
            style={solidPosStyle}
            title="Sao chép từ"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-[82px_1fr] gap-y-2 gap-x-2 text-sm items-center">
          <span className="text-[11px] font-bold uppercase tracking-wider opacity-65">Pinyin</span>
          <span
            className="font-semibold select-text"
            style={{ color: isDark ? '#7dd3fc' : '#0369a1' }}
          >
            {entry.pinyin || '—'}
          </span>

          <span className="text-[11px] font-bold uppercase tracking-wider opacity-65">Hán-Việt</span>
          <span className="font-bold select-text">{displayHanViet}</span>

          <span className="text-[11px] font-bold uppercase tracking-wider opacity-65">Từ loại</span>
          <div>
            <span
              className="inline-flex px-2.5 py-0.5 rounded-md border text-xs font-semibold"
              style={solidPosStyle}
            >
              {displayPos}
            </span>
          </div>
        </div>

        <div className="rounded-xl border p-3 space-y-1" style={solidMeaningStyle}>
          <div
            className="text-[10px] font-bold uppercase tracking-wider"
            style={{ color: isDark ? '#6ee7b7' : '#047857' }}
          >
            Nghĩa trong ngữ cảnh
          </div>
          <div className="text-sm font-semibold leading-snug select-text">
            {entry.meaning || 'Chưa có nghĩa.'}
          </div>
        </div>
      </div>

      {/* Tay nắm kéo chỉnh kích thước góc dưới phải */}
      <div
        onPointerDown={startResize}
        className="absolute bottom-0 right-0 w-5 h-5 cursor-nwse-resize flex items-end justify-end p-1 touch-none"
        title="Kéo để thay đổi kích thước khung"
      >
        <svg viewBox="0 0 12 12" className="w-3 h-3 opacity-55">
          <path d="M11 2L2 11M11 6L6 11M11 10L10 11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}

// ============================================================================
// 10. KHỐI HIỂN THỊ "VĂN BẢN PHỒN THỂ GỐC & ĐỐI CHIẾU" (TÍCH HỢP TRA TỪ & LIÊN KẾT)
// ============================================================================

function SectionOneDisplay({
  imageId,
  imageLabel,
  rawText,
  translation,
  showPinyin,
  pinyinDisplay,
  showTranslation,
  layoutMode,
  fontSize,
  isDark,
  stickyToolbar,
  stickyTopOffset,
  isScrolled,
  isMultiView,
  activeLinkedGroupKey,
  onTogglePinyin,
  onChangePinyinDisplay,
  onToggleTranslation,
  onChangeLayoutMode,
  onCopyRaw,
  onCopyText,
  onOpenVocab,
  isFixingPinyin,
  isFixingVocab,
  isFixingVi,
  onFixPinyin,
  onFixVocab,
  onFixVocabVi,
}) {
  const vocabList = useMemo(
    () => normalizeVocabList(translation?.vocabulary_breakdown || []),
    [translation?.vocabulary_breakdown]
  );

  // Tách danh sách từ liên kết (từ AI + từ điển nội bộ) và từ đơn/ghép
  const linkedVocabList = useMemo(
    () => vocabList.filter((v) => Array.isArray(v.linked_parts) && v.linked_parts.length >= 2),
    [vocabList]
  );

  const singleVocabSorted = useMemo(
    () =>
      vocabList
        .filter((v) => !Array.isArray(v.linked_parts) || v.linked_parts.length < 2)
        .sort((a, b) => b.term.length - a.term.length),
    [vocabList]
  );

  const singleVocabMap = useMemo(() => {
    const m = new Map();
    for (const v of singleVocabSorted) m.set(v.term, v);
    return m;
  }, [singleVocabSorted]);

  const pinyinData = useMemo(
    () => buildContextualPinyinData(rawText, translation),
    [rawText, translation]
  );

  const vocabCoverage = useMemo(
    () => computeVocabCoverage(rawText, vocabList),
    [rawText, vocabList]
  );

  const viFixCount = useMemo(
    () => vocabList.filter((v) => isVocabNeedingViFix(v)).length,
    [vocabList]
  );

  // Xây dựng cấu trúc khối bố cục giống ảnh gốc
  const blocks = useMemo(() => {
    if (layoutMode === 'raw') {
      return [{ type: 'paragraph', text: rawText || '' }];
    }
    const aiBlocks = translation?.layout_blocks;
    if (layoutMode === 'auto' && Array.isArray(aiBlocks) && aiBlocks.length > 0) {
      return aiBlocks;
    }
    return parseStructuredBlocks(rawText || '');
  }, [rawText, translation?.layout_blocks, layoutMode]);

  // Xây dựng bản đồ vị trí cặp từ liên kết (放……假, 上……班, 因為……所以) theo từng câu (scopeId)
  const buildLinkedOccurrencesForScope = useCallback(
    (text, scopeKey) => {
      const occurrences = new Map(); // charIndex -> { len, entry, groupKey }
      if (!text) return occurrences;

      const occupied = new Set();

      // Đánh dấu trước các từ ghép 2+ chữ thuộc từ điển bảo vệ hoặc bảng từ vựng để không bị cắt nhầm
      const markCompoundGuards = () => {
        for (let i = 0; i < text.length; i += 1) {
          for (let len = Math.min(6, text.length - i); len >= 2; len -= 1) {
            const sub = text.slice(i, i + len);
            if (COMPOUND_GUARD_WORDS.has(sub)) {
              for (let j = i; j < i + len; j += 1) occupied.add(j);
              break;
            }
          }
        }
        // Các từ ghép 2+ chữ trong bảng từ vựng (không phải dạng liên kết)
        for (const v of singleVocabSorted) {
          if (v.term.length < 2) continue;
          let pos = text.indexOf(v.term);
          while (pos !== -1) {
            for (let j = pos; j < pos + v.term.length; j += 1) occupied.add(j);
            pos = text.indexOf(v.term, pos + v.term.length);
          }
        }
      };

      markCompoundGuards();

      // Hàm thử khớp 1 mẫu liên kết (p1, p2) trong đoạn text
      const tryLinkPair = (p1, p2, entry, maxGap, stopAtComma) => {
        if (!p1 || !p2) return;
        const stopRe = stopAtComma ? /[，,、。？！；：\n]/ : /[。？！；\n]/;
        let searchFrom = 0;

        while (searchFrom < text.length) {
          const i1 = text.indexOf(p1, searchFrom);
          if (i1 === -1) break;
          searchFrom = i1 + p1.length;

          // Kiểm tra p1 có bị dính trong từ ghép bảo vệ không
          let blocked1 = false;
          for (let k = i1; k < i1 + p1.length; k += 1) {
            if (occurrences.has(k) || (p1.length === 1 && occupied.has(k))) {
              blocked1 = true;
              break;
            }
          }
          if (blocked1) continue;

          // Tìm p2 sau p1 trong cùng vế/câu
          let i2 = -1;
          let scan = i1 + p1.length;
          while (scan < text.length) {
            if (stopRe.test(text[scan])) break;
            if (scan - (i1 + p1.length) > maxGap) break;
            if (text.startsWith(p2, scan)) {
              let blocked2 = false;
              for (let k = scan; k < scan + p2.length; k += 1) {
                if (occurrences.has(k) || (p2.length === 1 && occupied.has(k))) {
                  blocked2 = true;
                  break;
                }
              }
              if (!blocked2) {
                i2 = scan;
                break;
              }
            }
            scan += 1;
          }

          if (i2 !== -1) {
            const groupKey = `${scopeKey}__${p1}_${p2}_${i1}_${i2}`;
            occurrences.set(i1, { len: p1.length, entry, groupKey });
            for (let k = i1 + 1; k < i1 + p1.length; k += 1) {
              occurrences.set(k, { skip: true, groupKey });
            }
            occurrences.set(i2, { len: p2.length, entry, groupKey });
            for (let k = i2 + 1; k < i2 + p2.length; k += 1) {
              occurrences.set(k, { skip: true, groupKey });
            }
            searchFrom = i2 + p2.length;
          }
        }
      };

      // 1. Ưu tiên mẫu liên kết do AI trả về
      for (const lv of linkedVocabList) {
        const parts = lv.linked_parts;
        if (parts.length === 2) {
          const isCorr = parts[0].length >= 2 || parts[1].length >= 2;
          tryLinkPair(parts[0], parts[1], lv, isCorr ? 28 : 12, !isCorr);
        }
      }

      // 2. Bổ sung tự động từ từ điển từ ly hợp nội bộ (fix 放……假, 上……班, 唱……歌 ngay trên đợt cũ)
      for (const sv of BUILT_IN_SEPARABLE_VERBS) {
        const existingLinked = linkedVocabList.find(
          (v) => v.linked_parts[0] === sv.p1 && v.linked_parts[1] === sv.p2
        );
        const singleFirst = singleVocabMap.get(sv.p1);
        const fallbackEntry = existingLinked || {
          term: `${sv.p1}……${sv.p2}`,
          pinyin: sv.pinyin,
          han_viet: sv.hv,
          pos: 'Động từ ly hợp',
          meaning: singleFirst?.meaning && singleFirst.meaning.length > 2 ? singleFirst.meaning : sv.vi,
          linked_parts: [sv.p1, sv.p2],
        };
        tryLinkPair(sv.p1, sv.p2, fallbackEntry, 12, true);
      }

      // 3. Bổ sung tự động cặp liên từ phổ biến (因為……所以, 一……就, ...)
      for (const cp of BUILT_IN_CORRELATIVE_PAIRS) {
        const existingLinked = linkedVocabList.find(
          (v) => v.linked_parts[0] === cp.p1 && v.linked_parts[1] === cp.p2
        );
        const fallbackEntry = existingLinked || {
          term: `${cp.p1}……${cp.p2}`,
          pinyin: cp.pinyin,
          han_viet: cp.hv,
          pos: 'Cặp từ liên kết',
          meaning: cp.vi,
          linked_parts: [cp.p1, cp.p2],
        };
        tryLinkPair(cp.p1, cp.p2, fallbackEntry, 32, false);
      }

      return occurrences;
    },
    [linkedVocabList, singleVocabSorted, singleVocabMap]
  );

  const handleWordClick = (e, token) => {
    // Không bật khung tra từ nếu người dùng đang quét chuột chọn văn bản để copy
    const sel = window.getSelection?.();
    if (sel && String(sel.toString() || '').trim().length > 0) return;

    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    onOpenVocab({
      imageId,
      entry: token.entry,
      linkedGroupKey: token.groupKey || null,
      anchorRect: {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
      },
    });
  };

  // Hiển thị 1 dòng chữ Phồn thể tương tác (kèm dòng Pinyin riêng dễ copy HOẶC Ruby trên chữ)
  const renderInteractiveLine = (lineText, scopeKey, knownLinePinyin = '') => {
    const clean = String(lineText || '');
    if (!clean.trim()) return null;

    const hanSyllables = pinyinData.getPinyinForLine(clean, knownLinePinyin);
    const linkedOccs = buildLinkedOccurrencesForScope(clean, scopeKey);

    // Tokenize dòng thành các mảnh: từ liên kết / từ ghép / chữ đơn / ký tự thường
    const tokens = [];
    let i = 0;
    let hanCursor = 0;

    while (i < clean.length) {
      const occ = linkedOccs.get(i);
      if (occ && !occ.skip) {
        const txt = clean.slice(i, i + occ.len);
        const hCount = Array.from(txt).filter(isHanChar).length;
        const syls = hanSyllables.slice(hanCursor, hanCursor + hCount);
        hanCursor += hCount;
        tokens.push({
          kind: 'linked',
          text: txt,
          syllables: syls,
          entry: occ.entry,
          groupKey: occ.groupKey,
        });
        i += occ.len;
        continue;
      }

      // Thử khớp từ ghép 2+ chữ trong bảng từ vựng
      let matchedWord = null;
      for (const v of singleVocabSorted) {
        if (v.term.length < 2) continue;
        if (clean.startsWith(v.term, i)) {
          // Đảm bảo không nuốt mất ký tự bắt đầu của từ ly hợp
          let overlapLinked = false;
          for (let k = i; k < i + v.term.length; k += 1) {
            if (linkedOccs.has(k)) {
              overlapLinked = true;
              break;
            }
          }
          if (!overlapLinked) {
            matchedWord = v;
            break;
          }
        }
      }

      if (matchedWord) {
        const hCount = Array.from(matchedWord.term).filter(isHanChar).length;
        const syls = hanSyllables.slice(hanCursor, hanCursor + hCount);
        hanCursor += hCount;
        tokens.push({
          kind: 'vocab',
          text: matchedWord.term,
          syllables: syls,
          entry: matchedWord,
        });
        i += matchedWord.term.length;
        continue;
      }

      const ch = clean[i];
      if (isHanChar(ch)) {
        const sy = hanSyllables[hanCursor] || '';
        hanCursor += 1;
        const singleEntry = singleVocabMap.get(ch) || {
          term: ch,
          pinyin: sy,
          han_viet: '',
          pos: 'Từ vựng',
          meaning: 'Chưa có nghĩa chi tiết (bấm Bổ sung từ thiếu để cập nhật).',
        };
        tokens.push({
          kind: singleVocabMap.has(ch) ? 'vocab' : 'char',
          text: ch,
          syllables: [sy],
          entry: singleEntry,
        });
        i += 1;
        continue;
      }

      tokens.push({ kind: 'plain', text: ch });
      i += 1;
    }

    const selectablePinyinLine =
      showPinyin && pinyinDisplay === 'line'
        ? buildSelectablePinyinLine(clean, knownLinePinyin, pinyinData.getPinyinForLine)
        : '';

    const renderTokens = () =>
      tokens.map((tk, idx) => {
        if (tk.kind === 'plain') {
          return <span key={`p-${idx}`}>{tk.text}</span>;
        }

        const isActiveLinked =
          Boolean(tk.groupKey) && tk.groupKey === activeLinkedGroupKey;

        const baseClasses =
          tk.kind === 'linked'
            ? isActiveLinked
              ? 'rounded px-0.5 bg-purple-600 text-white border-b-2 border-dashed border-purple-200 cursor-pointer transition-colors'
              : 'rounded px-0.5 border-b-2 border-dashed border-purple-400 hover:bg-purple-500/25 cursor-pointer transition-colors'
            : tk.kind === 'vocab'
            ? 'rounded-[3px] border-b border-dotted border-sky-400/70 hover:bg-sky-500/20 cursor-pointer transition-colors'
            : 'hover:bg-indigo-500/20 rounded-[3px] cursor-pointer transition-colors';

        return (
          <span
            key={`t-${idx}`}
            role="button"
            tabIndex={0}
            data-vocab-word="true"
            onClick={(e) => handleWordClick(e, tk)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleWordClick(e, tk);
              }
            }}
            className={`inline align-baseline ${baseClasses}`}
          >
            {showPinyin && pinyinDisplay === 'ruby'
              ? Array.from(tk.text).map((ch, ci) => (
                  <ruby
                    key={ci}
                    className="inline-ruby mx-[1px]"
                    style={{ rubyAlign: 'center', rubyPosition: 'over' }}
                  >
                    <rb>{ch}</rb>
                    <rt
                      className="text-[11px] font-medium leading-none tracking-normal select-text"
                      style={{
                        color: isActiveLinked
                          ? '#f5d0fe'
                          : isDark
                          ? '#7dd3fc'
                          : '#0369a1',
                      }}
                    >
                      {tk.syllables[ci] || ''}
                    </rt>
                  </ruby>
                ))
              : tk.text}
          </span>
        );
      });

    return (
      <div className="space-y-1">
        {selectablePinyinLine && (
          <div className="group/py flex items-start gap-1.5">
            <div
              className={`font-sans leading-snug tracking-wide select-text cursor-text ${
                isDark ? 'text-sky-300' : 'text-sky-700'
              }`}
              style={{ fontSize: `${Math.max(12, Math.round(fontSize * 0.62))}px` }}
            >
              {selectablePinyinLine}
            </div>
            <button
              type="button"
              onClick={() => onCopyText(selectablePinyinLine, 'Đã sao chép dòng Pinyin.')}
              className="opacity-0 group-hover/py:opacity-80 hover:!opacity-100 p-0.5 rounded text-sky-400 cursor-pointer transition-opacity shrink-0 no-print"
              title="Sao chép dòng Pinyin này"
            >
              <Copy className="w-3 h-3" />
            </button>
          </div>
        )}
        <div
          className="leading-[1.85] tracking-[0.02em] select-text"
          style={{
            fontSize: `${fontSize}px`,
            fontFamily: '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif',
          }}
        >
          {renderTokens()}
        </div>
      </div>
    );
  };

  const renderViSubline = (viText) => {
    if (!showTranslation || !viText) return null;
    return (
      <div
        className={`mt-1 pl-3 border-l-2 leading-relaxed select-text ${
          isDark
            ? 'border-emerald-500 text-emerald-300'
            : 'border-emerald-600 text-emerald-800'
        }`}
        style={{ fontSize: `${Math.max(13, Math.round(fontSize * 0.72))}px` }}
      >
        {viText}
      </div>
    );
  };

  // Chọn số cột hiển thị theo nút người dùng chọn hoặc bố cục ảnh gốc
  const getGridColsClass = (preferredCols) => {
    if (layoutMode === '1col' || layoutMode === 'raw') return 'grid-cols-1';
    if (layoutMode === '2col') return 'grid-cols-1 md:grid-cols-2';
    if (layoutMode === '3col') return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';
    if (preferredCols >= 3) return 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';
    if (preferredCols === 2) return 'grid-cols-1 md:grid-cols-2';
    return 'grid-cols-1';
  };

  const hasAutoMultiCol = blocks.some(
    (b) => (b.type === 'quiz_group' && b.columns >= 2) || b.type === 'columns' || b.type === 'table'
  );

  return (
    <div
      className={`rounded-2xl border ${
        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'
      }`}
    >
      {/* Hàng 1: Tiêu đề (không còn số 1.) & các nhãn trạng thái */}
      <div
        className={`rounded-t-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 border-b ${
          isDark ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
        }`}
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <FileText className="w-4 h-4 text-indigo-400 shrink-0" />
          <h3 className="font-bold text-sm sm:text-base">
            Văn bản Phồn thể gốc &amp; Đối chiếu
          </h3>

          {hasAutoMultiCol && layoutMode === 'auto' && (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
              Bố cục giống ảnh
            </span>
          )}

          {pinyinData.coverage.total > 0 && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                pinyinData.coverage.percent >= 100
                  ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
              }`}
            >
              {pinyinData.coverage.percent >= 100 ? (
                <>
                  <CheckCircle2 className="w-3 h-3" /> Đủ 100% Pinyin
                </>
              ) : (
                <>
                  Pinyin {pinyinData.coverage.percent}% ({pinyinData.coverage.covered}/
                  {pinyinData.coverage.total})
                </>
              )}
            </span>
          )}

          {vocabCoverage.total > 0 && vocabCoverage.percent < 100 && (
            <button
              type="button"
              disabled={isFixingVocab}
              onClick={onFixVocab}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 cursor-pointer disabled:opacity-60 no-print"
            >
              {isFixingVocab ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Wand2 className="w-3 h-3" />
              )}
              Bổ sung từ ({vocabCoverage.missing.length} chữ)
            </button>
          )}

          {pinyinData.coverage.missing.length > 0 && (
            <button
              type="button"
              disabled={isFixingPinyin}
              onClick={onFixPinyin}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 cursor-pointer disabled:opacity-60 no-print"
            >
              {isFixingPinyin ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Sparkles className="w-3 h-3" />
              )}
              Bổ sung Pinyin
            </button>
          )}

          {viFixCount > 0 && (
            <button
              type="button"
              disabled={isFixingVi}
              onClick={onFixVocabVi}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/40 cursor-pointer disabled:opacity-60 no-print"
            >
              {isFixingVi ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Languages className="w-3 h-3" />
              )}
              Chuẩn hóa Hán-Việt ({viFixCount})
            </button>
          )}
        </div>
      </div>

      {/* Hàng 2 CỐ ĐỊNH & ĐÓNG BĂNG KHI CUỘN: Pinyin, Dòng riêng/Trên chữ, Nghĩa Việt, Bố cục & Copy */}
      <div
        className={`px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 border-b no-print transition-shadow ${
          stickyToolbar ? 'sticky z-20 sticky-toolbar-freeze' : ''
        } ${stickyToolbar && isScrolled ? 'shadow-lg' : ''} ${
          isDark ? 'bg-slate-900 border-slate-800' : 'bg-slate-50 border-slate-200'
        }`}
        style={stickyToolbar ? { top: `${stickyTopOffset}px` } : undefined}
      >
        <div className="flex flex-wrap items-center gap-2">
          {stickyToolbar && isScrolled && isMultiView && imageLabel && (
            <span className="px-2 py-1 rounded-lg bg-indigo-600 text-white text-[11px] font-bold shrink-0">
              {imageLabel}
            </span>
          )}
          {/* Bật/tắt Pinyin */}
          <button
            type="button"
            onClick={onTogglePinyin}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
              showPinyin
                ? 'bg-sky-600 text-white border-sky-400'
                : isDark
                ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            {showPinyin ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            Pinyin
          </button>

          {/* Chọn kiểu Pinyin: Dòng riêng (dễ copy) vs Trên chữ */}
          <div
            className={`inline-flex rounded-xl p-0.5 border text-xs font-semibold ${
              isDark ? 'bg-slate-950 border-slate-700' : 'bg-slate-200/80 border-slate-300'
            } ${!showPinyin ? 'opacity-50' : ''}`}
          >
            {[
              { id: 'line', label: 'Dòng riêng' },
              { id: 'ruby', label: 'Trên chữ' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangePinyinDisplay(m.id)}
                className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                  pinyinDisplay === m.id
                    ? isDark
                      ? 'bg-sky-600 text-white'
                      : 'bg-sky-600 text-white shadow-sm'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Bật/tắt Nghĩa Tiếng Việt */}
          <button
            type="button"
            onClick={onToggleTranslation}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
              showTranslation
                ? 'bg-emerald-600 text-white border-emerald-400'
                : isDark
                ? 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
            }`}
          >
            {showTranslation ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            Nghĩa Việt
          </button>

          {/* Chế độ bố cục giống ảnh / 1 cột / 2 cột / 3 cột / Gốc */}
          <div
            className={`inline-flex flex-wrap rounded-xl p-0.5 border text-xs font-semibold ${
              isDark ? 'bg-slate-950 border-slate-700' : 'bg-slate-200/80 border-slate-300'
            }`}
          >
            {[
              { id: 'auto', label: 'Giống ảnh' },
              { id: '1col', label: '1 cột' },
              { id: '2col', label: '2 cột' },
              { id: '3col', label: '3 cột' },
              { id: 'raw', label: 'Gốc' },
            ].map((lm) => (
              <button
                key={lm.id}
                type="button"
                onClick={() => onChangeLayoutMode(lm.id)}
                className={`px-2.5 py-1 rounded-lg cursor-pointer transition ${
                  layoutMode === lm.id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                {lm.label}
              </button>
            ))}
          </div>
        </div>

        {/* Nút Copy gốc căn phải */}
        <button
          type="button"
          onClick={onCopyRaw}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer shrink-0 ${
            isDark
              ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 text-slate-100'
              : 'bg-white border-slate-300 hover:bg-slate-100 text-slate-800'
          }`}
          title="Sao chép văn bản Tiếng Trung Phồn thể gốc"
        >
          <Copy className="w-3.5 h-3.5" />
          Copy
        </button>
      </div>

      {/* Thân nội dung */}
      <div className="rounded-b-2xl p-4 sm:p-5 space-y-6">
        {blocks.map((block, bIdx) => {
          // Tiêu đề
          if (block.type === 'heading') {
            const vi = findSingleLineTranslation(block.text, translation?.aligned_segments);
            return (
              <div
                key={`b-${bIdx}`}
                className={`pb-2 border-b ${isDark ? 'border-slate-800' : 'border-slate-200'}`}
              >
                <div className="font-bold">
                  {renderInteractiveLine(block.text, `b${bIdx}_h`)}
                </div>
                {renderViSubline(vi)}
              </div>
            );
          }

          // Bảng biểu
          if (block.type === 'table' && Array.isArray(block.rows)) {
            return (
              <div key={`b-${bIdx}`} className="overflow-x-auto">
                <table
                  className={`w-full border-collapse text-sm ${
                    isDark ? 'border-slate-700' : 'border-slate-300'
                  }`}
                >
                  <tbody>
                    {block.rows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className={
                          rIdx === 0
                            ? isDark
                              ? 'bg-slate-800/80 font-bold'
                              : 'bg-slate-100 font-bold'
                            : isDark
                            ? 'odd:bg-slate-900 even:bg-slate-950/40'
                            : 'odd:bg-white even:bg-slate-50'
                        }
                      >
                        {row.map((cell, cIdx) => {
                          const vi = findSingleLineTranslation(cell, translation?.aligned_segments);
                          return (
                            <td
                              key={cIdx}
                              className={`border px-3 py-2 align-top ${
                                isDark ? 'border-slate-700' : 'border-slate-300'
                              }`}
                            >
                              {renderInteractiveLine(cell, `b${bIdx}_r${rIdx}_c${cIdx}`)}
                              {renderViSubline(vi)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          }

          // Danh sách cặp nhãn - giá trị
          if (block.type === 'kv_list' && Array.isArray(block.items)) {
            return (
              <div
                key={`b-${bIdx}`}
                className={`rounded-xl border divide-y ${
                  isDark
                    ? 'border-slate-800 divide-slate-800 bg-slate-950/40'
                    : 'border-slate-200 divide-slate-200 bg-slate-50/60'
                }`}
              >
                {block.items.map((it, kIdx) => {
                  const combinedLine = `${it.key}：${it.value}`;
                  const vi = findSingleLineTranslation(
                    combinedLine,
                    translation?.aligned_segments
                  );
                  return (
                    <div key={kIdx} className="p-3 grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-1.5 sm:gap-3">
                      <div className="font-bold opacity-85">
                        {renderInteractiveLine(it.key, `b${bIdx}_kv${kIdx}_k`)}
                      </div>
                      <div>
                        {renderInteractiveLine(it.value, `b${bIdx}_kv${kIdx}_v`)}
                        {renderViSubline(vi)}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          }

          // Văn bản chia cột (2 / 3 / 4 cột)
          if (block.type === 'columns' && Array.isArray(block.items)) {
            return (
              <div
                key={`b-${bIdx}`}
                className={`grid gap-4 ${getGridColsClass(block.columns || block.items.length)}`}
              >
                {block.items.map((colText, cIdx) => {
                  const pairs = findParagraphSegmentMatches(
                    colText,
                    translation?.aligned_segments
                  );
                  return (
                    <div
                      key={cIdx}
                      className={`p-3.5 rounded-xl border space-y-3 ${
                        isDark ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-slate-50/60'
                      }`}
                    >
                      {pairs.map((pair, pIdx) => (
                        <div key={pIdx}>
                          {renderInteractiveLine(pair.zh, `b${bIdx}_c${cIdx}_p${pIdx}`, pair.pinyin)}
                          {renderViSubline(pair.vi)}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            );
          }

          // Nhóm câu hỏi trắc nghiệm (tự xếp 2 cột như đề thi gốc)
          if (block.type === 'quiz_group' && Array.isArray(block.questions)) {
            return (
              <div
                key={`b-${bIdx}`}
                className={`grid gap-5 ${getGridColsClass(block.columns || 2)}`}
              >
                {block.questions.map((q, qIdx) => {
                  const stemVi = q.stem
                    ? findSingleLineTranslation(q.stem, translation?.aligned_segments)
                    : '';
                  return (
                    <div
                      key={qIdx}
                      data-scroll-anchor={`${imageId}_b${bIdx}_q${qIdx}`}
                      className={`p-3.5 rounded-xl border space-y-2.5 ${
                        isDark
                          ? 'border-slate-800 bg-slate-950/35'
                          : 'border-slate-200 bg-slate-50/50'
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        {q.label && (
                          <span
                            className="font-bold shrink-0 pt-0.5 select-text"
                            style={{ fontSize: `${fontSize}px` }}
                          >
                            {q.label}
                          </span>
                        )}
                        <div className="flex-1 min-w-0 space-y-2.5">
                          {q.stem && (
                            <div>
                              {renderInteractiveLine(q.stem, `b${bIdx}_q${qIdx}_stem`)}
                              {renderViSubline(stemVi)}
                            </div>
                          )}
                          {q.options.map((opt, oIdx) => {
                            const optFull = `${opt.label} ${opt.rest}`.trim();
                            const optVi = findSingleLineTranslation(
                              optFull,
                              translation?.aligned_segments
                            );
                            return (
                              <div key={oIdx} className="flex items-start gap-2">
                                <span
                                  className={`shrink-0 pt-0.5 font-bold select-text ${
                                    isDark ? 'text-indigo-300' : 'text-indigo-700'
                                  }`}
                                  style={{
                                    fontSize: `${fontSize}px`,
                                    marginTop: showPinyin ? '0.9em' : '0',
                                  }}
                                >
                                  {opt.label}
                                </span>
                                <div className="flex-1 min-w-0">
                                  {renderInteractiveLine(
                                    opt.rest,
                                    `b${bIdx}_q${qIdx}_o${oIdx}`
                                  )}
                                  {renderViSubline(optVi)}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          }

          // Đoạn văn thường — tách SO LE từng câu Tiếng Trung ở trên, dòng dịch Tiếng Việt ở dưới
          const pairs = findParagraphSegmentMatches(
            block.text,
            translation?.aligned_segments
          );

          return (
            <div key={`b-${bIdx}`} className="space-y-4">
              {pairs.map((pair, pIdx) => (
                <div key={pIdx} data-scroll-anchor={`${imageId}_b${bIdx}_p${pIdx}`}>
                  {renderInteractiveLine(pair.zh, `b${bIdx}_p${pIdx}`, pair.pinyin)}
                  {renderViSubline(pair.vi)}
                </div>
              ))}
            </div>
          );
        })}

        {/* Ghi chú hướng dẫn ngắn */}
        <div
          className={`pt-3 border-t text-[11px] flex flex-wrap gap-x-4 gap-y-1 opacity-70 no-print ${
            isDark ? 'border-slate-800' : 'border-slate-200'
          }`}
        >
          <span>
            • Nhấp vào <u className="decoration-dotted decoration-sky-400">từ / cụm từ</u> để mở cửa sổ tra từ nổi.
          </span>
          <span>
            • Các mảnh <u className="decoration-dashed decoration-purple-400">gạch đứt tím</u> là từ ly hợp / cặp liên kết (vd: 放……假) — bấm mảnh nào cũng nối sáng cả cặp.
          </span>
          <span>
            • Chế độ <strong>Dòng riêng</strong> giúp rê &amp; quét chuột copy Pinyin hoặc chữ Hán tách biệt dễ dàng.
          </span>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 11. ỨNG DỤNG CHÍNH: DỊCH PHỒN THỂ
// ============================================================================

function loadInitialSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.settings);
    const parsed = raw ? JSON.parse(raw) : {};
    const merged = { ...DEFAULT_SETTINGS, ...parsed };

    // Tự động nâng cấp model đã ngừng dùng về gemini-3.5-flash-lite
    if (!merged.model || DEPRECATED_MODELS.has(merged.model)) {
      merged.model = DEFAULT_GEMINI_MODEL;
    }
    if (!Number.isFinite(merged.concurrency) || merged.concurrency < 1 || merged.concurrency > 6) {
      merged.concurrency = 3;
    }
    // Tự nâng cấp một lần từ mặc định cũ (2 ảnh/lượt) lên mặc định mới (3 ảnh/lượt)
    if (!localStorage.getItem(STORAGE_KEYS.concurrencyMigratedV3)) {
      if (merged.concurrency === 2) {
        merged.concurrency = 3;
      }
      localStorage.setItem(STORAGE_KEYS.concurrencyMigratedV3, '1');
    }
    if (!Number.isFinite(merged.fontSize) || merged.fontSize < 14 || merged.fontSize > 32) {
      merged.fontSize = 26;
    }
    // Tự nâng cấp một lần từ cỡ chữ mặc định cũ (20) lên mặc định mới (26)
    if (!localStorage.getItem(STORAGE_KEYS.fontSizeMigratedV26)) {
      if (merged.fontSize === 20) {
        merged.fontSize = 26;
      }
      localStorage.setItem(STORAGE_KEYS.fontSizeMigratedV26, '1');
    }
    if (!['line', 'ruby'].includes(merged.pinyinDisplay)) {
      merged.pinyinDisplay = 'line';
    }
    if (!['auto', '1col', '2col', '3col', 'raw'].includes(merged.layoutMode)) {
      merged.layoutMode = 'auto';
    }
    if (typeof merged.stickyToolbar !== 'boolean') {
      merged.stickyToolbar = true;
    }
    return merged;
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function loadInitialPopupSize() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.popupSize);
    if (!raw) return { w: 340, h: 260 };
    const p = JSON.parse(raw);
    return {
      w: clamp(Number(p.w) || 340, 260, 640),
      h: clamp(Number(p.h) || 260, 220, 540),
    };
  } catch {
    return { w: 340, h: 260 };
  }
}

function createEmptyBatch(indexNumber = 1) {
  return {
    id: uid('batch'),
    title: `Đợt ${indexNumber}`,
    folderId: null,
    pinned: false,
    isSequential: true,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    images: [],
  };
}

function DichPhonTheApp() {
  const [settings, setSettings] = useState(loadInitialSettings);

  // Mỗi lần tải lại / F5 trang: nút Lưu lịch sử TỰ ĐỘNG TẮT (không lưu) và mở đợt mới trống
  const [saveHistoryEnabled, setSaveHistoryEnabled] = useState(false);

  const [batches, setBatches] = useState(() => [createEmptyBatch(1)]);
  const [savedBatchIds, setSavedBatchIds] = useState(() => new Set());
  const [folders, setFolders] = useState([]);
  const [activeBatchId, setActiveBatchId] = useState(() => '');
  const [step, setStep] = useState(1); // 1: Tải ảnh | 2: Rà soát chữ gốc | 3: Kết quả dịch & tra từ
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [showAllResults, setShowAllResults] = useState(false);
  const [showOriginalInResults, setShowOriginalInResults] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);
  const [editingImage, setEditingImage] = useState(null); // { image, allowRescan }
  const [confirmState, setConfirmState] = useState({ open: false });
  const [toast, setToast] = useState(null);
  const [busyAction, setBusyAction] = useState(false);
  const [fixingPinyinIds, setFixingPinyinIds] = useState({});
  const [fixingVocabIds, setFixingVocabIds] = useState({});
  const [fixingViIds, setFixingViIds] = useState({});
  const [headerHeight, setHeaderHeight] = useState(96);
  const [step3BarHeight, setStep3BarHeight] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  // Trạng thái cửa sổ tra từ nổi
  const [vocabPopup, setVocabPopup] = useState(null); // { imageId, entry, linkedGroupKey }
  const [popupPinned, setPopupPinned] = useState(false);
  const [popupPos, setPopupPos] = useState({ x: 40, y: 120 });
  const [popupSize, setPopupSize] = useState(loadInitialPopupSize);

  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const headerRef = useRef(null);
  const step3StickyRef = useRef(null);
  const step2TabsRef = useRef(null);
  const step3TabsRef = useRef(null);
  const toastTimerRef = useRef(null);
  const autoFixedViImagesRef = useRef(new Set());
  const scrollAnchorRef = useRef(null);

  const saveHistoryRef = useRef(saveHistoryEnabled);
  const savedBatchIdsRef = useRef(savedBatchIds);
  const batchesRef = useRef(batches);
  const activeBatchIdRef = useRef(activeBatchId);

  useEffect(() => {
    saveHistoryRef.current = saveHistoryEnabled;
  }, [saveHistoryEnabled]);
  useEffect(() => {
    savedBatchIdsRef.current = savedBatchIds;
  }, [savedBatchIds]);
  useEffect(() => {
    batchesRef.current = batches;
  }, [batches]);
  useEffect(() => {
    activeBatchIdRef.current = activeBatchId;
  }, [activeBatchId]);

  const isDark = settings.theme === 'dark';

  // Hiện toast thông báo (không dùng alert())
  const showToast = useCallback((message, type = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => setToast(null), 3500);
  }, []);

  // Khởi tạo activeBatchId ngay lần đầu và nạp các đợt ĐÃ LƯU từ IndexedDB
  useEffect(() => {
    let mounted = true;
    const initialFresh = batchesRef.current[0];
    if (initialFresh && !activeBatchIdRef.current) {
      setActiveBatchId(initialFresh.id);
    }

    (async () => {
      const [loadedBatches, loadedFolders] = await Promise.all([
        loadAllBatches(),
        loadAllFolders(),
      ]);
      if (!mounted) return;
      const savedIds = new Set(loadedBatches.map((b) => b.id));
      savedBatchIdsRef.current = savedIds;
      setSavedBatchIds(savedIds);
      setFolders(loadedFolders);

      // Giữ đợt trống mới ở đầu để mỗi lần F5 đều bắt đầu sạch ở chế độ KHÔNG LƯU
      setBatches((prev) => {
        const currentUnsaved = prev.filter((b) => !savedIds.has(b.id));
        const nextNum = loadedBatches.length + 1;
        const fresh =
          currentUnsaved.length > 0
            ? { ...currentUnsaved[0], title: `Đợt ${nextNum}` }
            : createEmptyBatch(nextNum);
        activeBatchIdRef.current = fresh.id;
        setActiveBatchId(fresh.id);
        return [fresh, ...loadedBatches];
      });
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Lưu cài đặt vào localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // Bỏ qua nếu bộ nhớ bị khóa
    }
  }, [settings]);

  // Lưu kích thước cửa sổ tra từ
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.popupSize, JSON.stringify(popupSize));
    } catch {
      // Bỏ qua
    }
  }, [popupSize]);

  // Theo dõi chiều cao thực tế của Header để đóng băng thanh công cụ Bước 3 chính xác (không che/hở chữ)
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const update = () => setHeaderHeight(Math.round(el.getBoundingClientRect().height));
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  // Theo dõi vị trí cuộn trang để thêm bóng đổ cho thanh đóng băng & hiện nút Lên đầu trang
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || 0;
      setIsScrolled(y > 24);
      setShowScrollTop(y > 320);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Ghi nhớ vị trí câu/mục đang nằm trong tầm mắt ngay dưới thanh đóng băng
  const captureScrollAnchor = useCallback(() => {
    if (typeof window === 'undefined' || step !== 3) {
      scrollAnchorRef.current = null;
      return;
    }
    const nodes = document.querySelectorAll('[data-scroll-anchor]');
    if (!nodes.length) {
      scrollAnchorRef.current = null;
      return;
    }
    const visibleTop = headerHeight + (settings.stickyToolbar ? step3BarHeight : 0) + 56;
    const focusY = visibleTop + 28;
    let bestEl = null;
    let bestScore = Infinity;

    for (const el of nodes) {
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0) continue;
      if (rect.bottom < visibleTop || rect.top > window.innerHeight - 20) continue;
      const score = Math.abs(rect.top - focusY);
      if (score < bestScore) {
        bestScore = score;
        bestEl = el;
      }
    }

    if (bestEl) {
      scrollAnchorRef.current = {
        key: bestEl.getAttribute('data-scroll-anchor'),
        top: bestEl.getBoundingClientRect().top,
      };
    } else {
      scrollAnchorRef.current = null;
    }
  }, [step, headerHeight, settings.stickyToolbar, step3BarHeight]);

  // Tự động bù scroll ngay trước khi trình duyệt vẽ lại để câu đang đọc đứng yên đúng chỗ cũ
  useLayoutEffect(() => {
    const anchor = scrollAnchorRef.current;
    if (!anchor) return;
    scrollAnchorRef.current = null;
    const escapedKey = anchor.key.replace(/"/g, '\\"');
    const el = document.querySelector(`[data-scroll-anchor="${escapedKey}"]`);
    if (!el) return;
    const newTop = el.getBoundingClientRect().top;
    const delta = newTop - anchor.top;
    if (Math.abs(delta) > 1) {
      window.scrollBy({ top: delta, behavior: 'instant' });
    }
  }, [
    settings.showTranslation,
    settings.showPinyin,
    settings.pinyinDisplay,
    settings.layoutMode,
    settings.fontSize,
  ]);

  const activeBatch = useMemo(
    () => batches.find((b) => b.id === activeBatchId) || batches[0] || null,
    [batches, activeBatchId]
  );

  // Đợt nháp chưa chốt của phiên hiện tại (tối đa 1 đợt — quyết định lưu/bỏ tại lúc bấm "Đợt mới")
  const draftBatch = useMemo(
    () => batches.find((b) => !savedBatchIds.has(b.id) && (b.images?.length || 0) > 0) || null,
    [batches, savedBatchIds]
  );

  const isActiveBatchSaved = Boolean(activeBatch && savedBatchIds.has(activeBatch.id));

  // Cập nhật đợt: CHỈ ghi tự động vào IndexedDB đối với đợt ĐÃ CHỐT LƯU từ trước (trong savedBatchIds).
  // Đợt nháp hiện tại chỉ lưu tạm trên RAM và được quyết định LƯU hay BỎ đúng lúc bấm "Đợt mới".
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

  const updateActiveBatch = useCallback(
    (updater) => {
      if (!activeBatchIdRef.current) return;
      updateBatchById(activeBatchIdRef.current, updater);
    },
    [updateBatchById]
  );

  const updateImageInBatch = useCallback(
    (batchId, imageId, updater) => {
      updateBatchById(batchId, (b) => ({
        ...b,
        images: (b.images || []).map((im) =>
          im.id === imageId ? (typeof updater === 'function' ? updater(im) : { ...im, ...updater }) : im
        ),
      }));
    },
    [updateBatchById]
  );

  // Đồng bộ bật/tắt Lưu lịch sử: CHỈ đổi trạng thái dự định, KHÔNG ghi/xóa ngay trong kho lưu trữ
  const handleToggleSaveHistory = useCallback(() => {
    const nextVal = !saveHistoryRef.current;
    setSaveHistoryEnabled(nextVal);
    const pendingDraft = batchesRef.current.find(
      (b) => !savedBatchIdsRef.current.has(b.id) && (b.images?.length || 0) > 0
    );
    if (nextVal) {
      showToast(
        pendingDraft
          ? `Đã BẬT Lưu lịch sử — "${pendingDraft.title}" sẽ lưu khi bạn bấm "Đợt mới" (có thể tắt lại nếu bấm nhầm).`
          : 'Đã BẬT Lưu lịch sử — Đợt ảnh tải lên tiếp theo sẽ lưu khi bạn bấm "Đợt mới".',
        'success'
      );
    } else {
      showToast(
        pendingDraft
          ? `Đã TẮT Lưu lịch sử — "${pendingDraft.title}" sẽ KHÔNG lưu khi bạn bấm "Đợt mới" (có thể bật lại nếu bấm nhầm).`
          : 'Đã TẮT Lưu lịch sử — Đợt ảnh tải lên tiếp theo sẽ KHÔNG lưu.',
        'warning'
      );
    }
  }, [showToast]);

  // Chốt lưu hoặc hủy bỏ đợt nháp đúng tại thời điểm bấm nút "Đợt mới"
  const handleNewBatch = useCallback(() => {
    const shouldSave = saveHistoryRef.current;
    const currentSavedIds = savedBatchIdsRef.current;
    const currentBatches = batchesRef.current;

    const activeCur = currentBatches.find((b) => b.id === activeBatchIdRef.current);
    const draft =
      activeCur && !currentSavedIds.has(activeCur.id)
        ? activeCur
        : currentBatches.find((b) => !currentSavedIds.has(b.id)) || null;

    const nextSavedIds = new Set(currentSavedIds);
    let toSaveBatch = null;
    let toDiscardId = null;
    let savedTitle = '';
    let discardedTitle = '';

    if (draft) {
      const hasImages = (draft.images?.length || 0) > 0;
      if (hasImages && shouldSave) {
        toSaveBatch = { ...draft, updatedAt: Date.now() };
        nextSavedIds.add(draft.id);
        savedTitle = draft.title || 'Đợt dịch';
      } else {
        toDiscardId = draft.id;
        if (hasImages) discardedTitle = draft.title || 'Đợt dịch';
      }
    }

    const nextIdx = nextSavedIds.size + 1;
    const fresh = createEmptyBatch(nextIdx);

    if (toSaveBatch) {
      saveBatchToDb(toSaveBatch);
      savedBatchIdsRef.current = nextSavedIds;
      setSavedBatchIds(nextSavedIds);
    } else if (toDiscardId) {
      deleteBatchFromDb(toDiscardId);
    }

    setBatches((prev) => {
      const cleaned = prev
        .filter((b) => b.id !== toDiscardId)
        .map((b) => (toSaveBatch && b.id === toSaveBatch.id ? toSaveBatch : b));
      return [fresh, ...cleaned];
    });

    activeBatchIdRef.current = fresh.id;
    setActiveBatchId(fresh.id);
    setStep(1);
    setSelectedImageIdx(0);
    setShowAllResults(false);
    setVocabPopup(null);

    if (savedTitle) {
      showToast(`Đã lưu "${savedTitle}" vào lịch sử và mở đợt mới.`, 'success');
    } else if (discardedTitle) {
      showToast(`Không lưu "${discardedTitle}". Đã mở đợt mới.`, 'warning');
    } else {
      showToast('Đã mở đợt mới.', 'success');
    }
  }, [showToast]);

  // Thêm tệp ảnh vào đợt hiện tại
  const handleAddFiles = useCallback(
    async (fileList) => {
      const arr = Array.from(fileList || []).filter(isImageFile);
      if (arr.length === 0) {
        showToast('Vui lòng chọn tệp hình ảnh hợp lệ (PNG, JPG, WEBP, HEIC).', 'warning');
        return;
      }
      const cur = batchesRef.current.find((b) => b.id === activeBatchIdRef.current);
      const existingCount = cur?.images?.length || 0;
      const room = MAX_IMAGES_PER_BATCH - existingCount;
      if (room <= 0) {
        showToast(`Mỗi đợt chỉ hỗ trợ tối đa ${MAX_IMAGES_PER_BATCH} ảnh.`, 'warning');
        return;
      }
      const accepted = arr.slice(0, room);
      const newItems = [];
      for (const f of accepted) {
        try {
          const dataUrl = await readFileAsDataUrl(f);
          newItems.push({
            id: uid('img'),
            name: f.name || `anh_${Date.now()}.png`,
            dataUrl,
            rawText: '',
            translation: null,
            status: 'idle', // idle | processing | done | error
            statusNote: '',
            errorMsg: '',
            durationMs: 0,
          });
        } catch {
          // Bỏ qua tệp hỏng
        }
      }
      if (newItems.length > 0) {
        updateActiveBatch((b) => ({ ...b, images: [...(b.images || []), ...newItems] }));
        showToast(
          `Đã thêm ${newItems.length} ảnh.${arr.length > room ? ` (Bỏ qua ${arr.length - room} ảnh vượt quá giới hạn)` : ''}`,
          'success'
        );
      }
    },
    [updateActiveBatch, showToast]
  );

  // Dán ảnh nhanh từ Clipboard bằng Ctrl+V
  useEffect(() => {
    const onPaste = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;
      const items = e.clipboardData?.items;
      if (!items) return;
      const imgFiles = [];
      for (const item of items) {
        if (item.kind === 'file' && item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) imgFiles.push(f);
        }
      }
      if (imgFiles.length > 0) {
        e.preventDefault();
        handleAddFiles(imgFiles);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleAddFiles]);

  // Helper sao chép vào clipboard
  const handleCopyText = useCallback(
    async (text, successMsg = 'Đã sao chép vào clipboard.') => {
      try {
        await navigator.clipboard.writeText(String(text || ''));
        showToast(successMsg, 'success');
      } catch {
        const ta = document.createElement('textarea');
        ta.value = String(text || '');
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast(successMsg, 'success');
      }
    },
    [showToast]
  );

  // Xử lý pool song song kèm giãn nhịp nhỏ giữa các luồng để hạn chế 503
  const runPool = async (items, concurrency, worker) => {
    let cursor = 0;
    const workers = Array.from({ length: Math.min(concurrency, items.length) }, async (_, wIdx) => {
      if (wIdx > 0) await sleep(wIdx * 320);
      while (cursor < items.length) {
        const idx = cursor;
        cursor += 1;
        await worker(items[idx], idx);
      }
    });
    await Promise.all(workers);
  };

  // Kiểm tra API Key trước khi chạy
  const ensureApiKey = useCallback(() => {
    if (!settings.apiKey?.trim()) {
      setSettingsOpen(true);
      showToast('Vui lòng nhập API Key trong Cài đặt AI trước khi quét & dịch.', 'warning');
      return false;
    }
    return true;
  }, [settings.apiKey, showToast]);

  // Bổ sung Pinyin thiếu cho 1 ảnh
  const handleFixPinyin = useCallback(
    async (imageId, targetBatchId = null, { silent = false } = {}) => {
      if (!settings.apiKey?.trim()) {
        if (!silent) ensureApiKey();
        return;
      }
      const bId = targetBatchId || activeBatchIdRef.current;
      const batch = batchesRef.current.find((b) => b.id === bId);
      const img = batch?.images?.find((x) => x.id === imageId);
      if (!img || !img.rawText) return;
      const pData = buildContextualPinyinData(img.rawText, img.translation);
      if (pData.coverage.missing.length === 0) return;

      setFixingPinyinIds((p) => ({ ...p, [imageId]: true }));
      try {
        const map = await callMissingPinyinApi(img.rawText, pData.coverage.missing, settings);
        updateImageInBatch(bId, imageId, (prev) => ({
          ...prev,
          translation: {
            ...(prev.translation || {}),
            pinyin_char_map: { ...(prev.translation?.pinyin_char_map || {}), ...map },
          },
        }));
        if (!silent) showToast('Đã bổ sung Pinyin còn thiếu.', 'success');
      } catch (err) {
        if (!silent) showToast(err.message || 'Không thể bổ sung Pinyin.', 'error');
      } finally {
        setFixingPinyinIds((p) => {
          const n = { ...p };
          delete n[imageId];
          return n;
        });
      }
    },
    [settings, ensureApiKey, updateImageInBatch, showToast]
  );

  // Bổ sung từ vựng thiếu cho 1 ảnh
  const handleFixVocab = useCallback(
    async (imageId, targetBatchId = null, { silent = false } = {}) => {
      if (!settings.apiKey?.trim()) {
        if (!silent) ensureApiKey();
        return;
      }
      const bId = targetBatchId || activeBatchIdRef.current;
      const batch = batchesRef.current.find((b) => b.id === bId);
      const img = batch?.images?.find((x) => x.id === imageId);
      if (!img || !img.rawText) return;
      const cov = computeVocabCoverage(img.rawText, img.translation?.vocabulary_breakdown || []);
      if (cov.missing.length === 0) return;

      setFixingVocabIds((p) => ({ ...p, [imageId]: true }));
      try {
        const additions = await callMissingVocabApi(img.rawText, cov.missing, settings);
        updateImageInBatch(bId, imageId, (prev) => {
          const prevTr = prev.translation || {};
          return {
            ...prev,
            translation: {
              ...prevTr,
              vocabulary_breakdown: mergeVocabLists(prevTr.vocabulary_breakdown || [], additions),
            },
          };
        });
        if (!silent) showToast('Đã bổ sung từ vựng còn thiếu.', 'success');
      } catch (err) {
        if (!silent) showToast(err.message || 'Không thể bổ sung từ vựng.', 'error');
      } finally {
        setFixingVocabIds((p) => {
          const n = { ...p };
          delete n[imageId];
          return n;
        });
      }
    },
    [settings, ensureApiKey, updateImageInBatch, showToast]
  );

  // Chuẩn hóa Hán-Việt & Từ loại về 100% Tiếng Việt
  const handleFixVocabVi = useCallback(
    async (imageId, targetBatchId = null, { silent = false } = {}) => {
      if (!settings.apiKey?.trim()) {
        if (!silent) ensureApiKey();
        return;
      }
      const bId = targetBatchId || activeBatchIdRef.current;
      const batch = batchesRef.current.find((b) => b.id === bId);
      const img = batch?.images?.find((x) => x.id === imageId);
      if (!img || !img.translation?.vocabulary_breakdown) return;
      const bad = img.translation.vocabulary_breakdown.filter(isVocabNeedingViFix);
      if (bad.length === 0) return;

      setFixingViIds((p) => ({ ...p, [imageId]: true }));
      try {
        const fixedItems = await callFixVocabViApi(bad, settings);
        const map = new Map();
        for (const it of fixedItems) {
          const k = compactKey(it.t || it.term || '');
          if (k) map.set(k, it);
        }
        updateImageInBatch(bId, imageId, (prev) => {
          const prevList = prev.translation?.vocabulary_breakdown || [];
          const nextList = prevList.map((v) => {
            const match = map.get(compactKey(v.term));
            if (!match) return { ...v, pos: normalizePosToVi(v.pos) };
            return {
              ...v,
              han_viet: !hasHanChar(match.h) && match.h ? String(match.h).trim() : v.han_viet,
              pos: normalizePosToVi(match.l || v.pos),
            };
          });
          return {
            ...prev,
            translation: {
              ...prev.translation,
              vocabulary_breakdown: nextList,
            },
          };
        });
        if (!silent) showToast('Đã chuẩn hóa Hán-Việt & Từ loại sang Tiếng Việt.', 'success');
      } catch (err) {
        if (!silent) showToast(err.message || 'Không thể chuẩn hóa Hán-Việt.', 'error');
      } finally {
        setFixingViIds((p) => {
          const n = { ...p };
          delete n[imageId];
          return n;
        });
      }
    },
    [settings, ensureApiKey, updateImageInBatch, showToast]
  );

  // Chỉ trích xuất OCR (Bước 2)
  const handleRunExtractOnly = useCallback(
    async (onlyImageId = null) => {
      if (!ensureApiKey()) return;
      const bId = activeBatchIdRef.current;
      const batch = batchesRef.current.find((b) => b.id === bId);
      const targets = (batch?.images || []).filter((im) =>
        onlyImageId ? im.id === onlyImageId : true
      );
      if (targets.length === 0) return;

      setBusyAction(true);
      if (!onlyImageId) setStep(2);

      await runPool(targets, settings.concurrency, async (im) => {
        const t0 = performance.now();
        updateImageInBatch(bId, im.id, {
          status: 'processing',
          statusNote: 'Đang trích xuất...',
          errorMsg: '',
        });
        try {
          const rawText = await callOcrOnlyApi(im.dataUrl, settings, (note) =>
            updateImageInBatch(bId, im.id, { statusNote: note })
          );
          updateImageInBatch(bId, im.id, {
            rawText,
            status: 'idle',
            statusNote: '',
            durationMs: Math.round(performance.now() - t0),
          });
        } catch (err) {
          updateImageInBatch(bId, im.id, {
            status: 'error',
            statusNote: '',
            errorMsg: err.message || 'Lỗi trích xuất OCR.',
          });
        }
      });

      setBusyAction(false);
    },
    [settings, ensureApiKey, updateImageInBatch]
  );

  // Quét & Dịch tất cả (hoặc 1 ảnh cụ thể) — 1 lượt gọi AI siêu tốc + 1 lượt quét vét nếu 503
  const handleRunTranslateAll = useCallback(
    async (onlyImageId = null, preferExistingRaw = false) => {
      if (!ensureApiKey()) return;
      const bId = activeBatchIdRef.current;
      const batch = batchesRef.current.find((b) => b.id === bId);
      const targets = (batch?.images || []).filter((im) =>
        onlyImageId ? im.id === onlyImageId : true
      );
      if (targets.length === 0) return;

      setBusyAction(true);
      setStep(3);
      if (onlyImageId) {
        const idx = (batch.images || []).findIndex((x) => x.id === onlyImageId);
        if (idx >= 0) setSelectedImageIdx(idx);
      }

      const failedIds = [];

      const processOne = async (im) => {
        const t0 = performance.now();
        updateImageInBatch(bId, im.id, {
          status: 'processing',
          statusNote: 'Đang quét & dịch...',
          errorMsg: '',
        });
        try {
          const res =
            preferExistingRaw && im.rawText?.trim()
              ? await callTranslateTextApi(im.rawText, settings, (note) =>
                  updateImageInBatch(bId, im.id, { statusNote: note })
                )
              : await callCombinedOcrAndTranslateApi(
                  im.dataUrl,
                  settings,
                  Boolean(batch.isSequential),
                  (note) => updateImageInBatch(bId, im.id, { statusNote: note })
                );

          updateImageInBatch(bId, im.id, {
            rawText: res.rawText,
            translation: res.translation,
            status: 'done',
            statusNote: '',
            errorMsg: '',
            durationMs: Math.round(performance.now() - t0),
          });
          return { ok: true, id: im.id };
        } catch (err) {
          const msg = err.message || 'Lỗi không xác định khi quét & dịch.';
          updateImageInBatch(bId, im.id, {
            status: 'error',
            statusNote: '',
            errorMsg: msg,
          });
          return { ok: false, id: im.id, retryable: /503|429|timeout|bận/i.test(msg) };
        }
      };

      await runPool(targets, settings.concurrency, async (im) => {
        const outcome = await processOne(im);
        if (!outcome.ok && outcome.retryable) failedIds.push(im);
      });

      // Tự động quét vét 1 lượt nhẹ (1 ảnh/lượt) cho ảnh vừa dính 503/429
      if (failedIds.length > 0) {
        await sleep(1500);
        for (const im of failedIds) {
          await processOne(im);
        }
      }

      setBusyAction(false);
    },
    [settings, ensureApiKey, updateImageInBatch]
  );

  // Mở khung tra từ nổi gần chữ vừa bấm (hoặc ở vị trí ghim)
  const handleOpenVocab = useCallback(
    ({ imageId, entry, linkedGroupKey, anchorRect }) => {
      setVocabPopup({ imageId, entry, linkedGroupKey });
      if (!popupPinned && anchorRect) {
        const margin = 12;
        let x = anchorRect.left;
        let y = anchorRect.bottom + 8;
        if (x + popupSize.w > window.innerWidth - margin) {
          x = Math.max(margin, window.innerWidth - popupSize.w - margin);
        }
        if (y + popupSize.h > window.innerHeight - margin) {
          y = Math.max(margin, anchorRect.top - popupSize.h - 8);
        }
        setPopupPos({ x: clamp(x, margin, Math.max(margin, window.innerWidth - popupSize.w - margin)), y });
      }
    },
    [popupPinned, popupSize]
  );

  const popupLiveEntry = useMemo(() => {
    if (!vocabPopup) return null;
    const img = activeBatch?.images?.find((x) => x.id === vocabPopup.imageId);
    if (!img) return vocabPopup.entry;
    const match = (img.translation?.vocabulary_breakdown || []).find(
      (v) => compactKey(v.term) === compactKey(vocabPopup.entry.term)
    );
    return match ? { ...vocabPopup.entry, ...match } : vocabPopup.entry;
  }, [vocabPopup, activeBatch]);

  // Tự động chuẩn hóa Hán-Việt 1 lần khi mở popup trên từ cũ còn sót chữ Hán
  useEffect(() => {
    if (!vocabPopup || !popupLiveEntry || !settings.apiKey?.trim()) return;
    if (!isVocabNeedingViFix(popupLiveEntry)) return;
    const imgId = vocabPopup.imageId;
    if (fixingViIds[imgId] || autoFixedViImagesRef.current.has(imgId)) return;
    autoFixedViImagesRef.current.add(imgId);
    handleFixVocabVi(imgId, null, { silent: true });
  }, [vocabPopup, popupLiveEntry, settings.apiKey, fixingViIds, handleFixVocabVi]);

  // Tự động ẩn khung tra từ ngay khi bấm sang phím chức năng, vùng ngoài chữ phân tích hoặc phím tắt khác
  useEffect(() => {
    if (!vocabPopup) return;

    const handleGlobalPointerDown = (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (target.closest('[data-vocab-word="true"]')) return;
      if (target.closest('[data-vocab-popup="true"]')) return;
      setVocabPopup(null);
    };

    const handleGlobalFocusIn = (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (target.closest('[data-vocab-word="true"]')) return;
      if (target.closest('[data-vocab-popup="true"]')) return;
      setVocabPopup(null);
    };

    const handleGlobalKeyDown = (e) => {
      const target = e.target;
      const insidePopup =
        target instanceof Element && Boolean(target.closest('[data-vocab-popup="true"]'));
      const insideWord =
        target instanceof Element && Boolean(target.closest('[data-vocab-word="true"]'));

      if (e.key === 'Escape') {
        setVocabPopup(null);
        return;
      }

      if (['Control', 'Meta', 'Alt', 'Shift'].includes(e.key)) return;
      if (insidePopup) return;
      if (insideWord && (e.key === 'Enter' || e.key === ' ')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') return;

      if (
        e.key === 'Tab' ||
        /^F\d{1,2}$/.test(e.key) ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        [
          'ArrowLeft',
          'ArrowRight',
          'ArrowUp',
          'ArrowDown',
          'PageUp',
          'PageDown',
          'Home',
          'End',
        ].includes(e.key)
      ) {
        setVocabPopup(null);
      }
    };

    window.addEventListener('pointerdown', handleGlobalPointerDown, true);
    window.addEventListener('focusin', handleGlobalFocusIn, true);
    window.addEventListener('keydown', handleGlobalKeyDown, true);

    return () => {
      window.removeEventListener('pointerdown', handleGlobalPointerDown, true);
      window.removeEventListener('focusin', handleGlobalFocusIn, true);
      window.removeEventListener('keydown', handleGlobalKeyDown, true);
    };
  }, [vocabPopup]);

  // Tự động đóng khung tra từ khi đổi bước, ảnh, chế độ hiển thị, mở hộp thoại hoặc chạy tác vụ khác
  useEffect(() => {
    setVocabPopup(null);
  }, [
    step,
    selectedImageIdx,
    activeBatchId,
    showAllResults,
    showOriginalInResults,
    settingsOpen,
    historyOpen,
    editingImage,
    previewImage,
    confirmState.open,
    busyAction,
    settings.showPinyin,
    settings.pinyinDisplay,
    settings.showTranslation,
    settings.layoutMode,
    settings.stickyToolbar,
    settings.theme,
    settings.fontSize,
  ]);

  // Xuất sao lưu JSON (CHỈ xuất các đợt thực sự đã lưu trong savedBatchIds)
  const handleExportBackup = useCallback(() => {
    const savedBatches = batchesRef.current.filter((b) => savedBatchIdsRef.current.has(b.id));
    const payload = {
      app: APP_NAME,
      exportedAt: new Date().toISOString(),
      folders,
      batches: savedBatches,
    };
    triggerDownloadFile(
      JSON.stringify(payload),
      `dich-phon-the-backup-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json;charset=utf-8'
    );
    showToast(`Đã xuất ${savedBatches.length} đợt đã lưu.`, 'success');
  }, [folders, showToast]);

  const handleImportBackup = useCallback(
    async (file) => {
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        const importedFolders = Array.isArray(data.folders) ? data.folders : [];
        const importedBatches = Array.isArray(data.batches) ? data.batches : [];
        for (const f of importedFolders) await saveFolderToDb(f);
        for (const b of importedBatches) await saveBatchToDb(b);
        setFolders((prev) => {
          const map = new Map(prev.map((x) => [x.id, x]));
          importedFolders.forEach((f) => map.set(f.id, f));
          return Array.from(map.values());
        });
        setSavedBatchIds((prev) => {
          const s = new Set(prev);
          importedBatches.forEach((b) => s.add(b.id));
          return s;
        });
        setBatches((prev) => {
          const map = new Map(prev.map((x) => [x.id, x]));
          importedBatches.forEach((b) => map.set(b.id, b));
          return Array.from(map.values());
        });
        showToast(`Đã nhập ${importedBatches.length} đợt từ tệp sao lưu.`, 'success');
      } catch {
        showToast('Tệp JSON sao lưu không hợp lệ.', 'error');
      }
    },
    [showToast]
  );

  // Thống kê nhanh của đợt hiện tại
  const images = activeBatch?.images || [];
  const safeIdx = clamp(selectedImageIdx, 0, Math.max(0, images.length - 1));
  const doneCount = images.filter((im) => im.status === 'done').length;

  const missingPinyinImages = useMemo(
    () =>
      images.filter(
        (im) =>
          im.status === 'done' &&
          buildContextualPinyinData(im.rawText, im.translation).coverage.missing.length > 0
      ),
    [images]
  );

  const visibleResultImages = showAllResults
    ? images.map((im, i) => ({ im, i }))
    : images[safeIdx]
    ? [{ im: images[safeIdx], i: safeIdx }]
    : [];

  const scrollTabs = (ref, delta) => {
    ref.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  // Chuyển tab ảnh ở Bước 3 và tự cuộn mượt lên đầu nếu đang đọc sâu phía dưới
  const handleSelectStep3Image = useCallback((idx, disableAll = true) => {
    setSelectedImageIdx(idx);
    if (disableAll) setShowAllResults(false);
    if ((window.scrollY || 0) > 120) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  // Đo chiều cao thực tế thanh điều hướng ảnh ở Bước 3 để gắn hàng nút Pinyin/Nghĩa ngay bên dưới
  useEffect(() => {
    if (step !== 3 || !settings.stickyToolbar) {
      setStep3BarHeight(0);
      return;
    }
    const el = step3StickyRef.current;
    if (!el) {
      setStep3BarHeight(0);
      return;
    }
    const update = () => setStep3BarHeight(Math.round(el.getBoundingClientRect().height));
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [
    step,
    settings.stickyToolbar,
    images.length,
    missingPinyinImages.length,
    showOriginalInResults,
    showAllResults,
  ]);

  // Cảnh báo nhẹ nếu đóng/tải lại trang khi đang BẬT Lưu lịch sử và còn đợt nháp chưa bấm "Đợt mới"
  useEffect(() => {
    if (!saveHistoryEnabled || !draftBatch) return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [saveHistoryEnabled, draftBatch]);

  // Nút gạt Lưu lịch sử đồng bộ ở Header, Bước 1, Bước 2 & Bước 3
  const renderSaveHistoryToggle = (compact = false) => (
    <button
      type="button"
      onClick={handleToggleSaveHistory}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border font-bold transition cursor-pointer shrink-0 ${
        compact ? 'text-[11px]' : 'text-xs'
      } ${
        saveHistoryEnabled
          ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400 shadow-sm'
          : isDark
          ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
          : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
      }`}
      title={
        saveHistoryEnabled
          ? 'Đang BẬT lưu lịch sử — đợt hiện tại sẽ được lưu khi bạn bấm "Đợt mới". Nhấn để tắt.'
          : 'Đang TẮT lưu lịch sử — đợt hiện tại sẽ KHÔNG lưu khi bấm "Đợt mới". Nhấn để bật.'
      }
    >
      <span
        className={`w-2 h-2 rounded-full shrink-0 ${
          saveHistoryEnabled ? 'bg-emerald-200 animate-pulse' : 'bg-slate-400'
        }`}
      />
      <span>Lưu lịch sử: {saveHistoryEnabled ? 'BẬT' : 'TẮT'}</span>
    </button>
  );

  return (
    <div
      className={`min-h-screen transition-colors ${
        isDark ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      {/* CSS in ấn & hỗ trợ ruby */}
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .print-only-block { display: block !important; }
          .sticky-toolbar-freeze { position: static !important; box-shadow: none !important; }
          body { background: #fff !important; color: #000 !important; }
        }
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      {/* HEADER */}
      <header
        ref={headerRef}
        className={`sticky top-0 z-30 border-b transition-shadow no-print ${
          isScrolled ? 'shadow-lg' : ''
        } ${
          isDark
            ? 'bg-slate-950 border-slate-800'
            : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-indigo-500/25">
              繁
            </div>
            <div>
              <h1 className="font-extrabold text-sm sm:text-base leading-tight tracking-tight">
                {APP_NAME}
              </h1>
              <div className="text-[11px] opacity-65 flex items-center gap-1.5">
                <span>Dịch nhanh • Chuẩn xác</span>
                <span>•</span>
                <span className="font-mono">{settings.model}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {renderSaveHistoryToggle(false)}

            <div
              className={`hidden sm:inline-flex items-center rounded-xl border p-0.5 text-xs font-bold ${
                isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-100 border-slate-300'
              }`}
            >
              <button
                type="button"
                onClick={() =>
                  setSettings((s) => ({ ...s, fontSize: clamp(s.fontSize - 2, 14, 32) }))
                }
                className="px-2 py-1 hover:bg-indigo-500/20 rounded-lg cursor-pointer"
                title="Giảm cỡ chữ"
              >
                A-
              </button>
              <span className="px-1.5 font-mono opacity-75">{settings.fontSize}</span>
              <button
                type="button"
                onClick={() =>
                  setSettings((s) => ({ ...s, fontSize: clamp(s.fontSize + 2, 14, 32) }))
                }
                className="px-2 py-1 hover:bg-indigo-500/20 rounded-lg cursor-pointer"
                title="Tăng cỡ chữ"
              >
                A+
              </button>
            </div>

            <button
              type="button"
              onClick={handleNewBatch}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                isDark
                  ? 'bg-slate-900 border-slate-700 hover:bg-slate-800'
                  : 'bg-white border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Plus className="w-3.5 h-3.5" /> Đợt mới
            </button>

            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                isDark
                  ? 'bg-slate-900 border-slate-700 hover:bg-slate-800'
                  : 'bg-white border-slate-300 hover:bg-slate-50'
              }`}
            >
              <History className="w-3.5 h-3.5 text-indigo-400" />
              <span>Lịch sử</span>
              <span className="px-1.5 py-0.2 rounded-full bg-indigo-500/20 text-indigo-400 text-[10px] font-bold">
                {savedBatchIds.size}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }))
              }
              className={`p-1.5 rounded-xl border cursor-pointer ${
                isDark
                  ? 'bg-slate-900 border-slate-700 hover:bg-slate-800'
                  : 'bg-white border-slate-300 hover:bg-slate-50'
              }`}
              title={isDark ? 'Chuyển giao diện Sáng' : 'Chuyển giao diện Tối'}
            >
              {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cài đặt AI</span>
            </button>
          </div>
        </div>

        {/* Thanh 3 bước */}
        <div className="max-w-7xl mx-auto px-3 sm:px-5 pb-2.5 flex flex-wrap items-center gap-2">
          {[
            { id: 1, label: `1. Tải ảnh (${images.length}/${MAX_IMAGES_PER_BATCH})` },
            { id: 2, label: `2. Rà soát chữ gốc` },
            { id: 3, label: `3. Kết quả dịch & tra từ (${doneCount}/${images.length})` },
          ].map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStep(st.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                step === st.id
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-500/20'
                  : isDark
                  ? 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </header>

      {/* NỘI DUNG CHÍNH */}
      <main className="max-w-7xl mx-auto px-3 sm:px-5 py-5 space-y-5">
        {/* ================= BƯỚC 1: TẢI ẢNH ================= */}
        {step === 1 && (
          <div className="space-y-4">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleAddFiles(e.dataTransfer.files);
              }}
              className={`rounded-2xl border-2 border-dashed p-6 sm:p-10 text-center space-y-4 transition ${
                isDark
                  ? 'bg-slate-900/60 border-slate-700 hover:border-indigo-500'
                  : 'bg-white border-slate-300 hover:border-indigo-500'
              }`}
            >
              <div className="w-12 h-12 mx-auto rounded-2xl bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
                <Upload className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h2 className="text-lg font-extrabold">Tải ảnh Tiếng Trung Phồn thể (繁體中文)</h2>
                <p className="text-sm opacity-70 max-w-xl mx-auto">
                  Hỗ trợ tối đa {MAX_IMAGES_PER_BATCH} ảnh/đợt (PNG, JPG, WEBP, HEIC). Tự động giữ bố cục 2/3 cột, dịch so le từng câu, Pinyin dễ copy và liên kết từ ly hợp.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold cursor-pointer shadow-lg shadow-indigo-500/20"
                >
                  <Upload className="w-4 h-4" /> Chọn ảnh từ máy
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer ${
                    isDark
                      ? 'bg-slate-800 border-slate-700 hover:bg-slate-700'
                      : 'bg-slate-50 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  <Camera className="w-4 h-4" /> Chụp từ Camera
                </button>
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold opacity-80 ${
                    isDark ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-200'
                  }`}
                >
                  <Clipboard className="w-3.5 h-3.5" /> Hoặc dán bằng <kbd className="font-mono">Ctrl+V</kbd>
                </span>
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

            {/* Lưới xem trước ảnh (ẨN TÊN TỆP ẢNH ở giao diện ngoài) */}
            {images.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {images.map((im, idx) => (
                  <div
                    key={im.id}
                    className={`group rounded-2xl border overflow-hidden flex flex-col ${
                      isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewImage(im)}
                      className="relative aspect-[4/3] bg-black/30 overflow-hidden cursor-zoom-in"
                      title="Nhấn để phóng to xem ảnh gốc"
                    >
                      <img
                        src={im.dataUrl}
                        alt={`Ảnh ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-slate-950/80 text-white text-[11px] font-bold">
                        Ảnh {idx + 1}
                      </span>
                    </button>
                    <div className="p-2 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => setEditingImage({ image: im, allowRescan: false })}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          isDark
                            ? 'bg-slate-800 hover:bg-slate-700'
                            : 'bg-slate-100 hover:bg-slate-200'
                        }`}
                      >
                        <Crop className="w-3 h-3" /> Cắt / Chỉnh
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            open: true,
                            title: `Xóa Ảnh ${idx + 1}?`,
                            message: `Bạn có chắc muốn xóa Ảnh ${idx + 1} khỏi đợt này?`,
                            confirmText: 'Xóa',
                            onConfirm: () => {
                              updateActiveBatch((b) => ({
                                ...b,
                                images: (b.images || []).filter((x) => x.id !== im.id),
                              }));
                              setConfirmState({ open: false });
                            },
                          })
                        }
                        className="p-1 rounded-lg text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                        title={`Xóa Ảnh ${idx + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Thanh chế độ duy nhất & nút thực thi */}
            <div
              className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                {renderSaveHistoryToggle(false)}
                <div className="flex flex-wrap items-center gap-1.5">
                  {draftBatch ? (
                    <span className="text-[11px] opacity-75">
                      •{' '}
                      {saveHistoryEnabled
                        ? 'Sẽ lưu khi bấm "Đợt mới"'
                        : 'Sẽ không lưu khi bấm "Đợt mới"'}
                    </span>
                  ) : isActiveBatchSaved ? (
                    <span className="text-[11px] text-indigo-400 font-medium">
                      • Đang xem đợt đã lưu
                    </span>
                  ) : null}
                  <span className="text-[11px] opacity-65">
                    • Chế độ: <strong>Dịch nhanh • Chuẩn &amp; Chính xác</strong> ({settings.concurrency} ảnh/lượt)
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={images.length === 0 || busyAction}
                  onClick={() => handleRunExtractOnly()}
                  className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-50 ${
                    isDark
                      ? 'bg-slate-800 border-slate-700 hover:bg-slate-700'
                      : 'bg-slate-100 border-slate-300 hover:bg-slate-200'
                  }`}
                >
                  <FileText className="w-4 h-4" /> Chỉ trích xuất (Bước 2)
                </button>
                <button
                  type="button"
                  disabled={images.length === 0 || busyAction}
                  onClick={() => handleRunTranslateAll()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-sm font-bold shadow-lg shadow-indigo-500/25 cursor-pointer disabled:opacity-50"
                >
                  {busyAction ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  Dịch ngay tất cả ({images.length} ảnh)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= BƯỚC 2: RÀ SOÁT CHỮ GỐC ================= */}
        {step === 2 && (
          <div className="space-y-4">
            {images.length === 0 ? (
              <div
                className={`rounded-2xl border p-12 text-center opacity-70 ${
                  isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                Chưa có ảnh nào. Hãy quay lại Bước 1 để tải ảnh.
              </div>
            ) : (
              <>
                {/* Thanh tab 1 hàng ngang */}
                <div
                  className={`rounded-2xl border p-2 flex items-center gap-1.5 no-print ${
                    isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => scrollTabs(step2TabsRef, -220)}
                    className={`p-1.5 rounded-lg cursor-pointer shrink-0 ${
                      isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                    }`}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <div
                    ref={step2TabsRef}
                    className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap"
                  >
                    {images.map((im, idx) => (
                      <button
                        key={im.id}
                        type="button"
                        onClick={() => setSelectedImageIdx(idx)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition inline-flex items-center gap-1.5 ${
                          safeIdx === idx
                            ? 'bg-indigo-600 text-white'
                            : isDark
                            ? 'bg-slate-800 hover:bg-slate-700'
                            : 'bg-slate-100 hover:bg-slate-200'
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            im.status === 'processing'
                              ? 'bg-sky-400 animate-pulse'
                              : im.status === 'error'
                              ? 'bg-rose-400'
                              : im.rawText
                              ? 'bg-emerald-400'
                              : 'bg-slate-400'
                          }`}
                        />
                        Ảnh {idx + 1}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => scrollTabs(step2TabsRef, 220)}
                    className={`p-1.5 rounded-lg cursor-pointer shrink-0 ${
                      isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                    }`}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  {renderSaveHistoryToggle(true)}
                </div>

                {(() => {
                  const im = images[safeIdx];
                  if (!im) return null;
                  const simp = detectSimplifiedChars(im.rawText);
                  return (
                    <div
                      className={`rounded-2xl border p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 ${
                        isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="lg:col-span-5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold">Ảnh {safeIdx + 1}</span>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewImage(im)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                                isDark
                                  ? 'bg-slate-800 hover:bg-slate-700'
                                  : 'bg-slate-100 hover:bg-slate-200'
                              }`}
                            >
                              <Maximize2 className="w-3.5 h-3.5" /> Phóng to
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingImage({ image: im, allowRescan: true })}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                                isDark
                                  ? 'bg-slate-800 hover:bg-slate-700'
                                  : 'bg-slate-100 hover:bg-slate-200'
                              }`}
                            >
                              <Crop className="w-3.5 h-3.5" /> Cắt / Chỉnh
                            </button>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPreviewImage(im)}
                          className="w-full rounded-xl overflow-hidden bg-black/30 border border-slate-700/40 cursor-zoom-in"
                        >
                          <img
                            src={im.dataUrl}
                            alt={`Ảnh ${safeIdx + 1}`}
                            className="w-full max-h-[65vh] object-contain"
                          />
                        </button>
                      </div>

                      <div className="lg:col-span-7 flex flex-col space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-bold">Văn bản Phồn thể (có thể chỉnh sửa)</span>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                updateImageInBatch(activeBatch.id, im.id, {
                                  rawText: formatQuizLines(im.rawText),
                                })
                              }
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                                isDark
                                  ? 'bg-slate-800 hover:bg-slate-700'
                                  : 'bg-slate-100 hover:bg-slate-200'
                              }`}
                            >
                              <AlignLeft className="w-3.5 h-3.5" /> Tách dòng câu / đáp án
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyText(im.rawText, 'Đã sao chép văn bản gốc.')}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                                isDark
                                  ? 'bg-slate-800 hover:bg-slate-700'
                                  : 'bg-slate-100 hover:bg-slate-200'
                              }`}
                            >
                              <Copy className="w-3.5 h-3.5" /> Copy
                            </button>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleRunExtractOnly(im.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                                isDark
                                  ? 'bg-slate-800 hover:bg-slate-700'
                                  : 'bg-slate-100 hover:bg-slate-200'
                              }`}
                            >
                              <RefreshCw className="w-3.5 h-3.5" /> Quét lại OCR
                            </button>
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => handleRunTranslateAll(im.id, Boolean(im.rawText?.trim()))}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white cursor-pointer"
                            >
                              <Sparkles className="w-3.5 h-3.5" /> Dịch ảnh này
                            </button>
                          </div>
                        </div>

                        {simp.length > 0 && (
                          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300 flex flex-wrap items-center gap-1.5">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>Phát hiện có thể lẫn chữ Giản thể:</span>
                            {simp.slice(0, 10).map((pair) => (
                              <span key={pair.simplified} className="font-mono font-bold">
                                {pair.simplified}→{pair.traditional}
                              </span>
                            ))}
                          </div>
                        )}

                        <textarea
                          value={im.rawText || ''}
                          onChange={(e) =>
                            updateImageInBatch(activeBatch.id, im.id, {
                              rawText: e.target.value,
                            })
                          }
                          placeholder="Nhấn 'Quét lại OCR' hoặc dán văn bản Tiếng Trung Phồn thể vào đây để rà soát trước khi dịch..."
                          className={`flex-1 min-h-[320px] lg:min-h-[420px] w-full rounded-xl border p-3.5 leading-relaxed outline-none resize-y ${
                            isDark
                              ? 'bg-slate-950 border-slate-700 focus:border-indigo-500 text-slate-100'
                              : 'bg-slate-50 border-slate-300 focus:border-indigo-500 text-slate-900'
                          }`}
                          style={{
                            fontSize: `${Math.max(15, Math.min(24, settings.fontSize))}px`,
                            fontFamily: '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif',
                          }}
                        />

                        {im.status === 'processing' && (
                          <div className="text-xs text-sky-400 font-semibold inline-flex items-center gap-1.5">
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            {im.statusNote || 'Đang trích xuất OCR...'}
                          </div>
                        )}
                        {im.status === 'error' && im.errorMsg && (
                          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300 flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>{im.errorMsg}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        )}

        {/* ================= BƯỚC 3: KẾT QUẢ DỊCH & TRA TỪ ================= */}
        {step === 3 && (
          <div className="space-y-4">
            {images.length === 0 ? (
              <div
                className={`rounded-2xl border p-12 text-center opacity-70 ${
                  isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                Chưa có ảnh nào. Hãy quay lại Bước 1 để tải ảnh.
              </div>
            ) : (
              <>
                {/* Thanh điều hướng ảnh 1 HÀNG NGANG + các nút công cụ (đóng băng khi cuộn) */}
                <div
                  ref={step3StickyRef}
                  className={`no-print sticky-toolbar-freeze transition-shadow ${
                    settings.stickyToolbar
                      ? `sticky z-[25] -mx-3 px-3 sm:-mx-5 sm:px-5 pt-2 pb-2 -mt-2 ${
                          isDark ? 'bg-slate-950' : 'bg-slate-100'
                        } ${
                          isScrolled
                            ? isDark
                              ? 'border-b border-slate-800/80 shadow-md'
                              : 'border-b border-slate-200 shadow-md'
                            : ''
                        }`
                      : ''
                  }`}
                  style={settings.stickyToolbar ? { top: `${headerHeight}px` } : undefined}
                >
                  <div
                    className={`rounded-2xl border p-2.5 flex flex-wrap items-center gap-2 ${
                      isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex-1 min-w-[200px] flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => scrollTabs(step3TabsRef, -220)}
                        className={`p-1.5 rounded-lg cursor-pointer shrink-0 ${
                          isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                        }`}
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <div
                        ref={step3TabsRef}
                        className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar whitespace-nowrap"
                      >
                        {images.map((im, idx) => {
                          const missingPy =
                            im.status === 'done' &&
                            buildContextualPinyinData(im.rawText, im.translation).coverage.missing
                              .length > 0;
                          return (
                            <button
                              key={im.id}
                              type="button"
                              onClick={() => handleSelectStep3Image(idx, true)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition inline-flex items-center gap-1.5 ${
                                !showAllResults && safeIdx === idx
                                  ? 'bg-indigo-600 text-white shadow'
                                  : isDark
                                  ? 'bg-slate-800 hover:bg-slate-700'
                                  : 'bg-slate-100 hover:bg-slate-200'
                              }`}
                            >
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  im.status === 'processing'
                                    ? 'bg-sky-400 animate-pulse'
                                    : im.status === 'error'
                                    ? 'bg-rose-400'
                                    : missingPy
                                    ? 'bg-amber-400'
                                    : im.status === 'done'
                                    ? 'bg-emerald-400'
                                    : 'bg-slate-400'
                                }`}
                              />
                              Ảnh {idx + 1}
                            </button>
                          );
                        })}
                      </div>
                      <button
                        type="button"
                        onClick={() => scrollTabs(step3TabsRef, 220)}
                        className={`p-1.5 rounded-lg cursor-pointer shrink-0 ${
                          isDark ? 'bg-slate-800 hover:bg-slate-700' : 'bg-slate-100 hover:bg-slate-200'
                        }`}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setSettings((s) => ({ ...s, stickyToolbar: !s.stickyToolbar }))
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                          settings.stickyToolbar
                            ? isDark
                              ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30'
                              : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                            : isDark
                            ? 'bg-slate-800 border-slate-700 hover:bg-slate-700 opacity-80'
                            : 'bg-slate-100 border-slate-300 hover:bg-slate-200 opacity-80'
                        }`}
                        title={
                          settings.stickyToolbar
                            ? 'Đang đóng băng thanh điều hướng & công cụ Pinyin/Nghĩa khi cuộn. Nhấn để bỏ ghim.'
                            : 'Nhấn để đóng băng thanh điều hướng & công cụ Pinyin/Nghĩa khi cuộn.'
                        }
                      >
                        <Pin className="w-3.5 h-3.5" />
                        {settings.stickyToolbar ? 'Đang ghim' : 'Ghim thanh'}
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowAllResults((s) => !s)}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                          showAllResults
                            ? 'bg-indigo-600 text-white border-indigo-400'
                            : isDark
                            ? 'bg-slate-800 border-slate-700 hover:bg-slate-700'
                            : 'bg-slate-100 border-slate-300 hover:bg-slate-200'
                        }`}
                      >
                        Tất cả ({images.length})
                      </button>

                      <button
                        type="button"
                        onClick={() => setShowOriginalInResults((s) => !s)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                          showOriginalInResults
                            ? 'bg-indigo-600 text-white border-indigo-400'
                            : isDark
                            ? 'bg-slate-800 border-slate-700 hover:bg-slate-700'
                            : 'bg-slate-100 border-slate-300 hover:bg-slate-200'
                        }`}
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        {showOriginalInResults ? 'Ẩn ảnh gốc' : 'Xem ảnh gốc'}
                      </button>

                      {missingPinyinImages.length > 0 && (
                        <button
                          type="button"
                          onClick={async () => {
                            for (const mi of missingPinyinImages) {
                              await handleFixPinyin(mi.id, activeBatch.id);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          Bổ sung Pinyin ({missingPinyinImages.length} ảnh)
                        </button>
                      )}

                      {renderSaveHistoryToggle(true)}

                      <button
                        type="button"
                        onClick={() =>
                          triggerDownloadFile(
                            buildBatchMarkdown(activeBatch),
                            `${activeBatch.title || 'dich-phon-the'}.md`,
                            'text/markdown;charset=utf-8'
                          )
                        }
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                          isDark
                            ? 'bg-slate-800 border-slate-700 hover:bg-slate-700'
                            : 'bg-slate-100 border-slate-300 hover:bg-slate-200'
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
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                          isDark
                            ? 'bg-slate-800 border-slate-700 hover:bg-slate-700'
                            : 'bg-slate-100 border-slate-300 hover:bg-slate-200'
                        }`}
                      >
                        .TXT
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const prevShowAll = showAllResults;
                          setShowAllResults(true);
                          setTimeout(() => {
                            window.print();
                            if (!prevShowAll) setShowAllResults(false);
                          }, 150);
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                          isDark
                            ? 'bg-slate-800 border-slate-700 hover:bg-slate-700'
                            : 'bg-slate-100 border-slate-300 hover:bg-slate-200'
                        }`}
                      >
                        <Printer className="w-3.5 h-3.5" /> In / PDF
                      </button>
                    </div>
                  </div>
                </div>

                {/* Danh sách thẻ kết quả */}
                <div className="space-y-6">
                  {visibleResultImages.map(({ im, i }) => (
                    <section key={im.id} className="space-y-3">
                      {/* Thanh đầu mỗi ảnh — KHÔNG hiển thị tên tệp ảnh ở giao diện ngoài */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-3 py-1 rounded-xl bg-indigo-600 text-white text-xs font-bold">
                            Ảnh {i + 1}/{images.length}
                          </span>
                          {im.durationMs > 0 && im.status === 'done' && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[11px] font-mono font-bold">
                              {(im.durationMs / 1000).toFixed(1)}s
                            </span>
                          )}
                          {im.status === 'processing' && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-sky-400 font-semibold">
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              {im.statusNote || 'Đang xử lý...'}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 no-print">
                          <button
                            type="button"
                            onClick={() => setShowOriginalInResults((s) => !s)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                              showOriginalInResults
                                ? 'bg-indigo-600 text-white border-indigo-400'
                                : isDark
                                ? 'bg-slate-900 border-slate-700 hover:bg-slate-800'
                                : 'bg-white border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <ImageIcon className="w-3.5 h-3.5" />{' '}
                            {showOriginalInResults ? 'Ẩn ảnh gốc' : 'Xem ảnh gốc'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingImage({ image: im, allowRescan: true })}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                              isDark
                                ? 'bg-slate-900 border-slate-700 hover:bg-slate-800'
                                : 'bg-white border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <Crop className="w-3.5 h-3.5" /> Cắt / Chỉnh
                          </button>
                          <button
                            type="button"
                            disabled={im.status === 'processing'}
                            onClick={() => handleRunTranslateAll(im.id, false)}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer disabled:opacity-50 ${
                              isDark
                                ? 'bg-slate-900 border-slate-700 hover:bg-slate-800'
                                : 'bg-white border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <RefreshCw className="w-3.5 h-3.5" /> Quét &amp; Dịch lại
                          </button>
                        </div>
                      </div>

                      {/* Thông báo lỗi nếu có */}
                      {im.status === 'error' && (
                        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm text-rose-300">
                          <div className="flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>{im.errorMsg || 'Lỗi quét & dịch ảnh này.'}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRunTranslateAll(im.id, false)}
                            className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                          >
                            Thử lại ngay
                          </button>
                        </div>
                      )}

                      {/* Nội dung chưa dịch / đang dịch / đã dịch */}
                      <div
                        className={`grid gap-4 ${
                          showOriginalInResults ? 'grid-cols-1 xl:grid-cols-12' : 'grid-cols-1'
                        }`}
                      >
                        {showOriginalInResults && (
                          <div
                            className={`xl:col-span-5 rounded-2xl border p-3 space-y-2 h-fit xl:sticky ${
                              isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                            }`}
                            style={{
                              top: `${
                                headerHeight +
                                (settings.stickyToolbar ? step3BarHeight : 0) +
                                12
                              }px`,
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="text-xs font-bold truncate"
                                title={im.name}
                              >
                                {im.name}
                              </span>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => setPreviewImage(im)}
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                    isDark
                                      ? 'bg-slate-800 hover:bg-slate-700'
                                      : 'bg-slate-100 hover:bg-slate-200'
                                  }`}
                                >
                                  <Maximize2 className="w-3 h-3" /> Phóng to
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setShowOriginalInResults(false)}
                                  className="p-1 rounded-lg opacity-70 hover:opacity-100 cursor-pointer"
                                  title="Ẩn ảnh gốc"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => setPreviewImage(im)}
                              className="w-full rounded-xl overflow-hidden bg-black/30 cursor-zoom-in"
                              title="Nhấn để phóng to ảnh (hỗ trợ cuộn chuột)"
                            >
                              <img
                                src={im.dataUrl}
                                alt={im.name}
                                className="w-full max-h-[70vh] object-contain"
                              />
                            </button>
                          </div>
                        )}

                        <div className={showOriginalInResults ? 'xl:col-span-7' : ''}>
                          {im.status === 'done' && im.translation ? (
                            <SectionOneDisplay
                              imageId={im.id}
                              imageLabel={`Ảnh ${i + 1}`}
                              rawText={im.rawText}
                              translation={im.translation}
                              showPinyin={settings.showPinyin}
                              pinyinDisplay={settings.pinyinDisplay}
                              showTranslation={settings.showTranslation}
                              layoutMode={settings.layoutMode}
                              fontSize={settings.fontSize}
                              isDark={isDark}
                              stickyToolbar={settings.stickyToolbar}
                              stickyTopOffset={
                                headerHeight + (settings.stickyToolbar ? step3BarHeight : 0)
                              }
                              isScrolled={isScrolled}
                              isMultiView={showAllResults}
                              activeLinkedGroupKey={
                                vocabPopup && vocabPopup.imageId === im.id
                                  ? vocabPopup.linkedGroupKey
                                  : null
                              }
                              onTogglePinyin={() => {
                                captureScrollAnchor();
                                setSettings((s) => ({ ...s, showPinyin: !s.showPinyin }));
                              }}
                              onChangePinyinDisplay={(m) => {
                                captureScrollAnchor();
                                setSettings((s) => ({ ...s, pinyinDisplay: m, showPinyin: true }));
                              }}
                              onToggleTranslation={() => {
                                captureScrollAnchor();
                                setSettings((s) => ({
                                  ...s,
                                  showTranslation: !s.showTranslation,
                                }));
                              }}
                              onChangeLayoutMode={(lm) => {
                                captureScrollAnchor();
                                setSettings((s) => ({ ...s, layoutMode: lm }));
                              }}
                              onCopyRaw={() =>
                                handleCopyText(
                                  im.rawText,
                                  'Đã sao chép văn bản Phồn thể gốc.'
                                )
                              }
                              onCopyText={handleCopyText}
                              onOpenVocab={handleOpenVocab}
                              isFixingPinyin={Boolean(fixingPinyinIds[im.id])}
                              isFixingVocab={Boolean(fixingVocabIds[im.id])}
                              isFixingVi={Boolean(fixingViIds[im.id])}
                              onFixPinyin={() => handleFixPinyin(im.id, activeBatch.id)}
                              onFixVocab={() => handleFixVocab(im.id, activeBatch.id)}
                              onFixVocabVi={() => handleFixVocabVi(im.id, activeBatch.id)}
                            />
                          ) : im.status === 'processing' ? (
                            <div
                              className={`rounded-2xl border p-12 text-center space-y-2 ${
                                isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                              }`}
                            >
                              <Loader2 className="w-7 h-7 animate-spin mx-auto text-indigo-400" />
                              <div className="text-sm font-semibold">
                                {im.statusNote || 'Đang quét ảnh & dịch bằng AI...'}
                              </div>
                            </div>
                          ) : (
                            <div
                              className={`rounded-2xl border p-10 text-center space-y-3 ${
                                isDark ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                              }`}
                            >
                              <p className="text-sm opacity-75">Ảnh này chưa được quét và dịch.</p>
                              <button
                                type="button"
                                onClick={() => handleRunTranslateAll(im.id, false)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold cursor-pointer"
                              >
                                <Sparkles className="w-4 h-4" /> Quét &amp; Dịch ảnh này
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Nút Ảnh trước / Ảnh sau cuối mỗi thẻ */}
                      {!showAllResults && images.length > 1 && (
                        <div className="flex items-center justify-between pt-2 no-print">
                          <button
                            type="button"
                            disabled={i === 0}
                            onClick={() => handleSelectStep3Image(Math.max(0, i - 1), true)}
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-40 ${
                              isDark
                                ? 'bg-slate-900 border-slate-700 hover:bg-slate-800'
                                : 'bg-white border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            <ArrowLeft className="w-3.5 h-3.5" /> Ảnh trước
                          </button>
                          <button
                            type="button"
                            disabled={i >= images.length - 1}
                            onClick={() =>
                              handleSelectStep3Image(Math.min(images.length - 1, i + 1), true)
                            }
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-bold cursor-pointer disabled:opacity-40 ${
                              isDark
                                ? 'bg-slate-900 border-slate-700 hover:bg-slate-800'
                                : 'bg-white border-slate-300 hover:bg-slate-50'
                            }`}
                          >
                            Ảnh sau <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </section>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* CỬA SỔ NỔI TRA TỪ */}
      <VocabPopupWindow
        popup={vocabPopup}
        entry={popupLiveEntry}
        pinned={popupPinned}
        pos={popupPos}
        size={popupSize}
        isDark={isDark}
        isFixingVi={Boolean(vocabPopup && fixingViIds[vocabPopup.imageId])}
        onMove={setPopupPos}
        onResize={setPopupSize}
        onTogglePin={() => setPopupPinned((p) => !p)}
        onReset={() => {
          setPopupSize({ w: 340, h: 260 });
          setPopupPos({ x: 40, y: 120 });
        }}
        onClose={() => setVocabPopup(null)}
        onCopyTerm={(txt) => handleCopyText(txt, `Đã sao chép "${txt}".`)}
      />

      {/* MODAL XEM ẢNH GỐC (CUỘN CHUỘT ZOOM) */}
      <ImageLightboxModal
        image={previewImage}
        onClose={() => setPreviewImage(null)}
        onEdit={(im) => setEditingImage({ image: im, allowRescan: step >= 2 })}
      />

      {/* MODAL CẮT / CHỈNH SỬA ẢNH */}
      <ImageEditorModal
        image={editingImage?.image || null}
        allowRescan={Boolean(editingImage?.allowRescan)}
        isDark={isDark}
        onClose={() => setEditingImage(null)}
        onSave={async (newUrl, rescanAfter) => {
          const target = editingImage?.image;
          if (!target) return;
          updateImageInBatch(activeBatch.id, target.id, { dataUrl: newUrl });
          showToast('Đã lưu ảnh đã chỉnh sửa.', 'success');
          if (rescanAfter) {
            await sleep(80);
            handleRunTranslateAll(target.id, false);
          }
        }}
      />

      {/* MODAL CÀI ĐẶT AI */}
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        isDark={isDark}
        onClose={() => setSettingsOpen(false)}
        onSave={(next) => {
          setSettings(next);
          showToast('Đã lưu cài đặt AI.', 'success');
        }}
        onToast={showToast}
      />

      {/* MODAL LỊCH SỬ ĐÃ LƯU */}
      <HistoryModal
        open={historyOpen}
        batches={batches}
        savedBatchIds={savedBatchIds}
        folders={folders}
        activeBatchId={activeBatch?.id}
        isDark={isDark}
        saveHistoryEnabled={saveHistoryEnabled}
        draftBatch={draftBatch}
        onClose={() => setHistoryOpen(false)}
        onSelectBatch={(id) => {
          activeBatchIdRef.current = id;
          setActiveBatchId(id);
          setSelectedImageIdx(0);
          setShowAllResults(false);
          const b = batchesRef.current.find((x) => x.id === id);
          if (b?.images?.some((im) => im.status === 'done')) setStep(3);
          else if (b?.images?.length > 0) setStep(1);
        }}
        onDeleteBatch={(id) =>
          setConfirmState({
            open: true,
            title: 'Xóa đợt dịch khỏi lịch sử?',
            message: 'Hành động này không thể hoàn tác.',
            confirmText: 'Xóa vĩnh viễn',
            onConfirm: async () => {
              await deleteBatchFromDb(id);
              setSavedBatchIds((old) => {
                const s = new Set(old);
                s.delete(id);
                savedBatchIdsRef.current = s;
                return s;
              });
              setBatches((prev) => {
                const rest = prev.filter((b) => b.id !== id);
                if (activeBatchIdRef.current === id) {
                  const fallback = rest[0] || createEmptyBatch(1);
                  activeBatchIdRef.current = fallback.id;
                  setActiveBatchId(fallback.id);
                  return rest.length > 0 ? rest : [fallback];
                }
                return rest;
              });
              setConfirmState({ open: false });
              showToast('Đã xóa đợt dịch.', 'success');
            },
          })
        }
        onRenameBatch={(id, title) => {
          setBatches((prev) =>
            prev.map((b) => {
              if (b.id !== id) return b;
              const next = { ...b, title, updatedAt: Date.now() };
              if (savedBatchIdsRef.current.has(id)) saveBatchToDb(next);
              return next;
            })
          );
        }}
        onTogglePinBatch={(id) => {
          setBatches((prev) =>
            prev.map((b) => {
              if (b.id !== id) return b;
              const next = { ...b, pinned: !b.pinned, updatedAt: Date.now() };
              if (savedBatchIdsRef.current.has(id)) saveBatchToDb(next);
              return next;
            })
          );
        }}
        onMoveBatchFolder={(id, folderId) => {
          setBatches((prev) =>
            prev.map((b) => {
              if (b.id !== id) return b;
              const next = { ...b, folderId, updatedAt: Date.now() };
              if (savedBatchIdsRef.current.has(id)) saveBatchToDb(next);
              return next;
            })
          );
        }}
        onCreateFolder={async (name) => {
          const folder = { id: uid('fld'), name, createdAt: Date.now() };
          await saveFolderToDb(folder);
          setFolders((prev) => [...prev, folder]);
          showToast(`Đã tạo thư mục "${name}".`, 'success');
        }}
        onDeleteFolder={async (folderId) => {
          await deleteFolderFromDb(folderId);
          setFolders((prev) => prev.filter((f) => f.id !== folderId));
          setBatches((prev) =>
            prev.map((b) => {
              if (b.folderId !== folderId) return b;
              const next = { ...b, folderId: null };
              if (savedBatchIdsRef.current.has(b.id)) saveBatchToDb(next);
              return next;
            })
          );
        }}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />

      {/* HỘP XÁC NHẬN & TOAST */}
      <ConfirmModal
        state={confirmState}
        isDark={isDark}
        onCancel={() => setConfirmState({ open: false })}
        onConfirm={() => confirmState.onConfirm?.()}
      />
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className={`fixed bottom-5 left-5 z-[35] inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-full border shadow-2xl text-xs font-bold cursor-pointer transition hover:scale-105 no-print ${
            isDark
              ? 'bg-slate-900 border-indigo-500/60 text-indigo-300 hover:bg-slate-800'
              : 'bg-white border-indigo-400 text-indigo-700 hover:bg-indigo-50'
          }`}
          title="Cuộn nhanh lên đầu trang"
        >
          <ArrowUp className="w-4 h-4" />
          <span className="hidden sm:inline">Lên đầu trang</span>
        </button>
      )}
      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <DichPhonTheApp />
    </ErrorBoundary>
  );
}
