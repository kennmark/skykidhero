import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { createHash } from "node:crypto";

import {
  findById,
  findByUsername,
  getCurrentUser,
} from "./auth.repository.js";
import AppError from "../../shared/utils/AppError.js";
import env from "../../config/env.js";

const REFRESH_TOKEN_EXPIRES_IN =
  process.env.JWT_REFRESH_EXPIRES_IN || "7d";

// Derive a signing key distinct from JWT_SECRET so a refresh token
// cannot be used as an access token by authenticate.middleware.js.
function getRefreshTokenSecret() {
  return createHash("sha256")
    .update(`${env.JWT_SECRET}:skykidhero-refresh`)
    .digest("hex");
}

function toSafeUser(user) {
  return {
    id: user.id,
    username: user.username,
    role: user.role,
  };
}

function createAccessToken(user) {
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      role: user.role,
      tokenType: "access",
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN,
    },
  );
}

function createRefreshToken(user) {
  return jwt.sign(
    {
      id: user.id,
      tokenType: "refresh",
    },
    getRefreshTokenSecret(),
    {
      expiresIn: REFRESH_TOKEN_EXPIRES_IN,
    },
  );
}

function createTokenPair(user, refreshToken = null) {
  return {
    token: createAccessToken(user),
    refreshToken: refreshToken || createRefreshToken(user),
    user: toSafeUser(user),
  };
}

export async function login(username, password) {
  const user = await findByUsername(username);

  if (!user) {
    throw new AppError("Invalid username or password", 401);
  }

  const validPassword = await bcrypt.compare(
    password,
    user.password,
  );

  if (!validPassword) {
    throw new AppError("Invalid username or password", 401);
  }

  return createTokenPair(user);
}

export async function refreshSession(refreshToken) {
  if (
    typeof refreshToken !== "string" ||
    refreshToken.trim().length === 0
  ) {
    throw new AppError("Refresh token is required.", 401);
  }

  let decoded;

  try {
    decoded = jwt.verify(
      refreshToken,
      getRefreshTokenSecret(),
    );
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      throw new AppError(
        "Your session has expired. Please log in again.",
        401,
      );
    }

    if (error.name === "JsonWebTokenError") {
      throw new AppError("Invalid refresh token.", 401);
    }

    throw error;
  }

  if (
    decoded.tokenType !== "refresh" ||
    !decoded.id
  ) {
    throw new AppError("Invalid refresh token.", 401);
  }

  const user = await findById(decoded.id);

  if (!user) {
    throw new AppError(
      "User no longer exists. Please log in again.",
      401,
    );
  }

  // Keep the current refresh token until its own expiry; only the short-lived
  // access token is renewed. A new login issues a fresh token pair.
  return createTokenPair(user, refreshToken);
}

export async function me(userId) {
  return getCurrentUser(userId);
}
