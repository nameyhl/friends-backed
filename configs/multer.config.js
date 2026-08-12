import multer from "multer";
import fs from "fs";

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
  file.originalname = Buffer.from(file.originalname, "latin1").toString("utf8");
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
    const filename = file.fieldname + "-" + Date.now() + file.originalname;
    cb(null, filename);
  }
});

export const avatarMulter = multer.diskStorage({
  destination: (req, file, cb) => {
    // 1、判断有没有circleMapId文件夹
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
    const filename = `${Date.now()}-${req.user.username}-${file.originalname}`;
    // 将文件名添加到路径名之后
    req.avatar += `/${filename}`;
    cb(null, filename);
  }
});
