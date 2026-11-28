import client from "../api/client.js";

export async function login(credentials) {
  const response = await client.post(
    "/auth/login",
    credentials,
  );

  const authData = response.data?.data;

  if (
    !authData?.token ||
    !authData?.refreshToken ||
    !authData?.user
  ) {
    throw new Error(
      response.data?.message ||
      "The server returned incomplete authentication data. Please check the login and refresh-token configuration.",
    );
  }

  return authData;
}
