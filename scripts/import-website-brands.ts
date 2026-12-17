import { cert, getApps, initializeApp } from "firebase-admin/app";
import { initializeFirestore } from "firebase-admin/firestore";
import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_CURRENCY,
  DEFAULT_ORG_ID,
  type BrandDoc,
} from "../src/types/domain";

function initApp() {
  if (getApps().length > 0) return getApps()[0]!;
  const projectId =
    process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "tcu-os";
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (clientEmail && privateKey) {
    return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }), projectId });
  }
  return initializeApp({ projectId });
}

interface WebsiteBrandSeed {
  brandCode: string;
  name: string;
  sector: string;
  instagramHandle?: string;
  caseStudyUrl?: string;
  services: string[];
  packageName: string;
  notes: string;
}

/**
 * Real TCU client brands extracted from https://thecreativeunit.in/clients and /work.
 * Monthly retainer fees are intentionally kept at 0 paise until entered internally.
 */
const TCU_WEBSITE_BRANDS: WebsiteBrandSeed[] = [
  {
    brandCode: "BR01",
    name: "OMARA Furnishings",
    sector: "Lifestyle & Retail",
    instagramHandle: "@omara_furnishings",
    caseStudyUrl: "https://thecreativeunit.in/work/omara-furnishings",
    services: [
      "Social Media Management",
      "Brand Growth & Management Consultancy",
      "Graphic Design",
      "Content Production",
    ],
    packageName: "Full Retainer",
    notes: "Home furnishings brand; full Instagram strategy overhaul and editorial product storytelling.",
  },
  {
    brandCode: "BR02",
    name: "Rajdarbar Menswear",
    sector: "Fashion & Apparel",
    instagramHandle: "@rajdarbarmenswear",
    caseStudyUrl: "https://thecreativeunit.in/work/rajdarbar-menswear",
    services: [
      "Social Media Management",
      "Content Production",
      "Brand Growth & Management Consultancy",
      "Graphic Design",
    ],
    packageName: "Full Retainer",
    notes: "Menswear showroom reels, festive collection showcases, and ongoing brand management.",
  },
  {
    brandCode: "BR03",
    name: "Sajan Sarita Millennium",
    sector: "Fashion & Apparel",
    instagramHandle: "@sajansaritamillennium",
    caseStudyUrl: "https://thecreativeunit.in/work/sajan-sarita-millennium",
    services: [
      "Social Media Management",
      "Content Production",
      "Influencer Management",
      "Graphic Design",
    ],
    packageName: "Full Retainer",
    notes: "Fashion showroom at API Corner; festive and wedding ethnic wear production & creator campaigns.",
  },
  {
    brandCode: "BR04",
    name: "Jaingiri Travels",
    sector: "Travel & Experiences",
    instagramHandle: "@jaingiritravels",
    caseStudyUrl: "https://thecreativeunit.in/work/jaingiri-travels",
    services: [
      "Digital & Performance Marketing",
      "Social Media Management",
      "Graphic Design",
    ],
    packageName: "Growth",
    notes: "Symbol of service and luxury; Google Ads lead generation paired with digital brand presence.",
  },
  {
    brandCode: "BR05",
    name: "Tanwani's Kids Fun Zone",
    sector: "Entertainment",
    instagramHandle: "@kidsfunzone22",
    caseStudyUrl: "https://thecreativeunit.in/work/tanwanis-kids-fun-zone",
    services: [
      "Social Media Management",
      "Content Production",
      "Influencer Management",
      "Wedding Shoots & Photography",
    ],
    packageName: "Full Retainer",
    notes: "Multi-location kids entertainment across 7 Hills, Osmanpura, and Waluj.",
  },
  {
    brandCode: "BR06",
    name: "Nexora Renewables",
    sector: "Renewable Energy",
    instagramHandle: "@nex.orarenewables",
    caseStudyUrl: "https://thecreativeunit.in/work/nexora-renewables",
    services: [
      "Digital & Performance Marketing",
      "Social Media Management",
      "Graphic Design",
      "Brand Growth & Management Consultancy",
    ],
    packageName: "Full Retainer",
    notes: "Renewable energy & solar lead generation driven by Meta Ads and educational carousels.",
  },
  {
    brandCode: "BR07",
    name: "Woodzone",
    sector: "Lifestyle & Retail",
    instagramHandle: "@_wood_zone",
    services: ["Social Media Management", "Content Production", "Graphic Design"],
    packageName: "Growth",
    notes: "Furniture and interior craftsmanship highlighted through product reels and showroom stories.",
  },
  {
    brandCode: "BR08",
    name: "Rajdarbar Next Menswear",
    sector: "Fashion & Apparel",
    instagramHandle: "@rajdarbarnextmenswear",
    services: [
      "Social Media Management",
      "Content Production",
      "Brand Growth & Management Consultancy",
    ],
    packageName: "Growth",
    notes: "Contemporary menswear line managed with consistent showroom reels and seasonal launches.",
  },
  {
    brandCode: "BR09",
    name: "Baba Textiles",
    sector: "Fashion & Apparel",
    instagramHandle: "@babatextilesofficial",
    services: ["Social Media Management", "Graphic Design"],
    packageName: "Starter",
    notes: "Textile & apparel retail storytelling across reels and catalogue graphics.",
  },
  {
    brandCode: "BR10",
    name: "ToonToon Trampoline Park",
    sector: "Entertainment",
    instagramHandle: "@toontoontrampoline_csn",
    services: ["Social Media Management", "Content Production", "Influencer Management"],
    packageName: "Growth",
    notes: "High-energy trampoline park reels and family outing campaigns in Chhatrapati Sambhajinagar.",
  },
  {
    brandCode: "BR11",
    name: "Sai Kids Wear",
    sector: "Fashion & Apparel",
    instagramHandle: "@saikids.wear",
    services: ["Social Media Management", "Content Production"],
    packageName: "Starter",
    notes: "Kids fashion retail reels, seasonal collections, and festive store visuals.",
  },
  {
    brandCode: "BR12",
    name: "Rajwadi Fashion",
    sector: "Fashion & Apparel",
    instagramHandle: "@rajwadi.fashion",
    services: ["Social Media Management", "Graphic Design"],
    packageName: "Starter",
    notes: "Retail fashion storytelling and collection carousels.",
  },
  {
    brandCode: "BR13",
    name: "Rajwadi Fashion Mall",
    sector: "Fashion & Apparel",
    instagramHandle: "@rajwadifashionmall",
    services: ["Social Media Management", "Content Production"],
    packageName: "Starter",
    notes: "Large-format apparel mall campaigns and festive shopping reels.",
  },
  {
    brandCode: "BR14",
    name: "Kalasagar",
    sector: "Entertainment",
    instagramHandle: "@kalasagar.official",
    services: ["Social Media Management", "Wedding Shoots & Photography", "Content Production"],
    packageName: "Growth",
    notes: "Ultimate entertainment—elegance, energy, and event visual storytelling.",
  },
  {
    brandCode: "BR15",
    name: "Nexora Homes",
    sector: "Real Estate",
    instagramHandle: "@nex.orahomes",
    services: [
      "Social Media Management",
      "Digital & Performance Marketing",
      "Graphic Design",
    ],
    packageName: "Growth",
    notes: "Residential real estate brand presence, project walkthrough reels, and buyer communication.",
  },
  {
    brandCode: "BR16",
    name: "Nisha Group",
    sector: "Real Estate",
    instagramHandle: "@nisha.group.official",
    services: [
      "Social Media Management",
      "Graphic Design",
      "Brand Growth & Management Consultancy",
    ],
    packageName: "Growth",
    notes: "Real estate brand communications and visual project updates.",
  },
  {
    brandCode: "BR17",
    name: "Brain Booster",
    sector: "Education",
    instagramHandle: "@rightbrainbooster",
    services: ["Social Media Management", "Graphic Design"],
    packageName: "Starter",
    notes: "Education brand focused on building a strong foundation through parent-focused creatives.",
  },
  {
    brandCode: "BR18",
    name: "Dr. Gangwal's Homeocare",
    sector: "Healthcare",
    instagramHandle: "@dr._gangwals_homeocare",
    services: ["Social Media Management", "Graphic Design", "Content Production"],
    packageName: "Growth",
    notes: "Homeopathic healthcare education, patient-friendly reels, and clinic trust building.",
  },
  {
    brandCode: "BR19",
    name: "Balle Balle Tandoori & Biryani",
    sector: "Food & Hospitality",
    services: [
      "Brand Growth & Management Consultancy",
      "Social Media Management",
      "Graphic Design",
    ],
    packageName: "Launch Collaboration",
    notes: "Launch strategy, brand positioning, and hospitality launch visuals.",
  },
];

