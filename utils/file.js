import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let uploadDir = path.resolve(
  __dirname,
  "..",
  process.env.UPLOAD_DIR || "./uploads"
);

/**
 * 把 /file/xxx 形式的访问路径解析为上传目录下的绝对路径
 * @param {string} filePath 访问路径或相对路径
 * @returns {string} 绝对路径
 */
export function resolveUploadPath(filePath = "") {
  return path.resolve(uploadDir, String(filePath).replace(/^\/?file\//, ""));
}

export async function deleteFile(filePath) {
  try {
    const fullPath = path.resolve(uploadDir, filePath.replace(/\/file\//, ""));
    if (fs.existsSync(fullPath)) {
      await fs.promises.unlink(fullPath);
      return true;
    }
    return false;
  } catch (error) {
    throw error;
  }
}

export async function deleteDirectory(dirPath) {
  try {
    const fullPath = path.resolve(uploadDir, dirPath);
    if (fs.existsSync(fullPath)) {
      const files = await fs.promises.readdir(fullPath);
      for (const file of files) {
        const filePath = path.join(fullPath, file);
        const stats = await fs.promises.stat(filePath);
        if (stats.isDirectory()) {
          await deleteDirectory(filePath);
        } else {
          await fs.promises.unlink(filePath);
        }
      }
      await fs.promises.rmdir(fullPath);
      return true;
    }
    return false;
  } catch (error) {
    throw error;
  }
}

export async function deleteFilesByPaths(filePaths) {
  try {
    for (const filePath of filePaths) {
      await deleteFile(filePath);
    }
    return true;
  } catch (error) {
    throw error;
  }
}

export async function deleteFilesByCircleMapId(circleMapId) {
  try {
    const dirPath = circleMapId;
    return await deleteDirectory(dirPath);
  } catch (error) {
    throw error;
  }
}
