import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_CURRENCY,
  DEFAULT_ORG_ID,
  DEFAULT_TIMEZONE,
  type BrandDoc,
  type InvitationDoc,
  type OrganizationDoc,
} from "../src/types/domain";

function initSeedApp() {
  if (getApps().length > 0) return getApps()[0]!;
  const projectId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    "tcu-agency-os-dev";
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (clientEmail && privateKey) {
    return initializeApp({
      credential: cert({ projectId, clientEmail, privateKey }),
      projectId,
    });
  }
  return initializeApp({ projectId });
}

const PLACEHOLDER_BRANDS = Array.from({ length: 10 }, (_, idx) => {
  const num = String(idx + 1).padStart(2, "0");
  return {
    brandCode: `BR${num}`,
    name: `Brand ${num}`,
    packageName: idx % 3 === 0 ? "Full Retainer" : idx % 2 === 0 ? "Growth" : "Starter",
    monthlyFeePaise: idx % 3 === 0 ? 7500000 : idx % 2 === 0 ? 4500000 : 2500000,
  };
});

async function seed() {
  const app = initSeedApp();
  const db = getFirestore(app);
  const orgId = process.env.TCU_ORG_ID || DEFAULT_ORG_ID;
  const nowIso = new Date().toISOString();

  const orgRef = db.collection("organizations").doc(orgId);
  const orgSnap = await orgRef.get();

  const orgDoc: OrganizationDoc = {
    id: orgId,
    name: "The Creative Unit",
    timezone: DEFAULT_TIMEZONE,
    defaultCurrency: DEFAULT_CURRENCY,
    deliverableCountingRule: "CREATIVE",
    schemaVersion: CURRENT_SCHEMA_VERSION,
    createdAt: orgSnap.exists ? (orgSnap.data()?.createdAt ?? nowIso) : nowIso,
    updatedAt: nowIso,
  };

  await orgRef.set(orgDoc, { merge: true });
  await orgRef.collection("settings").doc("general").set(orgDoc, { merge: true });

  // Seed default packages idempotently
  const packages = [
    { id: "pkg-starter", name: "Starter", description: "Baseline monthly social retainer", defaultFeePaise: 2500000 },
    { id: "pkg-growth", name: "Growth", description: "Multi-format reels & static calendar", defaultFeePaise: 4500000 },
    { id: "pkg-full", name: "Full Retainer", description: "End-to-end production, shoots & publishing", defaultFeePaise: 7500000 },
  ];

  for (const pkg of packages) {
    await orgRef
      .collection("packages")
      .doc(pkg.id)
      .set(
        {
          id: pkg.id,
          organizationId: orgId,
          name: pkg.name,
          description: pkg.description,
          defaultFeePaise: pkg.defaultFeePaise,
          currency: DEFAULT_CURRENCY,
          active: true,
          schemaVersion: CURRENT_SCHEMA_VERSION,
          updatedAt: nowIso,
        },
        { merge: true },
      );
  }

  // Seed BR01–BR10 idempotently without overwriting customized brand display names
  let createdBrands = 0;
  for (const item of PLACEHOLDER_BRANDS) {
    const brandRef = orgRef.collection("brands").doc(item.brandCode);
    const snap = await brandRef.get();
    if (!snap.exists) {
      const brand: BrandDoc = {
        id: item.brandCode,
        organizationId: orgId,
        brandCode: item.brandCode,
        name: item.name,
        status: "ONBOARDING",
        packageName: item.packageName,
        monthlyFeePaise: item.monthlyFeePaise,
        currency: DEFAULT_CURRENCY,
        schemaVersion: CURRENT_SCHEMA_VERSION,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await brandRef.set(brand);
      createdBrands++;
    }
  }

  // Bootstrap initial OWNER invitation if SEED_OWNER_EMAIL is set
  const ownerEmail = (
    process.env.SEED_OWNER_EMAIL || "thecreativeunit.info@gmail.com"
  ).toLowerCase();
  const ownerName = process.env.SEED_OWNER_NAME || "Shubham S. Toke";
  const inviteId = "bootstrap-owner";
  const inviteRef = orgRef.collection("invitations").doc(inviteId);
  const existingInvite = await inviteRef.get();

  if (!existingInvite.exists) {
    const invite: InvitationDoc = {
      id: inviteId,
      organizationId: orgId,
      email: ownerEmail,
      displayName: ownerName,
      role: "OWNER",
      assignedBrandIds: [],
      permissions: [],
      status: "PENDING",
      invitedById: "system-seed",
      expiresAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    await inviteRef.set(invite);
  }

  console.log(
    `Seed complete for org="${orgId}". Created ${createdBrands} new placeholder brands (BR01–BR10 verified). Bootstrap owner email: ${ownerEmail}`,
  );
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
