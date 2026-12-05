/**
 * RVA hello: tells the Command Center's App Users page (admin.rvastudio.in/cc/users) that this app was opened.
 * Source of truth: rva-platform tools/rva-hello/hello.ts. Copy this file into the app as it is; change only APP below
 * (and the storage import, if the app has no AsyncStorage).
 *
 * Sends at most one hello every 4 hours, and again when the version changes. Nothing that names a person:
 * a random install id made here, the platform, app version, OS version and phone language. The server adds the
 * country from the network and keeps no IP. Dev builds (__DEV__) never send. Failures are silent and retried later.
 */
import { AppState, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const URL = "https://www.rvastudio.in/api/hello";
const KEY = "rva.hello.v1";
const EVERY_MS = 4 * 3600_000;

type Saved = { id?: string; at?: number; v?: string };

function randomId(): string {
  const hex = "0123456789abcdef";
  let s = "";
  for (let i = 0; i < 32; i++) s += hex[Math.floor(Math.random() * 16)];
  return s;
}

function phoneLanguage(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().locale ?? ""; } catch { return ""; }
}

let sending = false;

async function sayHello(app: string, version: string): Promise<void> {
  if (sending) return;
  sending = true;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const saved: Saved = raw ? JSON.parse(raw) : {};
    if (saved.id && saved.v === version && Date.now() - (saved.at ?? 0) < EVERY_MS) return;
    const id = saved.id ?? randomId();
    if (!saved.id) await AsyncStorage.setItem(KEY, JSON.stringify({ id }));
    const res = await fetch(URL, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ app, id, platform: Platform.OS, version, os: String(Platform.Version ?? ""), lang: phoneLanguage() })
    });
    if (res.ok) await AsyncStorage.setItem(KEY, JSON.stringify({ id, at: Date.now(), v: version }));
  } catch {
    // offline or blocked: the next open tries again
  } finally {
    sending = false;
  }
}

let started = false;

/** Call once when the app starts: says hello now and each time the app comes back to the front. */
export function startHello(app: string, version: string): void {
  if (__DEV__ || started) return;
  started = true;
  void sayHello(app, version);
  AppState.addEventListener("change", (state) => { if (state === "active") void sayHello(app, version); });
}
