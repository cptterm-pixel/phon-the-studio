import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Upload,
  FileText,
  Languages,
  Settings,
  History,
  Plus,
  Trash2,
  Copy,
  Check,
  Download,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  FolderPlus,
  FolderInput,
  Pin,
  PinOff,
  Edit3,
  AlertTriangle,
  RefreshCw,
  Crop,
  RotateCw,
  RotateCcw,
  Sun,
  Moon,
  Search,
  X,
  Eye,
  EyeOff,
  Sparkles,
  BookOpen,
  Layers,
  CheckCircle2,
  Clock,
  Loader2,
  Printer,
  ShieldCheck,
  ShieldOff,
  ArrowRight,
  ArrowLeft,
  Save,
  Camera,
  ZoomIn,
  ZoomOut,
  Contrast,
  GraduationCap,
  Info,
  GripVertical,
  KeyRound,
  StopCircle,
  FileSpreadsheet,
  ClipboardPaste,
} from 'lucide-react';

// ============================================================================
// SECTION 1: CONSTANTS & VERIFIED SIMPLIFIED CHARACTER GUARD (HEX ONLY)
// ============================================================================
const MAX_IMAGES_PER_BATCH = 15;
const SETTINGS_KEY = 'phon_the_studio_settings_v2';
const DB_NAME = 'PhonTheStudioDB';
const DB_VERSION = 2;
const CHUNK_CHAR_LIMIT = 750;
const CHUNK_LINE_LIMIT = 14;

const FOLDER_COLORS = {
  amber: {
    label: 'Vàng hổ phách',
    dot: 'bg-amber-500',
    badgeLight: 'bg-amber-100 text-amber-800 border-amber-200',
    badgeDark: 'bg-amber-900/40 text-amber-300 border-amber-700/50',
  },
  emerald: {
    label: 'Xanh ngọc',
    dot: 'bg-emerald-500',
    badgeLight: 'bg-emerald-100 text-emerald-800 border-emerald-200',
    badgeDark: 'bg-emerald-900/40 text-emerald-300 border-emerald-700/50',
  },
  sky: {
    label: 'Xanh dương',
    dot: 'bg-sky-500',
    badgeLight: 'bg-sky-100 text-sky-800 border-sky-200',
    badgeDark: 'bg-sky-900/40 text-sky-300 border-sky-700/50',
  },
  rose: {
    label: 'Hồng san hô',
    dot: 'bg-rose-500',
    badgeLight: 'bg-rose-100 text-rose-800 border-rose-200',
    badgeDark: 'bg-rose-900/40 text-rose-300 border-rose-700/50',
  },
  violet: {
    label: 'Tím oải hương',
    dot: 'bg-violet-500',
    badgeLight: 'bg-violet-100 text-violet-800 border-violet-200',
    badgeDark: 'bg-violet-900/40 text-violet-300 border-violet-700/50',
  },
};

const DEFAULT_SETTINGS = {
  provider: 'gemini', // 'gemini' | 'openai'
  geminiApiKey: '',
  geminiModel: 'gemini-3.5-flash-lite',
  openaiBaseUrl: 'https://api.openai.com/v1',
  openaiApiKey: '',
  openaiModel: 'gpt-4o-mini',
  concurrency: 2,
  autoRunTranslate: true, // Default: seamlessly go from upload -> extract -> translate/analyze
  saveHistory: true, // Default: save every batch in IndexedDB folder history
  darkMode: false,
  tcFontSize: 20,
  tcFontFamily: 'sans', // 'sans' | 'serif'
  showHanViet: true,
};

const GEMINI_MODEL_PRESETS = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (Khuyên dùng — OCR nhanh, rẻ)' },
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Chính xác cao)' },
  { id: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash' },
  { id: 'gemini-3-flash-preview', label: 'Gemini 3 Flash Preview' },
  { id: 'gemini-helium', label: 'Gemini Helium' },
  { id: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite (Dự phòng cũ)' },
];

const DEPRECATED_GEMINI_MODEL_MAP = {
  'gemini-2.5-flash': 'gemini-3.5-flash-lite',
  'gemini-2.5-pro': 'gemini-3.8-flash',
  'gemini-2.0-flash': 'gemini-3.5-flash-lite',
};

const ENV_EXAMPLE_CONTENT = `# Sao chép thành .env.local khi triển khai có backend proxy (khuyên dùng nếu công khai website)
VITE_AI_PROVIDER=gemini
VITE_GEMINI_MODEL=gemini-3.5-flash-lite
# KHÔNG đưa API Key thật vào mã nguồn frontend công khai nếu có nhiều người dùng chung.
# Nếu dùng Vercel Serverless Function (/api/gemini), đặt khóa ở phía máy chủ:
GEMINI_API_KEY=your_gemini_api_key_here

# Hoặc dùng OpenAI-compatible Vision API:
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-4o-mini
`;

// Pure Simplified-only contiguous Unicode blocks (verified zero overlap with standard Traditional Chinese)
const SIMPLIFIED_ONLY_RANGES = [
  [0x7ea0, 0x7f0f], // Silk radical simplified
  [0x7f11, 0x7f35], // Silk radical simplified (cont.)
  [0x8ba0, 0x8c36], // Speech radical simplified
  [0x8d1d, 0x8d63], // Shell radical simplified
  [0x8f66, 0x8f9a], // Cart radical simplified
  [0x9485, 0x9576], // Metal radical simplified
  [0x95e8, 0x961b], // Gate radical simplified
  [0x9963, 0x998b], // Food radical simplified
  [0x998f, 0x9995], // Food radical simplified (cont.)
  [0x9a6c, 0x9aa7], // Horse radical simplified
  [0x9c7c, 0x9ce3], // Fish radical simplified
  [0x9e1f, 0x9e73], // Bird radical simplified
];

// Verified standalone Simplified-only code points (hex only, zero Simplified glyphs in source code,
// excluding homographs shared with Traditional Chinese)
const SIMPLIFIED_ONLY_HEX = [
  0x4e07, 0x4e0e, 0x4e13, 0x4e1a, 0x4e1b, 0x4e1c, 0x4e1d, 0x4e22, 0x4e24, 0x4e25,
  0x4e27, 0x4e2a, 0x4e30, 0x4e34, 0x4e3a, 0x4e3d, 0x4e3e, 0x4e48, 0x4e49, 0x4e4c,
  0x4e50, 0x4e60, 0x4e61, 0x4e66, 0x4e70, 0x4e71, 0x4e89, 0x4e8f, 0x4ea7, 0x4eb2,
  0x4ebf, 0x4ec5, 0x4ece, 0x4ed3, 0x4eea, 0x4eec, 0x4ef7, 0x4f17, 0x4f18, 0x4f19,
  0x4f1a, 0x4f1e, 0x4f20, 0x4f24, 0x4f26, 0x4f2a, 0x4f53, 0x4fa6, 0x4fa7, 0x4fa8,
  0x4fb6, 0x503a, 0x503e, 0x50a8, 0x513f, 0x5151, 0x515a, 0x5170, 0x5173, 0x5174,
  0x517b, 0x517d, 0x5185, 0x5188, 0x518c, 0x5199, 0x519b, 0x519c, 0x51af, 0x51b2,
  0x51b3, 0x51b5, 0x51bb, 0x51c0, 0x51c6, 0x51cf, 0x51e4, 0x51ed, 0x51ef, 0x51fb,
  0x5212, 0x5218, 0x5219, 0x521a, 0x521b, 0x5220, 0x522b, 0x5242, 0x5251, 0x5267,
  0x529d, 0x529e, 0x52a1, 0x52a8, 0x52b1, 0x52b2, 0x52bf, 0x52cb, 0x533b, 0x534e,
  0x534f, 0x5355, 0x5356, 0x5362, 0x536b, 0x5374, 0x5382, 0x5385, 0x5386, 0x5389,
  0x538b, 0x538c, 0x5395, 0x53a2, 0x53a6, 0x53bf, 0x53c2, 0x53d1, 0x53d8, 0x53e0,
  0x53f7, 0x53f9, 0x5413, 0x5417, 0x542c, 0x542f, 0x5434, 0x5452, 0x5458, 0x545c,
  0x54cd, 0x54d1, 0x5524, 0x5631, 0x56e2, 0x56ed, 0x56f4, 0x56fd, 0x56fe, 0x5706,
  0x5723, 0x573a, 0x574f, 0x5757, 0x575a, 0x575b, 0x575d, 0x575e, 0x57ab, 0x58f0,
  0x58f3, 0x5904, 0x5907, 0x590d, 0x591f, 0x5934, 0x5939, 0x593a, 0x594b, 0x5956,
  0x5965, 0x5986, 0x5987, 0x5988, 0x5a04, 0x5a31, 0x5a74, 0x5b59, 0x5b66, 0x5b6a,
  0x5b81, 0x5b9d, 0x5b9e, 0x5ba0, 0x5ba1, 0x5baa, 0x5bab, 0x5bbd, 0x5bbe, 0x5bf9,
  0x5bfb, 0x5bfc, 0x5bff, 0x5c06, 0x5c14, 0x5c18, 0x5c1d, 0x5c27, 0x5c3d, 0x5c42,
  0x5c4a, 0x5c5e, 0x5c61, 0x5c81, 0x5c97, 0x5c9b, 0x5cad, 0x5ce1, 0x5de9, 0x5e01,
  0x5e05, 0x5e08, 0x5e10, 0x5e18, 0x5e26, 0x5e27, 0x5e2e, 0x5e76, 0x5e7f, 0x5e84,
  0x5e86, 0x5e90, 0x5e93, 0x5e94, 0x5e99, 0x5e9f, 0x5f00, 0x5f02, 0x5f03, 0x5f20,
  0x5f25, 0x5f2f, 0x5f39, 0x5f3a, 0x5f52, 0x5f53, 0x5f55, 0x5f7b, 0x5f84, 0x5fc6,
  0x5fe7, 0x6000, 0x6001, 0x601c, 0x603b, 0x604b, 0x6076, 0x607c, 0x60ca, 0x60e7,
  0x60e8, 0x60e9, 0x6124, 0x613f, 0x61d2, 0x620f, 0x6218, 0x6237, 0x6267, 0x6269,
  0x626b, 0x626c, 0x6270, 0x629b, 0x62a2, 0x62a4, 0x62a5, 0x62c5, 0x62e5, 0x62e6,
  0x62e8, 0x62e9, 0x6302, 0x631a, 0x631f, 0x6320, 0x6321, 0x6323, 0x6324, 0x6325,
  0x635f, 0x6361, 0x6362, 0x6363, 0x636e, 0x6405, 0x6444, 0x6446, 0x6447, 0x644a,
  0x6454, 0x64a4, 0x654c, 0x6570, 0x658b, 0x65a9, 0x65ad, 0x65e0, 0x65e7, 0x65f6,
  0x663e, 0x6652, 0x6653, 0x6655, 0x6682, 0x672f, 0x673a, 0x6740, 0x6742, 0x6743,
  0x6761, 0x6765, 0x6768, 0x6781, 0x6784, 0x67aa, 0x67ab, 0x67dc, 0x6805, 0x6807,
  0x6808, 0x680f, 0x6811, 0x6816, 0x6837, 0x6863, 0x6865, 0x6868, 0x6869, 0x68c0,
  0x6982, 0x6b22, 0x6b27, 0x6b7c, 0x6b8b, 0x6bc1, 0x6bd5, 0x6bd9, 0x6c14, 0x6c22,
  0x6c47, 0x6c49, 0x6c61, 0x6c64, 0x6c79, 0x6c9f, 0x6ca1, 0x6ca3, 0x6ca4, 0x6ca5,
  0x6ca6, 0x6ca7, 0x6caa, 0x6cf5, 0x6cf7, 0x6cfc, 0x6d01, 0x6d45, 0x6d46, 0x6d47,
  0x6d4a, 0x6d4b, 0x6d4e, 0x6d4f, 0x6d51, 0x6d53, 0x6d82, 0x6d9b, 0x6d9d, 0x6da1,
  0x6da3, 0x6da4, 0x6da6, 0x6da7, 0x6da8, 0x6da9, 0x6e0a, 0x6e0d, 0x6e10, 0x6e14,
  0x6e17, 0x6e29, 0x6e7e, 0x6e7f, 0x6e83, 0x6e85, 0x6e89, 0x6ee1, 0x6ee4, 0x6ee5,
  0x6ee8, 0x6ee9, 0x6f47, 0x6f5c, 0x706d, 0x706f, 0x7075, 0x7076, 0x707f, 0x7080,
  0x7089, 0x70b9, 0x70bc, 0x70c1, 0x70c2, 0x70c3, 0x70db, 0x70df, 0x70e6, 0x70e7,
  0x70eb, 0x70ed, 0x7115, 0x7116, 0x7231, 0x7237, 0x7275, 0x727a, 0x72b6, 0x72b9,
  0x72ec, 0x72ed, 0x72ee, 0x72f1, 0x730e, 0x732a, 0x732b, 0x732e, 0x73af, 0x73b0,
  0x743c, 0x7535, 0x753b, 0x7545, 0x7597, 0x759f, 0x75a1, 0x75af, 0x75d2, 0x75eb,
  0x762b, 0x763e, 0x76b1, 0x76cf, 0x76d0, 0x76d1, 0x76d6, 0x76d7, 0x76d8, 0x7740,
  0x7741, 0x77eb, 0x7816, 0x781a, 0x7840, 0x7855, 0x786e, 0x788d, 0x793c, 0x7962,
  0x79bb, 0x79ef, 0x79f0, 0x7a0e, 0x7a33, 0x7a77, 0x7a83, 0x7a91, 0x7a9c, 0x7a9d,
  0x7ade, 0x7b14, 0x7b3c, 0x7b51, 0x7b5b, 0x7b5d, 0x7b79, 0x7b7e, 0x7b80, 0x7c7b,
  0x7c9c, 0x7ca4, 0x7caa, 0x7d27, 0x7f51, 0x7f57, 0x7f5a, 0x7f62, 0x8042, 0x804b,
  0x804c, 0x8054, 0x806a, 0x8083, 0x80a0, 0x80a4, 0x80be, 0x80bf, 0x80c0, 0x80c1,
  0x80c6, 0x80dc, 0x80f6, 0x8109, 0x810f, 0x8110, 0x8111, 0x8113, 0x811a, 0x8131,
  0x8138, 0x814a, 0x817b, 0x817e, 0x8230, 0x8231, 0x8270, 0x8273, 0x827a, 0x8282,
  0x82cd, 0x82cf, 0x8303, 0x8361, 0x8363, 0x8367, 0x836f, 0x83b1, 0x83b2, 0x83b7,
  0x83ba, 0x8427, 0x8428, 0x8471, 0x848b, 0x84dd, 0x8574, 0x8651, 0x865a, 0x866b,
  0x867e, 0x8681, 0x8682, 0x8695, 0x86cf, 0x86ee, 0x8749, 0x8865, 0x886c, 0x889c,
  0x88ad, 0x88c5, 0x88e4, 0x89c1, 0x89c2, 0x89c4, 0x89c5, 0x89c6, 0x89c7, 0x89c8,
  0x89c9, 0x89ca, 0x89cb, 0x89cc, 0x89ce, 0x89cf, 0x89d0, 0x89e6, 0x8d76, 0x8d8b,
  0x8dc3, 0x8df5, 0x8e2a, 0x8f9e, 0x8fa9, 0x8fab, 0x8fb9, 0x8fbe, 0x8fc1, 0x8fc7,
  0x8fc8, 0x8fd0, 0x8fd8, 0x8fd9, 0x8fdb, 0x8fdc, 0x8fdd, 0x8fde, 0x8fdf, 0x8fe9,
  0x8ff9, 0x9002, 0x9009, 0x900a, 0x9012, 0x903b, 0x9057, 0x9065, 0x9093, 0x90ae,
  0x90bb, 0x90c1, 0x90d1, 0x9171, 0x917f, 0x91ca, 0x9274, 0x957f, 0x961f, 0x9633,
  0x9634, 0x9635, 0x9636, 0x9645, 0x9646, 0x9648, 0x9655, 0x9668, 0x9669, 0x968f,
  0x9690, 0x96b6, 0x96be, 0x96cf, 0x96fe, 0x9701, 0x9709, 0x9753, 0x9759, 0x976d,
  0x97e9, 0x97f5, 0x9875, 0x9876, 0x9877, 0x9879, 0x987a, 0x987b, 0x987c, 0x987d,
  0x987e, 0x987f, 0x9881, 0x9882, 0x9884, 0x9885, 0x9886, 0x9887, 0x9888, 0x988a,
  0x9890, 0x9891, 0x9893, 0x9896, 0x9897, 0x9898, 0x989c, 0x989d, 0x98a0, 0x98a4,
  0x98ce, 0x98d2, 0x98d3, 0x98d8, 0x98d9, 0x98de, 0x9f50, 0x9f7f, 0x9f84, 0x9f99,
  0x9f9a, 0x9f9b, 0x9f9f,
];

const SIMPLIFIED_CHAR_SET = (() => {
  const s = new Set(SIMPLIFIED_ONLY_HEX);
  for (const [start, end] of SIMPLIFIED_ONLY_RANGES) {
    for (let cp = start; cp <= end; cp++) s.add(cp);
  }
  return s;
})();

/**
 * Scan any string for Unicode code points belonging strictly to Simplified Chinese.
 */
function scanForSimplifiedChars(text) {
  if (!text || typeof text !== 'string') return [];
  const found = new Set();
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (SIMPLIFIED_CHAR_SET.has(cp)) {
      found.add(ch);
    }
  }
  return Array.from(found);
}

/**
 * Audit an entire image item (extracted text, segments, vocab, grammar) for Simplified chars.
 */
function auditItemForSimplified(item) {
  if (!item) return [];
  const parts = [item.extractedText || ''];
  const tr = item.translation;
  if (tr) {
    if (Array.isArray(tr.aligned_segments)) {
      tr.aligned_segments.forEach((seg) => parts.push(seg.traditional || ''));
    }
    if (Array.isArray(tr.vocabulary_breakdown)) {
      tr.vocabulary_breakdown.forEach((v) => {
        parts.push(v.traditional || '');
        parts.push(v.explanation || '');
      });
    }
    if (Array.isArray(tr.grammar_breakdown)) {
      tr.grammar_breakdown.forEach((g) => {
        parts.push(g.pattern || '');
        parts.push(g.source_sentence_traditional || '');
        parts.push(g.example_traditional || '');
        parts.push(g.explanation || '');
      });
    }
    if (Array.isArray(tr.grammar_notes)) {
      tr.grammar_notes.forEach((n) => parts.push(n || ''));
    }
  }
  return scanForSimplifiedChars(parts.join('\n'));
}

// ============================================================================
// SECTION 2: GENERAL UTILITIES & TEXT HELPERS
// ============================================================================
function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function formatDateTime(ts) {
  if (!ts) return '';
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

function mergeBrokenLines(rawText) {
  if (!rawText) return '';
  const paragraphs = rawText.replace(/\r\n/g, '\n').split(/\n{2,}/);
  return paragraphs
    .map((p) =>
      p
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .reduce((acc, line, idx) => {
          if (idx === 0) return line;
          const prevEnd = acc.slice(-1);
          const curStart = line[0];
          const isCJKPrev = /[\u3000-\u9fff\uff00-\uffef]/.test(prevEnd);
          const isCJKCur = /[\u3000-\u9fff\uff00-\uffef]/.test(curStart);
          // Keep space only when joining Latin/numbers
          return acc + (isCJKPrev && isCJKCur ? '' : ' ') + line;
        }, '')
    )
    .join('\n\n');
}

function getEffectiveText(item) {
  const base = item?.extractedText || '';
  return item?.mergeLines ? mergeBrokenLines(base) : base;
}

function hasUnclearMarkers(text) {
  if (!text) return false;
  return /\[không rõ[^\]]*\]/i.test(text);
}

/**
 * Split long extracted text into safe chunks along paragraph/line boundaries (anti-truncation).
 */
function splitTextIntoChunks(text, maxChars = CHUNK_CHAR_LIMIT, maxLines = CHUNK_LINE_LIMIT) {
  const cleaned = (text || '').trim();
  if (!cleaned) return [];
  const rawLines = cleaned.split('\n');
  if (cleaned.length <= maxChars && rawLines.length <= maxLines) return [cleaned];

  const chunks = [];
  let buf = [];
  let bufLen = 0;

  const flush = () => {
    if (buf.length > 0) {
      chunks.push(buf.join('\n').trim());
      buf = [];
      bufLen = 0;
    }
  };

  for (const line of rawLines) {
    const lineLen = line.length + 1;
    // If a single line itself exceeds maxChars, split by Chinese/Vietnamese sentence punctuation
    if (lineLen > maxChars) {
      flush();
      const sentences = line.match(/[^。！？；.!?;]+[。！？；.!?;]?/g) || [line];
      let sBuf = '';
      for (const s of sentences) {
        if ((sBuf + s).length > maxChars && sBuf) {
          chunks.push(sBuf.trim());
          sBuf = s;
        } else {
          sBuf += s;
        }
      }
      if (sBuf.trim()) chunks.push(sBuf.trim());
      continue;
    }

    if ((bufLen + lineLen > maxChars || buf.length >= maxLines) && buf.length > 0) {
      flush();
    }
    buf.push(line);
    bufLen += lineLen;
  }
  flush();
  return chunks.filter(Boolean);
}

/**
 * Copy text to clipboard with fallback for restricted iframe sandboxes.
 */
