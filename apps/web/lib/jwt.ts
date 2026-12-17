import { SignJWT, jwtVerify } from "jose";

function getKey() {
  const secretKey = process.env.SESSION_SECRET;
  if (!secretKey) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SESSION_SECRET environment variable is required in production.");
    }
    return new TextEncoder().encode("graphix-dev-only-jwt-secret");
  }
  return new TextEncoder().encode(secretKey);
}

export async function encrypt(payload: any, expirationTime: string = "7d") {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expirationTime)
    .sign(getKey());
}

export async function decrypt(input: string): Promise<any> {
  try {
    const { payload } = await jwtVerify(input, getKey(), {
      algorithms: ["HS256"],
    });
    return payload;
  } catch (error) {
    return null;
  }
}
