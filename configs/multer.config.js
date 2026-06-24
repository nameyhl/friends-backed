import multer from "multer";
import fs from "fs";

const storage = multer.diskStorage({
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
    console.log("destination called, file:", file);
    const filename = file.fieldname + "-" + Date.now() + file.originalname;
    cb(null, filename);
  }
});

export default multer({ storage });