async function copyToClipboard(text) {
  try {
    if (navigator?.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function escapeCsvCell(value) {
  const s = String(value ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function downloadFile(content, filename, mimeType = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sanitizeApiKey(rawKey) {
  if (!rawKey || typeof rawKey !== 'string') return '';
  return rawKey
    .trim()
    .replace(/^(?:GEMINI_API_KEY|GOOGLE_API_KEY|OPENAI_API_KEY)\s*=\s*/i, '')
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/\s+/g, '');
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    const merged = { ...DEFAULT_SETTINGS, ...parsed };
    // Auto-migrate deprecated legacy Gemini model IDs to current supported models
    if (merged.geminiModel && DEPRECATED_GEMINI_MODEL_MAP[merged.geminiModel]) {
      merged.geminiModel = DEPRECATED_GEMINI_MODEL_MAP[merged.geminiModel];
    }
    merged.geminiApiKey = sanitizeApiKey(merged.geminiApiKey);
    merged.openaiApiKey = sanitizeApiKey(merged.openaiApiKey);
    merged.geminiModel = (merged.geminiModel || DEFAULT_SETTINGS.geminiModel).trim();
    merged.openaiModel = (merged.openaiModel || DEFAULT_SETTINGS.openaiModel).trim();
    merged.openaiBaseUrl = (merged.openaiBaseUrl || DEFAULT_SETTINGS.openaiBaseUrl).trim();
    return merged;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Check if folderId is a descendant of potentialAncestorId (prevent cyclic folder moves).
 */
function isDescendantFolder(folders, candidateParentId, movingFolderId) {
  if (!candidateParentId || !movingFolderId) return false;
  if (candidateParentId === movingFolderId) return true;
  const map = new Map(folders.map((f) => [f.id, f]));
  let cur = map.get(candidateParentId);
  const visited = new Set([movingFolderId]);
  while (cur) {
    if (visited.has(cur.id)) return true;
    visited.add(cur.id);
    cur = cur.parentId ? map.get(cur.parentId) : null;
  }
  return false;
}

// ============================================================================
// SECTION 3: CANVAS IMAGE PREPROCESSING UTILITIES
// ============================================================================
function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(
        new Error(
          'Trình duyệt không giải mã được định dạng ảnh này (nếu là ảnh HEIC trên Chrome/Windows, vui lòng đổi sang JPG/PNG).'
        )
      );
    img.src = src;
  });
}

function parseDataUrl(dataUrl) {
  const m = /^data:([^;]+);base64,([\s\S]*)$/.exec(dataUrl || '');
  if (!m) return { mimeType: 'image/jpeg', base64: '' };
  const supported = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);
  const rawMime = (m[1] || '').toLowerCase();
  return {
    mimeType: supported.has(rawMime) ? rawMime : 'image/jpeg',
    base64: (m[2] || '').replace(/\s+/g, ''),
  };
}

/**
 * Render an image with rotation, contrast/grayscale enhancement, and optional normalized crop box.
 * Fills a solid white canvas background first so transparent PNG screenshots never turn black on JPEG export.
 */
async function processImageOnCanvas(
  sourceDataUrl,
  { rotation = 0, enhanceContrast = false, enhanceBW = false, crop = null, maxEdge = 2048, quality = 0.88 } = {}
) {
  const img = await loadImageElement(sourceDataUrl);
  const normRot = ((rotation % 360) + 360) % 360;
  const swap = normRot === 90 || normRot === 270;

  // Step 1: draw rotated image onto temp canvas capped at maxEdge
  const rawW = swap ? img.naturalHeight : img.naturalWidth;
  const rawH = swap ? img.naturalWidth : img.naturalHeight;
  const scale = Math.min(1, maxEdge / Math.max(rawW, rawH));
  const rotW = Math.max(1, Math.round(rawW * scale));
  const rotH = Math.max(1, Math.round(rawH * scale));

  const rotCanvas = document.createElement('canvas');
  rotCanvas.width = rotW;
  rotCanvas.height = rotH;
  const rCtx = rotCanvas.getContext('2d');
  // Paint white base so PNG transparency stays bright for OCR
  rCtx.fillStyle = '#ffffff';
  rCtx.fillRect(0, 0, rotW, rotH);
  rCtx.imageSmoothingEnabled = true;
  rCtx.imageSmoothingQuality = 'high';
  rCtx.save();
  rCtx.translate(rotW / 2, rotH / 2);
  rCtx.rotate((normRot * Math.PI) / 180);
  rCtx.drawImage(
    img,
    -(img.naturalWidth * scale) / 2,
    -(img.naturalHeight * scale) / 2,
    img.naturalWidth * scale,
    img.naturalHeight * scale
  );
  rCtx.restore();

  // Step 2: apply optional normalized crop box
  const sx = crop ? Math.max(0, Math.round(crop.x * rotW)) : 0;
  const sy = crop ? Math.max(0, Math.round(crop.y * rotH)) : 0;
  const sw = crop ? Math.max(1, Math.round(crop.w * rotW)) : rotW;
  const sh = crop ? Math.max(1, Math.round(crop.h * rotH)) : rotH;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = Math.min(sw, rotW - sx);
  outCanvas.height = Math.min(sh, rotH - sy);
  const oCtx = outCanvas.getContext('2d');
  oCtx.fillStyle = '#ffffff';
  oCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);

  if (enhanceBW) {
    oCtx.filter = 'grayscale(100%) contrast(175%) brightness(108%)';
  } else if (enhanceContrast) {
    oCtx.filter = 'contrast(138%) brightness(105%)';
  } else {
    oCtx.filter = 'none';
  }

  oCtx.drawImage(rotCanvas, sx, sy, outCanvas.width, outCanvas.height, 0, 0, outCanvas.width, outCanvas.height);

  // Use JPEG for crisp small footprint, keeping high quality for strokes
  return outCanvas.toDataURL('image/jpeg', quality);
}

async function createThumbnail(dataUrl, maxEdge = 240) {
  try {
    return await processImageOnCanvas(dataUrl, { maxEdge, quality: 0.72 });
  } catch {
    return dataUrl;
  }
}

// ============================================================================
// SECTION 4: INDEXEDDB STORAGE (v2: SESSIONS & NESTED FOLDERS)
// ============================================================================
function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB không khả dụng trên trình duyệt này.'));
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('sessions')) {
        db.createObjectStore('sessions', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('folders')) {
        db.createObjectStore('folders', { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function dbGetAll(storeName) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

async function dbPut(storeName, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function dbDelete(storeName, key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

async function dbClearStore(storeName) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

// ============================================================================
// SECTION 5: PROMPTS & STRICT JSON SCHEMAS (100% TRADITIONAL CHINESE)
// ============================================================================
const SYSTEM_PROMPT_OCR = `Bạn là chuyên gia Vision OCR cấp cao về Tiếng Trung Phồn Thể (繁體中文 — chuẩn Đài Loan/Hồng Kông).

QUY TẮC NGÔN NGỮ TUYỆT ĐỐI:
1. CHỈ XUẤT Tiếng Trung Phồn Thể (繁體中文). TUYỆT ĐỐI KHÔNG dùng ký tự Giản thể ở bất kỳ đâu, KHÔNG tự chuyển đổi chữ phồn thể sang giản thể, KHÔNG thêm chú thích giản thể trong ngoặc đơn.
2. Giữ nguyên dấu câu chuẩn Phồn thể (。，、：「」『』（）), giữ nguyên con số, giá tiền, ngày tháng, ký hiệu, mã sản phẩm, địa chỉ, số điện thoại, URL/email, thuật ngữ tiếng Anh đi kèm.
3. Nhận diện đúng thứ tự đọc tự nhiên của CẢ văn bản NGANG (trái sang phải, trên xuống dưới) LẪN văn bản DỌC (phải sang trái, trên xuống dưới).
4. ĐỌC ĐẦY ĐỦ KHÔNG BỎ SÓT: tiêu đề, phụ đề, nội dung chính, danh sách, bảng biểu (giữ cấu trúc dòng/cột bằng dấu | hoặc xuống dòng rõ ràng), ghi chú nhỏ (footnote/fine print), nhãn mác, dấu mộc/con dấu nếu đọc được.
5. Nếu vùng chữ bị mờ/nhòe/che khuất/không chắc chắn, TUYỆT ĐỐI không tự bịa và không bỏ qua lặng lẽ — hãy đánh dấu rõ bằng [không rõ: mô tả ngắn hoặc nét đoán] bằng Tiếng Việt.
6. Trả về đúng cấu trúc JSON theo schema. Không kèm lời dẫn ngoài JSON.`;

const SYSTEM_PROMPT_TRANSLATE = `Bạn là dịch giả cao cấp kiêm giảng viên ngôn ngữ học chuyên sâu về Tiếng Trung Phồn Thể (繁體中文) sang Tiếng Việt.

QUY TẮC NGÔN NGỮ BẮT BUỘC:
1. TUYỆT ĐỐI KHÔNG CÓ CHỮ GIẢN THỂ ở bất kỳ trường nào (văn bản gốc, từ vựng, ngữ pháp, ví dụ, ghi chú). Chỉ dùng 繁體中文 chuẩn Đài Loan/Hồng Kông.
2. DỊCH ĐẦY ĐỦ 100%, tự nhiên, đúng văn phong gốc (hành chính, hợp đồng, sách giáo khoa, kỹ thuật, báo chí, tiếp thị, đời sống...). TUYỆT ĐỐI KHÔNG tóm tắt, KHÔNG lược bỏ chú thích nhỏ, số liệu, mã hiệu, ngày giờ, đơn vị tính, tiêu đề bảng hay điều khoản phụ.
3. PINYIN (Hanyu Pinyin): có đầy đủ dấu thanh điệu (ā á ǎ à), ngắt khoảng trắng hợp lý theo từ/cụm từ tự nhiên, BẮT BUỘC chọn đúng âm đọc chữ đa âm (多音字) theo ngữ cảnh thực tế của câu. Giữ nguyên dấu câu, số, tên riêng và từ tiếng Anh.
4. aligned_segments: chia thành từng câu/dòng bám sát văn bản gốc, giữ đúng section_type (Tiêu đề / Phụ đề / Nội dung chính / Danh sách / Bảng / Ghi chú nhỏ / Số liệu / Dấu mộc...).
5. vocabulary_breakdown: phân tích ĐẦY ĐỦ các từ, cụm từ, danh từ riêng, lượng từ, từ chuyên ngành, thành ngữ (成語) xuất hiện trong đoạn văn gốc — KHÔNG chỉ nhặt vài từ chính. Ghi đủ: traditional, pinyin, han_viet, part_of_speech (Danh từ, Động từ, Tính từ, Phó từ, Lượng từ, Liên từ, Giới từ, Trợ từ, Thành ngữ, Danh từ riêng, Thuật ngữ chuyên ngành, Cụm cố định...), context_meaning, explanation (cấu tạo từ, sắc thái nghĩa, cách dùng thực tế).
6. grammar_breakdown: phân tích CHI TIẾT các cấu trúc ngữ pháp, mẫu câu quan trọng xuất hiện trong đoạn văn (ví dụ câu chữ 把/被, câu liên từ tăng tiến/chuyển ngoặt, bổ ngữ kết quả/xu hướng/mức độ, cấu trúc 是……的, cụm định ngữ với 的, trạng ngữ với 地, câu điều kiện, ngữ pháp văn viết...). Với MỖI mục gồm: pattern (mẫu câu bằng 繁體中文), category (nhóm ngữ pháp Tiếng Việt), structure (công thức kết hợp), source_sentence_traditional, source_sentence_vietnamese, source_sentence_pinyin, explanation (giải thích sâu cách dùng & lưu ý dễ nhầm), example_traditional (ví dụ mở rộng bằng 繁體中文), example_vietnamese, example_pinyin.
7. completeness_summary: tóm tắt các thành phần đã bao phủ (ví dụ: Tiêu đề, Nội dung chính, Bảng, Chân trang, Con số/Ngày tháng). unclear_items: liệt kê các mục [không rõ] còn tồn tại (mảng rỗng nếu không có).
8. Trả về đúng JSON theo schema. Toàn bộ giải thích bằng Tiếng Việt.`;

const OCR_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    orientation: {
      type: 'STRING',
      description: 'horizontal | vertical | mixed',
    },
    blocks: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          section_type: { type: 'STRING' },
          position_label: { type: 'STRING' },
          traditional_text: { type: 'STRING' },
          confidence: { type: 'STRING' },
        },
        required: ['section_type', 'traditional_text'],
      },
    },
    full_traditional_text: { type: 'STRING' },
    unclear_items: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    notes: { type: 'STRING' },
  },
  required: ['full_traditional_text', 'blocks', 'unclear_items'],
};

const OCR_COMPACT_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    orientation: { type: 'STRING' },
    full_traditional_text: { type: 'STRING' },
    unclear_items: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
  },
  required: ['full_traditional_text', 'unclear_items'],
};

const TRANSLATE_RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    aligned_segments: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          section_type: { type: 'STRING' },
          traditional: { type: 'STRING' },
          vietnamese: { type: 'STRING' },
          pinyin: { type: 'STRING' },
        },
        required: ['traditional', 'vietnamese', 'pinyin'],
      },
    },
    full_vietnamese: { type: 'STRING' },
    full_pinyin: { type: 'STRING' },
    vocabulary_breakdown: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          traditional: { type: 'STRING' },
          pinyin: { type: 'STRING' },
          han_viet: { type: 'STRING' },
          part_of_speech: { type: 'STRING' },
          context_meaning: { type: 'STRING' },
          explanation: { type: 'STRING' },
        },
        required: ['traditional', 'pinyin', 'part_of_speech', 'context_meaning'],
      },
    },
    grammar_breakdown: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          pattern: { type: 'STRING' },
          category: { type: 'STRING' },
          structure: { type: 'STRING' },
          source_sentence_traditional: { type: 'STRING' },
          source_sentence_vietnamese: { type: 'STRING' },
          source_sentence_pinyin: { type: 'STRING' },
          explanation: { type: 'STRING' },
          example_traditional: { type: 'STRING' },
          example_vietnamese: { type: 'STRING' },
          example_pinyin: { type: 'STRING' },
        },
        required: ['pattern', 'category', 'explanation'],
      },
    },
    grammar_notes: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    completeness_summary: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
    unclear_items: {
      type: 'ARRAY',
      items: { type: 'STRING' },
    },
  },
  required: [
    'aligned_segments',
    'full_vietnamese',
    'full_pinyin',
    'vocabulary_breakdown',
    'grammar_breakdown',
  ],
};

// ============================================================================
// SECTION 6: AI SERVICE (GEMINI + OPENAI-COMPATIBLE, RETRY & ANTI-TRUNCATION)
// ============================================================================
function safeParseJson(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Phản hồi từ AI rỗng.');
  }
  let cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    // Attempt extracting balanced outer JSON object
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      let candidate = cleaned.slice(firstBrace, lastBrace + 1);
      candidate = candidate.replace(/,\s*([}\]])/g, '$1');
      try {
        return JSON.parse(candidate);
      } catch (innerErr) {
        const err = new Error('Không thể phân tích JSON trả về từ AI (có thể bị cắt cụt).');
        err.code = 'JSON_PARSE';
        err.cause = innerErr;
        throw err;
      }
    }
    const err = new Error('AI không trả về đúng định dạng JSON.');
    err.code = 'JSON_PARSE';
    throw err;
  }
}

function createFriendlyApiError(status, messageText) {
  const detail = (messageText || '').trim();
  const shortDetail = detail ? ` (Chi tiết từ API: ${detail.slice(0, 220)})` : '';
  const lower = detail.toLowerCase();

  if (status === 401 || lower.includes('unauthenticated')) {
    return new Error(
      `API Key chưa được xác thực (${status}). Nếu bạn vừa tạo khóa mới trên Google AI Studio, hãy đợi khoảng 1 phút rồi thử lại hoặc kiểm tra không dán thừa dấu cách/ngoặc kép.${shortDetail}`
    );
  }
  if (
    status === 403 ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('restricted')
  ) {
    return new Error(
      `API Key không hợp lệ hoặc bị chặn quyền truy cập (${status}). Trên Google AI Studio, hãy đảm bảo khóa đã được giới hạn đúng cho Generative Language API (không bị chặn domain/referrer) hoặc tạo Auth Key mới.${shortDetail}`
    );
  }
  if (lower.includes('api key')) {
    return new Error(`Lỗi API Key. Hãy mở "Cài đặt AI / API" và bấm "Kiểm tra kết nối".${shortDetail}`);
  }
  if (
    status === 429 ||
    lower.includes('quota') ||
    lower.includes('rate limit') ||
    lower.includes('resource_exhausted')
  ) {
    const err = new Error(
      `Đã chạm giới hạn tốc độ / quota (429). Hệ thống sẽ tự thử lại; bạn có thể giảm số luồng xử lý xuống 1 ảnh/lượt.${shortDetail}`
    );
    err.retryable = true;
    return err;
  }
  if (status === 404 || lower.includes('not found') || lower.includes('deprecated')) {
    const err = new Error(
      `Model AI đã chọn không tồn tại hoặc đã ngừng hỗ trợ (${status}). Hãy mở "Cài đặt AI / API" và bấm "Kiểm tra kết nối" để chọn model khả dụng.${shortDetail}`
    );
    err.code = 'MODEL_NOT_FOUND';
    return err;
  }
  if (status === 400) {
    const err = new Error(`Yêu cầu gửi lên Gemini API chưa hợp lệ (400).${shortDetail}`);
    err.code = 'BAD_REQUEST';
    return err;
  }
  if (status >= 500) {
    const err = new Error(`Máy chủ AI đang bận (${status}). Đang thử lại...${shortDetail}`);
    err.retryable = true;
    return err;
  }
  return new Error(detail ? `Lỗi gọi API (${status}): ${detail}` : `Lỗi gọi API (${status}).`);
}

/**
 * Verify a Gemini API Key and fetch the list of multimodal/text models enabled for that key.
 */
async function fetchGeminiModels(rawApiKey) {
  const apiKey = sanitizeApiKey(rawApiKey);
  if (!apiKey) {
    throw new Error('Vui lòng dán Gemini API Key trước khi kiểm tra.');
  }
  let resp;
  try {
    resp = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
      method: 'GET',
      headers: {
        'x-goog-api-key': apiKey,
      },
    });
  } catch {
    throw new Error('Không kết nối được tới Gemini API. Hãy kiểm tra Internet, VPN hoặc tiện ích chặn quảng cáo.');
  }
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw createFriendlyApiError(resp.status, data?.error?.message || resp.statusText);
  }
  const rawModels = Array.isArray(data?.models) ? data.models : [];
  const excludedRe = /(embed|imagen|veo|lyria|tts|aqa|robotics|live|audio|whisper|computer-use|image-generation|banana)/i;
  const presetOrder = new Map(GEMINI_MODEL_PRESETS.map((p, idx) => [p.id, idx]));

  const usable = rawModels
    .filter((m) => Array.isArray(m?.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
    .map((m) => String(m.name || '').replace(/^models\//, ''))
    .filter((name) => name && !excludedRe.test(name));

  // Deduplicate and rank recommended OCR models first
  return Array.from(new Set(usable)).sort((a, b) => {
    const pa = presetOrder.has(a) ? presetOrder.get(a) : 999;
    const pb = presetOrder.has(b) ? presetOrder.get(b) : 999;
    if (pa !== pb) return pa - pb;
    return a.localeCompare(b);
  });
}

function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(Object.assign(new Error('Đã hủy tác vụ.'), { code: 'ABORTED' }));
    const timer = setTimeout(resolve, ms);
    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          reject(Object.assign(new Error('Đã hủy tác vụ.'), { code: 'ABORTED' }));
        },
        { once: true }
      );
    }
  });
}

async function withRetry(fn, { retries = 3, baseDelay = 1200, signal } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (signal?.aborted) throw Object.assign(new Error('Đã hủy tác vụ.'), { code: 'ABORTED' });
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (err?.name === 'AbortError' || err?.code === 'ABORTED' || err?.code === 'MAX_TOKENS') {
        throw err;
      }
      const isRetryable = err?.retryable || /failed to fetch|network|timeout/i.test(err?.message || '');
      if (!isRetryable || attempt === retries) {
        throw err;
      }
      const jitter = Math.round(Math.random() * 400);
      await sleep(baseDelay * Math.pow(2, attempt) + jitter, signal);
    }
  }
  throw lastErr;
}

async function callAiJson({
  settings,
  systemPrompt,
  userPrompt,
  imageDataUrl = null,
  responseSchema = null,
  signal,
  _useSchema = true,
  _triedModels = null,
}) {
  if (settings.provider === 'openai') {
    const apiKey = sanitizeApiKey(settings.openaiApiKey);
    if (!apiKey) {
      throw new Error('Chưa nhập API Key OpenAI-compatible. Hãy mở nút "Cài đặt AI / API" ở góc trên phải.');
    }
    const baseUrl = (settings.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
    const model = (settings.openaiModel || 'gpt-4o-mini').trim();
    const userContent = [{ type: 'text', text: userPrompt }];
    if (imageDataUrl) {
      userContent.push({ type: 'image_url', image_url: { url: imageDataUrl, detail: 'high' } });
    }
    let resp;
    try {
      resp = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          max_tokens: 4096,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userContent },
          ],
        }),
        signal,
      });
    } catch (fetchErr) {
      if (fetchErr?.name === 'AbortError') throw fetchErr;
      throw new Error('Không thể kết nối tới OpenAI-compatible API. Kiểm tra Base URL, mạng hoặc CORS.');
    }
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw createFriendlyApiError(resp.status, data?.error?.message || resp.statusText);
    }
    const choice = data?.choices?.[0];
    if (choice?.finish_reason === 'length') {
      const err = new Error('Kết quả quá dài, bị cắt cụt (MAX_TOKENS).');
      err.code = 'MAX_TOKENS';
      throw err;
    }
    const raw = choice?.message?.content || '';
    return safeParseJson(raw);
  }

  // Default: Google Gemini Multimodal API
  const apiKey = sanitizeApiKey(settings.geminiApiKey);
  if (!apiKey) {
    throw new Error('Chưa nhập Gemini API Key. Hãy mở nút "Cài đặt AI / API" ở góc trên phải để dán khóa.');
  }
  const rawModel = (settings.geminiModel || DEFAULT_SETTINGS.geminiModel).trim().replace(/^models\//, '');
  const model = DEPRECATED_GEMINI_MODEL_MAP[rawModel] || rawModel;
  const tried = _triedModels ? new Set(_triedModels) : new Set();
  tried.add(model);

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const parts = [];
  if (imageDataUrl) {
    const { mimeType, base64 } = parseDataUrl(imageDataUrl);
    if (!base64) {
      throw new Error('Dữ liệu ảnh bị rỗng hoặc lỗi định dạng. Hãy thử tải lại ảnh JPG/PNG.');
    }
    // Place image part before instruction text for optimal OCR grounding
    parts.push({
      inlineData: {
        mimeType,
        data: base64,
      },
    });
  }
  parts.push({ text: userPrompt });

  const generationConfig = {
    // Allocate ample headroom because thinking tokens share maxOutputTokens on modern Gemini models
    maxOutputTokens: imageDataUrl ? 16384 : 32768,
    responseMimeType: 'application/json',
  };
  // Only send legacy temperature on Gemini 2.x models (deprecated on 3.5+/3.6/3.8/4/Helium)
  if (/^gemini-2\./i.test(model)) {
    generationConfig.temperature = 0.1;
  }
  if (_useSchema && responseSchema) {
    generationConfig.responseSchema = responseSchema;
  }

  let resp;
  try {
    resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts }],
        generationConfig,
      }),
      signal,
    });
  } catch (fetchErr) {
    if (fetchErr?.name === 'AbortError') throw fetchErr;
    throw new Error(
      'Không kết nối được tới Gemini API. Kiểm tra kết nối Internet, VPN hoặc tiện ích chặn quảng cáo/CORS.'
    );
  }

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const apiMsg = data?.error?.message || resp.statusText || '';
    const lowerMsg = apiMsg.toLowerCase();

    // Auto-retry once without strict responseSchema if the selected model rejects schema constraints
    if (resp.status === 400 && _useSchema && responseSchema && /(schema|response_schema|responseschema|json|invalid argument)/i.test(lowerMsg)) {
      return callAiJson({
        settings: { ...settings, geminiModel: model },
        systemPrompt,
        userPrompt,
        imageDataUrl,
        responseSchema: null,
        signal,
        _useSchema: false,
        _triedModels: tried,
      });
    }

    // Auto-fallback if model is retired / not found for this project
    if (resp.status === 404 || lowerMsg.includes('deprecated') || lowerMsg.includes('no longer available')) {
      const fallbacks = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3-flash-preview', 'gemini-2.5-flash-lite'];
      const nextModel = fallbacks.find((fm) => !tried.has(fm));
      if (nextModel) {
        return callAiJson({
          settings: { ...settings, geminiModel: nextModel },
          systemPrompt,
          userPrompt,
          imageDataUrl,
          responseSchema,
          signal,
          _useSchema,
          _triedModels: tried,
        });
      }
    }

    throw createFriendlyApiError(resp.status, apiMsg);
  }

  const candidate = data?.candidates?.[0];
  if (!candidate) {
    const blockReason = data?.promptFeedback?.blockReason;
    throw new Error(blockReason ? `Nội dung bị bộ lọc an toàn chặn (${blockReason}).` : 'AI không trả về kết quả.');
  }
  if (candidate.finishReason === 'MAX_TOKENS') {
    const err = new Error('Kết quả quá dài, bị cắt cụt (MAX_TOKENS).');
    err.code = 'MAX_TOKENS';
    throw err;
  }
  if (['SAFETY', 'RECITATION', 'BLOCKLIST', 'PROHIBITED_CONTENT'].includes(candidate.finishReason)) {
    throw new Error(`Nội dung ảnh bị Gemini tạm chặn (${candidate.finishReason}). Hãy cắt gọn vùng chữ cần dịch rồi thử lại.`);
  }

  // IMPORTANT: Exclude internal reasoning/thinking parts (part.thought === true) so JSON.parse succeeds
  const raw = (candidate?.content?.parts || [])
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('')
    .trim();

  if (!raw) {
    throw new Error('Phản hồi từ Gemini bị rỗng (chưa tạo văn bản OCR). Hãy thử quét lại ảnh hoặc đổi model.');
  }
  return safeParseJson(raw);
}

async function callOcrApi({ settings, imageDataUrl, forceStrictTraditional = false, contextHint = '', signal }) {
  const strictNote = forceStrictTraditional
    ? '\nCẢNH BÁO ĐẶC BIỆT: Lần chạy trước có ký tự Giản thể lọt vào! Lần này BẮT BUỘC đối chiếu từng nét chữ và CHỈ xuất ký tự Phồn thể (繁體中文 chuẩn Đài Loan/Hồng Kông), tuyệt đối 0 ký tự Giản thể.'
    : '';
  const userPrompt = `Hãy trích xuất TOÀN BỘ chữ Tiếng Trung Phồn Thể (繁體中文), con số, ngày tháng, ký hiệu, bảng biểu, ghi chú nhỏ và dấu mộc có trong ảnh này theo đúng thứ tự đọc tự nhiên (ngang trái->phải hoặc dọc phải->trái).${contextHint ? `\nNgữ cảnh tài liệu: ${contextHint}` : ''}${strictNote}\n\nTrả về JSON gồm: orientation, blocks, full_traditional_text, unclear_items, notes.`;

  try {
    return await withRetry(
      () =>
        callAiJson({
          settings,
          systemPrompt: SYSTEM_PROMPT_OCR,
          userPrompt,
          imageDataUrl,
          responseSchema: OCR_RESPONSE_SCHEMA,
          signal,
        }),
      { retries: 3, signal }
    );
  } catch (err) {
    // Fallback for extremely dense book pages hitting MAX_TOKENS: skip duplicating every line into blocks[]
    if (err?.code === 'MAX_TOKENS') {
      const compactPrompt = `Hãy trích xuất ĐẦY ĐỦ 100% chữ Tiếng Trung Phồn Thể (繁體中文), số liệu, bảng biểu và ghi chú nhỏ trong ảnh này vào trường "full_traditional_text" (giữ đúng xuống dòng tự nhiên).${strictNote}\nChỉ trả về JSON gọn gồm: {"orientation": "horizontal|vertical|mixed", "full_traditional_text": "...", "unclear_items": []}.`;
      const compactRes = await withRetry(
        () =>
          callAiJson({
            settings,
            systemPrompt: SYSTEM_PROMPT_OCR,
            userPrompt: compactPrompt,
            imageDataUrl,
            responseSchema: OCR_COMPACT_RESPONSE_SCHEMA,
            signal,
          }),
        { retries: 2, signal }
      );
      return { ...compactRes, blocks: [] };
    }
    throw err;
  }
}