async function run() {
  const app = initApp();
  const db = initializeFirestore(app, { preferRest: true });
  const orgId = process.env.TCU_ORG_ID || DEFAULT_ORG_ID;
  const brandsCol = db.collection("organizations").doc(orgId).collection("brands");
  const nowIso = new Date().toISOString();

  for (const b of TCU_WEBSITE_BRANDS) {
    const ref = brandsCol.doc(b.brandCode);
    const existingSnap = await ref.get();
    const existing = existingSnap.exists ? (existingSnap.data() as BrandDoc) : null;

    const doc: BrandDoc = {
      id: b.brandCode,
      organizationId: orgId,
      brandCode: b.brandCode,
      name: b.name,
      sector: b.sector,
      ...(b.instagramHandle ? { instagramHandle: b.instagramHandle } : {}),
      ...(b.caseStudyUrl ? { caseStudyUrl: b.caseStudyUrl } : {}),
      services: b.services,
      status: existing?.status === "ARCHIVED" || existing?.status === "PAUSED" ? existing.status : "ACTIVE",
      packageName: b.packageName,
      monthlyFeePaise: existing?.monthlyFeePaise && existing.monthlyFeePaise > 0 && existing.name === b.name
        ? existing.monthlyFeePaise
        : 0,
      currency: existing?.currency || DEFAULT_CURRENCY,
      notes: b.notes,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      createdAt: existing?.createdAt || nowIso,
      updatedAt: nowIso,
    };

    await ref.set(doc, { merge: true });
  }

  console.log(`Imported ${TCU_WEBSITE_BRANDS.length} brands from thecreativeunit.in into org="${orgId}".`);
}

run().catch((err) => {
  console.error("Import failed:", err);
  process.exit(1);
});
