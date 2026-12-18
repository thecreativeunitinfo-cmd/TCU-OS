import "server-only";

import { sign } from "node:crypto";
import { cert, getApp, getApps, initializeApp, type App, type Credential } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import {
  getFirestore,
  initializeFirestore,
  type CollectionReference,
  type DocumentReference,
  type Firestore,
} from "firebase-admin/firestore";
import { DEFAULT_ORG_ID } from "@/types/domain";

const FIREBASE_ADMIN_SCOPES = [
  "https://www.googleapis.com/auth/cloud-platform",
  "https://www.googleapis.com/auth/firebase.database",
  "https://www.googleapis.com/auth/firebase.messaging",
  "https://www.googleapis.com/auth/identitytoolkit",
  "https://www.googleapis.com/auth/userinfo.email",
].join(" ");

function getProjectId(): string {
  return (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    "tcu-os"
  );
}

function getStorageBucket(): string | undefined {
  return process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || `${getProjectId()}.firebasestorage.app`;
}

function attachWorkerdAccessTokenFetcher(
  credential: Credential,
  clientEmail: string,
  privateKey: string,
): Credential {
  let cached: { accessToken: string; expiresAtMs: number } | null = null;

  credential.getAccessToken = async () => {
    const nowMs = Date.now();
    if (cached && nowMs < cached.expiresAtMs - 60_000) {
      return {
        access_token: cached.accessToken,
        expires_in: Math.max(1, Math.floor((cached.expiresAtMs - nowMs) / 1000)),
      };
    }

    const iat = Math.floor(nowMs / 1000);
    const encodePart = (obj: unknown) => Buffer.from(JSON.stringify(obj)).toString("base64url");
    const header = encodePart({ alg: "RS256", typ: "JWT" });
    const payload = encodePart({
      iss: clientEmail,
      scope: FIREBASE_ADMIN_SCOPES,
      aud: "https://oauth2.googleapis.com/token",
      iat,
      exp: iat + 3600,
    });
    const signingInput = `${header}.${payload}`;
    const signature = sign("RSA-SHA256", Buffer.from(signingInput), privateKey).toString("base64url");
    const assertion = `${signingInput}.${signature}`;

    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${assertion}`,
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`Failed to fetch Google OAuth2 access token (${res.status}): ${detail}`);
    }

    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token || typeof data.expires_in !== "number") {
      throw new Error("Google OAuth2 response missing access_token or expires_in.");
    }

    cached = {
      accessToken: data.access_token,
      expiresAtMs: nowMs + data.expires_in * 1000,
    };

    return {
      access_token: data.access_token,
      expires_in: data.expires_in,
    };
  };

  return credential;
}

export function getAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }

  const projectId = getProjectId();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim().replace(/^["']|["']$/g, "");
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\\n/g, "\n");
  const storageBucket = getStorageBucket();

  if (clientEmail && privateKey) {
    // Keep ServiceAccountCredential instance so @google-cloud/firestore recognizes it,
    // while using native fetch + node:crypto for OAuth2 access tokens in Cloudflare Workers.
    const credential = attachWorkerdAccessTokenFetcher(
      cert({ projectId, clientEmail, privateKey }),
      clientEmail,
      privateKey,
    );
    return initializeApp({
      credential,
      projectId,
      storageBucket,
    });
  }

  // Uses Application Default Credentials (GCP) or Firebase Emulator Suite automatically
  // when FIRESTORE_EMULATOR_HOST / FIREBASE_AUTH_EMULATOR_HOST are set.
  return initializeApp({
    projectId,
    storageBucket,
  });
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

let cachedDb: Firestore | null = null;

export function getAdminDb(): Firestore {
  if (cachedDb) return cachedDb;
  const app = getAdminApp();
  try {
    // preferRest ensures Firestore works cleanly in Cloudflare Workers / OpenNext without gRPC.
    cachedDb = initializeFirestore(app, { preferRest: true });
  } catch {
    cachedDb = getFirestore(app);
  }
  return cachedDb;
}

export function getOrgId(): string {
  return process.env.TCU_ORG_ID || DEFAULT_ORG_ID;
}

export function orgDocRef(orgId = getOrgId()): DocumentReference {
  return getAdminDb().collection("organizations").doc(orgId);
}

export function orgCollection(collectionName: string, orgId = getOrgId()): CollectionReference {
  return orgDocRef(orgId).collection(collectionName);
}

export function orgSubDoc(
  collectionName: string,
  docId: string,
  orgId = getOrgId(),
): DocumentReference {
  return orgCollection(collectionName, orgId).doc(docId);
}