function mergeTranslationResults(results) {
  const valid = (results || []).filter(Boolean);
  if (valid.length === 0) {
    return {
      aligned_segments: [],
      full_vietnamese: '',
      full_pinyin: '',
      vocabulary_breakdown: [],
      grammar_breakdown: [],
      grammar_notes: [],
      completeness_summary: [],
      unclear_items: [],
    };
  }
  if (valid.length === 1) {
    const r = valid[0];
    return {
      aligned_segments: Array.isArray(r.aligned_segments) ? r.aligned_segments : [],
      full_vietnamese: r.full_vietnamese || '',
      full_pinyin: r.full_pinyin || '',
      vocabulary_breakdown: Array.isArray(r.vocabulary_breakdown) ? r.vocabulary_breakdown : [],
      grammar_breakdown: Array.isArray(r.grammar_breakdown) ? r.grammar_breakdown : [],
      grammar_notes: Array.isArray(r.grammar_notes) ? r.grammar_notes : [],
      completeness_summary: Array.isArray(r.completeness_summary) ? r.completeness_summary : [],
      unclear_items: Array.isArray(r.unclear_items) ? r.unclear_items : [],
    };
  }

  const aligned_segments = [];
  const fullViParts = [];
  const fullPyParts = [];
  const vocabMap = new Map();
  const grammarMap = new Map();
  const notesSet = new Set();
  const completenessSet = new Set();
  const unclearSet = new Set();

  for (const r of valid) {
    if (Array.isArray(r.aligned_segments)) aligned_segments.push(...r.aligned_segments);
    if (r.full_vietnamese) fullViParts.push(r.full_vietnamese.trim());
    if (r.full_pinyin) fullPyParts.push(r.full_pinyin.trim());
    if (Array.isArray(r.vocabulary_breakdown)) {
      for (const v of r.vocabulary_breakdown) {
        const key = `${(v.traditional || '').trim()}|${(v.pinyin || '').trim()}|${(v.part_of_speech || '').trim()}`;
        if (!vocabMap.has(key)) vocabMap.set(key, v);
      }
    }
    if (Array.isArray(r.grammar_breakdown)) {
      for (const g of r.grammar_breakdown) {
        const key = `${(g.pattern || '').trim()}|${(g.source_sentence_traditional || '').trim()}`;
        if (!grammarMap.has(key)) grammarMap.set(key, g);
      }
    }
    if (Array.isArray(r.grammar_notes)) {
      r.grammar_notes.forEach((n) => n && notesSet.add(n));
    }
    if (Array.isArray(r.completeness_summary)) {
      r.completeness_summary.forEach((c) => c && completenessSet.add(c));
    }
    if (Array.isArray(r.unclear_items)) {
      r.unclear_items.forEach((u) => u && unclearSet.add(u));
    }
  }

  return {
    aligned_segments,
    full_vietnamese: fullViParts.join('\n\n'),
    full_pinyin: fullPyParts.join('\n\n'),
    vocabulary_breakdown: Array.from(vocabMap.values()),
    grammar_breakdown: Array.from(grammarMap.values()),
    grammar_notes: Array.from(notesSet),
    completeness_summary: Array.from(completenessSet),
    unclear_items: Array.from(unclearSet),
  };
}

async function translateChunkRecursive({
  settings,
  chunkText,
  contextHint = '',
  forceStrictTraditional = false,
  signal,
  depth = 0,
}) {
  const strictNote = forceStrictTraditional
    ? '\nCẢNH BÁO ĐẶC BIỆT: Lần trước có ký tự Giản thể lọt vào! Lần này BẮT BUỘC giữ 100% chữ Phồn thể (繁體中文 chuẩn Đài Loan/Hồng Kông), tuyệt đối 0 ký tự Giản thể.'
    : '';
  const userPrompt = `Hãy dịch ĐẦY ĐỦ 100%, phiên âm Pinyin chuẩn đa âm theo ngữ cảnh, phân tích ĐẦY ĐỦ từ/cụm từ và phân tích NGỮ PHÁP CHI TIẾT cho đoạn văn bản Tiếng Trung Phồn Thể sau.${contextHint ? `\nNgữ cảnh: ${contextHint}` : ''}${strictNote}\n\nVĂN BẢN GỐC (繁體中文):\n"""\n${chunkText}\n"""\n\nTrả về đúng JSON theo schema (không bỏ sót bất kỳ câu, số liệu hay ghi chú nhỏ nào).`;

  try {
    return await withRetry(
      () =>
        callAiJson({
          settings,
          systemPrompt: SYSTEM_PROMPT_TRANSLATE,
          userPrompt,
          imageDataUrl: null,
          responseSchema: TRANSLATE_RESPONSE_SCHEMA,
          signal,
        }),
      { retries: 3, signal }
    );
  } catch (err) {
    // Anti-truncation: recursively halve chunk if output hits MAX_TOKENS or truncated JSON
    if ((err?.code === 'MAX_TOKENS' || err?.code === 'JSON_PARSE') && depth < 3 && chunkText.length > 80) {
      const lines = chunkText.split('\n');
      let leftText = '';
      let rightText = '';
      if (lines.length >= 2) {
        const mid = Math.ceil(lines.length / 2);
        leftText = lines.slice(0, mid).join('\n').trim();
        rightText = lines.slice(mid).join('\n').trim();
      } else {
        const mid = Math.floor(chunkText.length / 2);
        let splitIdx = mid;
        let bestDist = Infinity;
        const punctRe = /[。！？；.!?;]/g;
        let m;
        while ((m = punctRe.exec(chunkText)) !== null) {
          const dist = Math.abs(m.index + 1 - mid);
          if (dist < bestDist && m.index + 1 > 10 && m.index + 1 < chunkText.length - 10) {
            bestDist = dist;
            splitIdx = m.index + 1;
          }
        }
        leftText = chunkText.slice(0, splitIdx).trim();
        rightText = chunkText.slice(splitIdx).trim();
      }
      if (leftText && rightText) {
        const leftRes = await translateChunkRecursive({
          settings,
          chunkText: leftText,
          contextHint: `${contextHint} [nửa đầu]`,
          forceStrictTraditional,
          signal,
          depth: depth + 1,
        });
        const rightRes = await translateChunkRecursive({
          settings,
          chunkText: rightText,
          contextHint: `${contextHint} [nửa sau]`,
          forceStrictTraditional,
          signal,
          depth: depth + 1,
        });
        return mergeTranslationResults([leftRes, rightRes]);
      }
    }
    throw err;
  }
}

async function translateLongTextWithChunks({
  settings,
  text,
  contextHint = '',
  forceStrictTraditional = false,
  onChunkProgress,
  signal,
}) {
  const chunks = splitTextIntoChunks(text);
  if (chunks.length === 0) {
    throw new Error('Không có văn bản Phồn thể để dịch.');
  }
  const results = [];
  for (let i = 0; i < chunks.length; i++) {
    if (signal?.aborted) throw Object.assign(new Error('Đã hủy tác vụ.'), { code: 'ABORTED' });
    if (onChunkProgress) onChunkProgress(i + 1, chunks.length);
    const res = await translateChunkRecursive({
      settings,
      chunkText: chunks[i],
      contextHint: chunks.length > 1 ? `${contextHint} (Đoạn ${i + 1}/${chunks.length})` : contextHint,
      forceStrictTraditional,
      signal,
    });
    results.push(res);
  }
  return mergeTranslationResults(results);
}

// ============================================================================
// SECTION 7: EXPORT BUILDERS (.TXT, .MD, .CSV VOCAB & GRAMMAR)
// ============================================================================
function buildPlainTraditionalText(items, includeHeaders = true) {
  return items
    .map((item, idx) => {
      const text = getEffectiveText(item).trim();
      if (!text) return '';
      return includeHeaders ? `--- Ảnh ${idx + 1} (${item.name}) ---\n${text}` : text;
    })
    .filter(Boolean)
    .join('\n\n');
}

