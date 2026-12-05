/**
 * Static, 100% offline-capable data for Domestic Violence Support and Safety Lessons.
 * Zero network calls and zero automatic alerts are ever triggered from this module.
 */

export const DV_GUARANTEE_NOTICE = {
  title: "100% Free & Private — Zero Automatic Alerts",
  summary:
    "This module requires no registration fee or monthly payment. Nothing you read, record, or tap here ever notifies helpers, contacts, or authorities automatically."
};

export const DEVICE_MONITORING_WARNING =
  "Safety Warning: Quick Exit, app lock, neutral notifications, and history clearing reduce casual discovery, but phone monitoring (spyware, shared cloud backups, call logs, or someone watching your screen) may still expose use.";

export const ABUSE_TYPES = [
  {
    id: "physical",
    title: "Physical Abuse",
    description:
      "Hitting, pushing, slapping, choking, burning, throwing objects, blocking exits, or threatening physical harm."
  },
  {
    id: "sexual",
    title: "Sexual Abuse",
    description:
      "Any forced, coerced, or non-consensual sexual act, unwanted touching, or reproductive coercion — regardless of relationship or marriage."
  },
  {
    id: "emotional",
    title: "Emotional Abuse",
    description:
      "Constant humiliation, insults, belittling, blaming you for their violence, or destroying your sense of self-worth."
  },
  {
    id: "psychological",
    title: "Psychological Abuse",
    description:
      "Intimidation, stalking, threats to harm you, your children, or pets, gaslighting, and creating constant fear."
  },
  {
    id: "economic",
    title: "Economic Abuse",
    description:
      "Controlling all household money, taking your earnings, forbidding you from working or studying, or hiding financial resources."
  },
  {
    id: "controlling",
    title: "Controlling Behaviour",
    description:
      "Isolating you from family and friends, dictating where you go, what you wear, or demanding constant check-ins."
  },
  {
    id: "tech",
    title: "Technology-Based Abuse",
    description:
      "Monitoring your phone, demanding passwords, tracking your GPS location, installing spyware, or threatening to share private photos."
  }
];

export const ETHIOPIAN_LEGAL_INFO = {
  reviewStatus: "Pending review by Ethiopian lawyers before public release",
  headline: "Ethiopian Criminal Code — Important Legal Note",
  maritalRapeNotice:
    "The Ethiopian Criminal Code rape provision currently excludes rape within marriage. Even where marital rape is excluded under that specific provision, other legal protections (such as bodily injury, assault, grave injury, intimidation, and family-law remedies) and support services still exist.",
  referralGuidance:
    "You still deserve safety, medical care, and legal help. Contact a legal aid clinic, women's shelter, health worker, or police Family & Child Protection unit listed in the Service Directory below."
};

export const SERVICE_DIRECTORY = [
  {
    id: "police-emergency",
    name: "Ethiopian Federal Police Emergency (Verify local number before launch)",
    category: "Emergency / Police",
    contact: "991 (or 911 in Addis Ababa — verify)",
    tel: "tel:991",
    hours: "24/7",
    lastVerified: "2026-12-05",
    expiresAt: "2027-03-05",
    notes: "Prototype reference; confirm regional police hotlines before public release."
  },
  {
    id: "ewla-legal",
    name: "Ethiopian Women Lawyers Association (EWLA) — Legal Aid Directory Entry",
    category: "Legal Aid",
    contact: "Confirm current Addis Ababa & regional helpline",
    tel: null,
    hours: "Mon–Fri, 08:30–17:00 EAT",
    lastVerified: "2026-12-05",
    expiresAt: "2027-01-15",
    notes: "Provides legal advice and representation; verify active phone line before publishing."
  },
  {
    id: "awsad-shelter",
    name: "Women's Safe House & Psychosocial Support (AWSAD / Local Shelters)",
    category: "Shelter & Counseling",
    contact: "Confirm current confidential intake number",
    tel: null,
    hours: "24/7 crisis intake (by referral)",
    lastVerified: "2026-12-05",
    expiresAt: "2027-01-15",
    notes: "Temporary safe shelter, counseling, and medical/legal referrals."
  },
  {
    id: "one-stop-medical",
    name: "Hospital One-Stop Center (GBV Medical & Forensic Care)",
    category: "Medical & Forensic",
    contact: "Nearest public referral hospital emergency desk",
    tel: null,
    hours: "24/7 Emergency",
    lastVerified: "2026-12-05",
    expiresAt: "2027-03-05",
    notes: "Seek medical care promptly (ideally within 72 hours after sexual assault) for health and documentation."
  }
];

export const SAFETY_LESSONS_GUARDRAILS = {
  title: "Safety Coach — Prepared Lessons (Prototype)",
  disclaimer:
    "Prepared safety lessons only (no live AI chat in this prototype). These lessons put escape and getting help first, teach NO fighting techniques, and do not replace police, health workers, lawyers, or professional counselors."
};

export const SAFETY_LESSONS = [
  {
    id: "warning-signs",
    title: "1. Recognizing Warning Signs",
    focus: "Awareness & early action",
    points: [
      "Notice escalating anger, blocked doorways, pacing, or someone checking your phone or isolating you.",
      "Trust your instincts: if an argument feels unsafe, do not wait for it to escalate before moving toward an exit.",
      "Keep essential items (ID, small cash, key phone numbers) in a safe place if possible."
    ]
  },
  {
    id: "exits-distance",
    title: "2. Exits and Distance First",
    focus: "Escape over confrontation",
    points: [
      "Always prioritize creating physical distance and reaching an open exit — never stay to argue or physically confront someone.",
      "Position yourself near doors or rooms with exits, avoiding confined spaces or rooms with hard objects or weapons.",
      "Leave belongings behind if leaving quickly keeps you safe."
    ]
  },
  {
    id: "using-voice",
    title: "3. Using Your Voice Safely",
    focus: "Drawing help & setting boundaries",
    points: [
      "Use a clear, firm voice to state boundaries when safe to do so, or shout specific words like 'Help!' or 'Call police!' in public places so bystanders act.",
      "Give specific requests to a person nearby (for example: 'You in the blue jacket, please call 991').",
      "If speaking aloud increases danger at home, use silent exit routes or discreet help options instead."
    ]
  },
  {
    id: "getting-help",
    title: "4. Getting Help",
    focus: "Trusted networks & services",
    points: [
      "Share a simple code word with a trusted neighbor, friend, or relative so they know to call help or let you inside immediately.",
      "Use SOS or direct calling (991) when in immediate danger, and use the free DV Service Directory for shelters, health care, and legal aid.",
      "Move toward well-lit, populated places such as shops, clinics, transit hubs, or police stations."
    ]
  },
  {
    id: "after-incident",
    title: "5. What to Do After an Incident",
    focus: "Health, safety & support",
    points: [
      "Get to a safe location first with someone you trust or at a shelter/clinic.",
      "Seek medical attention right away for injuries or sexual assault (time-sensitive care within 72 hours matters).",
      "If safe and you choose to, keep photos, medical records, or private notes safely — and remember you are not to blame."
    ]
  }
];

export function isDirectoryEntryExpired(entry, nowDate = new Date()) {
  if (!entry?.expiresAt) return false;
  const expiryMs = Date.parse(`${entry.expiresAt}T23:59:59Z`);
  if (!Number.isFinite(expiryMs)) return false;
  return nowDate.getTime() > expiryMs;
}
