import Response from '../configs/resopnse.js';

class FileController {

  // 上传文件
  async upload(req, res) {
    try {
      await this.multer(req, res);
      new Response(res).success({ message: '文件上传成功', filename: req.file.filename });
    } catch (error) {
      new Response(res).error(error.message);
    }
  }
}

export default FileController;
