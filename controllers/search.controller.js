import SearchService from "../services/search.service.js";
import Response from "../configs/response.js";
import LoggerConfig from "../configs/logger.config.js";
import { isBizError } from "../configs/errors.js";

const logger = new LoggerConfig();

/**
 * 全局搜索控制器（D9-1）
 */
class SearchController {
  constructor() {
    this.searchService = new SearchService();
  }

  /**
   * 全局搜索（圈子ID从请求头 x-circle-id 获取）
   * @param {*} req 请求对象（query.keyword）
   * @param {*} res 响应对象
   */
  async search(req, res) {
    try {
      const result = await this.searchService.search({
        circleId: req.circleId,
        userId: req.user?.id,
        keyword: req.query.keyword,
      });
      new Response(res).success(result);
    } catch (error) {
      this.handleError(res, error);
    }
  }

  /**
   * 统一错误响应：业务异常按错误码返回，其余按 500
   * @param {*} res 响应对象
   * @param {*} error 错误对象
   */
  handleError(res, error) {
    if (isBizError(error)) {
      return new Response(res).fail(error.bizCode, error.message, error.data);
    }
    logger.logError(error.message);
    return new Response(res).error(error.message);
  }
}

export default SearchController;
