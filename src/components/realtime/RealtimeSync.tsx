"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { getFirebaseClientDb, getFirebaseClientServices } from "@/lib/firebase-client/client";

function getCollectionsForPath(pathname: string): string[] {
  if (pathname.startsWith("/overview")) {
    return ["brands", "contentItems", "productionTasks", "approvals"];
  }
  if (pathname.startsWith("/brands/communications")) return ["communications"];
  if (pathname.startsWith("/brands")) return ["brands"];
  if (pathname.startsWith("/content")) return ["contentItems"];
  if (pathname.startsWith("/tasks")) return ["productionTasks"];
  if (pathname.startsWith("/production/shoots")) return ["shoots"];
  if (pathname.startsWith("/production/editing")) return ["contentItems", "productionTasks"];
  if (pathname.startsWith("/production/approvals")) return ["approvals"];
  if (pathname.startsWith("/production/publishing")) return ["publications"];
  if (pathname.startsWith("/people/team")) return ["members", "customRoles"];
  return [];
}

/**
 * Keeps the active page and sidebar unread notification badge synced in real
 * time via Firestore `onSnapshot`, scoped strictly to the collections needed
 * for the current route (avoiding wasted listeners and refresh storms).
 */
export function RealtimeSync({
  orgId,
  uid,
}: {
  orgId: string;
  uid: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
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
      }, 900);
    };

    const routeCollections = getCollectionsForPath(pathname);

    try {
      const { auth } = getFirebaseClientServices();
      authUnsub = onAuthStateChanged(auth, (user) => {
        cleanupCollections();
        if (cancelled || !user) return;

        const db = getFirebaseClientDb();

        // 1. Live notifications -> update sidebar badge instantly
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
              if (pathname.startsWith("/account/notifications")) {
                scheduleRefresh();
              }
            },
            () => {
              // Gracefully ignore permission/offline errors
            },
          ),
        );

        // 2. Live listeners scoped strictly to the active route
        for (const colName of routeCollections) {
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
  }, [orgId, uid, pathname, router]);

  return null;
}
