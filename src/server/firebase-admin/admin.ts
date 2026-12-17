import "server-only";

import { cert, getApp, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import {
  getFirestore,
  initializeFirestore,
  type CollectionReference,
  type DocumentReference,
  type Firestore,
} from "firebase-admin/firestore";
import { DEFAULT_ORG_ID } from "@/types/domain";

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

export function getAdminApp(): App {
  if (getApps().length > 0) {
    return getApp();
  }

  const projectId = getProjectId();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  const storageBucket = getStorageBucket();

  if (clientEmail && privateKey) {
    return initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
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
