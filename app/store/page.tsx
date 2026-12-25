import type { Metadata } from "next";
import AmazonStoreClient, { type StoreUniLite } from "@/components/AmazonStoreClient";
import { getUniversities } from "@/lib/dataStore";

export const revalidate = 600;

export const metadata: Metadata = {
  title: "Admit & Campus Store — College Merch, Dorm Essentials & Exam Prep | CrossAdmit",
  description:
    "Curated Amazon essentials for newly admitted college students: official university hoodies across 5,353 schools, dorm move-in gear, MCAT/LSAT/GMAT/SAT books, Study in Korea kits, and Amazon Prime Student 6-month free trial.",
  alternates: {
    canonical: "https://www.crossadmit.com/store",
  },
  openGraph: {
    title: "CrossAdmit Admit & Campus Store — Official Merch, Dorm & Exam Prep",
    description:
      "Shop official college hoodies, dorm move-in must-haves, Med/Law/MBA prep books, and Study in Korea essentials across 8 Amazon marketplaces.",
    url: "https://www.crossadmit.com/store",
    type: "website",
  },
};

export default function StorePage() {
  const unis: StoreUniLite[] = getUniversities().map((u) => ({
    slug: u.slug,
    nameEn: u.name.en,
    nameKo: u.name.ko,
    shortName: u.shortName,
    countryCode: u.countryCode,
  }));

  return <AmazonStoreClient universities={unis} />;
}
