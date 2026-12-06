import CrossAdmitHomeClient from "@/components/CrossAdmitHomeClient";
import { buildHomeSsrSnapshot } from "@/lib/homeSnapshot";

export const revalidate = 60;

export default function HomePage() {
  const snapshot = buildHomeSsrSnapshot();
  return <CrossAdmitHomeClient initialSnapshot={snapshot} />;
}
