"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { getFirebaseClientDb, getFirebaseClientServices } from "@/lib/firebase-client/client";

const ORG_LIVE_COLLECTIONS = [
  "brands",
  "contentItems",
  "productionTasks",
  "shoots",
  "approvals",
  "publications",
  "communications",
  "members",
] as const;

/**
 * Keeps all dashboard Server Component views and the sidebar unread
 * notification badge synced in real time via Firestore `onSnapshot`.
 *
 * Waits for `onAuthStateChanged` so listeners attach reliably even after
 * hard page refreshes (F5). Skips each initial snapshot (already hydrated
 * by SSR) and debounces bursts of updates into a single `router.refresh()`.
 */
export function RealtimeSync({
  orgId,
  uid,
}: {
  orgId: string;
  uid: string;
}) {
  const router = useRouter();
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let cancelled = false;
    let collectionUnsubs: Array<() => void> = [];
    let authUnsub: (() => void) | null = null;

    const cleanupCollections = () => {
      for (const unsub of collectionUnsubs) {
        unsub();
      }
      collectionUnsubs = [];
    };

    const scheduleRefresh = () => {
      if (cancelled) return;
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = setTimeout(() => {
        if (!cancelled) {
          router.refresh();
        }
      }, 650);
    };

    try {
      const { auth } = getFirebaseClientServices();
      authUnsub = onAuthStateChanged(auth, (user) => {
        cleanupCollections();
        if (cancelled || !user) return;

        const db = getFirebaseClientDb();

        // 1. Live notifications -> update sidebar badge instantly + refresh active view
        let notifInitial = true;
        const notifQuery = query(
          collection(db, "organizations", orgId, "notifications"),
          where("userId", "==", uid),
        );
        collectionUnsubs.push(
          onSnapshot(
            notifQuery,
            () => {
              if (notifInitial) {
                notifInitial = false;
                return;
              }
              window.dispatchEvent(new Event("tcu:notifications-updated"));
              scheduleRefresh();
            },
            () => {
              // Gracefully ignore permission/offline errors
            },
          ),
        );

        // 2. Live operational collections -> refresh active Server Component view
        for (const colName of ORG_LIVE_COLLECTIONS) {
          let isInitial = true;
          const colRef = collection(db, "organizations", orgId, colName);
          collectionUnsubs.push(
            onSnapshot(
              colRef,
              () => {
                if (isInitial) {
                  isInitial = false;
                  return;
                }
                scheduleRefresh();
              },
              () => {
                // Gracefully skip collections restricted for this role
              },
            ),
          );
        }
      });
    } catch {
      // Non-fatal if client Firebase isn't configured in dev bypass mode
    }

    return () => {
      cancelled = true;
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
      if (authUnsub) authUnsub();
      cleanupCollections();
    };
  }, [orgId, uid, router]);

  return null;
}
