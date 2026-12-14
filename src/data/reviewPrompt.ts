// Store ratings move ranking more than anything else we control, so ask, but only
// at a good moment, never in the first 3 days, and at most once every 120 days.
// The system sheet is shown on its own, with no "do you like the app?" question in
// front of it (App Store 5.6.1 and Google Play both forbid filtering who gets asked).
// Apple and Google also cap how often the sheet really appears.

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as StoreReview from 'expo-store-review';
import { Platform } from 'react-native';

const KEY = 'rva.reviewPrompt';
const DAY = 864e5;
const MIN_DAYS = 3;
const MIN_MOMENTS = 3;
const GAP_DAYS = 120;

/** Call at a happy moment. It counts the moment and asks only when it is fair to. */
export async function goodMoment(delayMs = 1500): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const now = Date.now();
    const s = JSON.parse((await AsyncStorage.getItem(KEY)) || 'null') || { since: now, moments: 0, askedAt: 0 };
    s.moments += 1;
    const due = now - s.since >= MIN_DAYS * DAY && s.moments >= MIN_MOMENTS && now - s.askedAt >= GAP_DAYS * DAY;
    if (due) s.askedAt = now; // stamped first, so a failed sheet never turns into a loop
    await AsyncStorage.setItem(KEY, JSON.stringify(s));
    if (!due || !(await StoreReview.hasAction())) return;
    setTimeout(() => { StoreReview.requestReview().catch(() => {}); }, delayMs);
  } catch {
    // No store on this device, or storage failed: never block the app over a rating.
  }
}
