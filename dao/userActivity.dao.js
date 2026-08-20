import BaseModel from "../models/base.model.js";

class ActivityModel extends BaseModel {
  constructor() {
    super("user_activity");
    this.viewName = "user_activity_view";
  }
}

export default ActivityModel;
