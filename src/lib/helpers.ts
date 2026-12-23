import { Item, ItemType } from '../types';

const BT_REGEX = /^(24|25|26)BT(\d{3,4})$/;

/**
 * Strips whitespace, uppercases, and validates BT ID format (24BT/25BT/26BT + 3 or 4 non-zero digits).
 * Zero-pads 3-digit inputs to 4 digits so they align with the backend's 4-digit check.
 */
export function parseStudentId(raw: string): string | null {
  const cleaned = raw.replace(/\s+/g, '').toUpperCase();
  const match = BT_REGEX.exec(cleaned);
  if (!match) return null;
  const digits = match[2];
  if (/^0+$/.test(digits)) return null;
  return `${match[1]}BT${digits.padStart(4, '0')}`;
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function timeAgo(iso: string): string {
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMo = Math.floor(diffDay / 30);
  if (diffMo < 12) return `${diffMo}mo ago`;
  return `${Math.floor(diffMo / 12)}y ago`;
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  const d = new Date(dateStr.includes('T') ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function titleWords(title: string): Set<string> {
  const stopWords = new Set(['the', 'and', 'for', 'with', 'near', 'from', 'lost', 'found', 'my', 'a', 'an', 'in', 'on', 'at', 'of', 'to']);
  const tokens = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stopWords.has(w));
  return new Set(tokens);
}

export interface ScoredMatch {
  item: Item;
  score: number;
  sameLocation: boolean;
  sharedWords: string[];
}

export function findPossibleMatches(
  target: { id?: string; type: ItemType; category: string; location: string; title: string },
  allItems: Item[]
): ScoredMatch[] {
  if (!target.category) return [];
  const oppositeType: ItemType = target.type === 'lost' ? 'found' : 'lost';
  const targetWords = titleWords(target.title);
  const targetLoc = target.location.trim().toLowerCase();

  const scored: ScoredMatch[] = [];

  for (const candidate of allItems) {
    if (target.id && candidate.id === target.id) continue;
    if (candidate.status !== 'open') continue;
    if (candidate.type !== oppositeType) continue;
    if (candidate.category !== target.category) continue;

    let score = 0;
    const sameLocation = Boolean(
      targetLoc && candidate.location.trim().toLowerCase() === targetLoc
    );
    if (sameLocation) score += 2;

    const candidateWords = titleWords(candidate.title);
    const sharedWords: string[] = [];
    for (const word of targetWords) {
      if (candidateWords.has(word)) {
        sharedWords.push(word);
        score += 1;
      }
    }

    if (score > 0) {
      scored.push({ item: candidate, score, sameLocation, sharedWords });
    }
  }

  return scored
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return new Date(b.item.createdAt).getTime() - new Date(a.item.createdAt).getTime();
    })
    .slice(0, 3);
}

/**
 * Resizes an image file to fit within maxEdge px and returns base64 JPEG data without the data URL prefix.
 */
export function compressImageToJpegBase64(file: File, maxEdge = 800, quality = 0.82): Promise<{ base64: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please choose a valid image file.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not load the selected image.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxEdge || height > maxEdge) {
          if (width >= height) {
            height = Math.round((height * maxEdge) / width);
            width = maxEdge;
          } else {
            width = Math.round((width * maxEdge) / height);
            height = maxEdge;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image compression is not available in this browser.'));
          return;
        }

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const commaIdx = dataUrl.indexOf(',');
        if (commaIdx === -1) {
          reject(new Error('Failed to encode image.'));
          return;
        }
        resolve({
          base64: dataUrl.slice(commaIdx + 1),
          previewUrl: dataUrl,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function buildItemShareUrl(itemId: string): string {
  const base = `${window.location.origin}${window.location.pathname}${window.location.search}`;
  return `${base}#item-${encodeURIComponent(itemId)}`;
}

export async function shareItem(item: Item): Promise<'shared' | 'copied' | 'failed'> {
  const url = buildItemShareUrl(item.id);
  const label = item.type === 'lost' ? 'Lost' : 'Found';
  const shareText = `${label}: ${item.title} (${item.location})`;

  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: `Campus Lost & Found — ${item.title}`,
        text: shareText,
        url,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'failed';
      }
      // Fall through to copy
    }
  }

  const copied = await copyToClipboard(url);
  return copied ? 'copied' : 'failed';
}

export function csvCell(value: unknown): string {
  let str = String(value ?? '');
  // Neutralize CSV formula injection per requirements
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function exportItemsCsv(items: Item[]): void {
  const headers = [
    'ID',
    'Type',
    'Status',
    'Title',
    'Category',
    'Description',
    'Location',
    'Date',
    'Poster Name',
    'Email',
    'Phone',
    'Holding',
    'Place',
    'Department',
    'Student ID',
    'Flags',
    'Likes',
    'Comments Count',
    'Created At',
    'Photo URL',
  ];

  const rows = items.map((item) =>
    [
      item.id,
      item.type,
      item.status,
      item.title,
      item.category,
      item.description,
      item.location,
      item.date,
      item.name,
      item.email,
      item.phone,
      item.holding,
      item.place,
      item.department,
      item.studentId || '',
      item.flags ?? 0,
      item.likes,
      item.comments.length,
      item.createdAt,
      item.photo,
    ]
      .map(csvCell)
      .join(',')
  );

  const csv = [headers.map(csvCell).join(','), ...rows].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `campus-lost-found-${todayIsoDate()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
