import {
  login,
  me,
  refreshSession,
} from "./auth.service.js";
import { success } from "../../shared/utils/response.js";

export async function loginController(req, res, next) {
  try {
    const { username, password } = req.validated;
    const result = await login(username, password);

    return success(
      res,
      result,
      "Login successful.",
    );
  } catch (error) {
    return next(error);
  }
}

export async function refreshController(req, res, next) {
  try {
    const result = await refreshSession(
      req.body?.refreshToken,
    );

    return success(
      res,
      result,
      "Session refreshed successfully.",
    );
  } catch (error) {
    return next(error);
  }
}

export async function meController(req, res, next) {
  try {
    const user = await me(req.user.id);

    return success(
      res,
      user,
      "Current user retrieved successfully.",
    );
  } catch (error) {
    return next(error);
  }
}
