import { usePreferencesStore } from "../../stores/preferences.store";

export type SupportedLocale = "en" | "hi";

const EN_MESSAGES = {
  "nav.live": "Live",
  "nav.scorecard": "Scorecard",
  "nav.commentary": "Commentary",
  "nav.predict": "Predict",
  "nav.leaderboard": "Leaderboard",
  "nav.chat": "Chat",
  "nav.ask": "Ask",
  "nav.insights": "Insights",
  "nav.matches": "Matches",
  "status.live": "Live · Simulated",
  "status.offline": "Offline",
  "status.reconnecting": "Reconnecting…",
  "status.delayed": "Feed delayed",
  "status.lastSaved": "Last saved",
  "action.returnToLive": "Return to Live",
  "action.shareSnapshot": "Share snapshot",
  "action.saveChanges": "Save changes",
  "label.wicket": "Wicket",
  "label.requiredRunRate": "Required run rate",
  "settings.title": "Preferences & Diagnostics",
  "settings.language": "Interface language",
  "settings.dataSaver": "Data saver mode",
  "settings.reducedMotion": "Reduced motion",
  "settings.shortcuts": "Keyboard shortcuts",
  "settings.announcements": "Live screen-reader announcements",
  "settings.notificationsLink": "Manage wicket push notifications",
} as const;

export type TranslationKey = keyof typeof EN_MESSAGES;

const HI_MESSAGES: Record<TranslationKey, string> = {
  "nav.live": "लाइव",
  "nav.scorecard": "स्कोरकार्ड",
  "nav.commentary": "कमेंट्री",
  "nav.predict": "अनुमान",
  "nav.leaderboard": "लीडरबोर्ड",
  "nav.chat": "चैट",
  "nav.ask": "मैच से पूछें",
  "nav.insights": "विश्लेषण",
  "nav.matches": "मैच",
  "status.live": "लाइव · सिमुलेटेड",
  "status.offline": "ऑफ़लाइन",
  "status.reconnecting": "पुनः जुड़ रहा है…",
  "status.delayed": "फ़ीड विलंबित",
  "status.lastSaved": "अंतिम बार सहेजा गया",
  "action.returnToLive": "लाइव मैच पर लौटें",
  "action.shareSnapshot": "स्नैपशॉट साझा करें",
  "action.saveChanges": "बदलाव सहेजें",
  "label.wicket": "विकेट",
  "label.requiredRunRate": "आवश्यक रन रेट",
  "settings.title": "प्राथमिकताएं और डायग्नोस्टिक्स",
  "settings.language": "इंटरफ़ेस भाषा",
  "settings.dataSaver": "डेटा सेवर मोड",
  "settings.reducedMotion": "कम गति (Reduced Motion)",
  "settings.shortcuts": "कीबोर्ड शॉर्टकट",
  "settings.announcements": "लाइव स्क्रीन-रीडर घोषणाएं",
  "settings.notificationsLink": "विकेट पुश सूचनाएं प्रबंधित करें",
};

export function translate(locale: SupportedLocale, key: TranslationKey): string {
  if (locale === "hi") {
    return HI_MESSAGES[key] ?? EN_MESSAGES[key];
  }
  return EN_MESSAGES[key];
}

export function useTranslation() {
  const language = usePreferencesStore((s) => s.language);
  const locale: SupportedLocale = language === "hi" ? "hi" : "en";
  return {
    locale,
    t: (key: TranslationKey) => translate(locale, key),
  };
}
