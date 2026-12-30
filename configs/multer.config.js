import multer from "multer";
import fs from "fs";

// 文件名转utf8编码
export const utf8FileName = filename => {
  return Buffer.from(filename, "latin1").toString("utf8");
};

// 允许上传的图片 MIME 类型
const allowedImageMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "image/bmp",
  "image/svg+xml"
];

// 允许上传的图片扩展名
const allowedImageExtensions = [
  ".jpg",
  ".jpeg",
  ".png",
  ".gif",
  ".webp",
  ".bmp",
  ".svg"
];

/**
 * 图片文件类型过滤器
 * 只允许上传常见的图片格式文件
 */
export const imageFileFilter = (req, file, cb) => {
  // multer/busboy 默认以 latin1 编码处理文件名，需转为 UTF-8 避免中文乱码
  file.originalname = utf8FileName(file.originalname);
  const extname = file.originalname.toLowerCase().match(/\.[0-9a-z]+$/);
  const fileExt = extname ? extname[0] : "";

  if (
    allowedImageMimeTypes.includes(file.mimetype) &&
    allowedImageExtensions.includes(fileExt)
  ) {
    cb(null, true);
  } else {
    cb(
      new Error("仅支持上传 jpg/jpeg/png/gif/webp/bmp/svg 格式的图片文件"),
      false
    );
  }
};

/**
 * 生成落库用的文件名：字段名-时间戳-随机串.扩展名
 * 说明：不使用原始中文文件名，避免 URL 编码与重名问题
 * @param {*} file multer 文件对象
 */
export const buildStoredFileName = file => {
  const matched = String(file.originalname || "").toLowerCase().match(/\.[0-9a-z]+$/);
  const ext = matched ? matched[0] : "";
  const random = Math.random().toString(36).slice(2, 10);
  return `${file.fieldname || "file"}-${Date.now()}-${random}${ext}`;
};

// 图片内存存储：图片二进制最终写入数据库，不落磁盘（平台实例回收会清空 /tmp）
export const imageMemoryStorage = multer.memoryStorage();

// 常用图片
export const multerStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    // 1、判断有没有circleMapId文件夹
    const circleMapId = req.body.circleMapId;
    const uploadDir = process.env.UPLOAD_DIR || "./uploads";
    const circleMapDir = `${uploadDir}/${circleMapId}`;
    // 2、如果不存在，创建它
    if (!fs.existsSync(circleMapDir)) {
      fs.mkdirSync(circleMapDir, { recursive: true });
    }
    // 3、返回circleMapDir
    cb(null, circleMapDir); //确保存在这个文件夹
  },
  filename: (req, file, cb) => {
    const filename =
      utf8FileName(file.fieldname) +
      "-" +
      Date.now() +
      utf8FileName(file.originalname);
    cb(null, filename);
  }
});

// 用户头像
export const avatarMulter = multer.diskStorage({
  destination: (req, file, cb) => {
    // 设置上传目录
    const uploadDir = process.env.UPLOAD_DIR || "./uploads";
    // 2、获取userId
    const userId = req.user.id;
    const avatarDir = `${uploadDir}/avatar/${userId}`;
    // 3、是否上传过头像，如果不存在，创建它
    if (!fs.existsSync(avatarDir)) {
      fs.mkdirSync(avatarDir, { recursive: true });
    }

    // 将路径名复制给req.avatar
    req.avatar = avatarDir;
    // 4、返回avatarDir
    cb(null, avatarDir); //确保存在这个文件夹
  },
  filename: (req, file, cb) => {
    const filename =
      utf8FileName(file.fieldname) +
      "-" +
      Date.now() +
      utf8FileName(req.user.username + file.originalname);
    // 将文件名添加到路径名之后
    req.avatar += `/${filename}`;
    cb(null, filename);
  }
});

// 活动相册图片（D3-1/A21）：uploads/activity/{activityId}/album/
export const activityPhotoMulter = multer.diskStorage({
  destination: (req, file, cb) => {
    const activityId = req.params.id;
    const uploadDir = process.env.UPLOAD_DIR || "./uploads";
    const albumDir = `${uploadDir}/activity/${activityId}/album`;
    if (!fs.existsSync(albumDir)) {
      fs.mkdirSync(albumDir, { recursive: true });
    }
    cb(null, albumDir);
  },
  filename: (req, file, cb) => {
    const extname = file.originalname.toLowerCase().match(/\.[0-9a-z]+$/);
    const fileExt = extname ? extname[0] : "";
    const random = Math.random().toString(36).slice(2, 10);
    cb(null, `${file.fieldname}-${Date.now()}-${random}${fileExt}`);
  }
});

// 活动封面图片
export const activityMulter = multer.diskStorage({
  destination: (req, file, cb) => {
    // 1、获取 circleId（优先来自请求头 x-circle-id，由 CircleIdMiddleware 挂载）
    const circleId = req.circleId || req.body.circleId || "default";
    const uploadDir = process.env.UPLOAD_DIR || "./uploads";
    const circleDir = `${uploadDir}/activity/${circleId}`;
    // 2、如果不存在，创建它
    if (!fs.existsSync(circleDir)) {
      fs.mkdirSync(circleDir, { recursive: true });
    }
    // 先保存目录，filename 中再拼文件名
    req.body.cover = circleDir;
    // 3、返回circleDir
    cb(null, circleDir);
  },
  filename: (req, file, cb) => {
    const filename =
      utf8FileName(file.fieldname) +
      "-" +
      Date.now() +
      utf8FileName(file.originalname);
    // 将文件名追加到 req.cover，得到完整磁盘路径
    if (req.body.cover) req.body.cover += `/${filename}`;
    cb(null, filename);
  }
});
