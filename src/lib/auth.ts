import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import type { AuthUser } from "@/types/parcel";

export const SESSION_COOKIE_NAME = "parcelscout_session";
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const SHARE_TOKEN_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days

interface SessionJwtPayload extends JWTPayload {
  sub: string;
  email: string;
  full_name: string;
  purpose?: string;
}

interface ShareJwtPayload extends JWTPayload {
  purpose: string;
  parcelId: string;
  attachmentId: string;
}

export function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.trim().length < 16) {
    throw new Error(
      "JWT_SECRET environment variable must be set and at least 16 characters long."
    );
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(user: AuthUser): Promise<string> {
  const key = getJwtSecretKey();
  return new SignJWT({
    email: user.email,
    full_name: user.full_name,
    purpose: "session",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(key);
}

export async function verifySessionToken(
  token: string
): Promise<AuthUser | null> {
  try {
    const key = getJwtSecretKey();
    const { payload } = await jwtVerify<SessionJwtPayload>(token, key, {
      algorithms: ["HS256"],
    });

    if (payload.purpose && payload.purpose !== "session") {
      return null;
    }

    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.full_name !== "string"
    ) {
      return null;
    }

    return {
      id: payload.sub,
      email: payload.email,
      full_name: payload.full_name,
    };
  } catch {
    return null;
  }
}

export async function signAttachmentShareToken(
  parcelId: string,
  attachmentId: string
): Promise<string> {
  const key = getJwtSecretKey();
  return new SignJWT({
    purpose: "attachment_share",
    parcelId,
    attachmentId,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SHARE_TOKEN_DURATION_SECONDS}s`)
    .sign(key);
}

export async function verifyAttachmentShareToken(
  token: string
): Promise<{ parcelId: string; attachmentId: string } | null> {
  try {
    const key = getJwtSecretKey();
    const { payload } = await jwtVerify<ShareJwtPayload>(token, key, {
      algorithms: ["HS256"],
    });

    if (
      payload.purpose !== "attachment_share" ||
      typeof payload.parcelId !== "string" ||
      typeof payload.attachmentId !== "string"
    ) {
      return null;
    }

    return {
      parcelId: payload.parcelId,
      attachmentId: payload.attachmentId,
    };
  } catch {
    return null;
  }
}

export function attachSessionCookie(
  response: NextResponse,
  token: string
): void {
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUserFromCookies(): Promise<AuthUser | null> {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) {
    return null;
  }
  return verifySessionToken(token);
}
