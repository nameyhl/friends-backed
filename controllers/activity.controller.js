import ActivityService from "../services/activity.service.js";
import AiActionService from "../services/aiAction.service.js";
import Response from "../configs/response.js";
import LoggerConfig from "../configs/logger.config.js";
const logger = new LoggerConfig();
import { isBizError } from "../configs/errors.js";

class ActivityController {
  constructor() {
    this.ActivityService = new ActivityService();
    this.aiActionService = new AiActionService();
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
    logger.error(error);
    return new Response(res).error(error.message);
  }

  /**
   * 新增活动（携带 x-ai-action-id 时以 ai_action 提议内容为准）
   */
  async addActivity(req, res) {
    const actionId = req.headers["x-ai-action-id"];
    try {
      if (actionId) {
        const action = await this.aiActionService.assertConfirmable({
          id: String(actionId),
          userId: req.user.id,
          circleId: req.circleId,
          type: "create_activity"
        });
        const payload = action.payload;
        req.body = {
          ...req.body,
          name: payload.name,
          startTime: payload.startTime,
          endTime: payload.endTime,
          location: payload.location,
          locationLngLat:
            payload.lng !== null && payload.lat !== null
              ? `${payload.lng},${payload.lat}`
              : "",
          type: payload.type,
          detail: payload.detail,
          invitees: payload.inviteeIds
        };
      }
      const activity = await this.ActivityService.addActivity(req);
      if (actionId) {
        await this.aiActionService.confirm({
          id: String(actionId),
          userId: req.user.id,
          circleId: req.circleId,
          entityId: activity?.id
        });
      }
      return new Response(res).success(activity);
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  async getActivityList(req, res) {
    try {
      const activityList = await this.ActivityService.getActivityList(
        req.circleId
      );
      return new Response(res).success(activityList);
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  async getUnReadActivityList(req, res) {
    try {
      let params = {
        userId: req.user.id,
        circleId: req.circleId
      };
      const activityList = await this.ActivityService.getUnReadActivityList(
        params
      );
      return new Response(res).success(activityList);
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  async readActivity(req, res) {
    try {
      const activity = await this.ActivityService.readActivity(
        req.params.id,
        req.user.id
      );
      return new Response(res).success(activity);
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  async arriveActivity(req, res) {
    try {
      const activity = await this.ActivityService.arriveActivity(
        req.params.id,
        req.user.id
      );
      return new Response(res).success(activity);
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  /**
   * 活动详情（A19）
   */
  async getActivityDetail(req, res) {
    try {
      const result = await this.ActivityService.getActivityDetail(
        req.params.id,
        req.circleId,
        req.user?.id,
        req.circleRole
      );
      return new Response(res).success(result);
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  /**
   * 活动相册列表（A20）
   */
  async getActivityPhotos(req, res) {
    try {
      const result = await this.ActivityService.getActivityPhotos(
        req.params.id,
        {
          circleId: req.circleId,
          userId: req.user?.id,
          role: req.circleRole,
          query: req.query,
        }
      );
      return new Response(res).success(result);
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  /**
   * 上传活动照片（A21）
   */
  async addActivityPhoto(req, res) {
    try {
      const result = await this.ActivityService.addActivityPhoto(req.params.id, {
        circleId: req.circleId,
        userId: req.user?.id,
        files: req.files,
        body: req.body,
      });
      return new Response(res).success(result);
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  /**
   * 删除活动照片（A22）
   */
  async removeActivityPhoto(req, res) {
    try {
      const result = await this.ActivityService.removeActivityPhoto(
        req.params.id,
        {
          circleId: req.circleId,
          userId: req.user?.id,
          role: req.circleRole,
        }
      );
      return new Response(res).success(result);
    } catch (error) {
      return this.handleError(res, error);
    }
  }
}

export default ActivityController;
