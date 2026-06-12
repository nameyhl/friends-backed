import Response from "../configs/response.js";

/**
 * 参数验证中间件
 * @param {*} req 请求对象
 * @param {*} res 响应对象
 * @param {*} next 下一个中间件
 */
class ValidateMiddleware {
  /**
   * 验证请求参数
   * @param {*} req 请求对象
   * @param {*} res 响应对象
   * @param {*} next 下一个中间件
   */
  validate(rule, field = "body") {
    return (req, res, next) => {
      let nullFields = [];
      let invalidFields = [];
      const value = req[field];
      for (let item in rule) {
        if (rule[item].required && !value[item]) {
          nullFields.push(item);
        }
        if (rule[item].validate && !rule[item].validate(value[item])) {
          invalidFields.push(item);
        }
      }

      let errorMessage = "";
      if (nullFields.length > 0) {
        errorMessage += `参数错误, ${nullFields.join(",")}是必填项 `;
      }
      if (invalidFields.length > 0) {
        errorMessage += `${invalidFields.join(",")}无效`;
      }

      if (nullFields.length > 0 || invalidFields.length > 0) {
        return new Response(res).error(errorMessage);
      }
      next();
    };
  }
}

export default ValidateMiddleware;
