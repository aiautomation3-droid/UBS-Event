import * as analyticsService from "./analytics.service.js";

export async function getOverview(_req, res, next) {
  try {
    const data = await analyticsService.getAdminOverview();
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function getCategories(_req, res, next) {
  try {
    const data = await analyticsService.getCategoriesOverview();
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
}
