import fs from "fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { resolveUploadPath } from "./file.js";

// 750 宽长图的尺寸与排版常量，与前端弹窗视觉保持一致
const WIDTH = 750;
const PADDING = 60;
const GRID_TOP = 1040;
const GRID_GAP = 18;
const STORE_LINE_HEIGHT = 46;
const MAX_PHOTOS = 9;
const MAX_STORES = 9;
const MIN_HEIGHT = 2000;

const roundRect = (ctx, x, y, width, height, radius) => {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
};

// 超宽文本截断加省略号，避免长图文字溢出
const fitText = (ctx, text, maxWidth) => {
  const content = String(text ?? "");
  if (ctx.measureText(content).width <= maxWidth) return content;
  let result = content;
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result}…`;
};

const buildStatItems = report => [
  { label: "点亮地点", value: `${Number(report.pointCount) || 0}个` },
  { label: "足迹照片", value: `${Number(report.photoCount) || 0}张` },
  { label: "一起活动", value: `${Number(report.activityCount) || 0}场` },
  { label: "收藏店铺", value: `${Number(report.storeCount) || 0}家` },
  { label: "最常出现", value: report.topCity || "—" },
  {
    label: "最活跃月份",
    value: report.topMonth ? `${report.topMonth} 月` : "—",
  },
];

const loadPhotoImage = async photo => {
  const src = photo?.thumbPath || photo?.path;
  if (!src) return null;
  try {
    if (/^https?:\/\//i.test(src)) {
      return await loadImage(src);
    }
    const filePath = resolveUploadPath(src);
    if (!fs.existsSync(filePath)) return null;
    return await loadImage(fs.readFileSync(filePath));
  } catch (error) {
    // 单张照片加载失败时画占位块，不影响整张长图
    return null;
  }
};

/**
 * 生成年度足迹报告长图（D6-2）
 * @param {*} report 年度报告数据（getFootprintReport 的返回值）
 * @returns {Promise<{buffer: Buffer, width: number, height: number}>} PNG 与尺寸
 */
export async function buildFootprintPoster(report = {}) {
  const photos = Array.isArray(report.photos)
    ? report.photos.slice(0, MAX_PHOTOS)
    : [];
  const storeNames = (report.stores || [])
    .map(item => item.name)
    .filter(Boolean);
  const storeCount = Number(report.storeCount) || storeNames.length;
  // 最多逐行展示 9 家，其余用「等 N 家」收尾
  const shownStores = storeNames.slice(0, MAX_STORES);
  const hasMoreStores = storeCount > shownStores.length;

  const photoRows = Math.ceil(photos.length / 3);
  const size = (WIDTH - PADDING * 2 - GRID_GAP * 2) / 3;
  const gridBottom = photos.length
    ? GRID_TOP + photoRows * size + (photoRows - 1) * GRID_GAP
    : GRID_TOP + 40;
  const storeTitleY = gridBottom + 70;
  const storeStartY = storeTitleY + 52;
  const storeLineCount = shownStores.length + (hasMoreStores ? 1 : 0);
  const storesBottom = storeLineCount
    ? storeStartY + (storeLineCount - 1) * STORE_LINE_HEIGHT
    : storeTitleY;
  const footerLineY = Math.max(storesBottom + 70, 1850);
  // 店铺/照片较多时自动加高长图，避免内容被截断
  const height = Math.max(MIN_HEIGHT, footerLineY + 150);

  const canvas = createCanvas(WIDTH, height);
  const ctx = canvas.getContext("2d");

  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, "#faf6ef");
  bg.addColorStop(1, "#f3ebe0");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, WIDTH, height);

  ctx.fillStyle = "#d96c3f";
  ctx.fillRect(PADDING, 92, 64, 4);

  ctx.fillStyle = "#a79a8b";
  ctx.font = '24px "Noto Sans SC", sans-serif';
  ctx.fillText("老友记 · 年度足迹报告", PADDING, 150);

  ctx.fillStyle = "#2b2622";
  ctx.font = 'bold 96px "Noto Serif SC", serif';
  ctx.fillText(String(report.year || ""), PADDING, 262);

  ctx.fillStyle = "#6b6157";
  ctx.font = '28px "Noto Sans SC", sans-serif';
  ctx.fillText("那些一起走过的路，都还在。", PADDING, 316);

  ctx.strokeStyle = "#e8dfd2";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PADDING, 360);
  ctx.lineTo(WIDTH - PADDING, 360);
  ctx.stroke();

  const statItems = buildStatItems(report);
  const colWidth = (WIDTH - PADDING * 2) / 2;
  const rowHeight = 170;
  const startY = 460;
  statItems.forEach((item, index) => {
    const col = index % 2;
    const row = Math.floor(index / 2);
    const x = PADDING + col * colWidth;
    const y = startY + row * rowHeight;
    ctx.fillStyle = "#2b2622";
    ctx.font = 'bold 56px "Noto Serif SC", serif';
    ctx.fillText(fitText(ctx, item.value, colWidth - 12), x, y);
    ctx.fillStyle = "#a79a8b";
    ctx.font = '24px "Noto Sans SC", sans-serif';
    ctx.fillText(item.label, x, y + 42);
  });

  ctx.fillStyle = "#6b6157";
  ctx.font = 'bold 30px "Noto Serif SC", serif';
  ctx.fillText("这一年的画面", PADDING, GRID_TOP - 40);

  if (photos.length) {
    const images = await Promise.all(photos.map(loadPhotoImage));
    images.forEach((img, index) => {
      const col = index % 3;
      const row = Math.floor(index / 3);
      const x = PADDING + col * (size + GRID_GAP);
      const y = GRID_TOP + row * (size + GRID_GAP);
      if (!img) {
        ctx.save();
        roundRect(ctx, x, y, size, size, 16);
        ctx.fillStyle = "#eee4d7";
        ctx.fill();
        ctx.restore();
        return;
      }
      const ratio = Math.max(size / img.width, size / img.height);
      const drawWidth = img.width * ratio;
      const drawHeight = img.height * ratio;
      ctx.save();
      roundRect(ctx, x, y, size, size, 16);
      ctx.clip();
      ctx.drawImage(
        img,
        x + (size - drawWidth) / 2,
        y + (size - drawHeight) / 2,
        drawWidth,
        drawHeight
      );
      ctx.restore();
    });
  } else {
    ctx.fillStyle = "#a79a8b";
    ctx.font = '26px "Noto Sans SC", sans-serif';
    ctx.fillText("这一年还没有留下照片", PADDING, GRID_TOP + 40);
  }

  // 店铺逐行展示，避免多家店铺被拼成一行后截断
  ctx.fillStyle = "#6b6157";
  ctx.font = 'bold 30px "Noto Serif SC", serif';
  ctx.fillText("去过的店铺", PADDING, storeTitleY);

  if (shownStores.length) {
    ctx.font = '24px "Noto Sans SC", sans-serif';
    shownStores.forEach((name, index) => {
      const y = storeStartY + index * STORE_LINE_HEIGHT;
      ctx.fillStyle = "#d96c3f";
      ctx.fillText(`${index + 1}.`, PADDING, y);
      ctx.fillStyle = "#2b2622";
      ctx.fillText(
        fitText(ctx, name, WIDTH - PADDING * 2 - 40),
        PADDING + 40,
        y
      );
    });
    if (hasMoreStores) {
      ctx.fillStyle = "#a79a8b";
      ctx.fillText(
        `等 ${storeCount} 家`,
        PADDING,
        storeStartY + shownStores.length * STORE_LINE_HEIGHT
      );
    }
  } else {
    ctx.fillStyle = "#a79a8b";
    ctx.font = '26px "Noto Sans SC", sans-serif';
    ctx.fillText("这一年还没有收藏店铺", PADDING, storeStartY);
  }

  ctx.strokeStyle = "#e8dfd2";
  ctx.beginPath();
  ctx.moveTo(PADDING, footerLineY);
  ctx.lineTo(WIDTH - PADDING, footerLineY);
  ctx.stroke();
  ctx.fillStyle = "#a79a8b";
  ctx.font = '24px "Noto Sans SC", sans-serif';
  ctx.fillText("在熟悉的地方，和老朋友再走一遍", PADDING, footerLineY + 58);

  return {
    buffer: canvas.toBuffer("image/png"),
    width: WIDTH,
    height,
  };
}
