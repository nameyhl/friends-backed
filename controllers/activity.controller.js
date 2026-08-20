import ActivityService from "../services/activity.service.js";
import Response from "../configs/response.js";
import LoggerConfig from "../configs/logger.config.js";
const logger = new LoggerConfig();
class ActivityController {
  constructor() {
    this.ActivityService = new ActivityService();
  }

  async addActivity(req, res) {
    try {
      const activity = await this.ActivityService.addActivity(req);
      return new Response(res).success(activity);
    } catch (error) {
      logger.error(error);
      return new Response(res).error(error.message);
    }
  }

  async getActivityList(req, res) {
    try {
      const activityList = await this.ActivityService.getActivityList(
        req.circleId
      );
      return new Response(res).success(activityList);
    } catch (error) {
      logger.error(error);
      return new Response(res).error(error.message);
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
      logger.error(error);
      return new Response(res).error(error.message);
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
      logger.error(error);
      return new Response(res).error(error.message);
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
      logger.error(error);
      return new Response(res).error(error.message);
    }
  }
}

export default ActivityController;
