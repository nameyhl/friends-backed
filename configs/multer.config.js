import multer from "multer";

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, process.env.UPLOAD_DIR || "./uploads"); //确保存在这个文件夹
  },
  filename: (req, file, cb) => {
    console.log('destination called, file:', file);
    const filename = file.fieldname + "-" + Date.now() + file.originalname;
    cb(null, filename);
  }
});

export default multer({ storage });