function buildMarkdownReport(batchName, items) {
  const lines = [];
  lines.push(`# ${batchName || 'Báo cáo dịch Tiếng Trung Phồn Thể'}`);
  lines.push(`> Ngày xuất: ${formatDateTime(Date.now())} — Tổng số: ${items.length} ảnh`);
  lines.push('');

  items.forEach((item, idx) => {
    const tr = item.translation;
    lines.push(`## Ảnh ${idx + 1}: ${item.name}`);
    lines.push('');
    lines.push('### 1. Văn bản gốc (繁體中文)');
    lines.push(getEffectiveText(item) || '*(Chưa có văn bản)*');
    lines.push('');

    if (tr) {
      lines.push('### 2. Bản dịch Tiếng Việt (Tiếng Việt ở trên / Pinyin ở dưới)');
      lines.push('#### Bản dịch liền mạch');
      lines.push(tr.full_vietnamese || '');
      lines.push('');
      if (Array.isArray(tr.aligned_segments) && tr.aligned_segments.length > 0) {
        lines.push('#### Đối chiếu từng câu / dòng');
        tr.aligned_segments.forEach((seg, sIdx) => {
          const label = seg.section_type ? ` (${seg.section_type})` : '';
          lines.push(`**Câu ${sIdx + 1}${label}:**`);
          lines.push(`- **繁體中文:** ${seg.traditional || ''}`);
          lines.push(`- **Tiếng Việt:** ${seg.vietnamese || ''}`);
          lines.push(`- **Pinyin:** ${seg.pinyin || ''}`);
          lines.push('');
        });
      }

      lines.push('### 3. Phiên âm Pinyin đầy đủ');
      lines.push(tr.full_pinyin || '');
      lines.push('');

      if (Array.isArray(tr.vocabulary_breakdown) && tr.vocabulary_breakdown.length > 0) {
        lines.push('### 4. Bảng phân tích từ & cụm từ');
        lines.push('| Từ / Cụm từ | Pinyin | Hán-Việt | Từ loại | Nghĩa trong ngữ cảnh | Phân tích chi tiết |');
        lines.push('| --- | --- | --- | --- | --- | --- |');
        tr.vocabulary_breakdown.forEach((v) => {
          const esc = (x) => String(x || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
          lines.push(
            `| ${esc(v.traditional)} | ${esc(v.pinyin)} | ${esc(v.han_viet)} | ${esc(v.part_of_speech)} | ${esc(v.context_meaning)} | ${esc(v.explanation)} |`
          );
        });
        lines.push('');
      }

      if (Array.isArray(tr.grammar_breakdown) && tr.grammar_breakdown.length > 0) {
        lines.push('### 5. Phân tích ngữ pháp chi tiết');
        tr.grammar_breakdown.forEach((g, gIdx) => {
          lines.push(`#### ${gIdx + 1}. ${g.pattern} — *${g.category || 'Ngữ pháp'}*`);
          if (g.structure) lines.push(`- **Cấu trúc:** ${g.structure}`);
          if (g.source_sentence_traditional) {
            lines.push(`- **Câu gốc (繁體):** ${g.source_sentence_traditional}`);
            if (g.source_sentence_vietnamese) lines.push(`- **Nghĩa Tiếng Việt:** ${g.source_sentence_vietnamese}`);
            if (g.source_sentence_pinyin) lines.push(`- **Pinyin:** ${g.source_sentence_pinyin}`);
          }
          lines.push(`- **Giải thích:** ${g.explanation || ''}`);
          if (g.example_traditional) {
            lines.push(`- **Ví dụ mở rộng (繁體):** ${g.example_traditional}`);
            if (g.example_vietnamese) lines.push(`- **Nghĩa ví dụ:** ${g.example_vietnamese}`);
            if (g.example_pinyin) lines.push(`- **Pinyin ví dụ:** ${g.example_pinyin}`);
          }
          lines.push('');
        });
      }

      if (Array.isArray(tr.grammar_notes) && tr.grammar_notes.length > 0) {
        lines.push('### 6. Lưu ý ngữ cảnh & thuật ngữ');
        tr.grammar_notes.forEach((n) => lines.push(`- ${n}`));
        lines.push('');
      }
      if (Array.isArray(tr.completeness_summary) && tr.completeness_summary.length > 0) {
        lines.push(`**Kiểm tra độ phủ:** ${tr.completeness_summary.join(', ')}`);
      }
      if (Array.isArray(tr.unclear_items) && tr.unclear_items.length > 0) {
        lines.push(`**Cần kiểm tra chữ mờ:** ${tr.unclear_items.join('; ')}`);
      }
      lines.push('');
    }
    lines.push('---');
    lines.push('');
  });
  return lines.join('\n');
}

function buildVocabCsv(items) {
  const header = ['Ảnh', 'Từ / Cụm từ (繁體中文)', 'Pinyin', 'Hán-Việt', 'Từ loại', 'Nghĩa trong ngữ cảnh', 'Phân tích chi tiết'];
  const rows = [header.map(escapeCsvCell).join(',')];
  items.forEach((item, idx) => {
    const vocabs = item?.translation?.vocabulary_breakdown || [];
    vocabs.forEach((v) => {
      rows.push(
        [
          `Ảnh ${idx + 1}`,
          v.traditional || '',
          v.pinyin || '',
          v.han_viet || '',
          v.part_of_speech || '',
          v.context_meaning || '',
          v.explanation || '',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    });
  });
  // Prepend UTF-8 BOM so Microsoft Excel displays Vietnamese + Traditional Chinese correctly
  return '\uFEFF' + rows.join('\r\n');
}

function buildGrammarCsv(items) {
  const header = [
    'Ảnh',
    'Mẫu ngữ pháp (繁體中文)',
    'Phân loại',
    'Cấu trúc',
    'Câu gốc (繁體)',
    'Tiếng Việt (câu gốc)',
    'Pinyin (câu gốc)',
    'Giải thích',
    'Ví dụ (繁體)',
    'Tiếng Việt (ví dụ)',
    'Pinyin (ví dụ)',
  ];
  const rows = [header.map(escapeCsvCell).join(',')];
  items.forEach((item, idx) => {
    const gs = item?.translation?.grammar_breakdown || [];
    gs.forEach((g) => {
      rows.push(
        [
          `Ảnh ${idx + 1}`,
          g.pattern || '',
          g.category || '',
          g.structure || '',
          g.source_sentence_traditional || '',
          g.source_sentence_vietnamese || '',
          g.source_sentence_pinyin || '',
          g.explanation || '',
          g.example_traditional || '',
          g.example_vietnamese || '',
          g.example_pinyin || '',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    });
  });
  return '\uFEFF' + rows.join('\r\n');
}

// ============================================================================
// SECTION 8: SHARED UI COMPONENTS
// ============================================================================
function StatusPill({ status, progressNote, isDark }) {
  const config = {
    pending: {
      label: 'Chờ xử lý',
      icon: Clock,
      cls: isDark ? 'bg-slate-800 text-slate-300 border-slate-700' : 'bg-slate-100 text-slate-600 border-slate-200',
    },
    extracting: {
      label: 'Đang trích xuất',
      icon: Loader2,
      spin: true,
      cls: isDark ? 'bg-sky-900/50 text-sky-300 border-sky-700/60' : 'bg-sky-50 text-sky-700 border-sky-200',
    },
    extracted: {
      label: 'Sẵn sàng copy',
      icon: FileText,
      cls: isDark ? 'bg-amber-900/40 text-amber-300 border-amber-700/50' : 'bg-amber-50 text-amber-700 border-amber-200',
    },
    translating: {
      label: progressNote || 'Đang dịch...',
      icon: Loader2,
      spin: true,
      cls: isDark ? 'bg-indigo-900/50 text-indigo-300 border-indigo-700/60' : 'bg-indigo-50 text-indigo-700 border-indigo-200',
    },
    done: {
      label: 'Hoàn tất',
      icon: CheckCircle2,
      cls: isDark ? 'bg-emerald-900/40 text-emerald-300 border-emerald-700/50' : 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
    needs_review: {
      label: 'Cần kiểm tra chữ mờ',
      icon: AlertTriangle,
      cls: isDark ? 'bg-orange-900/40 text-orange-300 border-orange-700/50' : 'bg-orange-50 text-orange-700 border-orange-200',
    },
    error: {
      label: 'Lỗi',
      icon: AlertTriangle,
      cls: isDark ? 'bg-rose-900/40 text-rose-300 border-rose-700/50' : 'bg-rose-50 text-rose-700 border-rose-200',
    },
  }[status] || {
    label: 'Chờ xử lý',
    icon: Clock,
    cls: isDark ? 'bg-slate-800 text-slate-300 border-slate-700' : 'bg-slate-100 text-slate-600 border-slate-200',
  };

  const Icon = config.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${config.cls}`}>
      <Icon className={`h-3.5 w-3.5 ${config.spin ? 'animate-spin' : ''}`} />
      <span>{config.label}</span>
    </span>
  );
}

function SimplifiedWarningBanner({ chars, onRetryStrict, isDark, compact = false }) {
  if (!chars || chars.length === 0) return null;
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
        isDark
          ? 'border-rose-700/70 bg-rose-950/50 text-rose-200'
          : 'border-rose-300 bg-rose-50 text-rose-800'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
        <div className="text-xs sm:text-sm">
          <div className="font-semibold">
            Phát hiện {chars.length} ký tự nghi là Giản thể lọt vào kết quả!
          </div>
          {!compact && (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {chars.slice(0, 20).map((ch) => (
                <span
                  key={ch}
                  className={`rounded border px-1.5 py-0.5 font-mono text-xs ${
                    isDark ? 'border-rose-700 bg-rose-900/60' : 'border-rose-200 bg-white'
                  }`}
                >
                  {ch} (U+{ch.codePointAt(0).toString(16).toUpperCase()})
                </span>
              ))}
              {chars.length > 20 && <span className="text-xs opacity-75">+{chars.length - 20} ký tự khác</span>}
            </div>
          )}
        </div>
      </div>
      {onRetryStrict && (
        <button
          type="button"
          onClick={onRetryStrict}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Chạy lại bắt buộc Phồn thể
        </button>
      )}
    </div>
  );
}

/**
 * Interactive Traditional Chinese text block with optional <ruby> Pinyin overlay
 * and click-to-highlight sync with the vocabulary breakdown table.
 */
function InteractiveTraditionalText({ text, vocabList, showRuby, activeVocabKey, onSelectVocab, fontSize, fontClass, isDark }) {
  const tokens = useMemo(() => {
    if (!text) return [];
    const sorted = (vocabList || [])
      .map((v, i) => ({ ...v, _key: `${v.traditional}|${v.pinyin}|${i}`, _len: (v.traditional || '').length }))
      .filter((v) => v._len > 0)
      .sort((a, b) => b._len - a._len);

    if (sorted.length === 0) {
      return [{ type: 'plain', value: text }];
    }

    const out = [];
    let i = 0;
    while (i < text.length) {
      let matched = null;
      for (const v of sorted) {
        if (text.startsWith(v.traditional, i)) {
          matched = v;
          break;
        }
      }
      if (matched) {
        out.push({ type: 'vocab', value: matched.traditional, vocab: matched });
        i += matched._len;
      } else {
        const ch = text[i];
        if (out.length > 0 && out[out.length - 1].type === 'plain') {
          out[out.length - 1].value += ch;
        } else {
          out.push({ type: 'plain', value: ch });
        }
        i += 1;
      }
    }
    return out;
  }, [text, vocabList]);

  if (!text) {
    return <p className="text-sm italic opacity-60">Chưa có văn bản gốc.</p>;
  }

  return (
    <div
      lang="zh-Hant"
      className={`${fontClass} whitespace-pre-wrap break-words leading-loose tracking-wide`}
      style={{ fontSize: `${fontSize}px`, lineHeight: showRuby ? 2.4 : 1.9 }}
    >
      {tokens.map((tok, idx) => {
        if (tok.type === 'plain') {
          return <span key={idx}>{tok.value}</span>;
        }
        const isActive = activeVocabKey && activeVocabKey === tok.vocab._key;
        const baseCls = isActive
          ? isDark
            ? 'bg-amber-500/35 text-amber-100 ring-1 ring-amber-400'
            : 'bg-amber-200 text-amber-950 ring-1 ring-amber-500'
          : isDark
            ? 'hover:bg-sky-800/45 border-b border-dotted border-sky-500/60'
            : 'hover:bg-sky-100 border-b border-dotted border-sky-400';

        return (
          <button
            key={idx}
            type="button"
            lang="zh-Hant"
            title={`${tok.vocab.pinyin} — ${tok.vocab.context_meaning}`}
            onClick={() => onSelectVocab(tok.vocab._key)}
            className={`inline cursor-pointer rounded px-0.5 text-left transition ${baseCls}`}
          >
            {showRuby ? (
              <ruby lang="zh-Hant" className="align-baseline">
                {tok.value}
                <rt
                  lang="vi"
                  className={`font-vi select-none px-0.5 font-normal ${isDark ? 'text-sky-300' : 'text-sky-700'}`}
                  style={{ fontSize: `${Math.max(10, Math.round(fontSize * 0.48))}px` }}
                >
                  {tok.vocab.pinyin}
                </rt>
              </ruby>
            ) : (
              tok.value
            )}
          </button>
        );
      })}
    </div>
  );
}

function ConfirmModal({ state, onClose, isDark }) {
  if (!state) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div
        className={`w-full max-w-md rounded-2xl border p-6 shadow-2xl ${
          isDark ? 'border-slate-700 bg-slate-900 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        <div className="flex items-start gap-3">
          <div className={`rounded-xl p-2 ${isDark ? 'bg-amber-900/40 text-amber-300' : 'bg-amber-100 text-amber-700'}`}>
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h3 className="text-base font-bold">{state.title}</h3>
            <p className={`mt-1.5 text-sm ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>{state.message}</p>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className={`rounded-xl border px-4 py-2 text-sm font-medium transition ${
              isDark ? 'border-slate-700 text-slate-300 hover:bg-slate-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => {
              state.onConfirm?.();
              onClose();
            }}
            className={`rounded-xl px-4 py-2 text-sm font-semibold text-white transition ${
              state.danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            {state.confirmLabel || 'Xác nhận'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ToastStack({ toasts, onDismiss }) {
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex max-w-sm flex-col gap-2">
      {toasts.map((t) => {
        const cls =
          t.type === 'error'
            ? 'border-rose-500/60 bg-rose-600 text-white'
            : t.type === 'warning'
              ? 'border-amber-500/60 bg-amber-500 text-white'
              : 'border-emerald-500/50 bg-slate-900 text-white';
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-sm font-medium shadow-xl ${cls}`}
          >
            <span>{t.message}</span>
            <button type="button" onClick={() => onDismiss(t.id)} className="opacity-80 hover:opacity-100">
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

// ============================================================================
// SECTION 9: CANVAS IMAGE EDITOR MODAL (ZOOM, PAN, ROTATE, ENHANCE, CROP)
// ============================================================================
function ImageEditorModal({ item, canAddMore, onClose, onApplyReplace, onAddCroppedAsNew, isDark }) {
  const [rotation, setRotation] = useState(item?.rotation || 0);
  const [enhanceContrast, setEnhanceContrast] = useState(item?.enhanceContrast || false);
  const [enhanceBW, setEnhanceBW] = useState(item?.enhanceBW || false);
  const [zoom, setZoom] = useState(1);
  const [crop, setCrop] = useState(item?.crop || null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [startPt, setStartPt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(item?.originalDataUrl || item?.processedDataUrl || '');
  const stageRef = useRef(null);

  useEffect(() => {
    let active = true;
    if (!item) return;
    setRotation(item.rotation || 0);
    setEnhanceContrast(item.enhanceContrast || false);
    setEnhanceBW(item.enhanceBW || false);
    setCrop(item.crop || null);
    setZoom(1);
    return () => {
      active = false;
    };
  }, [item]);

  useEffect(() => {
    let active = true;
    if (!item) return;
    (async () => {
      try {
        const rendered = await processImageOnCanvas(item.originalDataUrl || item.processedDataUrl, {
          rotation,
          enhanceContrast,
          enhanceBW,
          crop: null,
          maxEdge: 1400,
          quality: 0.88,
        });
        if (active) setPreviewUrl(rendered);
      } catch {
        if (active) setPreviewUrl(item.originalDataUrl || item.processedDataUrl);
      }
    })();
    return () => {
      active = false;
    };
  }, [item, rotation, enhanceContrast, enhanceBW]);

  const getRelCoords = (e) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 };
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (clientY - rect.top) / rect.height)),
    };
  };

  const handlePointerDown = (e) => {
    e.preventDefault();
    const pt = getRelCoords(e);
    setStartPt(pt);
    setCrop({ x: pt.x, y: pt.y, w: 0, h: 0 });
    setIsDrawing(true);
  };

  const handlePointerMove = (e) => {
    if (!isDrawing || !startPt) return;
    const pt = getRelCoords(e);
    setCrop({
      x: Math.min(startPt.x, pt.x),
      y: Math.min(startPt.y, pt.y),
      w: Math.abs(pt.x - startPt.x),
      h: Math.abs(pt.y - startPt.y),
    });
  };

  const handlePointerUp = () => {
    if (!isDrawing) return;
    setIsDrawing(false);
    setCrop((prev) => (prev && prev.w > 0.02 && prev.h > 0.02 ? prev : null));
  };

  const handleConfirm = async (asNew) => {
    setBusy(true);
    try {
      const processed = await processImageOnCanvas(item.originalDataUrl || item.processedDataUrl, {
        rotation,
        enhanceContrast,
        enhanceBW,
        crop,
        maxEdge: 2560,
        quality: 0.92,
      });
      const thumb = await createThumbnail(processed);
      if (asNew) {
        onAddCroppedAsNew({ processedDataUrl: processed, thumbnailUrl: thumb });
      } else {
        onApplyReplace({
          processedDataUrl: processed,
          thumbnailUrl: thumb,
          rotation,
          enhanceContrast,
          enhanceBW,
          crop,
        });
      }
      onClose();
    } finally {
      setBusy(false);
    }
  };

  if (!item) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-xs sm:p-6">
      <div
        className={`flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${
          isDark ? 'border-slate-700 bg-slate-900 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        <div className={`flex items-center justify-between border-b px-5 py-3.5 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold">
              <Crop className="h-4.5 w-4.5 text-indigo-500" />
              Tiền xử lý & Khoanh vùng ảnh: <span className="font-normal opacity-80">{item.name}</span>
            </h3>
            <p className="text-xs opacity-70">Kéo chuột lên ảnh để khoanh riêng đoạn/bảng cần trích xuất. Để trống nếu muốn dùng toàn bộ ảnh.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 opacity-70 hover:opacity-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Toolbar */}
        <div
          className={`flex flex-wrap items-center gap-2 border-b px-5 py-2.5 text-xs ${
            isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'
          }`}
        >
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 270) % 360)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-medium ${
              isDark ? 'border-slate-700 bg-slate-800 hover:bg-slate-700' : 'border-slate-200 bg-white hover:bg-slate-100'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Xoay trái 90°
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-medium ${
              isDark ? 'border-slate-700 bg-slate-800 hover:bg-slate-700' : 'border-slate-200 bg-white hover:bg-slate-100'
            }`}
          >
            <RotateCw className="h-3.5 w-3.5" /> Xoay phải 90°
          </button>

          <div className={`mx-1 h-5 w-px ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`} />

          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.25).toFixed(2)))}
            className={`rounded-lg border p-1.5 ${
              isDark ? 'border-slate-700 bg-slate-800 hover:bg-slate-700' : 'border-slate-200 bg-white hover:bg-slate-100'
            }`}
            title="Thu nhỏ"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[44px] text-center font-mono">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.25).toFixed(2)))}
            className={`rounded-lg border p-1.5 ${
              isDark ? 'border-slate-700 bg-slate-800 hover:bg-slate-700' : 'border-slate-200 bg-white hover:bg-slate-100'
            }`}
            title="Phóng to"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>

          <div className={`mx-1 h-5 w-px ${isDark ? 'bg-slate-700' : 'bg-slate-300'}`} />

          <button
            type="button"
            onClick={() => {
              setEnhanceContrast((v) => !v);
              setEnhanceBW(false);
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-medium transition ${
              enhanceContrast
                ? 'border-indigo-500 bg-indigo-600 text-white'
                : isDark
                  ? 'border-slate-700 bg-slate-800 hover:bg-slate-700'
                  : 'border-slate-200 bg-white hover:bg-slate-100'
            }`}
          >
            <Contrast className="h-3.5 w-3.5" /> Tăng tương phản
          </button>
          <button
            type="button"
            onClick={() => {
              setEnhanceBW((v) => !v);
              setEnhanceContrast(false);
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-medium transition ${
              enhanceBW
                ? 'border-indigo-500 bg-indigo-600 text-white'
                : isDark
                  ? 'border-slate-700 bg-slate-800 hover:bg-slate-700'
                  : 'border-slate-200 bg-white hover:bg-slate-100'
            }`}
          >
            Trắng đen sắc nét
          </button>

          {crop && (
            <button
              type="button"
              onClick={() => setCrop(null)}
              className="ml-auto inline-flex items-center gap-1 rounded-lg border border-rose-400/60 bg-rose-500/10 px-2.5 py-1.5 font-medium text-rose-500 hover:bg-rose-500/20"
            >
              <X className="h-3.5 w-3.5" /> Bỏ vùng cắt (Dùng toàn ảnh)
            </button>
          )}
        </div>

        {/* Interactive Canvas Area */}
        <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-950/90 p-6">
          <div
            ref={stageRef}
            onMouseDown={handlePointerDown}
            onMouseMove={handlePointerMove}
            onMouseUp={handlePointerUp}
            onMouseLeave={handlePointerUp}
            onTouchStart={handlePointerDown}
            onTouchMove={handlePointerMove}
            onTouchEnd={handlePointerUp}
            style={{ width: `${Math.round(zoom * 100)}%`, maxWidth: `${Math.round(zoom * 780)}px` }}
            className="relative cursor-crosshair select-none overflow-hidden rounded-lg shadow-2xl"
          >
            <img src={previewUrl} alt={item.name} draggable={false} className="block h-auto w-full" />
            {crop && (
              <div
                style={{
                  left: `${crop.x * 100}%`,
                  top: `${crop.y * 100}%`,
                  width: `${crop.w * 100}%`,
                  height: `${crop.h * 100}%`,
                  boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.5)',
                }}
                className="pointer-events-none absolute border-2 border-amber-400 bg-amber-300/10"
              >
                <span className="absolute -top-6 left-0 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                  Vùng trích xuất
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className={`flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3.5 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
          <button
            type="button"
            onClick={onClose}
            className={`rounded-xl border px-4 py-2 text-sm font-medium ${
              isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'
            }`}
          >
            Đóng
          </button>
          <div className="flex flex-wrap items-center gap-2">
            {crop && (
              <button
                type="button"
                disabled={busy || !canAddMore}
                onClick={() => handleConfirm(true)}
                title={!canAddMore ? `Đã đạt giới hạn tối đa ${MAX_IMAGES_PER_BATCH} ảnh/đợt` : 'Giữ nguyên ảnh gốc và thêm vùng cắt thành ảnh mới'}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/60 bg-emerald-600/10 px-4 py-2 text-sm font-semibold text-emerald-600 transition hover:bg-emerald-600/20 disabled:cursor-not-allowed disabled:opacity-50 dark:text-emerald-300"
              >
                <Plus className="h-4 w-4" />
                Thêm vùng cắt thành ảnh mới
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => handleConfirm(false)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
              {crop ? 'Áp dụng vùng cắt thay thế' : 'Lưu chỉnh sửa ảnh'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SECTION 10: AI SETTINGS MODAL (.ENV TEMPLATE + FLEXIBLE PROVIDER)
// ============================================================================
function SettingsModal({ open, settings, onSave, onClose, onCopy, isDark }) {
  const [draft, setDraft] = useState(settings);
  const [showKey, setShowKey] = useState(false);
  const [showEnv, setShowEnv] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null); // { ok: boolean, message: string }
  const [discoveredModels, setDiscoveredModels] = useState([]);

  useEffect(() => {
    if (open) {
      setDraft(settings);
      setTestResult(null);
    }
  }, [open, settings]);

  if (!open) return null;

  const handleTestGeminiConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const models = await fetchGeminiModels(draft.geminiApiKey);
      setDiscoveredModels(models);
      const currentClean = (draft.geminiModel || '').trim().replace(/^models\//, '');
      const hasCurrent = models.includes(currentClean);
      if (!hasCurrent && models.length > 0) {
        setDraft((d) => ({ ...d, geminiModel: models[0] }));
      }
      setTestResult({
        ok: true,
        message: hasCurrent
          ? `Kết nối thành công! Model "${currentClean}" đã sẵn sàng quét ảnh OCR (${models.length} model khả dụng).`
          : `Kết nối thành công! Đã tự chọn model khả dụng "${models[0] || currentClean}" (${models.length} model khả dụng).`,
      });
    } catch (err) {
      setTestResult({
        ok: false,
        message: err?.message || 'Không thể xác thực Gemini API Key.',
      });
    } finally {
      setTesting(false);
    }
  };

  const modelChoices =
    discoveredModels.length > 0
      ? discoveredModels
      : GEMINI_MODEL_PRESETS.map((p) => p.id);

  const inputCls = `w-full rounded-xl border px-3.5 py-2 text-sm outline-none transition focus:ring-2 focus:ring-indigo-500/40 ${
    isDark
      ? 'border-slate-700 bg-slate-950 text-slate-100 placeholder-slate-500'
      : 'border-slate-300 bg-white text-slate-900 placeholder-slate-400'
  }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
      <div
        className={`flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${
          isDark ? 'border-slate-700 bg-slate-900 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        <div className={`flex items-center justify-between border-b px-5 py-4 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-indigo-500" />
            <h3 className="text-base font-bold">Cài đặt AI / API</h3>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 opacity-70 hover:opacity-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <div
            className={`rounded-xl border p-3 text-xs leading-relaxed ${
              isDark ? 'border-amber-800/60 bg-amber-950/30 text-amber-200' : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <strong>Bảo mật:</strong> API Key được lưu cục bộ trong <code>localStorage</code> trên trình duyệt của bạn, không gắn cứng vào mã nguồn. Nếu triển khai công khai cho nhiều người dùng, hãy chuyển lệnh gọi API qua backend proxy và đặt khóa trong biến môi trường <code>.env</code>.
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide opacity-75">Nhà cung cấp AI Vision</label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'gemini', title: 'Google Gemini API', sub: 'Khuyên dùng (OCR Phồn thể mạnh)' },
                { id: 'openai', title: 'OpenAI-compatible', sub: 'GPT-4o / proxy tương thích' },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setDraft((d) => ({ ...d, provider: p.id }))}
                  className={`rounded-xl border p-3 text-left transition ${
                    draft.provider === p.id
                      ? 'border-indigo-500 bg-indigo-600/10 ring-1 ring-indigo-500'
                      : isDark
                        ? 'border-slate-700 hover:bg-slate-800'
                        : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-sm font-bold">{p.title}</div>
                  <div className="mt-0.5 text-[11px] opacity-70">{p.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {draft.provider === 'gemini' ? (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Gemini API Key</label>
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={draft.geminiApiKey}
                    onChange={(e) => {
                      setDraft((d) => ({ ...d, geminiApiKey: e.target.value }));
                      setTestResult(null);
                    }}
                    placeholder="AIzaSy..."
                    className={`${inputCls} pr-10 font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((s) => !s)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 opacity-60 hover:opacity-100"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <p className="mt-1 text-[11px] opacity-70">
                  Lấy mã khóa tại Google AI Studio (<code>aistudio.google.com</code>). Nếu vừa tạo khóa mới (Auth Key), chờ khoảng 1 phút để khóa kích hoạt.
                </p>
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="block text-xs font-semibold">Tên model Gemini</label>
                  <button
                    type="button"
                    disabled={testing}
                    onClick={handleTestGeminiConnection}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {testing ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                    Kiểm tra kết nối & Lấy model
                  </button>
                </div>
                <input
                  type="text"
                  list="gemini-model-presets"
                  value={draft.geminiModel}
                  onChange={(e) => setDraft((d) => ({ ...d, geminiModel: e.target.value }))}
                  className={`${inputCls} font-mono`}
                />
                <datalist id="gemini-model-presets">
                  {modelChoices.map((mid) => (
                    <option key={mid} value={mid} />
                  ))}
                </datalist>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {GEMINI_MODEL_PRESETS.slice(0, 4).map((p) => {
                    const active = draft.geminiModel === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setDraft((d) => ({ ...d, geminiModel: p.id }))}
                        className={`rounded-lg border px-2 py-1 font-mono text-[10px] font-semibold transition ${
                          active
                            ? 'border-indigo-500 bg-indigo-600 text-white'
                            : isDark
                              ? 'border-slate-700 bg-slate-950 hover:bg-slate-800'
                              : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                        }`}
                      >
                        {p.id}
                      </button>
                    );
                  })}
                </div>
                {testResult && (
                  <div
                    className={`mt-2.5 flex items-start gap-2 rounded-xl border p-2.5 text-xs ${
                      testResult.ok
                        ? isDark
                          ? 'border-emerald-700/60 bg-emerald-950/40 text-emerald-300'
                          : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : isDark
                          ? 'border-rose-700/60 bg-rose-950/40 text-rose-300'
                          : 'border-rose-200 bg-rose-50 text-rose-800'
                    }`}
                  >
                    {testResult.ok ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                    )}
                    <span className="leading-relaxed">{testResult.message}</span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Base URL</label>
                <input
                  type="text"
                  value={draft.openaiBaseUrl}
                  onChange={(e) => setDraft((d) => ({ ...d, openaiBaseUrl: e.target.value }))}
                  placeholder="https://api.openai.com/v1"
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">API Key</label>
                <div className="relative">
                  <input
                    type={showKey ? 'text' : 'password'}
                    value={draft.openaiApiKey}
                    onChange={(e) => setDraft((d) => ({ ...d, openaiApiKey: e.target.value }))}
                    placeholder="sk-..."
                    className={`${inputCls} pr-10 font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((s) => !s)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 opacity-60 hover:opacity-100"
                  >
                    {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Tên model Vision</label>
                <input
                  type="text"
                  value={draft.openaiModel}
                  onChange={(e) => setDraft((d) => ({ ...d, openaiModel: e.target.value }))}
                  placeholder="gpt-4o-mini"
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Số ảnh xử lý song song (1–3)</label>
              <select
                value={draft.concurrency}
                onChange={(e) => setDraft((d) => ({ ...d, concurrency: Number(e.target.value) }))}
                className={inputCls}
              >
                <option value={1}>1 ảnh / lượt (An toàn nhất, tránh 429)</option>
                <option value={2}>2 ảnh / lượt (Cân bằng — Mặc định)</option>
                <option value={3}>3 ảnh / lượt (Nhanh nhất)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Font chữ Phồn thể</label>
              <select
                value={draft.tcFontFamily}
                onChange={(e) => setDraft((d) => ({ ...d, tcFontFamily: e.target.value }))}
                className={inputCls}
              >
                <option value="sans">Noto Sans TC (Hiện đại, rõ nét)</option>
                <option value="serif">Noto Serif TC (Sách in, cổ điển)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={draft.autoRunTranslate}
                onChange={(e) => setDraft((d) => ({ ...d, autoRunTranslate: e.target.checked }))}
                className="h-4 w-4 rounded accent-indigo-600"
              />
              <span>Tự động chạy liền mạch Bước 2 → Bước 3 (hiện luôn Phồn thể + Dịch + Pinyin + Phân tích)</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input
                type="checkbox"
                checked={draft.saveHistory}
                onChange={(e) => setDraft((d) => ({ ...d, saveHistory: e.target.checked }))}
                className="h-4 w-4 rounded accent-indigo-600"
              />
              <span>Lưu lịch sử tra cứu theo từng Đợt / Thư mục trong trình duyệt</span>
            </label>
          </div>

          {/* .env.example helper */}
          <div className={`rounded-xl border ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
            <button
              type="button"
              onClick={() => setShowEnv((v) => !v)}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-semibold"
            >
              <span>Xem / Tải tệp mẫu <code>.env.example</code></span>
              <ChevronRight className={`h-4 w-4 transition ${showEnv ? 'rotate-90' : ''}`} />
            </button>
            {showEnv && (
              <div className={`border-t p-3 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
                <pre className={`overflow-x-auto rounded-lg p-3 font-mono text-[11px] ${isDark ? 'bg-slate-950 text-slate-300' : 'bg-slate-100 text-slate-800'}`}>
                  {ENV_EXAMPLE_CONTENT}
                </pre>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => onCopy(ENV_EXAMPLE_CONTENT, 'Đã sao chép mẫu .env.example')}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadFile(ENV_EXAMPLE_CONTENT, '.env.example')}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <Download className="h-3.5 w-3.5" /> Tải .env.example
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className={`flex justify-end gap-2 border-t px-5 py-3.5 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
          <button
            type="button"
            onClick={onClose}
            className={`rounded-xl border px-4 py-2 text-sm font-medium ${
              isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'
            }`}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={() => {
              onSave({
                ...draft,
                geminiApiKey: sanitizeApiKey(draft.geminiApiKey),
                openaiApiKey: sanitizeApiKey(draft.openaiApiKey),
                geminiModel: (draft.geminiModel || DEFAULT_SETTINGS.geminiModel).trim().replace(/^models\//, ''),
                openaiModel: (draft.openaiModel || DEFAULT_SETTINGS.openaiModel).trim(),
                openaiBaseUrl: (draft.openaiBaseUrl || DEFAULT_SETTINGS.openaiBaseUrl).trim(),
              });
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <Save className="h-4 w-4" /> Lưu cài đặt
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SECTION 11: HISTORY MODAL (NESTED PARENT/CHILD FOLDERS, PINNING, DRAG-DROP)
// ============================================================================
function HistoryModal({
  open,
  sessions,
  folders,
  activeSessionId,
  onClose,
  onLoadSession,
  onDeleteSession,
  onRenameSession,
  onTogglePinSession,
  onMoveSessionToFolder,
  onReorderSession,
  onCreateFolder,
  onRenameFolder,
  onChangeFolderColor,
  onTogglePinFolder,
  onMoveFolder,
  onReorderFolder,
  onDeleteFolder,
  onClearAllHistory,
  onExportSessionMd,
  isDark,
}) {
  const [selectedView, setSelectedView] = useState('all'); // 'all' | 'pinned' | 'unassigned' | folderId
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFolders, setExpandedFolders] = useState({});
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderParentId, setNewFolderParentId] = useState(null);
  const [newFolderColor, setNewFolderColor] = useState('amber');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState(null);
  const [editingFolderName, setEditingFolderName] = useState('');
  const [editingSessionId, setEditingSessionId] = useState(null);
  const [editingSessionName, setEditingSessionName] = useState('');
  const [dragInfo, setDragInfo] = useState(null); // { type: 'session' | 'folder', id }
  const [dropTarget, setDropTarget] = useState(null);

  if (!open) return null;

  const sortByPinAndOrder = (arr) =>
    [...arr].sort((a, b) => {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      const orderDiff = (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
      if (orderDiff !== 0) return orderDiff;
      return (b.updatedAt || b.createdAt || 0) - (a.updatedAt || a.createdAt || 0);
    });

  const getChildFolders = (parentId) =>
    sortByPinAndOrder(folders.filter((f) => (f.parentId || null) === (parentId || null)));

  const countSessionsInFolderTree = (folderId) => {
    const direct = sessions.filter((s) => s.folderId === folderId).length;
    const childSum = folders
      .filter((f) => f.parentId === folderId)
      .reduce((acc, cf) => acc + countSessionsInFolderTree(cf.id), 0);
    return direct + childSum;
  };

  const getBreadcrumb = (folderId) => {
    const parts = [];
    let cur = folders.find((f) => f.id === folderId);
    const seen = new Set();
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      parts.unshift(cur.name);
      cur = cur.parentId ? folders.find((f) => f.id === cur.parentId) : null;
    }
    return parts.join(' / ');
  };

  const filteredSessions = (() => {
    let list = sessions;
    if (selectedView === 'pinned') {
      list = list.filter((s) => s.pinned);
    } else if (selectedView === 'unassigned') {
      list = list.filter((s) => !s.folderId || !folders.some((f) => f.id === s.folderId));
    } else if (selectedView !== 'all') {
      list = list.filter((s) => s.folderId === selectedView);
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((s) => {
        if ((s.name || '').toLowerCase().includes(q)) return true;
        return (s.items || []).some(
          (it) =>
            (it.name || '').toLowerCase().includes(q) ||
            (it.extractedText || '').toLowerCase().includes(q) ||
            (it.translation?.full_vietnamese || '').toLowerCase().includes(q)
        );
      });
    }
    return sortByPinAndOrder(list);
  })();

  const subFoldersOfSelected =
    selectedView !== 'all' && selectedView !== 'pinned' && selectedView !== 'unassigned'
      ? getChildFolders(selectedView)
      : selectedView === 'all'
        ? getChildFolders(null)
        : [];

  const handleOpenCreate = (parentId = null) => {
    setNewFolderParentId(parentId);
    setNewFolderName('');
    setShowCreateForm(true);
  };

  const handleSubmitCreate = (e) => {
    e.preventDefault();
    const name = newFolderName.trim();
    if (!name) return;
    onCreateFolder({ name, parentId: newFolderParentId, color: newFolderColor });
    if (newFolderParentId) {
      setExpandedFolders((prev) => ({ ...prev, [newFolderParentId]: true }));
    }
    setNewFolderName('');
    setShowCreateForm(false);
  };

  const handleDropOnFolder = (targetFolderId) => {
    setDropTarget(null);
    if (!dragInfo) return;
    if (dragInfo.type === 'session') {
      onMoveSessionToFolder(dragInfo.id, targetFolderId);
    } else if (dragInfo.type === 'folder') {
      if (dragInfo.id !== targetFolderId && !isDescendantFolder(folders, targetFolderId, dragInfo.id)) {
        onMoveFolder(dragInfo.id, targetFolderId);
      }
    }
    setDragInfo(null);
  };

  const renderFolderNode = (folder, depth = 0) => {
    const children = getChildFolders(folder.id);
    const isExpanded = expandedFolders[folder.id] ?? true;
    const isSelected = selectedView === folder.id;
    const totalCount = countSessionsInFolderTree(folder.id);
    const colorMeta = FOLDER_COLORS[folder.color] || FOLDER_COLORS.amber;
    const isDragOver = dropTarget === folder.id;

    return (
      <div key={folder.id}>
        <div
          draggable
          onDragStart={(e) => {
            e.stopPropagation();
            setDragInfo({ type: 'folder', id: folder.id });
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setDropTarget(folder.id);
          }}
          onDragLeave={() => setDropTarget(null)}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            handleDropOnFolder(folder.id);
          }}
          style={{ paddingLeft: `${8 + depth * 16}px` }}
          className={`group flex items-center gap-1 rounded-lg py-1.5 pr-2 text-xs transition ${
            isDragOver
              ? 'bg-indigo-500/25 ring-2 ring-indigo-500'
              : isSelected
                ? isDark
                  ? 'bg-indigo-900/50 text-indigo-200 font-semibold'
                  : 'bg-indigo-50 text-indigo-800 font-semibold'
                : isDark
                  ? 'hover:bg-slate-800 text-slate-200'
                  : 'hover:bg-slate-100 text-slate-700'
          }`}
        >
          <button
            type="button"
            onClick={() => setExpandedFolders((prev) => ({ ...prev, [folder.id]: !isExpanded }))}
            className="p-0.5 opacity-60 hover:opacity-100"
          >
            {children.length > 0 ? (
              <ChevronRight className={`h-3.5 w-3.5 transition ${isExpanded ? 'rotate-90' : ''}`} />
            ) : (
              <span className="inline-block w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setSelectedView(folder.id)}
            className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
          >
            <span className={`h-2 w-2 shrink-0 rounded-full ${colorMeta.dot}`} />
            {isExpanded && children.length > 0 ? (
              <FolderOpen className="h-3.5 w-3.5 shrink-0 opacity-80" />
            ) : (
              <Folder className="h-3.5 w-3.5 shrink-0 opacity-80" />
            )}
            <span className="truncate">{folder.name}</span>
            {folder.pinned && <Pin className="h-3 w-3 shrink-0 text-amber-500" />}
            <span className="ml-auto shrink-0 rounded-full bg-black/10 px-1.5 py-0.2 text-[10px] dark:bg-white/10">
              {totalCount}
            </span>
          </button>

          <div className="hidden shrink-0 items-center gap-0.5 group-hover:flex">
            <button
              type="button"
              title="Tạo thư mục con"
              onClick={() => handleOpenCreate(folder.id)}
              className="rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
            >
              <FolderPlus className="h-3 w-3" />
            </button>
            <button
              type="button"
              title={folder.pinned ? 'Bỏ ghim thư mục' : 'Ghim thư mục lên đầu'}
              onClick={() => onTogglePinFolder(folder.id)}
              className="rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
            >
              {folder.pinned ? <PinOff className="h-3 w-3 text-amber-500" /> : <Pin className="h-3 w-3" />}
            </button>
            <button
              type="button"
              title="Di chuyển lên"
              onClick={() => onReorderFolder(folder.id, -1)}
              className="rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
            >
              <ChevronUp className="h-3 w-3" />
            </button>
            <button
              type="button"
              title="Di chuyển xuống"
              onClick={() => onReorderFolder(folder.id, 1)}
              className="rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
            >
              <ChevronDown className="h-3 w-3" />
            </button>
          </div>
        </div>

        {isExpanded && children.map((child) => renderFolderNode(child, depth + 1))}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-6">
      <div
        className={`flex h-[88vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border shadow-2xl ${
          isDark ? 'border-slate-700 bg-slate-900 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
        }`}
      >
        {/* Header */}
        <div className={`flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold">
              <History className="h-5 w-5 text-indigo-500" />
              Lịch sử theo Thư mục & Đợt dịch
            </h3>
            <p className="text-xs opacity-70">
              Tạo thư mục mẹ / thư mục con theo từng cuốn sách & chủ đề, kéo thả đợt dịch vào nhóm, đổi tên hoặc ghim lên đầu.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleOpenCreate(null)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <FolderPlus className="h-3.5 w-3.5" /> Tạo thư mục mẹ
            </button>
            <button
              type="button"
              onClick={onClearAllHistory}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-400/60 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-500 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" /> Xóa lịch sử
            </button>
            <button type="button" onClick={onClose} className="rounded-lg p-1.5 opacity-70 hover:opacity-100">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Left Tree Sidebar */}
          <div
            className={`w-full shrink-0 overflow-y-auto border-b p-3 md:w-72 md:border-r md:border-b-0 ${
              isDark ? 'border-slate-800 bg-slate-950/50' : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <div className="space-y-1">
              {[
                { id: 'all', label: 'Tất cả đợt dịch', icon: Layers, count: sessions.length },
                { id: 'pinned', label: 'Đã ghim', icon: Pin, count: sessions.filter((s) => s.pinned).length },
                {
                  id: 'unassigned',
                  label: 'Chưa phân nhóm',
                  icon: Folder,
                  count: sessions.filter((s) => !s.folderId || !folders.some((f) => f.id === s.folderId)).length,
                },
              ].map((nav) => {
                const Icon = nav.icon;
                const active = selectedView === nav.id;
                const isRootDrop = nav.id === 'unassigned' && dropTarget === 'ROOT';
                return (
                  <button
                    key={nav.id}
                    type="button"
                    onDragOver={
                      nav.id === 'unassigned'
                        ? (e) => {
                            e.preventDefault();
                            setDropTarget('ROOT');
                          }
                        : undefined
                    }
                    onDragLeave={nav.id === 'unassigned' ? () => setDropTarget(null) : undefined}
                    onDrop={
                      nav.id === 'unassigned'
                        ? (e) => {
                            e.preventDefault();
                            handleDropOnFolder(null);
                          }
                        : undefined
                    }
                    onClick={() => setSelectedView(nav.id)}
                    className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs transition ${
                      isRootDrop
                        ? 'bg-indigo-500/25 ring-2 ring-indigo-500'
                        : active
                          ? isDark
                            ? 'bg-indigo-900/50 font-semibold text-indigo-200'
                            : 'bg-indigo-50 font-semibold text-indigo-800'
                          : isDark
                            ? 'hover:bg-slate-800 text-slate-300'
                            : 'hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="truncate">{nav.label}</span>
                    <span className="ml-auto rounded-full bg-black/10 px-1.5 py-0.5 text-[10px] dark:bg-white/10">
                      {nav.count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 mb-1.5 flex items-center justify-between px-2">
              <span className="text-[10px] font-bold uppercase tracking-wider opacity-60">Cây thư mục sách / chủ đề</span>
              <button
                type="button"
                onClick={() => handleOpenCreate(null)}
                className="text-[11px] font-semibold text-indigo-500 hover:underline"
              >
                + Thêm
              </button>
            </div>

            {showCreateForm && (
              <form
                onSubmit={handleSubmitCreate}
                className={`mb-2.5 space-y-2 rounded-xl border p-2.5 ${
                  isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'
                }`}
              >
                <div className="text-[11px] font-semibold">
                  {newFolderParentId
                    ? `Tạo thư mục con trong "${folders.find((f) => f.id === newFolderParentId)?.name || ''}"`
                    : 'Tạo thư mục mẹ mới'}
                </div>
                <input
                  type="text"
                  autoFocus
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="VD: Giáo trình Chương 1..."
                  className={`w-full rounded-lg border px-2.5 py-1.5 text-xs outline-none ${
                    isDark ? 'border-slate-700 bg-slate-950' : 'border-slate-300 bg-white'
                  }`}
                />
                <div className="flex items-center gap-1.5">
                  {Object.entries(FOLDER_COLORS).map(([cid, meta]) => (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => setNewFolderColor(cid)}
                      className={`h-4 w-4 rounded-full ${meta.dot} ${newFolderColor === cid ? 'ring-2 ring-indigo-500 ring-offset-1' : ''}`}
                    />
                  ))}
                  <div className="ml-auto flex gap-1">
                    <button
                      type="button"
                      onClick={() => setShowCreateForm(false)}
                      className="rounded px-2 py-1 text-[11px] opacity-70 hover:opacity-100"
                    >
                      Hủy
                    </button>
                    <button type="submit" className="rounded bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white">
                      Tạo
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="space-y-0.5">
              {getChildFolders(null).length === 0 ? (
                <p className="px-2 py-3 text-xs italic opacity-60">
                  Chưa có thư mục nào. Bấm "Tạo thư mục mẹ" để phân nhóm theo chủ đề sách.
                </p>
              ) : (
                getChildFolders(null).map((f) => renderFolderNode(f, 0))
              )}
            </div>
          </div>

          {/* Right Content Panel */}
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <div className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 ${isDark ? 'border-slate-800' : 'border-slate-200'}`}>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold">
                  {selectedView === 'all'
                    ? 'Tất cả đợt dịch'
                    : selectedView === 'pinned'
                      ? 'Các đợt đã ghim'
                      : selectedView === 'unassigned'
                        ? 'Các đợt chưa phân nhóm'
                        : getBreadcrumb(selectedView)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {selectedView !== 'all' && selectedView !== 'pinned' && selectedView !== 'unassigned' && (
                  <button
                    type="button"
                    onClick={() => handleOpenCreate(selectedView)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                      isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <FolderPlus className="h-3.5 w-3.5" /> Thêm thư mục con
                  </button>
                )}
                <div className="relative">
                  <Search className="absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm tên đợt, chữ Phồn thể, nghĩa..."
                    className={`w-56 rounded-lg border py-1.5 pr-3 pl-8 text-xs outline-none ${
                      isDark ? 'border-slate-700 bg-slate-950' : 'border-slate-300 bg-white'
                    }`}
                  />
                </div>
              </div>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-4">
              {/* Subfolders Grid */}
              {subFoldersOfSelected.length > 0 && (
                <div>
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wider opacity-60">
                    {selectedView === 'all' ? 'Thư mục mẹ' : 'Thư mục con'}
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {subFoldersOfSelected.map((folder) => {
                      const cm = FOLDER_COLORS[folder.color] || FOLDER_COLORS.amber;
                      const isEditing = editingFolderId === folder.id;
                      return (
                        <div
                          key={folder.id}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setDropTarget(folder.id);
                          }}
                          onDragLeave={() => setDropTarget(null)}
                          onDrop={(e) => {
                            e.preventDefault();
                            handleDropOnFolder(folder.id);
                          }}
                          className={`rounded-xl border p-3 transition ${
                            dropTarget === folder.id
                              ? 'border-indigo-500 bg-indigo-500/15 ring-2 ring-indigo-500'
                              : isDark
                                ? 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                                : 'border-slate-200 bg-slate-50/70 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            {isEditing ? (
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  if (editingFolderName.trim()) onRenameFolder(folder.id, editingFolderName.trim());
                                  setEditingFolderId(null);
                                }}
                                className="flex flex-1 gap-1"
                              >
                                <input
                                  type="text"
                                  autoFocus
                                  value={editingFolderName}
                                  onChange={(e) => setEditingFolderName(e.target.value)}
                                  className={`min-w-0 flex-1 rounded border px-2 py-0.5 text-xs ${
                                    isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'
                                  }`}
                                />
                                <button type="submit" className="rounded bg-indigo-600 px-2 text-[11px] text-white">
                                  Lưu
                                </button>
                              </form>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setSelectedView(folder.id)}
                                className="flex min-w-0 flex-1 items-center gap-2 text-left"
                              >
                                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${cm.dot}`} />
                                <Folder className="h-4 w-4 shrink-0 opacity-80" />
                                <span className="truncate text-sm font-bold">{folder.name}</span>
                                {folder.pinned && <Pin className="h-3.5 w-3.5 shrink-0 text-amber-500" />}
                              </button>
                            )}
                            <span className="shrink-0 text-[11px] opacity-65">
                              {countSessionsInFolderTree(folder.id)} đợt
                            </span>
                          </div>

                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-black/5 pt-2 dark:border-white/5">
                            <div className="flex items-center gap-1">
                              {Object.entries(FOLDER_COLORS).map(([cid, meta]) => (
                                <button
                                  key={cid}
                                  type="button"
                                  title={meta.label}
                                  onClick={() => onChangeFolderColor(folder.id, cid)}
                                  className={`h-3 w-3 rounded-full ${meta.dot} ${folder.color === cid ? 'ring-2 ring-indigo-500' : 'opacity-60 hover:opacity-100'}`}
                                />
                              ))}
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                title={folder.pinned ? 'Bỏ ghim' : 'Ghim thư mục'}
                                onClick={() => onTogglePinFolder(folder.id)}
                                className="rounded p-1 opacity-70 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
                              >
                                {folder.pinned ? <PinOff className="h-3.5 w-3.5 text-amber-500" /> : <Pin className="h-3.5 w-3.5" />}
                              </button>
                              <button
                                type="button"
                                title="Đổi tên thư mục"
                                onClick={() => {
                                  setEditingFolderId(folder.id);
                                  setEditingFolderName(folder.name);
                                }}
                                className="rounded p-1 opacity-70 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Tạo thư mục con"
                                onClick={() => handleOpenCreate(folder.id)}
                                className="rounded p-1 opacity-70 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
                              >
                                <FolderPlus className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Xóa thư mục (giữ nguyên các đợt bên trong)"
                                onClick={() => onDeleteFolder(folder.id)}
                                className="rounded p-1 text-rose-500 opacity-75 hover:bg-rose-500/10 hover:opacity-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Sessions List */}
              <div>
                <div className="mb-2 text-[11px] font-bold uppercase tracking-wider opacity-60">
                  Các đợt đã lưu ({filteredSessions.length})
                </div>

                {filteredSessions.length === 0 ? (
                  <div
                    className={`rounded-2xl border border-dashed py-12 text-center text-sm opacity-70 ${
                      isDark ? 'border-slate-700' : 'border-slate-300'
                    }`}
                  >
                    Không có đợt dịch nào trong mục này.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredSessions.map((sess) => {
                      const isActive = sess.id === activeSessionId;
                      const isEditing = editingSessionId === sess.id;
                      const doneCount = (sess.items || []).filter(
                        (i) => i.status === 'done' || i.status === 'needs_review'
                      ).length;
                      return (
                        <div
                          key={sess.id}
                          draggable
                          onDragStart={() => setDragInfo({ type: 'session', id: sess.id })}
                          className={`rounded-xl border p-3.5 transition ${
                            isActive
                              ? 'border-indigo-500 bg-indigo-500/5 ring-1 ring-indigo-500/50'
                              : isDark
                                ? 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                                : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="flex min-w-0 flex-1 items-start gap-2.5">
                              <GripVertical className="mt-1 h-4 w-4 shrink-0 cursor-grab opacity-40" />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  {isEditing ? (
                                    <form
                                      onSubmit={(e) => {
                                        e.preventDefault();
                                        if (editingSessionName.trim()) onRenameSession(sess.id, editingSessionName.trim());
                                        setEditingSessionId(null);
                                      }}
                                      className="flex items-center gap-1.5"
                                    >
                                      <input
                                        type="text"
                                        autoFocus
                                        value={editingSessionName}
                                        onChange={(e) => setEditingSessionName(e.target.value)}
                                        className={`rounded-lg border px-2.5 py-1 text-sm font-semibold ${
                                          isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'
                                        }`}
                                      />
                                      <button type="submit" className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs text-white">
                                        Lưu
                                      </button>
                                    </form>
                                  ) : (
                                    <>
                                      <h4 className="truncate text-sm font-bold">{sess.name}</h4>
                                      {sess.pinned && (
                                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                                          <Pin className="h-2.5 w-2.5" /> Đã ghim
                                        </span>
                                      )}
                                      {isActive && (
                                        <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                          Đang mở
                                        </span>
                                      )}
                                    </>
                                  )}
                                </div>

                                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] opacity-70">
                                  <span>{sess.items?.length || 0} ảnh ({doneCount} đã dịch)</span>
                                  <span>{formatDateTime(sess.updatedAt || sess.createdAt)}</span>
                                  {sess.folderId && folders.some((f) => f.id === sess.folderId) && (
                                    <span className="inline-flex items-center gap-1 font-medium text-indigo-500">
                                      <Folder className="h-3 w-3" /> {getBreadcrumb(sess.folderId)}
                                    </span>
                                  )}
                                </div>

                                {/* Thumbnails strip */}
                                {(sess.items || []).length > 0 && (
                                  <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-1">
                                    {(sess.items || []).slice(0, 8).map((it, idx) => (
                                      <img
                                        key={it.id}
                                        src={it.thumbnailUrl || it.processedDataUrl}
                                        alt={`Ảnh ${idx + 1}`}
                                        className="h-11 w-11 shrink-0 rounded-md border border-black/10 object-cover"
                                      />
                                    ))}
                                    {(sess.items || []).length > 8 && (
                                      <div
                                        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md border text-[11px] font-bold ${
                                          isDark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-100'
                                        }`}
                                      >
                                        +{(sess.items || []).length - 8}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Actions */}
                            <div className="flex flex-wrap items-center gap-1.5">
                              <select
                                value={sess.folderId || ''}
                                onChange={(e) => onMoveSessionToFolder(sess.id, e.target.value || null)}
                                title="Chuyển vào thư mục"
                                className={`max-w-[150px] rounded-lg border px-2 py-1 text-[11px] ${
                                  isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-200 bg-slate-50'
                                }`}
                              >
                                <option value="">Chưa phân nhóm</option>
                                {folders.map((f) => (
                                  <option key={f.id} value={f.id}>
                                    {getBreadcrumb(f.id)}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                title="Lên trên"
                                onClick={() => onReorderSession(sess.id, -1)}
                                className="rounded-lg border border-transparent p-1.5 opacity-70 hover:border-slate-300 hover:opacity-100 dark:hover:border-slate-700"
                              >
                                <ChevronUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Xuống dưới"
                                onClick={() => onReorderSession(sess.id, 1)}
                                className="rounded-lg border border-transparent p-1.5 opacity-70 hover:border-slate-300 hover:opacity-100 dark:hover:border-slate-700"
                              >
                                <ChevronDown className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title={sess.pinned ? 'Bỏ ghim đợt' : 'Ghim đợt lên đầu'}
                                onClick={() => onTogglePinSession(sess.id)}
                                className="rounded-lg p-1.5 opacity-75 hover:bg-amber-500/15 hover:opacity-100"
                              >
                                {sess.pinned ? <PinOff className="h-3.5 w-3.5 text-amber-500" /> : <Pin className="h-3.5 w-3.5" />}
                              </button>
                              <button
                                type="button"
                                title="Đổi tên đợt"
                                onClick={() => {
                                  setEditingSessionId(sess.id);
                                  setEditingSessionName(sess.name);
                                }}
                                className="rounded-lg p-1.5 opacity-75 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Xuất .MD"
                                onClick={() => onExportSessionMd(sess)}
                                className="rounded-lg p-1.5 opacity-75 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
                              >
                                <Download className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                title="Xóa đợt"
                                onClick={() => onDeleteSession(sess.id)}
                                className="rounded-lg p-1.5 text-rose-500 opacity-75 hover:bg-rose-500/10 hover:opacity-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onLoadSession(sess.id);
                                  onClose();
                                }}
                                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                              >
                                Mở xem
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SECTION 12: STAGE 3 — SINGLE IMAGE RESULT CARD (5 SECTIONS + VIET ABOVE PINYIN)
// ============================================================================
function SingleImageResultCard({
  item,
  index,
  settings,
  onToggleHanViet,
  onCopy,
  onRetryTranslate,
  onRetryStrictTraditional,
  onEditImage,
  onReExtract,
  onOpenSettings,
  isDark,
}) {
  const [showRuby, setShowRuby] = useState(false);
  const [viewMode, setViewMode] = useState('aligned'); // 'aligned' | 'continuous'
  const [activeVocabKey, setActiveVocabKey] = useState(null);
  const [vocabSearch, setVocabSearch] = useState('');
  const [vocabPosFilter, setVocabPosFilter] = useState('all');
  const [grammarSearch, setGrammarSearch] = useState('');
  const [grammarCatFilter, setGrammarCatFilter] = useState('all');
  const rowRefs = useRef({});

  const tr = item.translation;
  const tcFontClass = settings.tcFontFamily === 'serif' ? 'font-tc-serif' : 'font-tc';
  const effectiveText = getEffectiveText(item);
  const simplifiedChars = useMemo(() => auditItemForSimplified(item), [item]);

  const vocabWithKeys = useMemo(() => {
    return (tr?.vocabulary_breakdown || []).map((v, i) => ({
      ...v,
      _key: `${v.traditional}|${v.pinyin}|${i}`,
    }));
  }, [tr]);

  const posOptions = useMemo(() => {
    const set = new Set();
    vocabWithKeys.forEach((v) => v.part_of_speech && set.add(v.part_of_speech));
    return Array.from(set);
  }, [vocabWithKeys]);

  const filteredVocab = useMemo(() => {
    const q = vocabSearch.trim().toLowerCase();
    return vocabWithKeys.filter((v) => {
      if (vocabPosFilter !== 'all' && v.part_of_speech !== vocabPosFilter) return false;
      if (!q) return true;
      return (
        (v.traditional || '').toLowerCase().includes(q) ||
        (v.pinyin || '').toLowerCase().includes(q) ||
        (v.han_viet || '').toLowerCase().includes(q) ||
        (v.context_meaning || '').toLowerCase().includes(q) ||
        (v.explanation || '').toLowerCase().includes(q)
      );
    });
  }, [vocabWithKeys, vocabSearch, vocabPosFilter]);

  const grammarList = tr?.grammar_breakdown || [];
  const grammarCatOptions = useMemo(() => {
    const set = new Set();
    grammarList.forEach((g) => g.category && set.add(g.category));
    return Array.from(set);
  }, [grammarList]);

  const filteredGrammar = useMemo(() => {
    const q = grammarSearch.trim().toLowerCase();
    return grammarList.filter((g) => {
      if (grammarCatFilter !== 'all' && g.category !== grammarCatFilter) return false;
      if (!q) return true;
      return (
        (g.pattern || '').toLowerCase().includes(q) ||
        (g.category || '').toLowerCase().includes(q) ||
        (g.structure || '').toLowerCase().includes(q) ||
        (g.explanation || '').toLowerCase().includes(q) ||
        (g.source_sentence_traditional || '').toLowerCase().includes(q) ||
        (g.source_sentence_vietnamese || '').toLowerCase().includes(q)
      );
    });
  }, [grammarList, grammarSearch, grammarCatFilter]);

  const handleSelectVocab = (key) => {
    setActiveVocabKey(key);
    const el = rowRefs.current[key];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const cardSurface = isDark
    ? 'border-slate-800 bg-slate-900/90 text-slate-100'
    : 'border-slate-200 bg-white text-slate-900';

  const sectionBox = isDark
    ? 'border-slate-800 bg-slate-950/60'
    : 'border-slate-200 bg-slate-50/70';

  return (
    <div className={`print-break overflow-hidden rounded-2xl border shadow-sm ${cardSurface}`}>
      {/* Card Header */}
      <div className={`flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5 ${isDark ? 'border-slate-800 bg-slate-950/40' : 'border-slate-200 bg-slate-50/80'}`}>
        <div className="flex items-center gap-3">
          <img
            src={item.thumbnailUrl || item.processedDataUrl}
            alt={item.name}
            className="h-12 w-12 rounded-lg border border-black/10 object-cover"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold">
                Ảnh {index + 1}: <span className="font-normal opacity-80">{item.name}</span>
              </h3>
              <StatusPill status={item.status} progressNote={item.progressNote} isDark={isDark} />
            </div>
            {item.error && <p className="mt-1 text-xs font-medium text-rose-500">{item.error}</p>}
          </div>
        </div>
        <div className="no-print flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onEditImage(item.id)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 bg-white hover:bg-slate-100'
            }`}
          >
            <Crop className="h-3.5 w-3.5" /> Cắt / Chỉnh ảnh
          </button>
          <button
            type="button"
            onClick={() => onReExtract(item.id)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
              isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 bg-white hover:bg-slate-100'
            }`}
          >
            <RefreshCw className="h-3.5 w-3.5" /> Quét lại OCR
          </button>
          <button
            type="button"
            onClick={() => onRetryTranslate(item.id)}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Sparkles className="h-3.5 w-3.5" /> Dịch lại
          </button>
        </div>
      </div>

      <div className="space-y-6 p-5">
        {/* Simplified Character Guard Alert */}
        <SimplifiedWarningBanner
          chars={simplifiedChars}
          onRetryStrict={() => onRetryStrictTraditional(item.id)}
          isDark={isDark}
        />

        {/* If still loading or not translated yet */}
        {!tr && (
          <div className={`rounded-xl border border-dashed p-6 text-center ${isDark ? 'border-slate-700' : 'border-slate-300'}`}>
            {item.status === 'extracting' || item.status === 'translating' ? (
              <div className="flex flex-col items-center gap-2">
                <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
                <div className="text-sm font-semibold">
                  {item.status === 'extracting'
                    ? 'Đang trích xuất chữ Phồn thể từ ảnh...'
                    : item.progressNote || 'Đang dịch, tạo Pinyin và phân tích từ vựng + ngữ pháp...'}
                </div>
              </div>
            ) : item.status === 'error' ? (
              <div className="space-y-3">
                <p className="text-sm font-medium text-rose-500">{item.error || 'Đã xảy ra lỗi khi xử lý ảnh này.'}</p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => onRetryTranslate(item.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Thử lại riêng ảnh này
                  </button>
                  {onOpenSettings && (
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                        isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-300 bg-white hover:bg-slate-100'
                      }`}
                    >
                      <Settings className="h-3.5 w-3.5" /> Kiểm tra Cài đặt AI / API
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-sm opacity-75">Ảnh này chưa có kết quả dịch & phân tích.</p>
                <button
                  type="button"
                  onClick={() => onRetryTranslate(item.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Languages className="h-3.5 w-3.5" /> Dịch & Phân tích ảnh này
                </button>
              </div>
            )}
          </div>
        )}

        {/* 1) VĂN BẢN GỐC (繁體中文) */}
        {effectiveText && (
          <section className={`rounded-xl border p-4 ${sectionBox}`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-amber-500 text-xs font-bold text-white">1</span>
                <h4 className="text-sm font-bold">
                  Văn bản gốc (<span lang="zh-Hant" className={tcFontClass}>繁體中文</span>)
                </h4>
              </div>
              <div className="no-print flex flex-wrap items-center gap-2">
                {vocabWithKeys.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowRuby((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                      showRuby
                        ? 'border-sky-500 bg-sky-600 text-white'
                        : isDark
                          ? 'border-slate-700 bg-slate-900 hover:bg-slate-800'
                          : 'border-slate-200 bg-white hover:bg-slate-100'
                    }`}
                  >
                    {showRuby ? 'Đang hiện Pinyin trên chữ' : 'Hiện Pinyin trên chữ (<ruby>)'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onCopy(effectiveText, 'Đã sao chép văn bản gốc Phồn thể')}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                    isDark ? 'border-slate-700 bg-slate-900 hover:bg-slate-800' : 'border-slate-200 bg-white hover:bg-slate-100'
                  }`}
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
              </div>
            </div>

            <InteractiveTraditionalText
              text={effectiveText}
              vocabList={tr?.vocabulary_breakdown || []}
              showRuby={showRuby}
              activeVocabKey={activeVocabKey}
              onSelectVocab={handleSelectVocab}
              fontSize={settings.tcFontSize}
              fontClass={tcFontClass}
              isDark={isDark}
            />
            {vocabWithKeys.length > 0 && (
              <p className="no-print mt-2 text-[11px] opacity-60">
                Mẹo: Nhấp vào từng từ có gạch chân chấm để tô sáng đúng dòng giải thích trong Bảng phân tích từ & cụm từ bên dưới.
              </p>
            )}
          </section>
        )}

        {/* 2) BẢN DỊCH TIẾNG VIỆT (TIẾNG VIỆT Ở TRÊN / PINYIN Ở DƯỚI) */}
        {tr && (
          <section className={`rounded-xl border p-4 ${sectionBox}`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-600 text-xs font-bold text-white">2</span>
                <h4 className="text-sm font-bold">Bản dịch Tiếng Việt đầy đủ & đối chiếu</h4>
              </div>
              <div className="no-print flex flex-wrap items-center gap-2">
                <div className={`inline-flex overflow-hidden rounded-lg border text-xs ${isDark ? 'border-slate-700' : 'border-slate-300'}`}>
                  <button
                    type="button"
                    onClick={() => setViewMode('aligned')}
                    className={`px-2.5 py-1 font-medium transition ${
                      viewMode === 'aligned'
                        ? 'bg-emerald-600 text-white'
                        : isDark
                          ? 'bg-slate-900 hover:bg-slate-800'
                          : 'bg-white hover:bg-slate-100'
                    }`}
                  >
                    Đối chiếu (Việt trên · Pinyin dưới)
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('continuous')}
                    className={`px-2.5 py-1 font-medium transition ${
                      viewMode === 'continuous'
                        ? 'bg-emerald-600 text-white'
                        : isDark
                          ? 'bg-slate-900 hover:bg-slate-800'
                          : 'bg-white hover:bg-slate-100'
                    }`}
                  >
                    Bản dịch liền mạch
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onCopy(tr.full_vietnamese || '', 'Đã sao chép bản dịch Tiếng Việt')}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                    isDark ? 'border-slate-700 bg-slate-900 hover:bg-slate-800' : 'border-slate-200 bg-white hover:bg-slate-100'
                  }`}
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Tiếng Việt
                </button>
              </div>
            </div>

            {viewMode === 'continuous' ? (
              <div className="whitespace-pre-wrap text-[15px] leading-relaxed">{tr.full_vietnamese}</div>
            ) : (
              <div className="space-y-3">
                {(tr.aligned_segments || []).map((seg, sIdx) => (
                  <div
                    key={sIdx}
                    className={`rounded-xl border p-3.5 ${
                      isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide opacity-55">
                        Câu {sIdx + 1}
                        {seg.section_type ? ` • ${seg.section_type}` : ''}
                      </span>
                    </div>
                    {/* Tầng 1: Phồn thể */}
                    <div
                      lang="zh-Hant"
                      className={`${tcFontClass} font-medium leading-relaxed`}
                      style={{ fontSize: `${Math.max(17, settings.tcFontSize - 1)}px` }}
                    >
                      {seg.traditional}
                    </div>
                    {/* Tầng 2: TIẾNG VIỆT Ở TRÊN */}
                    <div className={`mt-2 text-[15px] font-semibold leading-relaxed ${isDark ? 'text-emerald-300' : 'text-emerald-800'}`}>
                      {seg.vietnamese}
                    </div>
                    {/* Tầng 3: PINYIN Ở DƯỚI */}
                    <div className={`mt-1 text-xs font-medium leading-relaxed tracking-wide ${isDark ? 'text-sky-300' : 'text-sky-700'}`}>
                      {seg.pinyin}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 3) PHIÊN ÂM PINYIN ĐẦY ĐỦ */}
        {tr && (
          <section className={`rounded-xl border p-4 ${sectionBox}`}>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-sky-600 text-xs font-bold text-white">3</span>
                <h4 className="text-sm font-bold">Phiên âm Pinyin đầy đủ (có dấu thanh điệu)</h4>
              </div>
              <button
                type="button"
                onClick={() => onCopy(tr.full_pinyin || '', 'Đã sao chép Pinyin')}
                className={`no-print inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  isDark ? 'border-slate-700 bg-slate-900 hover:bg-slate-800' : 'border-slate-200 bg-white hover:bg-slate-100'
                }`}
              >
                <Copy className="h-3.5 w-3.5" /> Copy Pinyin
              </button>
            </div>
            <p className={`whitespace-pre-wrap text-sm leading-relaxed tracking-wide ${isDark ? 'text-sky-200' : 'text-sky-900'}`}>
              {tr.full_pinyin}
            </p>
          </section>
        )}

        {/* 4) BẢNG PHÂN TÍCH TỪ & CỤM TỪ */}
        {tr && (
          <section className={`rounded-xl border p-4 ${sectionBox}`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">4</span>
                <h4 className="text-sm font-bold">
                  Bảng phân tích từ & cụm từ ({filteredVocab.length}/{vocabWithKeys.length})
                </h4>
              </div>
              <div className="no-print flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
                  <input
                    type="text"
                    value={vocabSearch}
                    onChange={(e) => setVocabSearch(e.target.value)}
                    placeholder="Lọc từ, pinyin, nghĩa..."
                    className={`w-44 rounded-lg border py-1 pr-2.5 pl-8 text-xs outline-none ${
                      isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'
                    }`}
                  />
                </div>
                <select
                  value={vocabPosFilter}
                  onChange={(e) => setVocabPosFilter(e.target.value)}
                  className={`rounded-lg border px-2.5 py-1 text-xs outline-none ${
                    isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'
                  }`}
                >
                  <option value="all">Tất cả từ loại</option>
                  {posOptions.map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={onToggleHanViet}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                    settings.showHanViet
                      ? 'border-indigo-500 bg-indigo-600 text-white'
                      : isDark
                        ? 'border-slate-700 bg-slate-900'
                        : 'border-slate-200 bg-white'
                  }`}
                >
                  {settings.showHanViet ? 'Đang hiện Hán-Việt' : 'Ẩn Hán-Việt'}
                </button>
              </div>
            </div>

            <div className={`overflow-x-auto rounded-xl border ${isDark ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'}`}>
              <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                <thead>
                  <tr className={`border-b text-[11px] uppercase tracking-wide ${isDark ? 'border-slate-800 bg-slate-950/70 text-slate-400' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
                    <th className="px-3 py-2.5 font-bold">Từ / Cụm từ (繁體)</th>
                    <th className="px-3 py-2.5 font-bold">Pinyin</th>
                    {settings.showHanViet && <th className="px-3 py-2.5 font-bold">Hán-Việt</th>}
                    <th className="px-3 py-2.5 font-bold">Từ loại</th>
                    <th className="px-3 py-2.5 font-bold">Nghĩa trong ngữ cảnh</th>
                    <th className="px-3 py-2.5 font-bold">Phân tích chi tiết / Ghi chú</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${isDark ? 'divide-slate-800' : 'divide-slate-100'}`}>
                  {filteredVocab.length === 0 ? (
                    <tr>
                      <td colSpan={settings.showHanViet ? 6 : 5} className="px-4 py-6 text-center opacity-60">
                        Không tìm thấy mục từ phù hợp.
                      </td>
                    </tr>
                  ) : (
                    filteredVocab.map((v) => {
                      const isActive = activeVocabKey === v._key;
                      return (
                        <tr
                          key={v._key}
                          ref={(el) => {
                            rowRefs.current[v._key] = el;
                          }}
                          onClick={() => setActiveVocabKey(v._key)}
                          className={`cursor-pointer transition ${
                            isActive
                              ? isDark
                                ? 'bg-amber-900/35'
                                : 'bg-amber-100/90'
                              : isDark
                                ? 'hover:bg-slate-800/60'
                                : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="px-3 py-2.5 align-top">
                            <button
                              type="button"
                              lang="zh-Hant"
                              title="Nhấp để copy từ này"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveVocabKey(v._key);
                                onCopy(v.traditional, `Đã copy: ${v.traditional}`);
                              }}
                              className={`${tcFontClass} text-left text-base font-bold hover:text-indigo-500`}
                            >
                              {v.traditional}
                            </button>
                          </td>
                          <td className={`px-3 py-2.5 align-top font-medium ${isDark ? 'text-sky-300' : 'text-sky-700'}`}>
                            {v.pinyin}
                          </td>
                          {settings.showHanViet && (
                            <td className="px-3 py-2.5 align-top font-medium opacity-85">{v.han_viet || '—'}</td>
                          )}
                          <td className="px-3 py-2.5 align-top">
                            <span
                              className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                isDark
                                  ? 'border-indigo-700/60 bg-indigo-900/40 text-indigo-300'
                                  : 'border-indigo-200 bg-indigo-50 text-indigo-700'
                              }`}
                            >
                              {v.part_of_speech}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 align-top font-semibold">{v.context_meaning}</td>
                          <td className="px-3 py-2.5 align-top leading-relaxed opacity-85">{v.explanation || '—'}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* 5) PHÂN TÍCH NGỮ PHÁP CHI TIẾT */}
        {tr && (
          <section className={`rounded-xl border p-4 ${sectionBox}`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-violet-600 text-xs font-bold text-white">5</span>
                <h4 className="flex items-center gap-1.5 text-sm font-bold">
                  <GraduationCap className="h-4 w-4 text-violet-500" />
                  Phân tích ngữ pháp chi tiết ({filteredGrammar.length}/{grammarList.length})
                </h4>
              </div>
              <div className="no-print flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
                  <input
                    type="text"
                    value={grammarSearch}
                    onChange={(e) => setGrammarSearch(e.target.value)}
                    placeholder="Tìm mẫu câu, giải thích..."
                    className={`w-44 rounded-lg border py-1 pr-2.5 pl-8 text-xs outline-none ${
                      isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'
                    }`}
                  />
                </div>
                {grammarCatOptions.length > 0 && (
                  <select
                    value={grammarCatFilter}
                    onChange={(e) => setGrammarCatFilter(e.target.value)}
                    className={`rounded-lg border px-2.5 py-1 text-xs outline-none ${
                      isDark ? 'border-slate-700 bg-slate-900' : 'border-slate-300 bg-white'
                    }`}
                  >
                    <option value="all">Tất cả nhóm ngữ pháp</option>
                    {grammarCatOptions.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {filteredGrammar.length === 0 ? (
              <p className="text-xs italic opacity-65">
                {grammarList.length === 0
                  ? 'Đoạn văn này không có cấu trúc ngữ pháp phức tạp (hoặc bạn có thể bấm "Dịch lại" để AI bổ sung phân tích ngữ pháp).'
                  : 'Không có mục ngữ pháp phù hợp với bộ lọc.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {filteredGrammar.map((g, gIdx) => (
                  <div
                    key={gIdx}
                    className={`rounded-xl border p-3.5 ${
                      isDark ? 'border-violet-800/50 bg-slate-900' : 'border-violet-200 bg-white'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span lang="zh-Hant" className={`${tcFontClass} text-base font-bold text-violet-600 dark:text-violet-300`}>
                            {g.pattern}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                              isDark
                                ? 'border-violet-700/60 bg-violet-950/60 text-violet-300'
                                : 'border-violet-200 bg-violet-50 text-violet-700'
                            }`}
                          >
                            {g.category || 'Cấu trúc'}
                          </span>
                        </div>
                        {g.structure && (
                          <div className="mt-1 font-mono text-[11px] opacity-80">Công thức: {g.structure}</div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onCopy(
                            `${g.pattern} (${g.category})\n${g.structure ? `Công thức: ${g.structure}\n` : ''}${g.explanation}`,
                            'Đã sao chép mục ngữ pháp'
                          )
                        }
                        className="no-print rounded p-1 opacity-60 hover:opacity-100"
                        title="Copy mục ngữ pháp"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {g.source_sentence_traditional && (
                      <div className={`mt-2.5 rounded-lg border p-2.5 text-xs ${isDark ? 'border-slate-800 bg-slate-950/70' : 'border-slate-100 bg-slate-50'}`}>
                        <div className="mb-1 text-[10px] font-bold uppercase tracking-wide opacity-55">Áp dụng trong câu gốc</div>
                        <div lang="zh-Hant" className={`${tcFontClass} text-sm font-medium`}>
                          {g.source_sentence_traditional}
                        </div>
                        {/* Tiếng Việt ở TRÊN */}
                        {g.source_sentence_vietnamese && (
                          <div className={`mt-1 font-semibold ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                            {g.source_sentence_vietnamese}
                          </div>
                        )}
                        {/* Pinyin ở DƯỚI */}
                        {g.source_sentence_pinyin && (
                          <div className={`mt-0.5 ${isDark ? 'text-sky-300' : 'text-sky-700'}`}>
                            {g.source_sentence_pinyin}
                          </div>
                        )}
                      </div>
                    )}

                    <p className="mt-2.5 text-xs leading-relaxed opacity-90">{g.explanation}</p>

                    {g.example_traditional && (
                      <div className={`mt-2.5 rounded-lg border border-dashed p-2.5 text-xs ${isDark ? 'border-slate-700 bg-slate-950/40' : 'border-slate-300 bg-slate-50/50'}`}>
                        <div className="mb-1 text-[10px] font-bold uppercase tracking-wide opacity-55">Ví dụ mở rộng</div>
                        <div lang="zh-Hant" className={`${tcFontClass} text-sm`}>
                          {g.example_traditional}
                        </div>
                        {g.example_vietnamese && (
                          <div className={`mt-1 font-semibold ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                            {g.example_vietnamese}
                          </div>
                        )}
                        {g.example_pinyin && (
                          <div className={`mt-0.5 ${isDark ? 'text-sky-300' : 'text-sky-700'}`}>
                            {g.example_pinyin}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* 6) LƯU Ý & KIỂM TRA ĐỘ PHỦ */}
        {tr && ((tr.grammar_notes?.length || 0) > 0 || (tr.completeness_summary?.length || 0) > 0 || (tr.unclear_items?.length || 0) > 0) && (
          <section className={`rounded-xl border p-4 text-xs ${sectionBox}`}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              {tr.grammar_notes?.length > 0 && (
                <div className="min-w-[240px] flex-1">
                  <h5 className="mb-1.5 flex items-center gap-1.5 font-bold">
                    <Info className="h-3.5 w-3.5 text-indigo-500" /> Lưu ý ngữ cảnh / Thuật ngữ đặc biệt
                  </h5>
                  <ul className="list-disc space-y-1 pl-4 opacity-90">
                    {tr.grammar_notes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="min-w-[220px] flex-1 space-y-2">
                {tr.completeness_summary?.length > 0 && (
                  <div>
                    <h5 className="mb-1 flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Kiểm tra độ phủ nội dung
                    </h5>
                    <div className="flex flex-wrap gap-1.5">
                      {tr.completeness_summary.map((c, i) => (
                        <span
                          key={i}
                          className={`rounded-full border px-2 py-0.5 text-[11px] ${
                            isDark
                              ? 'border-emerald-700/50 bg-emerald-950/40 text-emerald-300'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          }`}
                        >
                          ✓ {c}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {tr.unclear_items?.length > 0 && (
                  <div className="rounded-lg border border-orange-400/50 bg-orange-500/10 p-2 text-orange-700 dark:text-orange-300">
                    <div className="font-bold">Cần kiểm tra lại vùng chữ mờ:</div>
                    <ul className="mt-1 list-disc pl-4">
                      {tr.unclear_items.map((u, i) => (
                        <li key={i}>{u}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// SECTION 13: MAIN APP COMPONENT
// ============================================================================
export default function App() {
  const [settings, setSettings] = useState(loadSettings);
  const [step, setStep] = useState(1); // 1 | 2 | 3
  const [items, setItems] = useState([]);
  const [activeExtractId, setActiveExtractId] = useState(null);
  const [activeResultTab, setActiveResultTab] = useState('all'); // 'all' | itemId
  const [isSequentialDoc, setIsSequentialDoc] = useState(true);
  const [copyWithHeaders, setCopyWithHeaders] = useState(true);

  // Batch & History states (IndexedDB v2)
  const [sessions, setSessions] = useState([]);
  const [folders, setFolders] = useState([]);
  const [activeSessionId, setActiveSessionId] = useState(() => uid('batch'));
  const [activeSessionName, setActiveSessionName] = useState('Đợt 1');
  const [activeSessionNumber, setActiveSessionNumber] = useState(1);
  const [activeSessionFolderId, setActiveSessionFolderId] = useState(null);
  const [activeSessionPinned, setActiveSessionPinned] = useState(false);
  const [activeSessionSaved, setActiveSessionSaved] = useState(false);
  const [editingBatchTitle, setEditingBatchTitle] = useState(false);
  const [batchTitleDraft, setBatchTitleDraft] = useState('');

  // Processing state
  const [isRunning, setIsRunning] = useState(false);
  const [runPhase, setRunPhase] = useState(''); // 'extract' | 'translate' | 'both'
  const abortRef = useRef(null);

  // UI & Modals
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [editingImageId, setEditingImageId] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [isDraggingUpload, setIsDraggingUpload] = useState(false);
  const [dragQueueIdx, setDragQueueIdx] = useState(null);
  const [mobileExtractPane, setMobileExtractPane] = useState('text'); // 'image' | 'text'

  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const isDark = settings.darkMode;
  const tcFontClass = settings.tcFontFamily === 'serif' ? 'font-tc-serif' : 'font-tc';

  const toast = useCallback((message, type = 'success') => {
    const id = uid('t');
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const handleCopy = useCallback(
    async (text, successMsg = 'Đã sao chép') => {
      if (!text) return toast('Chưa có nội dung để sao chép.', 'warning');
      const ok = await copyToClipboard(text);
      toast(ok ? successMsg : 'Trình duyệt chặn thao tác copy.', ok ? 'success' : 'error');
    },
    [toast]
  );

  // Inject Google Fonts (Be Vietnam Pro + Noto Sans TC + Noto Serif TC) & Print CSS
  useEffect(() => {
    if (!document.getElementById('phon-the-google-fonts')) {
      const link = document.createElement('link');
      link.id = 'phon-the-google-fonts';
      link.rel = 'stylesheet';
      link.href =
        'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=Noto+Sans+TC:wght@400;500;700&family=Noto+Serif+TC:wght@400;600;700&display=swap';
      document.head.appendChild(link);
    }
    if (!document.getElementById('phon-the-studio-styles')) {
      const style = document.createElement('style');
      style.id = 'phon-the-studio-styles';
      style.textContent = `
        .font-vi { font-family: 'Be Vietnam Pro', system-ui, -apple-system, sans-serif; }
        .font-tc { font-family: 'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', sans-serif; }
        .font-tc-serif { font-family: 'Noto Serif TC', 'PMingLiU', 'PingFang TC', serif; }
        ruby { ruby-position: over; }
        ruby rt { font-size: 0.52em; line-height: 1.1; }
        @media print {
          .no-print { display: none !important; }
          .print-break { break-inside: avoid; page-break-inside: avoid; }
          body { background: #ffffff !important; color: #000000 !important; }
        }
      `;
      document.head.appendChild(style);
    }
  }, []);

  // Persist settings
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Initial load from IndexedDB v2
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [loadedFolders, loadedSessions] = await Promise.all([
          dbGetAll('folders'),
          dbGetAll('sessions'),
        ]);
        if (!mounted) return;
        setFolders(loadedFolders);
        const sorted = [...loadedSessions].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        setSessions(sorted);
        const maxBatch = sorted.reduce((m, s) => Math.max(m, s.batchNumber || 0), 0);
        const nextNum = maxBatch + 1;
        setActiveSessionNumber(nextNum);
        setActiveSessionName(`Đợt ${nextNum}`);
      } catch {
        // Fallback smoothly in memory if IndexedDB is blocked
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const getNextBatchNumber = useCallback(
    (list = sessions) => list.reduce((m, s) => Math.max(m, s.batchNumber || 0), 0) + 1,
    [sessions]
  );

  const buildSessionSnapshot = useCallback(
    (override = {}) => ({
      id: override.id ?? activeSessionId,
      name: override.name ?? activeSessionName,
      batchNumber: override.batchNumber ?? activeSessionNumber,
      folderId: override.folderId !== undefined ? override.folderId : activeSessionFolderId,
      pinned: override.pinned !== undefined ? override.pinned : activeSessionPinned,
      sortOrder: override.sortOrder ?? 0,
      isSequentialDoc: override.isSequentialDoc ?? isSequentialDoc,
      items: (override.items ?? items).map((it) => ({
        ...it,
        // Save memory: don't duplicate originalDataUrl when unedited
        originalDataUrl: it.originalDataUrl && it.originalDataUrl !== it.processedDataUrl ? it.originalDataUrl : undefined,
      })),
      createdAt: override.createdAt ?? Date.now(),
      updatedAt: Date.now(),
    }),
    [activeSessionId, activeSessionName, activeSessionNumber, activeSessionFolderId, activeSessionPinned, isSequentialDoc, items]
  );

  // Auto-save current batch into IndexedDB when history saving is enabled OR session was already saved
  useEffect(() => {
    if (items.length === 0) return;
    if (!settings.saveHistory && !activeSessionSaved) return;

    const timer = setTimeout(async () => {
      const existing = sessions.find((s) => s.id === activeSessionId);
      const snap = buildSessionSnapshot({
        createdAt: existing?.createdAt || Date.now(),
        sortOrder: existing?.sortOrder ?? 0,
      });
      try {
        await dbPut('sessions', snap);
        setActiveSessionSaved(true);
        setSessions((prev) => {
          const rest = prev.filter((s) => s.id !== snap.id);
          return [snap, ...rest];
        });
      } catch {
        // Ignore quota/sandbox IDB errors gracefully
      }
    }, 600);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, activeSessionName, activeSessionFolderId, activeSessionPinned, isSequentialDoc, settings.saveHistory]);

  const startFreshBatch = useCallback(
    (initialItems = [], { silent = false } = {}) => {
      const nextNum = getNextBatchNumber();
      const newId = uid('batch');
      setActiveSessionId(newId);
      setActiveSessionNumber(nextNum);
      setActiveSessionName(settings.saveHistory ? `Đợt ${nextNum}` : 'Phiên dịch nhanh (Không lưu)');
      setActiveSessionFolderId(null);
      setActiveSessionPinned(false);
      setActiveSessionSaved(false);
      setItems(initialItems);
      setActiveExtractId(initialItems[0]?.id || null);
      setActiveResultTab('all');
      setStep(1);
      if (!silent) toast(settings.saveHistory ? `Đã mở Đợt ${nextNum} mới.` : 'Đã mở phiên dịch nhanh 1 lần mới.');
    },
    [getNextBatchNumber, settings.saveHistory, toast]
  );

  // Manual save when user ran in one-time (no-history) mode and changes their mind
  const handleSaveCurrentToHistory = async () => {
    if (items.length === 0) return toast('Chưa có ảnh nào để lưu.', 'warning');
    const nextNum = activeSessionSaved ? activeSessionNumber : getNextBatchNumber();
    const finalName = activeSessionName.includes('Không lưu') ? `Đợt ${nextNum}` : activeSessionName;
    const snap = buildSessionSnapshot({
      name: finalName,
      batchNumber: nextNum,
      createdAt: Date.now(),
    });
    try {
      await dbPut('sessions', snap);
      setActiveSessionNumber(nextNum);
      setActiveSessionName(finalName);
      setActiveSessionSaved(true);
      setSessions((prev) => [snap, ...prev.filter((s) => s.id !== snap.id)]);
      toast(`Đã lưu "${finalName}" vào Lịch sử!`);
    } catch {
      toast('Không thể lưu vào IndexedDB trên trình duyệt này.', 'error');
    }
  };

  // Add uploaded files (enforces MAX_IMAGES_PER_BATCH = 15 & auto-separates completed batches)
  const ingestFiles = useCallback(
    async (fileList) => {
      const files = Array.from(fileList || []).filter((f) => f && f.type.startsWith('image/'));
      if (files.length === 0) return;

      const allCompleted =
        items.length > 0 && items.every((i) => i.status === 'done' || i.status === 'needs_review');
      const shouldAutoNewBatch = allCompleted;

      const currentCount = shouldAutoNewBatch ? 0 : items.length;
      const availableSlots = MAX_IMAGES_PER_BATCH - currentCount;
      if (availableSlots <= 0) {
        toast(`Mỗi đợt chỉ tối đa ${MAX_IMAGES_PER_BATCH} ảnh. Hãy bấm "+ Đợt mới" để tải thêm.`, 'warning');
        return;
      }

      const accepted = files.slice(0, availableSlots);
      const skipped = files.length - accepted.length;

      const newItems = [];
      for (const file of accepted) {
        try {
          const rawUrl = await readFileAsDataUrl(file);
          const processed = await processImageOnCanvas(rawUrl, { maxEdge: 2048, quality: 0.88 });
          const thumb = await createThumbnail(processed);
          newItems.push({
            id: uid('img'),
            name: file.name || `anh_${Date.now()}.jpg`,
            originalDataUrl: processed,
            processedDataUrl: processed,
            thumbnailUrl: thumb,
            rotation: 0,
            enhanceContrast: false,
            enhanceBW: false,
            crop: null,
            status: 'pending',
            progressNote: '',
            extractedText: '',
            blocks: [],
            unclearItems: [],
            mergeLines: false,
            translation: null,
            error: null,
          });
        } catch (err) {
          toast(`Lỗi đọc "${file.name}": ${err.message}`, 'error');
        }
      }

      if (newItems.length === 0) return;

      if (shouldAutoNewBatch) {
        // Save previous batch intact (if history enabled) and start a clean new batch folder
        if (settings.saveHistory || activeSessionSaved) {
          const existing = sessions.find((s) => s.id === activeSessionId);
          const oldSnap = buildSessionSnapshot({ createdAt: existing?.createdAt || Date.now() });
          try {
            await dbPut('sessions', oldSnap);
            setSessions((prev) => [oldSnap, ...prev.filter((s) => s.id !== oldSnap.id)]);
          } catch {
            // ignore
          }
        }
        const nextNum = getNextBatchNumber(
          settings.saveHistory ? [buildSessionSnapshot(), ...sessions] : sessions
        );
        const newId = uid('batch');
        setActiveSessionId(newId);
        setActiveSessionNumber(nextNum);
        setActiveSessionName(settings.saveHistory ? `Đợt ${nextNum}` : 'Phiên dịch nhanh (Không lưu)');
        setActiveSessionFolderId(null);
        setActiveSessionPinned(false);
        setActiveSessionSaved(false);
        setItems(newItems);
        setActiveExtractId(newItems[0].id);
        setActiveResultTab('all');
        setStep(1);
        toast(
          settings.saveHistory
            ? `Đợt trước đã được lưu riêng. Đã mở Đợt ${nextNum} với ${newItems.length} ảnh mới!`
            : `Đã mở phiên dịch nhanh mới với ${newItems.length} ảnh.`
        );
      } else {
        setItems((prev) => [...prev, ...newItems]);
        if (!activeExtractId) setActiveExtractId(newItems[0].id);
        toast(`Đã thêm ${newItems.length} ảnh (${currentCount + newItems.length}/${MAX_IMAGES_PER_BATCH}).`);
      }

      if (skipped > 0) {
        toast(`Giới hạn tối đa ${MAX_IMAGES_PER_BATCH} ảnh/đợt — đã bỏ qua ${skipped} ảnh dư.`, 'warning');
      }
    },
    [items, settings.saveHistory, activeSessionSaved, activeSessionId, sessions, buildSessionSnapshot, getNextBatchNumber, activeExtractId, toast]
  );

  // Global clipboard paste (Ctrl+V / Cmd+V)
  useEffect(() => {
    const onPaste = (e) => {
      const target = e.target;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const clipItems = e.clipboardData?.items;
      if (!clipItems) return;
      const imageFiles = [];
      for (const ci of clipItems) {
        if (ci.type.startsWith('image/')) {
          const f = ci.getAsFile();
          if (f) imageFiles.push(f);
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        ingestFiles(imageFiles);
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [ingestFiles]);

  // Queue mutation helpers
  const handleRemoveItem = (id) => {
    setItems((prev) => {
      const next = prev.filter((it) => it.id !== id);
      if (activeExtractId === id) setActiveExtractId(next[0]?.id || null);
      if (activeResultTab === id) setActiveResultTab('all');
      return next;
    });
  };

  const handleReorderItems = (fromIdx, toIdx) => {
    if (fromIdx === toIdx || toIdx < 0 || toIdx >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const handleMoveItem = (idx, dir) => {
    handleReorderItems(idx, idx + dir);
  };

  const handleToggleMergeLines = (id) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, mergeLines: !it.mergeLines } : it)));
  };

  const handleUpdateExtractedText = (id, text) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, extractedText: text } : it)));
  };

  const handleApplyImageEdit = (id, patch) => {
    setItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, ...patch } : it))
    );
    toast('Đã cập nhật ảnh đã chỉnh sửa.');
  };

  const handleAddCroppedAsNew = (sourceId, { processedDataUrl, thumbnailUrl }) => {
    if (items.length >= MAX_IMAGES_PER_BATCH) {
      toast(`Đã đạt giới hạn tối đa ${MAX_IMAGES_PER_BATCH} ảnh/đợt.`, 'warning');
      return;
    }
    const src = items.find((i) => i.id === sourceId);
    const newItem = {
      id: uid('img'),
      name: `${src?.name?.replace(/\.[^.]+$/, '') || 'anh'}_cat.jpg`,
      originalDataUrl: processedDataUrl,
      processedDataUrl,
      thumbnailUrl,
      rotation: 0,
      enhanceContrast: false,
      enhanceBW: false,
      crop: null,
      status: 'pending',
      progressNote: '',
      extractedText: '',
      blocks: [],
      unclearItems: [],
      mergeLines: false,
      translation: null,
      error: null,
    };
    setItems((prev) => [...prev, newItem]);
    toast('Đã thêm vùng cắt thành ảnh mới trong đợt.');
  };

  // Validate API key presence before running AI
  const ensureApiKeyReady = () => {
    const key = settings.provider === 'openai' ? settings.openaiApiKey : settings.geminiApiKey;
    if (!key || !key.trim()) {
      toast('Vui lòng nhập API Key trong "Cài đặt AI / API" trước khi chạy.', 'warning');
      setSettingsOpen(true);
      return false;
    }
    return true;
  };

  const updateItem = (id, patchFn) => {
    setItems((prev) => prev.map((it) => (it.id === id ? (typeof patchFn === 'function' ? patchFn(it) : { ...it, ...patchFn }) : it)));
  };

  // Single image OCR + optional Translate pipeline
  const processSingleExtract = async (item, { forceStrict = false, contextHint = '', signal }) => {
    updateItem(item.id, { status: 'extracting', progressNote: 'Đang trích xuất OCR...', error: null });
    const ocrRes = await callOcrApi({
      settings,
      imageDataUrl: item.processedDataUrl,
      forceStrictTraditional: forceStrict,
      contextHint,
      signal,
    });
    const blocks = Array.isArray(ocrRes.blocks) ? ocrRes.blocks : [];
    let text = (ocrRes.full_traditional_text || '').trim();
    if (!text && blocks.length > 0) {
      text = blocks.map((b) => (b?.traditional_text || '').trim()).filter(Boolean).join('\n');
    }
    const unclear = Array.isArray(ocrRes.unclear_items) ? ocrRes.unclear_items : [];
    updateItem(item.id, {
      extractedText: text,
      blocks,
      unclearItems: unclear,
      status: 'extracted',
      progressNote: '',
      error: null,
    });
    return { text, unclear };
  };

  const processSingleTranslate = async (item, overrideText, { forceStrict = false, contextHint = '', signal }) => {
    const textToUse = (overrideText ?? getEffectiveText(item)).trim();
    if (!textToUse) {
      throw new Error('Không tìm thấy chữ Phồn thể trong ảnh này để dịch.');
    }
    updateItem(item.id, { status: 'translating', progressNote: 'Đang dịch & phân tích...', error: null });
    const tr = await translateLongTextWithChunks({
      settings,
      text: textToUse,
      contextHint,
      forceStrictTraditional: forceStrict,
      onChunkProgress: (cur, total) => {
        if (total > 1) {
          updateItem(item.id, { progressNote: `Đang dịch đoạn ${cur}/${total}...` });
        }
      },
      signal,
    });
    const needsReview =
      hasUnclearMarkers(textToUse) ||
      (Array.isArray(tr.unclear_items) && tr.unclear_items.length > 0) ||
      (Array.isArray(item.unclearItems) && item.unclearItems.length > 0);
    updateItem(item.id, {
      translation: tr,
      status: needsReview ? 'needs_review' : 'done',
      progressNote: '',
      error: null,
    });
    return tr;
  };

  // Controlled concurrency queue runner
  const runBatchQueue = async ({ mode, targetIds = null, forceStrict = false }) => {
    if (items.length === 0) return toast('Hãy tải ít nhất 1 ảnh lên trước.', 'warning');
    if (!ensureApiKeyReady()) return;

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsRunning(true);
    setRunPhase(mode);
    if (mode === 'extract') setStep(2);
    if (mode === 'translate' || mode === 'both') setStep(3);

    const queue = targetIds
      ? items.filter((it) => targetIds.includes(it.id))
      : items.slice();

    const maxWorkers = Math.max(1, Math.min(3, settings.concurrency || 2));
    let cursor = 0;
    let successCount = 0;
    let failCount = 0;
    let lastErrorMessage = '';

    const worker = async () => {
      while (cursor < queue.length) {
        if (controller.signal.aborted) break;
        const idx = cursor++;
        const item = queue[idx];
        const pos = items.findIndex((x) => x.id === item.id);
        const contextHint = isSequentialDoc
          ? `Ảnh ${pos + 1}/${items.length} trong cùng 1 tài liệu liên tiếp ("${activeSessionName}").`
          : `Ảnh ${pos + 1}/${items.length} (độc lập).`;

        try {
          let latestText = getEffectiveText(item);
          if (mode === 'extract' || (mode === 'both' && (!latestText || forceStrict))) {
            const res = await processSingleExtract(item, { forceStrict, contextHint, signal: controller.signal });
            latestText = item.mergeLines ? mergeBrokenLines(res.text) : res.text;
          }
          if (mode === 'translate' || mode === 'both') {
            await processSingleTranslate(item, latestText, { forceStrict, contextHint, signal: controller.signal });
          }
          successCount += 1;
        } catch (err) {
          if (err?.code === 'ABORTED' || err?.name === 'AbortError') {
            break;
          }
          failCount += 1;
          lastErrorMessage = err?.message || 'Đã xảy ra lỗi.';
          updateItem(item.id, {
            status: 'error',
            progressNote: '',
            error: lastErrorMessage,
          });
        }
      }
    };

    await Promise.all(Array.from({ length: Math.min(maxWorkers, queue.length) }, () => worker()));
    setIsRunning(false);
    setRunPhase('');
    abortRef.current = null;
    if (!controller.signal.aborted) {
      if (failCount > 0 && successCount === 0) {
        toast(`Không thể xử lý ảnh: ${lastErrorMessage}`, 'error');
      } else if (failCount > 0) {
        toast(`Hoàn tất ${successCount} ảnh, lỗi ${failCount} ảnh (${lastErrorMessage}).`, 'warning');
      } else {
        toast(
          mode === 'extract'
            ? 'Đã trích xuất xong chữ Phồn thể! Bạn có thể kiểm tra và copy.'
            : 'Đã hoàn tất dịch, Pinyin, từ vựng và ngữ pháp!'
        );
      }
    }
  };

  const handleCancelQueue = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      toast('Đã dừng các tác vụ đang chạy.', 'warning');
    }
  };

  const handleStartTranslateAll = () => {
    runBatchQueue({ mode: 'both' });
  };

  // Folder & Session management handlers (IndexedDB v2)
  const handleLoadSession = (sessionId) => {
    const found = sessions.find((s) => s.id === sessionId);
    if (!found) return;
    const restoredItems = (found.items || []).map((it) => ({
      ...it,
      originalDataUrl: it.originalDataUrl || it.processedDataUrl,
    }));
    setActiveSessionId(found.id);
    setActiveSessionName(found.name);
    setActiveSessionNumber(found.batchNumber || 1);
    setActiveSessionFolderId(found.folderId || null);
    setActiveSessionPinned(!!found.pinned);
    setActiveSessionSaved(true);
    setIsSequentialDoc(found.isSequentialDoc ?? true);
    setItems(restoredItems);
    setActiveExtractId(restoredItems[0]?.id || null);
    setActiveResultTab('all');
    const hasAnyTrans = restoredItems.some((i) => !!i.translation);
    setStep(hasAnyTrans ? 3 : restoredItems.some((i) => !!i.extractedText) ? 2 : 1);
    toast(`Đã mở lại "${found.name}".`);
  };

  const handleRenameSession = async (sessionId, newName) => {
    const target = sessions.find((s) => s.id === sessionId);
    if (target) {
      const updated = { ...target, name: newName, updatedAt: Date.now() };
      try {
        await dbPut('sessions', updated);
      } catch {
        // ignore
      }
      setSessions((prev) => prev.map((s) => (s.id === sessionId ? updated : s)));
    }
    if (sessionId === activeSessionId) setActiveSessionName(newName);
    toast(`Đã đổi tên thành "${newName}".`);
  };

  const handleTogglePinSession = async (sessionId) => {
    const target = sessions.find((s) => s.id === sessionId);
    const nextPinned = target ? !target.pinned : !activeSessionPinned;
    if (target) {
      const updated = { ...target, pinned: nextPinned, updatedAt: Date.now() };
      try {
        await dbPut('sessions', updated);
      } catch {
        // ignore
      }
      setSessions((prev) => prev.map((s) => (s.id === sessionId ? updated : s)));
    }
    if (sessionId === activeSessionId) setActiveSessionPinned(nextPinned);
    toast(nextPinned ? 'Đã ghim đợt dịch lên đầu.' : 'Đã bỏ ghim đợt dịch.');
  };

  const handleMoveSessionToFolder = async (sessionId, folderId) => {
    const target = sessions.find((s) => s.id === sessionId);
    if (target) {
      const updated = { ...target, folderId: folderId || null, updatedAt: Date.now() };
      try {
        await dbPut('sessions', updated);
      } catch {
        // ignore
      }
      setSessions((prev) => prev.map((s) => (s.id === sessionId ? updated : s)));
    }
    if (sessionId === activeSessionId) setActiveSessionFolderId(folderId || null);
    toast('Đã cập nhật nhóm thư mục.');
  };

  const handleReorderSession = async (sessionId, dir) => {
    const target = sessions.find((s) => s.id === sessionId);
    if (!target) return;
    const nextOrder = (target.sortOrder ?? 0) + dir;
    const updated = { ...target, sortOrder: nextOrder, updatedAt: Date.now() };
    try {
      await dbPut('sessions', updated);
    } catch {
      // ignore
    }
    setSessions((prev) => prev.map((s) => (s.id === sessionId ? updated : s)));
  };

  const handleDeleteSession = (sessionId) => {
    const target = sessions.find((s) => s.id === sessionId);
    setConfirmState({
      title: 'Xóa đợt dịch khỏi lịch sử?',
      message: `Bạn có chắc muốn xóa "${target?.name || 'đợt này'}"? Thao tác không thể hoàn tác.`,
      danger: true,
      confirmLabel: 'Xóa đợt',
      onConfirm: async () => {
        try {
          await dbDelete('sessions', sessionId);
        } catch {
          // ignore
        }
        setSessions((prev) => prev.filter((s) => s.id !== sessionId));
        if (sessionId === activeSessionId) {
          startFreshBatch([], { silent: true });
        }
        toast('Đã xóa đợt dịch.');
      },
    });
  };

  const handleCreateFolder = async ({ name, parentId = null, color = 'amber' }) => {
    const folder = {
      id: uid('fld'),
      name,
      parentId: parentId || null,
      color,
      pinned: false,
      sortOrder: folders.length,
      createdAt: Date.now(),
    };
    try {
      await dbPut('folders', folder);
    } catch {
      // ignore
    }
    setFolders((prev) => [...prev, folder]);
    toast(`Đã tạo thư mục "${name}".`);
  };

  const handleRenameFolder = async (folderId, newName) => {
    const target = folders.find((f) => f.id === folderId);
    if (!target) return;
    const updated = { ...target, name: newName };
    try {
      await dbPut('folders', updated);
    } catch {
      // ignore
    }
    setFolders((prev) => prev.map((f) => (f.id === folderId ? updated : f)));
  };

  const handleChangeFolderColor = async (folderId, color) => {
    const target = folders.find((f) => f.id === folderId);
    if (!target) return;
    const updated = { ...target, color };
    try {
      await dbPut('folders', updated);
    } catch {
      // ignore
    }
    setFolders((prev) => prev.map((f) => (f.id === folderId ? updated : f)));
  };

  const handleTogglePinFolder = async (folderId) => {
    const target = folders.find((f) => f.id === folderId);
    if (!target) return;
    const updated = { ...target, pinned: !target.pinned };
    try {
      await dbPut('folders', updated);
    } catch {
      // ignore
    }
    setFolders((prev) => prev.map((f) => (f.id === folderId ? updated : f)));
  };

  const handleMoveFolder = async (folderId, newParentId) => {
    const target = folders.find((f) => f.id === folderId);
    if (!target) return;
    if (newParentId && isDescendantFolder(folders, newParentId, folderId)) {
      toast('Không thể di chuyển thư mục mẹ vào bên trong chính thư mục con của nó.', 'warning');
      return;
    }
    const updated = { ...target, parentId: newParentId || null };
    try {
      await dbPut('folders', updated);
    } catch {
      // ignore
    }
    setFolders((prev) => prev.map((f) => (f.id === folderId ? updated : f)));
  };

  const handleReorderFolder = async (folderId, dir) => {
    const target = folders.find((f) => f.id === folderId);
    if (!target) return;
    const updated = { ...target, sortOrder: (target.sortOrder ?? 0) + dir };
    try {
      await dbPut('folders', updated);
    } catch {
      // ignore
    }
    setFolders((prev) => prev.map((f) => (f.id === folderId ? updated : f)));
  };

  const handleDeleteFolder = (folderId) => {
    const target = folders.find((f) => f.id === folderId);
    setConfirmState({
      title: 'Xóa thư mục?',
      message: `Xóa "${target?.name}"? Toàn bộ đợt dịch và thư mục con bên trong sẽ được chuyển an toàn ra ngoài (KHÔNG bị xóa).`,
      danger: true,
      confirmLabel: 'Xóa thư mục',
      onConfirm: async () => {
        // Re-parent children & sessions safely
        const childFolders = folders.filter((f) => f.parentId === folderId);
        const childSessions = sessions.filter((s) => s.folderId === folderId);
        const fallbackParent = target?.parentId || null;

        try {
          for (const cf of childFolders) {
            await dbPut('folders', { ...cf, parentId: fallbackParent });
          }
          for (const cs of childSessions) {
            await dbPut('sessions', { ...cs, folderId: fallbackParent });
          }
          await dbDelete('folders', folderId);
        } catch {
          // ignore
        }

        setFolders((prev) =>
          prev
            .filter((f) => f.id !== folderId)
            .map((f) => (f.parentId === folderId ? { ...f, parentId: fallbackParent } : f))
        );
        setSessions((prev) =>
          prev.map((s) => (s.folderId === folderId ? { ...s, folderId: fallbackParent } : s))
        );
        if (activeSessionFolderId === folderId) setActiveSessionFolderId(fallbackParent);
        toast('Đã xóa thư mục và giữ nguyên toàn bộ đợt dịch.');
      },
    });
  };

  const handleClearAllHistory = () => {
    setConfirmState({
      title: 'Xóa toàn bộ lịch sử & thư mục?',
      message: 'Tất cả các đợt đã lưu và cây thư mục trong trình duyệt sẽ bị xóa vĩnh viễn.',
      danger: true,
      confirmLabel: 'Xóa tất cả',
      onConfirm: async () => {
        try {
          await Promise.all([dbClearStore('sessions'), dbClearStore('folders')]);
        } catch {
          // ignore
        }
        setSessions([]);
        setFolders([]);
        setActiveSessionFolderId(null);
        setActiveSessionSaved(false);
        setActiveSessionNumber(1);
        setActiveSessionName(settings.saveHistory ? 'Đợt 1' : 'Phiên dịch nhanh (Không lưu)');
        toast('Đã xóa toàn bộ lịch sử.');
      },
    });
  };

  // Progress computation
  const completedCount = items.filter((i) => i.status === 'done' || i.status === 'needs_review').length;
  const extractedCount = items.filter((i) => !!i.extractedText).length;
  const progressDenominator = Math.max(1, items.length);
  const progressNumerator = runPhase === 'extract' ? extractedCount : completedCount;
  const progressPercent = items.length > 0 ? Math.round((progressNumerator / progressDenominator) * 100) : 0;

  const activeExtractItem = items.find((i) => i.id === activeExtractId) || items[0] || null;
  const editingImageItem = items.find((i) => i.id === editingImageId) || null;
  const hasApiKey = Boolean(
    settings.provider === 'openai' ? settings.openaiApiKey?.trim() : settings.geminiApiKey?.trim()
  );

  const getFolderBreadcrumb = (fid) => {
    const parts = [];
    let cur = folders.find((f) => f.id === fid);
    const seen = new Set();
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      parts.unshift(cur.name);
      cur = cur.parentId ? folders.find((f) => f.id === cur.parentId) : null;
    }
    return parts.join(' / ');
  };

  // Global theme classes
  const appBg = isDark
    ? 'bg-slate-950 text-slate-100'
    : 'bg-slate-50 text-slate-900';
  const surface = isDark
    ? 'border-slate-800 bg-slate-900'
    : 'border-slate-200 bg-white';

  return (
    <div className={`font-vi min-h-screen transition-colors duration-200 ${appBg}`}>
      {/* TOP HEADER */}
      <header className={`no-print sticky top-0 z-30 border-b backdrop-blur-md ${isDark ? 'border-slate-800 bg-slate-950/85' : 'border-slate-200 bg-white/85'}`}>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 px-4 py-3">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-lg font-bold text-white shadow-md">
              <span lang="zh-Hant" className="font-tc-serif">繁</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight">Phồn Thể Studio</h1>
                <span
                  lang="zh-Hant"
                  className={`${tcFontClass} rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${
                    isDark ? 'border-amber-700/60 bg-amber-900/30 text-amber-300' : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  繁體中文 → Tiếng Việt
                </span>
              </div>
              <p className="text-[11px] opacity-65">OCR Đa Phương Thức • 100% Phồn Thể • Pinyin & Ngữ Pháp</p>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            {/* Save History vs One-Time Mode Toggle */}
            <button
              type="button"
              onClick={() => {
                const next = !settings.saveHistory;
                setSettings((s) => ({ ...s, saveHistory: next }));
                toast(
                  next
                    ? 'Đã bật chế độ Lưu lịch sử theo từng Đợt.'
                    : 'Đã bật chế độ Dịch 1 lần (Không lưu lịch sử).'
                );
              }}
              title="Chuyển đổi giữa Lưu lịch sử theo từng đợt và Dịch nhanh 1 lần không lưu"
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                settings.saveHistory
                  ? isDark
                    ? 'border-emerald-700/60 bg-emerald-950/50 text-emerald-300'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : isDark
                    ? 'border-amber-600/60 bg-amber-950/50 text-amber-300'
                    : 'border-amber-300 bg-amber-50 text-amber-800'
              }`}
            >
              {settings.saveHistory ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldOff className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">
                {settings.saveHistory ? 'Đang lưu lịch sử' : 'Không lưu lịch sử'}
              </span>
            </button>

            {/* Font size A- / A+ */}
            <div className={`inline-flex items-center overflow-hidden rounded-xl border text-xs ${isDark ? 'border-slate-700' : 'border-slate-200'}`}>
              <button
                type="button"
                title="Giảm cỡ chữ Phồn thể"
                onClick={() => setSettings((s) => ({ ...s, tcFontSize: Math.max(15, s.tcFontSize - 2) }))}
                className={`px-2 py-1.5 font-bold ${isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'}`}
              >
                A-
              </button>
              <span className="px-1 font-mono text-[10px] opacity-65">{settings.tcFontSize}</span>
              <button
                type="button"
                title="Tăng cỡ chữ Phồn thể"
                onClick={() => setSettings((s) => ({ ...s, tcFontSize: Math.min(34, s.tcFontSize + 2) }))}
                className={`px-2 py-1.5 font-bold ${isDark ? 'hover:bg-slate-800' : 'hover:bg-slate-100'}`}
              >
                A+
              </button>
            </div>

            <button
              type="button"
              onClick={() => startFreshBatch([])}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Đợt mới</span>
            </button>

            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <History className="h-3.5 w-3.5 text-indigo-500" />
              <span className="hidden sm:inline">Thư mục Đợt</span>
              <span className="rounded-full bg-indigo-600/15 px-1.5 py-0.5 text-[10px] font-bold text-indigo-600 dark:text-indigo-300">
                {sessions.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSettings((s) => ({ ...s, darkMode: !s.darkMode }))}
              title={isDark ? 'Chuyển sang nền Sáng' : 'Chuyển sang nền Tối'}
              className={`rounded-xl border p-1.5 ${
                isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              {isDark ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4 text-slate-700" />}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-white transition ${
                hasApiKey ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-rose-600 hover:bg-rose-700 animate-pulse'
              }`}
            >
              <Settings className="h-3.5 w-3.5" />
              <span>{hasApiKey ? 'Cài đặt AI' : 'Nhập API Key'}</span>
            </button>
          </div>
        </div>

        {/* 3-Step Progress Navigation */}
        <div className={`border-t ${isDark ? 'border-slate-800/80' : 'border-slate-200/80'}`}>
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2">
            <nav className="flex flex-1 flex-wrap items-center gap-1.5 sm:gap-2">
              {[
                { num: 1, title: '1. Tải ảnh', sub: `${items.length}/${MAX_IMAGES_PER_BATCH} ảnh`, icon: Upload },
                { num: 2, title: '2. Trích xuất & Copy Phồn Thể', sub: `${extractedCount}/${items.length} xong`, icon: FileText },
                { num: 3, title: '3. Dịch, Pinyin & Phân tích', sub: `${completedCount}/${items.length} xong`, icon: Languages },
              ].map((s, idx) => {
                const Icon = s.icon;
                const active = step === s.num;
                return (
                  <React.Fragment key={s.num}>
                    <button
                      type="button"
                      onClick={() => setStep(s.num)}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 text-left transition ${
                        active
                          ? 'border-indigo-500 bg-indigo-600 text-white shadow-sm'
                          : isDark
                            ? 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <div>
                        <div className="text-xs font-bold leading-tight">{s.title}</div>
                        <div className={`text-[10px] leading-tight ${active ? 'opacity-90' : 'opacity-60'}`}>{s.sub}</div>
                      </div>
                    </button>
                    {idx < 2 && <ArrowRight className="hidden h-3.5 w-3.5 opacity-35 sm:block" />}
                  </React.Fragment>
                );
              })}
            </nav>

            {/* Running queue status */}
            {isRunning && (
              <div className="flex items-center gap-2.5">
                <div className="w-36 sm:w-44">
                  <div className="mb-0.5 flex justify-between text-[10px] font-semibold">
                    <span>Đã xong {progressNumerator}/{items.length} ảnh</span>
                    <span>{progressPercent}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-300/40">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCancelQueue}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                >
                  <StopCircle className="h-3.5 w-3.5" /> Dừng
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      <main className="mx-auto max-w-7xl px-4 py-6">
        {/* Batch Meta Bar (Rename, Pin, Assign Folder right on Stage 1 & Stage 3) */}
        {(step === 1 || step === 3) && (
          <div className={`no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${surface}`}>
            <div className="flex flex-wrap items-center gap-2.5">
              {editingBatchTitle ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (batchTitleDraft.trim()) handleRenameSession(activeSessionId, batchTitleDraft.trim());
                    setEditingBatchTitle(false);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    autoFocus
                    value={batchTitleDraft}
                    onChange={(e) => setBatchTitleDraft(e.target.value)}
                    className={`rounded-lg border px-2.5 py-1 text-sm font-bold outline-none ${
                      isDark ? 'border-slate-700 bg-slate-950' : 'border-slate-300 bg-white'
                    }`}
                  />
                  <button type="submit" className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white">
                    Lưu
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="text-sm font-extrabold">{activeSessionName}</span>
                  <button
                    type="button"
                    title="Đổi tên đợt này"
                    onClick={() => {
                      setBatchTitleDraft(activeSessionName);
                      setEditingBatchTitle(true);
                    }}
                    className="rounded p-1 opacity-60 hover:opacity-100"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => handleTogglePinSession(activeSessionId)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                  activeSessionPinned
                    ? 'border-amber-400 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                    : isDark
                      ? 'border-slate-700 opacity-70 hover:opacity-100'
                      : 'border-slate-200 opacity-70 hover:opacity-100'
                }`}
              >
                {activeSessionPinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                {activeSessionPinned ? 'Đã ghim' : 'Ghim'}
              </button>

              {settings.saveHistory || activeSessionSaved ? (
                <div className="inline-flex items-center gap-1.5 text-xs">
                  <FolderInput className="h-3.5 w-3.5 opacity-60" />
                  <select
                    value={activeSessionFolderId || ''}
                    onChange={(e) => handleMoveSessionToFolder(activeSessionId, e.target.value || null)}
                    className={`rounded-lg border px-2 py-1 text-xs outline-none ${
                      isDark ? 'border-slate-700 bg-slate-950' : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <option value="">Chưa phân nhóm thư mục</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {getFolderBreadcrumb(f.id)}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/60 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  <ShieldOff className="h-3 w-3" /> Chế độ dịch 1 lần — Không lưu vào Lịch sử
                </span>
              )}
            </div>

            {!activeSessionSaved && !settings.saveHistory && items.length > 0 && (
              <button
                type="button"
                onClick={handleSaveCurrentToHistory}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Save className="h-3.5 w-3.5" /> Lưu đợt này vào Lịch sử
              </button>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* STAGE 1: UPLOAD MULTIPLE IMAGES & QUEUE MANAGEMENT               */}
        {/* ================================================================ */}
        {step === 1 && (
          <div className="space-y-6">
            {/* Hidden file inputs */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => {
                ingestFiles(e.target.files);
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
                ingestFiles(e.target.files);
                e.target.value = '';
              }}
            />

            {/* Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingUpload(true);
              }}
              onDragLeave={() => setIsDraggingUpload(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingUpload(false);
                ingestFiles(e.dataTransfer.files);
              }}
              className={`rounded-3xl border-2 border-dashed p-8 text-center transition sm:p-12 ${
                isDraggingUpload
                  ? 'border-indigo-500 bg-indigo-500/10'
                  : isDark
                    ? 'border-slate-700 bg-slate-900/60 hover:border-slate-600'
                    : 'border-slate-300 bg-white hover:border-indigo-400'
              }`}
            >
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600/10 text-indigo-600 dark:text-indigo-400">
                <Upload className="h-7 w-7" />
              </div>
              <h2 className="text-lg font-extrabold sm:text-xl">
                Tải ảnh Tiếng Trung Phồn Thể (<span lang="zh-Hant" className={tcFontClass}>繁體中文</span>)
              </h2>
              <p className="mx-auto mt-1.5 max-w-xl text-sm opacity-75">
                Hỗ trợ tối đa <strong>{MAX_IMAGES_PER_BATCH} ảnh/đợt</strong> (PNG, JPG, WEBP, HEIC). Nhận diện tốt chữ ngang & chữ dọc, bảng biểu, hóa đơn, sách giáo khoa, dấu mộc và ghi chú nhỏ.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                >
                  <Upload className="h-4 w-4" /> Chọn ảnh từ máy
                </button>
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                    isDark ? 'border-slate-700 bg-slate-800 hover:bg-slate-700' : 'border-slate-300 bg-slate-50 hover:bg-slate-100'
                  }`}
                >
                  <Camera className="h-4 w-4" /> Chụp từ Camera
                </button>
                <span className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${isDark ? 'border-slate-800 bg-slate-950/60' : 'border-slate-200 bg-slate-50'}`}>
                  <ClipboardPaste className="h-4 w-4 opacity-70" /> Hoặc dán ảnh bằng <kbd className="rounded border px-1 font-mono text-[10px]">Ctrl+V</kbd>
                </span>
              </div>

              <div className="mt-4 text-xs font-semibold opacity-70">
                Đã tải: <span className={items.length >= MAX_IMAGES_PER_BATCH ? 'text-rose-500' : 'text-indigo-500'}>{items.length} / {MAX_IMAGES_PER_BATCH}</span> ảnh trong đợt này
              </div>
            </div>

            {/* Batch Options + Primary Action Bar */}
            <div className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 ${surface}`}>
              <div className="space-y-2 text-sm">
                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={isSequentialDoc}
                    onChange={(e) => setIsSequentialDoc(e.target.checked)}
                    className="h-4 w-4 rounded accent-indigo-600"
                  />
                  <span>Các ảnh là <strong>trang liên tiếp của cùng 1 tài liệu</strong> (đồng nhất thuật ngữ)</span>
                </label>
                <label className="flex cursor-pointer items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={!settings.saveHistory}
                    onChange={(e) => setSettings((s) => ({ ...s, saveHistory: !e.target.checked }))}
                    className="h-4 w-4 rounded accent-amber-500"
                  />
                  <span>Chế độ <strong>dịch 1 lần (Không lưu lịch sử tra cứu)</strong></span>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmState({
                        title: 'Xóa toàn bộ ảnh trong đợt này?',
                        message: `Xóa tất cả ${items.length} ảnh hiện tại?`,
                        danger: true,
                        confirmLabel: 'Xóa hết',
                        onConfirm: () => {
                          setItems([]);
                          setActiveExtractId(null);
                        },
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/50 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-500 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-4 w-4" /> Xóa tất cả
                  </button>
                )}

                <button
                  type="button"
                  disabled={items.length === 0 || isRunning}
                  onClick={() => runBatchQueue({ mode: 'extract' })}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-sm font-semibold transition disabled:opacity-45 ${
                    isDark ? 'border-slate-700 bg-slate-800 hover:bg-slate-700' : 'border-slate-300 bg-white hover:bg-slate-100'
                  }`}
                >
                  <FileText className="h-4 w-4" /> Chỉ trích xuất (Bước 2)
                </button>

                <button
                  type="button"
                  disabled={items.length === 0 || isRunning}
                  onClick={handleStartTranslateAll}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow-md transition hover:from-indigo-700 hover:to-violet-700 disabled:opacity-45"
                >
                  <Sparkles className="h-4 w-4" />
                  Dịch ngay tất cả (Phồn thể + Việt + Pinyin + Phân tích)
                </button>
              </div>
            </div>

            {/* Thumbnail Queue */}
            {items.length > 0 && (
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold">
                    Hàng đợi ảnh ({items.length}/{MAX_IMAGES_PER_BATCH}) — Kéo thả hoặc dùng mũi tên để đổi thứ tự trang
                  </h3>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {items.map((it, idx) => (
                    <div
                      key={it.id}
                      draggable
                      onDragStart={() => setDragQueueIdx(idx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (dragQueueIdx !== null && dragQueueIdx !== idx) {
                          handleReorderItems(dragQueueIdx, idx);
                        }
                        setDragQueueIdx(null);
                      }}
                      className={`group overflow-hidden rounded-2xl border shadow-xs transition hover:shadow-md ${surface}`}
                    >
                      <div className="relative aspect-[4/3] bg-slate-900/10">
                        <img
                          src={it.thumbnailUrl || it.processedDataUrl}
                          alt={it.name}
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute top-2 left-2 rounded-lg bg-slate-950/80 px-2 py-0.5 text-[11px] font-bold text-white">
                          Ảnh {idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(it.id)}
                          title="Xóa ảnh này"
                          className="absolute top-2 right-2 rounded-lg bg-rose-600/90 p-1 text-white opacity-90 hover:bg-rose-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                        {it.crop && (
                          <span className="absolute bottom-2 left-2 rounded bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                            Đã cắt vùng
                          </span>
                        )}
                      </div>
                      <div className="space-y-2 p-2.5">
                        <div className="truncate text-xs font-semibold" title={it.name}>
                          {it.name}
                        </div>
                        <StatusPill status={it.status} progressNote={it.progressNote} isDark={isDark} />
                        <div className="flex items-center justify-between gap-1 pt-1">
                          <button
                            type="button"
                            onClick={() => setEditingImageId(it.id)}
                            className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium ${
                              isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <Crop className="h-3 w-3" /> Cắt / Xoay
                          </button>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveItem(idx, -1)}
                            title="Lên trước"
                            className="rounded-lg border border-transparent p-1 opacity-70 hover:border-slate-300 disabled:opacity-25"
                          >
                            <ChevronUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === items.length - 1}
                            onClick={() => handleMoveItem(idx, 1)}
                            title="Ra sau"
                            className="rounded-lg border border-transparent p-1 opacity-70 hover:border-slate-300 disabled:opacity-25"
                          >
                            <ChevronDown className="h-3.5 w-3.5" />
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

        {/* ================================================================ */}
        {/* STAGE 2: EXTRACT & COPY TRADITIONAL CHINESE (SPLIT-VIEW)         */}
        {/* ================================================================ */}
        {step === 2 && (
          <div className="space-y-4">
            {/* Top Toolbar */}
            <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-3.5 ${surface}`}>
              <div className="flex flex-wrap items-center gap-2">
                <label className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${isDark ? 'border-slate-700' : 'border-slate-200'}`}>
                  <input
                    type="checkbox"
                    checked={copyWithHeaders}
                    onChange={(e) => setCopyWithHeaders(e.target.checked)}
                    className="accent-indigo-600"
                  />
                  Kèm tiêu đề <code>--- Ảnh X ---</code>
                </label>
                <button
                  type="button"
                  onClick={() => handleCopy(buildPlainTraditionalText(items, copyWithHeaders), 'Đã sao chép toàn bộ chữ Phồn thể')}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                    isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Copy className="h-3.5 w-3.5" /> Copy toàn bộ (1 → {items.length})
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      buildPlainTraditionalText(items, copyWithHeaders),
                      `${activeSessionName.replace(/\s+/g, '_')}_phon_the.txt`
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                    isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Download className="h-3.5 w-3.5" /> Tải .TXT Phồn thể
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={settings.autoRunTranslate}
                    onChange={(e) => setSettings((s) => ({ ...s, autoRunTranslate: e.target.checked }))}
                    className="accent-indigo-600"
                  />
                  Tự chạy liền mạch sang Bước 3
                </label>
                <button
                  type="button"
                  disabled={items.length === 0 || isRunning}
                  onClick={() => runBatchQueue({ mode: 'translate' })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-45"
                >
                  <Languages className="h-4 w-4" /> Xác nhận & Bắt đầu Dịch / Phân tích
                </button>
              </div>
            </div>

            {items.length === 0 ? (
              <div className={`rounded-2xl border border-dashed py-16 text-center ${surface}`}>
                <p className="text-sm opacity-70">Chưa có ảnh nào. Hãy quay lại Bước 1 để tải ảnh.</p>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="mt-3 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  Quay lại Tải ảnh
                </button>
              </div>
            ) : (
              <>
                {/* Image Tabs */}
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {items.map((it, idx) => {
                    const active = activeExtractItem?.id === it.id;
                    const flagged = scanForSimplifiedChars(it.extractedText).length > 0;
                    return (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => setActiveExtractId(it.id)}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'border-indigo-500 bg-indigo-600 text-white'
                            : isDark
                              ? 'border-slate-800 bg-slate-900 hover:border-slate-700'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <span>Ảnh {idx + 1}</span>
                        {flagged && <AlertTriangle className="h-3 w-3 text-rose-400" />}
                        {it.status === 'extracting' && <Loader2 className="h-3 w-3 animate-spin" />}
                      </button>
                    );
                  })}
                </div>

                {/* Mobile Pane Switcher */}
                <div className="flex gap-2 lg:hidden">
                  <button
                    type="button"
                    onClick={() => setMobileExtractPane('image')}
                    className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${
                      mobileExtractPane === 'image' ? 'border-indigo-500 bg-indigo-600 text-white' : surface
                    }`}
                  >
                    Xem ảnh gốc
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileExtractPane('text')}
                    className={`flex-1 rounded-xl border py-2 text-xs font-semibold ${
                      mobileExtractPane === 'text' ? 'border-indigo-500 bg-indigo-600 text-white' : surface
                    }`}
                  >
                    Văn bản Phồn thể
                  </button>
                </div>

                {activeExtractItem && (
                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    {/* Left: Image Viewer */}
                    <div className={`overflow-hidden rounded-2xl border p-4 ${surface} ${mobileExtractPane === 'text' ? 'hidden lg:block' : 'block'}`}>
                      <div className="mb-3 flex items-center justify-between gap-2">
                        <div className="truncate text-sm font-bold">{activeExtractItem.name}</div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingImageId(activeExtractItem.id)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                              isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            <Crop className="h-3.5 w-3.5" /> Cắt / Xoay lại
                          </button>
                          <button
                            type="button"
                            disabled={isRunning}
                            onClick={() => runBatchQueue({ mode: 'extract', targetIds: [activeExtractItem.id] })}
                            className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                          >
                            <RefreshCw className="h-3.5 w-3.5" /> Quét lại ảnh này
                          </button>
                        </div>
                      </div>
                      <div className="max-h-[62vh] overflow-auto rounded-xl bg-slate-950/90 p-2">
                        <img
                          src={activeExtractItem.processedDataUrl}
                          alt={activeExtractItem.name}
                          className="mx-auto block h-auto max-w-full rounded-lg"
                        />
                      </div>
                      {activeExtractItem.blocks?.length > 0 && (
                        <div className="mt-3">
                          <div className="mb-1.5 text-[11px] font-bold uppercase opacity-60">Các vùng nội dung đã nhận diện</div>
                          <div className="flex flex-wrap gap-1.5">
                            {activeExtractItem.blocks.map((b, i) => (
                              <span
                                key={i}
                                className={`rounded-full border px-2 py-0.5 text-[11px] ${
                                  isDark ? 'border-slate-700 bg-slate-800' : 'border-slate-200 bg-slate-50'
                                }`}
                              >
                                {b.position_label || b.section_type}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right: Editable Traditional Chinese Editor */}
                    <div className={`flex flex-col rounded-2xl border p-4 ${surface} ${mobileExtractPane === 'image' ? 'hidden lg:flex' : 'flex'}`}>
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <StatusPill status={activeExtractItem.status} progressNote={activeExtractItem.progressNote} isDark={isDark} />
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleMergeLines(activeExtractItem.id)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                              activeExtractItem.mergeLines
                                ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                                : isDark
                                  ? 'border-slate-700 hover:bg-slate-800'
                                  : 'border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {activeExtractItem.mergeLines ? 'Đang gộp dòng gãy' : 'Giữ xuống dòng gốc'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(getEffectiveText(activeExtractItem), 'Đã sao chép văn bản Phồn thể ảnh này')
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <Copy className="h-3.5 w-3.5" /> Copy ảnh này
                          </button>
                        </div>
                      </div>

                      <div className="mb-2.5">
                        <SimplifiedWarningBanner
                          chars={scanForSimplifiedChars(activeExtractItem.extractedText)}
                          onRetryStrict={() =>
                            runBatchQueue({ mode: 'extract', targetIds: [activeExtractItem.id], forceStrict: true })
                          }
                          isDark={isDark}
                        />
                      </div>

                      <textarea
                        lang="zh-Hant"
                        value={getEffectiveText(activeExtractItem)}
                        onChange={(e) => handleUpdateExtractedText(activeExtractItem.id, e.target.value)}
                        placeholder={
                          activeExtractItem.status === 'extracting'
                            ? 'Đang trích xuất chữ Phồn thể...'
                            : 'Văn bản Tiếng Trung Phồn Thể sẽ xuất hiện ở đây. Bạn có thể sửa tay trực tiếp trước khi dịch.'
                        }
                        className={`${tcFontClass} min-h-[340px] flex-1 resize-y rounded-xl border p-3.5 leading-relaxed outline-none focus:ring-2 focus:ring-indigo-500/40 ${
                          isDark ? 'border-slate-700 bg-slate-950 text-slate-100' : 'border-slate-300 bg-slate-50 text-slate-900'
                        }`}
                        style={{ fontSize: `${settings.tcFontSize}px` }}
                      />

                      {activeExtractItem.error && (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/50 bg-rose-500/10 p-2.5 text-xs text-rose-600 dark:text-rose-300">
                          <span className="font-medium">{activeExtractItem.error}</span>
                          <button
                            type="button"
                            onClick={() => setSettingsOpen(true)}
                            className="shrink-0 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                          >
                            Kiểm tra AI / API
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ================================================================ */}
        {/* STAGE 3: TRANSLATION, VIETNAMESE ABOVE PINYIN, VOCAB & GRAMMAR   */}
        {/* ================================================================ */}
        {step === 3 && (
          <div className="space-y-5">
            {/* Export Toolbar */}
            <div className={`no-print flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border p-3.5 ${surface}`}>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCopy(buildMarkdownReport(activeSessionName, items), 'Đã copy báo cáo đầy đủ (Markdown)')}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                    isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Markdown toàn bộ
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      buildMarkdownReport(activeSessionName, items),
                      `${activeSessionName.replace(/\s+/g, '_')}.md`,
                      'text/markdown;charset=utf-8'
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                    isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Download className="h-3.5 w-3.5" /> Tải .MD
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      buildPlainTraditionalText(items, true),
                      `${activeSessionName.replace(/\s+/g, '_')}_phon_the.txt`
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                    isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" /> Tải .TXT
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      buildVocabCsv(items),
                      `${activeSessionName.replace(/\s+/g, '_')}_tu_vung.csv`,
                      'text/csv;charset=utf-8'
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                    isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" /> CSV Từ vựng
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile(
                      buildGrammarCsv(items),
                      `${activeSessionName.replace(/\s+/g, '_')}_ngu_phap.csv`,
                      'text/csv;charset=utf-8'
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                    isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5 text-violet-500" /> CSV Ngữ pháp
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                    isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Printer className="h-3.5 w-3.5" /> In / Xuất PDF
                </button>
              </div>

              <button
                type="button"
                disabled={items.length === 0 || isRunning}
                onClick={handleStartTranslateAll}
                className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-45"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isRunning ? 'animate-spin' : ''}`} /> Chạy lại toàn bộ
              </button>
            </div>

            {items.length === 0 ? (
              <div className={`rounded-2xl border border-dashed py-16 text-center ${surface}`}>
                <p className="text-sm opacity-70">Chưa có ảnh nào trong đợt này.</p>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Tới Bước 1: Tải ảnh
                </button>
              </div>
            ) : (
              <>
                {/* Result Tabs */}
                <div className="no-print flex gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setActiveResultTab('all')}
                    className={`shrink-0 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition ${
                      activeResultTab === 'all'
                        ? 'border-indigo-500 bg-indigo-600 text-white'
                        : isDark
                          ? 'border-slate-800 bg-slate-900 hover:border-slate-700'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    Xem tổng hợp toàn bộ (1 → {items.length})
                  </button>
                  {items.map((it, idx) => {
                    const active = activeResultTab === it.id;
                    const flagged = auditItemForSimplified(it).length > 0;
                    return (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => setActiveResultTab(it.id)}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'border-indigo-500 bg-indigo-600 text-white'
                            : isDark
                              ? 'border-slate-800 bg-slate-900 hover:border-slate-700'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <span>Ảnh {idx + 1}</span>
                        {flagged && <AlertTriangle className="h-3 w-3 text-rose-400" />}
                        {(it.status === 'extracting' || it.status === 'translating') && (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        )}
                        {it.status === 'done' && <Check className="h-3 w-3 text-emerald-400" />}
                      </button>
                    );
                  })}
                </div>

                {/* Result Cards */}
                <div className="space-y-6">
                  {items
                    .filter((it) => activeResultTab === 'all' || it.id === activeResultTab)
                    .map((it) => {
                      const originalIndex = items.findIndex((x) => x.id === it.id);
                      return (
                        <SingleImageResultCard
                          key={it.id}
                          item={it}
                          index={originalIndex}
                          settings={settings}
                          onToggleHanViet={() => setSettings((s) => ({ ...s, showHanViet: !s.showHanViet }))}
                          onCopy={handleCopy}
                          onRetryTranslate={(id) => runBatchQueue({ mode: 'translate', targetIds: [id] })}
                          onRetryStrictTraditional={(id) =>
                            runBatchQueue({ mode: 'both', targetIds: [id], forceStrict: true })
                          }
                          onEditImage={(id) => setEditingImageId(id)}
                          onReExtract={(id) => runBatchQueue({ mode: 'extract', targetIds: [id] })}
                          onOpenSettings={() => setSettingsOpen(true)}
                          isDark={isDark}
                        />
                      );
                    })}
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* MODALS & TOASTS */}
      <ImageEditorModal
        item={editingImageItem}
        canAddMore={items.length < MAX_IMAGES_PER_BATCH}
        onClose={() => setEditingImageId(null)}
        onApplyReplace={(patch) => editingImageItem && handleApplyImageEdit(editingImageItem.id, patch)}
        onAddCroppedAsNew={(data) => editingImageItem && handleAddCroppedAsNew(editingImageItem.id, data)}
        isDark={isDark}
      />

      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onSave={(next) => {
          setSettings(next);
          toast('Đã lưu cài đặt AI / API.');
        }}
        onClose={() => setSettingsOpen(false)}
        onCopy={handleCopy}
        isDark={isDark}
      />

      <HistoryModal
        open={historyOpen}
        sessions={sessions}
        folders={folders}
        activeSessionId={activeSessionId}
        onClose={() => setHistoryOpen(false)}
        onLoadSession={handleLoadSession}
        onDeleteSession={handleDeleteSession}
        onRenameSession={handleRenameSession}
        onTogglePinSession={handleTogglePinSession}
        onMoveSessionToFolder={handleMoveSessionToFolder}
        onReorderSession={handleReorderSession}
        onCreateFolder={handleCreateFolder}
        onRenameFolder={handleRenameFolder}
        onChangeFolderColor={handleChangeFolderColor}
        onTogglePinFolder={handleTogglePinFolder}
        onMoveFolder={handleMoveFolder}
        onReorderFolder={handleReorderFolder}
        onDeleteFolder={handleDeleteFolder}
        onClearAllHistory={handleClearAllHistory}
        onExportSessionMd={(sess) =>
          downloadFile(
            buildMarkdownReport(sess.name, sess.items || []),
            `${(sess.name || 'dot_dich').replace(/\s+/g, '_')}.md`,
            'text/markdown;charset=utf-8'
          )
        }
        isDark={isDark}
      />

      <ConfirmModal state={confirmState} onClose={() => setConfirmState(null)} isDark={isDark} />
      <ToastStack toasts={toasts} onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))} />
    </div>
  );
}
