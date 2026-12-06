import fs from "fs";
import { buildStrictAliasRules, parseAdmissionPostStrict } from "./lib/strictAdmissionsParser";

const unis = JSON.parse(fs.readFileSync("data/universities.json", "utf-8"));
const rules = buildStrictAliasRules(unis);

const tests = [
  {
    name: "1. Yale WL and Stanford R, attending Northwestern",
    title: "Yale WL and Stanford R",
    body: "I am all set with attending Northwestern so I will not stay on the Yale WL but still a cool outcome.",
  },
  {
    name: "2. Accepted UC Davis/UCSB, Waitlisted UCI/UC Berkeley",
    title: "Best Tier 1 Law School Feeder Schools for UC transfers?",
    body: "Hey, so I have been accepted to UC Davis, UC Santa Barbara, and waitlisted to UC Irvine, and UC Berkeley. Obviously, if Berkeley takes me off the waitlist I will go.",
  },
  {
    name: "3. Please chance me (must return empty)",
    title: "Please chance me for these schools",
    body: "GPA 3.9, GMAT 750. Applying to Harvard, Stanford, Wharton, Columbia, Yale, Duke.",
  },
  {
    name: "4. Penn State vs Northeastern (must NOT match UPenn)",
    title: "Penn State vs Northeastern Physics",
    body: "I got admitted to Northeastern and Penn State for Physics PhD. Deciding between Penn State and Northeastern.",
  },
  {
    name: "5. British Columbia (must NOT match Columbia)",
    title: "Got into University of British Columbia and University of Toronto",
    body: "I was accepted to University of British Columbia and University of Toronto, committed to UBC!",
  },
  {
    name: "6. Transferring from Umich to Vanderbilt (must NOT mark Umich accepted)",
    title: "Transfer decision",
    body: "I am transferring from Umich because of aid. I got accepted to Vanderbilt and Cornell, committed to Vanderbilt.",
  },
  {
    name: "7. Structured collegeresults post (Acceptances + Waitlists + Rejections)",
    title: "CS Applicant Results 2025",
    body: "Stats: 3.98 GPA, 1570 SAT\n\nAcceptances:\n- Stanford (committed!)\n- UC Berkeley\n- UCLA\n\nWaitlists:\n- Columbia\n- UChicago\n\nRejections:\n- Harvard\n- MIT\n- Yale",
  },
  {
    name: "8. Rejected-only post (should record rejections + waitlist, 0 acceptances)",
    title: "Rejected from Harvard, Yale, Princeton",
    body: "Stats: 3.95 GPA, 1560 SAT. Got rejected from Harvard, Yale, and Princeton. Waitlisted at Columbia.",
  },
];

for (const tc of tests) {
  const res = parseAdmissionPostStrict(tc.title, tc.body, rules);
  console.log(
    tc.name,
    "=>",
    JSON.stringify({
      accepted: res.acceptedSlugs,
      enrolled: res.enrolledSlug,
      waitlisted: res.waitlistedSlugs,
      rejected: res.rejectedSlugs,
      confidence: res.confidence,
    })
  );
}
