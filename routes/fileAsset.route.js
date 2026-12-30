import express from "express";
import crypto from "crypto";
import FileBlobDao from "../dao/fileBlob.dao.js";

const fileBlobDao = new FileBlobDao();
const router = express.Router();

const MIME_BY_EXT = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".bmp": "image/bmp",
  ".svg": "image/svg+xml",
};

/**
 * 根据扩展名推断 Content-Type
 * @param {*} filePath 路径
 */
function guessMime(filePath) {
  const matched = String(filePath || "").toLowerCase().match(/\.[0-9a-z]+$/);
  return matched ? MIME_BY_EXT[matched[0]] || "application/octet-stream" : "application/octet-stream";
}

/**
 * 图片读取：优先从数据库 file_blobs 输出；未命中则 next() 交给后面的磁盘静态兜底。
 * 挂在 /file 前缀上，因此 req.path 是去掉 /file 之后的相对路径。
 */
router.use(async (req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") return next();

  try {
    const publicPath = `/file${req.path}`;
    const blob = await fileBlobDao.findByPath(publicPath);
    if (!blob || !blob.data) return next();

    const data = Buffer.isBuffer(blob.data) ? blob.data : Buffer.from(blob.data);
    const mimeType = blob.mimeType || guessMime(publicPath);
    // 文件名含时间戳，内容不会变，可长缓存
    const etag = `"${crypto.createHash("md5").update(data).digest("hex")}"`;

    res.setHeader("Content-Type", mimeType);
    res.setHeader("Content-Length", data.length);
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.setHeader("ETag", etag);
    res.setHeader("X-Content-Type-Options", "nosniff");

    if (req.headers["if-none-match"] === etag) {
      res.status(304).end();
      return;
    }
    if (req.method === "HEAD") {
      res.status(200).end();
      return;
    }
    res.end(data);
  } catch (error) {
    // 数据库异常不应阻断图片访问：交给静态兜底
    next();
  }
});

export default router;
