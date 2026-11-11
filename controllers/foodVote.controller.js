import FoodVoteService from "../services/foodVote.service.js";
import AiActionService from "../services/aiAction.service.js";
import Response from "../configs/response.js";
import LoggerConfig from "../configs/logger.config.js";
import { isBizError } from "../configs/errors.js";

const logger = new LoggerConfig();

/**
 * 吃什么投票接口（D4-1 / D4-2）
 */
class FoodVoteController {
  constructor() {
    this.foodVoteService = new FoodVoteService();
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
   * 发起投票
   */
  async createVote(req, res) {
    const actionId = req.headers["x-ai-action-id"];
    try {
      let { title, optionIds, stores, participants, deadlineHours, circleMapId } = req.body;
      if (actionId) {
        const action = await this.aiActionService.assertConfirmable({
          id: String(actionId),
          userId: req.user.id,
          circleId: req.circleId,
          type: "create_food_vote"
        });
        title = action.payload.title;
        optionIds = action.payload.storeIds;
        stores = null;
        participants = null;
        deadlineHours = action.payload.deadlineHours;
        circleMapId = null;
      }
      const result = await this.foodVoteService.createVote({
        circleId: req.circleId,
        creatorId: req.user.id,
        title,
        optionIds,
        stores,
        participants,
        deadlineHours,
        circleMapId
      });
      if (actionId) {
        await this.aiActionService.confirm({
          id: String(actionId),
          userId: req.user.id,
          circleId: req.circleId,
          entityId: result?.id
        });
      }
      return new Response(res).success(result);
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  /**
   * 投票列表
   */
  async getVoteList(req, res) {
    try {
      const { status, page, size } = req.query;
      const result = await this.foodVoteService.listVotes({
        circleId: req.circleId,
        userId: req.user.id,
        status,
        page,
        size
      });
      return new Response(res).success(result);
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  /**
   * 投票详情
   */
  async getVoteDetail(req, res) {
    try {
      const result = await this.foodVoteService.getVoteDetail({
        voteId: req.params.id,
        circleId: req.circleId,
        userId: req.user.id
      });
      return new Response(res).success(result);
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  /**
   * 投票/改票
   */
  async chooseOption(req, res) {
    try {
      const result = await this.foodVoteService.chooseOption({
        voteId: req.params.id,
        circleId: req.circleId,
        userId: req.user.id,
        optionId: req.body.optionId
      });
      return new Response(res).success(result);
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  /**
   * 结束投票
   */
  async closeVote(req, res) {
    try {
      const result = await this.foodVoteService.closeVote({
        voteId: req.params.id,
        circleId: req.circleId,
        userId: req.user.id,
        role: req.circleRole
      });
      return new Response(res).success(result);
    } catch (error) {
      return this.handleError(res, error);
    }
  }
}

export default FoodVoteController;
